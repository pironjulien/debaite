<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/access.php';
require_once __DIR__ . '/lib/generation.php';

const MAX_REQUEST_BYTES = 65536;
// Shown to visitors; the provider's own message goes to the server log only.
const UPSTREAM_ERROR_MESSAGE = 'Le service IA est momentanément indisponible. Réessayez dans un instant.';

debaite_bootstrap();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    debaite_send_json(405, ['error' => 'Méthode non autorisée.']);
}

$contentLength = (int)($_SERVER['CONTENT_LENGTH'] ?? 0);
if ($contentLength <= 0 || $contentLength > MAX_REQUEST_BYTES) {
    debaite_send_json(400, ['error' => 'Requête vide ou trop volumineuse.']);
}

$payload = json_decode((string)file_get_contents('php://input'), true);
if (!is_array($payload)) {
    debaite_send_json(400, ['error' => 'JSON invalide.']);
}

// The page only names the subject, the step and the language: the speeches are written here.
$subject = (string)($payload['subject'] ?? '');
$step = is_int($payload['step'] ?? null) ? $payload['step'] : -1;
$lang = (string)($payload['lang'] ?? 'fr');
$opponent = (string)($payload['opponent'] ?? '');
$debateId = trim((string)($payload['debateId'] ?? ''));
$mode = debaite_generation_mode(trim((string)($payload['mode'] ?? 'fast')));
$stream = ($payload['stream'] ?? false) === true;

try {
    debaite_debate_messages($subject, $step, $lang, $opponent);
} catch (InvalidArgumentException $error) {
    debaite_send_json(400, ['error' => 'Requête de débat invalide.', 'detail' => $error->getMessage()]);
}

$providers = debaite_providers();
if ($providers === []) {
    debaite_send_json(503, ['error' => 'Configuration IA absente.', 'access' => debaite_access_status()]);
}

$reservation = null;
try {
    $access = debaite_require_generation_access($debateId, $mode['id'], $reservation);
} catch (DebaiteAccessException $error) {
    debaite_send_json(403, [
        'error' => $error->getMessage(),
        'code' => $error->reason,
        'access' => debaite_access_status(),
    ]);
} catch (RuntimeException $error) {
    debaite_send_json(503, [
        'error' => $error->getMessage(),
        'access' => debaite_access_status(),
    ]);
}

$sources = debaite_debate_sources($subject, $lang);
[$systemInstruction, $prompt] = debaite_debate_messages($subject, $step, $lang, $opponent, $sources);

// Streaming: the answer is sent piece by piece as server-sent events, then a final event with the result.
if ($stream) {
    debaite_start_stream();
}
$onDelta = $stream ? static fn(string $delta) => debaite_stream_event(['delta' => $delta]) : null;
// The page then drops the text of the failed provider. Sent at once: it also keeps the proxies from seeing an idle
// connection while several providers are tried in turn.
$onRestart = $stream ? static fn() => debaite_stream_event(['restart' => true], true) : null;
[$text, $failures, $emptyReply, $provider] = debaite_run_providers($providers, $mode, $systemInstruction, $prompt, $onDelta, $onRestart);
if ($failures !== []) {
    error_log('Debaite generate: ' . implode(' | ', $failures));
}

if ($text === '' && !$emptyReply) {
    // Every provider failed: give back the trial step, show a generic message.
    debaite_refund_generation($reservation);
    $result = [502, [
        'error' => UPSTREAM_ERROR_MESSAGE,
        'code' => 'upstream_error',
        'access' => debaite_access_status(),
    ]];
} else {
    // An empty answer is refunded like any failed step and carries a code, not a sentence.
    $result = debaite_generation_response($text, $reservation, $access);
    if ($result[0] !== 200) {
        error_log('Debaite generate: empty reply, step refunded.');
    }
}
if ($provider !== '') {
    $result[1]['provider'] = $provider;
}
// The articles behind the debate, for the page to list (title and link only).
$result[1]['sources'] = array_map(static fn(array $source): array => [
    'title' => $source['title'],
    'url' => $source['url'],
], $sources);

if ($stream) {
    debaite_stream_event(['done' => true, 'status' => $result[0]] + $result[1], true);
    exit;
}
debaite_send_json($result[0], $result[1]);
