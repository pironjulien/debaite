"""Exercise the real PHP trial quota store in isolated directories, and keep Debaite free of any paid offer."""
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import time
import unittest

ROOT = Path(__file__).resolve().parents[1]
ACCESS = (ROOT / 'api/lib/access.php').as_posix()
BOOT = f"require '{ACCESS}'; "


class DebaiteTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory(prefix='debaite-test-')
        self.addCleanup(self.directory.cleanup)
        self.store = Path(self.directory.name) / 'usage.json'
        self.env = {**os.environ, 'DEBAITE_USAGE_STORE': str(self.store),
                    'DEBAITE_APP_SECRET': 'isolated-test-secret'}

    def php(self, code, check=True):
        result = subprocess.run(['php', '-r', BOOT + code], env=self.env,
                                capture_output=True, text=True, encoding='utf-8')
        if check:
            self.assertEqual(result.returncode, 0, result.stderr)
        return result

    def session(self, user):
        """PHP prelude: a Google-signed-in session kept inside this disposable test directory."""
        return ("session_save_path(dirname(getenv('DEBAITE_USAGE_STORE'))); debaite_bootstrap(); "
                f"$_SESSION['google_email']='{user}@example.test'; $_SESSION['google_sub']='{user}'; ")

    def test_corrupt_or_empty_store_is_not_overwritten(self):
        for raw in ['{broken', '', '[]', '{"version":2,"identities":[],"ipDays":[]}']:
            with self.subTest(raw=raw):
                self.store.write_text(raw)
                result = self.php('debaite_mutate_usage_store(fn($data) => $data);', check=False)
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual(self.store.read_text(), raw)

    def test_failed_mutation_preserves_previous_store(self):
        self.php('debaite_mutate_usage_store(fn($data) => $data);')
        previous = self.store.read_bytes()
        for code in ["throw new RuntimeException('test failure');",
                     '$data["invalid"] = INF; return $data;']:
            result = self.php('debaite_mutate_usage_store(function($data) { ' + code + ' });', check=False)
            self.assertNotEqual(result.returncode, 0)
            self.assertEqual(self.store.read_bytes(), previous)
        self.assertFalse(list(self.store.parent.glob('.usage-*')))

    def test_concurrent_writers_do_not_lose_updates(self):
        processes = []
        for _ in range(4):
            code = BOOT + ("for ($i=0; $i<12; $i++) { debaite_mutate_usage_store(function ($data) { "
                           "$data['identities'][str_repeat('b',64)]['stepsUsed'] = "
                           "($data['identities'][str_repeat('b',64)]['stepsUsed'] ?? 0) + 1; return $data; }); }")
            processes.append(subprocess.Popen(['php', '-r', code], env=self.env,
                             stdout=subprocess.PIPE, stderr=subprocess.PIPE))
        for process in processes:
            _, errors = process.communicate(timeout=30)
            self.assertEqual(process.returncode, 0, errors.decode(errors='replace'))
        data = json.loads(self.store.read_text())
        self.assertEqual(data['identities']['b' * 64]['stepsUsed'], 48)

    def test_failed_trial_step_is_given_back_once(self):
        code = self.session('trial-user')
        code += "$r=debaite_reserve_public_step(str_repeat('a',32)); $before=debaite_trial_status()['stepsUsed']; "
        code += "debaite_refund_generation($r); debaite_refund_generation($r); "
        code += "$after=debaite_trial_status(); echo $before . ':' . $after['stepsUsed'] . ':' . ($after['active'] ? 'active' : 'idle');"
        self.assertEqual(self.php(code).stdout, '1:0:active')
        data = json.loads(self.store.read_text())
        self.assertEqual([day['stepsUsed'] for day in data['ipDays'].values()], [0])
        record = next(iter(data['identities'].values()))
        self.assertEqual((record['debatesUsed'], record['stepsUsed']), (1, 0))

    def test_empty_reply_gives_back_the_trial_step(self):
        code = self.session('empty-user')
        code += "$r=debaite_reserve_public_step(str_repeat('c',32)); "
        code += "[$status,$body]=debaite_generation_response(\"  \\n \", $r, []); "
        code += "$steps=debaite_trial_status()['stepsUsed']; "
        code += "[$okStatus,$okBody]=debaite_generation_response(' Bonjour ', null, ['x'=>1]); "
        code += "echo implode(':', [$status, $body['code'], isset($body['text']) ? 'text' : 'no-text', $steps, "
        code += "$okStatus, $okBody['text']]);"
        self.assertEqual(self.php(code).stdout, '502:empty_reply:no-text:0:200:Bonjour')

    def test_trial_is_fast_only_and_granted_accounts_use_every_mode(self):
        code = self.session('trial-user') + "$_SERVER['HTTP_X_DEBAITE_CSRF']=debaite_csrf_token(); "
        code += "try { debaite_require_generation_access(str_repeat('d',32), 'expert'); exit(9); } "
        code += "catch (DebaiteAccessException $e) { echo $e->reason; } "
        code += "$r=null; debaite_require_generation_access(str_repeat('d',32), 'fast', $r); echo ':' . $r['type'];"
        self.assertEqual(self.php(code).stdout, 'mode_restricted:trial')

        self.env['DEBAITE_GOOGLE_ALLOWED_EMAILS'] = 'granted@example.test'
        code = self.session('granted') + "$_SERVER['HTTP_X_DEBAITE_CSRF']=debaite_csrf_token(); "
        code += "$r=['type'=>'stale']; $a=debaite_require_generation_access('', 'expert_think', $r); "
        code += "echo json_encode([$r, $a['unlimited'], $a['canGenerate']]);"
        self.assertEqual(json.loads(self.php(code).stdout), [None, True, True])

    def test_session_exposes_no_price_or_billing(self):
        code = self.session('status-user') + "echo json_encode(debaite_access_status());"
        status = json.loads(self.php(code).stdout)
        self.assertNotIn('billing', status)
        self.assertNotIn('credits', json.dumps(status))
        self.assertTrue(status['canGenerate'])

    def test_csrf_and_anonymous_generation_are_rejected(self):
        code = "session_save_path(dirname(getenv('DEBAITE_USAGE_STORE'))); debaite_bootstrap(); "
        code += "try { debaite_require_generation_access(str_repeat('a',32)); exit(9); } "
        code += "catch (DebaiteAccessException $e) { $first=$e->reason; } "
        code += "$_SERVER['HTTP_X_DEBAITE_CSRF']=debaite_csrf_token(); "
        code += "try { debaite_require_generation_access(str_repeat('a',32)); exit(9); } "
        code += "catch (DebaiteAccessException $e) { echo $first . ':' . $e->reason; }"
        self.assertEqual(self.php(code).stdout, 'csrf:google_required')

    def session_endpoint(self, host, **env):
        """The session endpoint as a web server runs it (php-cgi), from a copy of the API without any .env file."""
        site = Path(self.directory.name) / 'site'
        shutil.copytree(Path(ACCESS).parents[1], site / 'api', dirs_exist_ok=True)
        script = str(site / 'api/session.php')
        inherited = {key: value for key, value in self.env.items() if key != 'DEBAITE_APP_SECRET'}
        result = subprocess.run(['php-cgi', '-d', f'session.save_path={self.directory.name}'], capture_output=True,
                                env={**inherited, 'REDIRECT_STATUS': '200', 'REQUEST_METHOD': 'GET', 'HTTP_HOST': host,
                                     'SCRIPT_FILENAME': script, 'SCRIPT_NAME': '/debaite/api/session.php', **env})
        headers, _, body = result.stdout.decode('utf-8').replace('\r\n', '\n').partition('\n\n')
        status = re.search(r'^Status: (\d+)', headers, re.MULTILINE)
        return int(status[1]) if status else 200, json.loads(body)

    def test_only_local_development_runs_without_an_app_secret(self):
        # Another secret of the server must not stand in for the missing one.
        status, body = self.session_endpoint('debaite.example', DEEPSEEK_API_KEY='test-key')
        self.assertEqual((status, body), (503, {'error': 'Configuration Debaite absente.'}))
        for host, env in (('debaite.example', {'DEBAITE_APP_SECRET': 'isolated-test-secret'}), ('localhost:8080', {})):
            with self.subTest(host=host):
                status, body = self.session_endpoint(host, **env)
                self.assertEqual((status, body['access']['authenticated']), (200, False))


class FreeDemoTests(unittest.TestCase):
    """Owner decision: Debaite is a free, non-commercial demo. No price, payment route or credit sale may return."""

    PAID_WORDS = re.compile(r'stripe|checkout|billing|€|\bcr[ée]dits?\b|\bcredits?\b|amountCents', re.IGNORECASE)

    def test_no_paid_offer_in_debaite_files(self):
        for path in ('api/checkout.php', 'api/stripe-webhook.php'):
            self.assertFalse((ROOT / path).exists(), path)
        sources = [ROOT / '.htaccess', ROOT / 'script.js', ROOT / 'style.css', *ROOT.glob('*.html'), *(ROOT / 'api').rglob('*.php')]
        offenders = {source.relative_to(ROOT).as_posix(): sorted(set(found)) for source in sources
                     if (found := self.PAID_WORDS.findall(source.read_text(encoding='utf-8')))}
        self.assertEqual(offenders, {}, 'Debaite files mention a paid offer')


GENERATION = (ROOT / 'api/lib/generation.php').as_posix()


class GenerationTests(unittest.TestCase):
    """The speeches, sources, model list, stream reader and provider cascade, without any network call."""

    setUp = DebaiteTests.setUp
    php = DebaiteTests.php

    def gen(self, code):
        return self.php(f"require '{GENERATION}'; " + code)

    def test_speeches_are_written_by_the_server(self):
        code = "[$s, $p] = debaite_debate_messages('Faut-il  taxer le kérosène ?', 4, 'en', 'Argument A', "
        code += "[['title' => 'Kérosène', 'url' => 'https://fr.wikipedia.org/wiki/K', 'extract' => 'Carburant.']]); "
        code += "echo json_encode([str_contains($s, 'AFFIRMATION'), str_contains($s, DEBATE_RULES), "
        code += "str_contains($s, '[1] « Kérosène » : Carburant.'), str_contains($p, 'Answer exclusively in English.'), "
        code += "str_contains($p, '« Argument A »'), str_contains($p, 'Faut-il taxer')]); "
        code += "foreach ([['', 0, 'fr', ''], ['Sujet', 8, 'fr', ''], ['Sujet', 0, 'de', ''], ['Sujet', 4, 'fr', '']] as $bad) { "
        code += "try { debaite_debate_messages(...$bad); echo ':accepted'; } catch (InvalidArgumentException) { echo ':refused'; } }"
        self.assertEqual(self.gen(code).stdout,
                         '[true,true,true,true,true,true]:refused:refused:refused:refused')

    def test_wikipedia_answer_gives_ordered_sources(self):
        answer = {'query': {'pages': [
            {'index': 2, 'title': 'B', 'fullurl': 'https://fr.wikipedia.org/wiki/B', 'extract': ' Deux\n lignes '},
            {'index': 1, 'title': 'A', 'fullurl': 'https://fr.wikipedia.org/wiki/A', 'extract': 'Un.'},
            {'index': 3, 'title': 'Vide', 'fullurl': 'https://fr.wikipedia.org/wiki/V', 'extract': ''},
        ]}}
        code = f"echo json_encode(debaite_parse_wikipedia(json_decode({json.dumps(json.dumps(answer))}, true)));"
        sources = json.loads(self.gen(code).stdout)
        self.assertEqual([(s['title'], s['extract']) for s in sources], [('A', 'Un.'), ('B', 'Deux lignes')])

    def test_search_uses_meaningful_words_and_drops_unrelated_titles(self):
        code = "echo json_encode([debaite_subject_keywords('Faut-il interdire les voitures en ville ?'), "
        code += "debaite_title_matches('Voiture électrique', debaite_subject_keywords('Faut-il interdire les voitures ?')), "
        code += "debaite_title_matches('1984 (roman)', debaite_subject_keywords('Faut-il la semaine de quatre jours ?'))], "
        code += "JSON_UNESCAPED_UNICODE);"
        self.assertEqual(json.loads(self.gen(code).stdout), [['interdire', 'voitures', 'ville'], True, False])

    def test_model_list_skips_unlisted_models_and_ends_with_the_free_router(self):
        cache = self.store.parent / 'openrouter-free-models.json'
        cache.write_text(json.dumps({'at': int(time.time()), 'ids': [
            'google/gemma-4-31b-it:free', 'nvidia/nemotron-3-ultra-550b-a55b:free']}), encoding='utf-8')
        self.assertEqual(json.loads(self.gen('echo json_encode(openrouter_models());').stdout), [
            'nvidia/nemotron-3-ultra-550b-a55b:free', 'google/gemma-4-31b-it:free', 'openrouter/free'])

    def test_stream_reader_keeps_answer_text_across_chunk_boundaries(self):
        stream = ': OPENROUTER PROCESSING\n\n' + ''.join(
            'data: ' + json.dumps(event) + '\n\n' for event in [
                {'choices': [{'delta': {'content': 'Bon'}}]},
                {'choices': [{'delta': {'reasoning': 'x', 'content': ''}}]},
                {'choices': [{'delta': {'content': 'jour'}}]},
            ]) + 'data: [DONE]\n\n'
        # Cut at odd places, including inside an event, as the network does.
        chunks = [stream[i:i + 17] for i in range(0, len(stream), 17)]
        code = "$pieces = []; $r = new ChatStreamReader(function ($d) use (&$pieces) { $pieces[] = $d; }); "
        code += f"foreach (json_decode({json.dumps(json.dumps(chunks))}, true) as $c) {{ $r->feed($c); }} "
        code += f"$e = new ChatStreamReader(fn($d) => null); $e->feed({json.dumps('data: {\"error\":{\"message\":\"quota\"}}' + chr(10))}); "
        code += "echo implode('|', [$r->text, implode(',', $pieces), $r->error, $e->error]);"
        self.assertEqual(self.gen(code).stdout, 'Bonjour|Bon,jour||quota')

    def test_provider_cascade_falls_back_and_keeps_a_cut_answer(self):
        mode = "debaite_generation_mode('fast')"
        fail = "fn($m, $s, $p, $d) => throw new RuntimeException('down')"
        cut = "function ($m, $s, $p, $d) { $d('Début'); throw new RuntimeException('cut'); }"
        ok = "fn($m, $s, $p, $d) => ' Réponse '"
        empty = "fn($m, $s, $p, $d) => ''"
        code = f"$seen = ''; $on = function ($x) use (&$seen) {{ $seen .= $x; }}; "
        code += f"[$a, , , $au] = debaite_run_providers(['A' => {fail}, 'B' => {ok}], {mode}, 's', 'p'); "
        code += f"[$b, $bf] = debaite_run_providers(['A' => {cut}, 'B' => {ok}], {mode}, 's', 'p', $on); "
        code += f"[$c, , $ce] = debaite_run_providers(['A' => {empty}, 'B' => {empty}], {mode}, 's', 'p'); "
        code += f"[$d, , $de] = debaite_run_providers(['A' => {fail}], {mode}, 's', 'p'); "
        code += "echo json_encode([$a, $au, $b, count($bf), $seen, $c, $ce, $d, $de], JSON_UNESCAPED_UNICODE);"
        self.assertEqual(json.loads(self.gen(code).stdout),
                         ['Réponse', 'B', 'Début', 1, 'Début', '', True, '', False])

    def test_each_free_model_is_its_own_step_before_zai(self):
        cache = self.store.parent / 'openrouter-free-models.json'
        cache.write_text(json.dumps({'at': int(time.time()), 'ids': [
            'nvidia/nemotron-3-ultra-550b-a55b:free', 'recursive/flint-v1.0:free']}), encoding='utf-8')
        env = {**self.env, 'OPENROUTER_API_KEY': 'test-key', 'ZAI_API_KEY': 'test-key'}
        result = subprocess.run(['php', '-r', BOOT + f"require '{GENERATION}'; echo json_encode(array_keys(debaite_providers()));"],
                                env=env, capture_output=True, text=True, encoding='utf-8', check=True)
        self.assertEqual(json.loads(result.stdout), [
            'OpenRouter nvidia/nemotron-3-ultra-550b-a55b:free', 'OpenRouter recursive/flint-v1.0:free',
            'OpenRouter openrouter/free', 'Z.ai'])

    def test_claude_answer_skips_thinking_blocks(self):
        answers = [
            {'content': [{'type': 'thinking', 'thinking': '', 'signature': 'x'}, {'type': 'text', 'text': 'Bon'},
                         {'type': 'text', 'text': 'jour'}]},
            {'content': [{'type': 'text', 'text': 'Seul'}]},
            {'content': [{'type': 'thinking', 'thinking': '', 'signature': 'x'}]},
            {'content': []}, None]
        code = f"echo json_encode(array_map(anthropic_answer(...), json_decode({json.dumps(json.dumps(answers))}, true)));"
        self.assertEqual(json.loads(self.gen(code).stdout), ['Bonjour', 'Seul', '', '', ''])

    def test_reasoning_is_off_or_has_its_own_token_margin(self):
        code = "$out = []; foreach (['fast', 'think', 'expert', 'expert_think'] as $id) { $m = debaite_generation_mode($id); "
        code += "foreach ([build_anthropic_body($m, 's', 'p'), build_deepseek_body($m, 's', 'p')] as $b) { "
        code += "$out[$id][] = [$b['model'], $b['thinking']['type'], $b['max_tokens'] - $m['maxTokens'], "
        code += "$b['output_config']['effort'] ?? $b['reasoning_effort'] ?? null]; } } echo json_encode($out);"
        claude, flash, pro = 'claude-sonnet-5-5', 'deepseek-flash', 'deepseek-v4-pro'
        self.assertEqual(json.loads(self.gen(code).stdout), {
            'fast': [[claude, 'between_tools', 0, None], [flash, 'disabled', 0, None]],
            'think': [[claude, 'adaptive', 1500, 'high'], [flash, 'enabled', 1500, 'high']],
            'expert': [[claude, 'between_tools', 0, None], [pro, 'disabled', 0, None]],
            'expert_think': [[claude, 'adaptive', 1500, 'high'], [pro, 'enabled', 1500, 'high']]})

    def test_a_silent_stream_is_abandoned_after_the_first_token_timeout(self):
        # A local server that accepts the request and never answers: the call must give up, not wait 60 s.
        code = "$server = stream_socket_server('tcp://127.0.0.1:0'); $port = parse_url('tcp://' . stream_socket_get_name($server, false), PHP_URL_PORT); "
        code += "$t = microtime(true); try { chat_completion_text('Test', \"http://127.0.0.1:$port/\", 'k', [], [], fn($d) => null); echo 'answered'; } "
        code += "catch (RuntimeException $e) { echo $e->getMessage() . ' after ' . round(microtime(true) - $t); }"
        self.assertEqual(self.gen(code).stdout, f'Test: no answer within 12 s after 12')


if __name__ == '__main__':
    for source in sorted((ROOT / 'api').rglob('*.php')):
        subprocess.run(['php', '-l', str(source)], check=True)
    unittest.main()
