<div align="center">

# Debaite

**Explore any topic through debate.**

A cinematic AI debate arena: one prompt, two opposing voices, one structured contradiction engine.

[![Live demo](https://img.shields.io/badge/live%20demo-julienpiron.fr%2Fdebaite-53fff4?style=flat-square)](https://julienpiron.fr/debaite/)
[![CI](https://img.shields.io/github/actions/workflow/status/pironjulien/debaite/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/pironjulien/debaite/actions/workflows/ci.yml)
[![OpenSSF Scorecard](https://api.securityscorecards.dev/projects/github.com/pironjulien/debaite/badge)](https://scorecard.dev/viewer/?uri=github.com/pironjulien/debaite)
[![PHP 8.1+](https://img.shields.io/badge/PHP-8.1%2B-777BB4?style=flat-square&logo=php&logoColor=white)](#-run-it-locally)
[![License](https://img.shields.io/github/license/pironjulien/debaite?style=flat-square)](LICENSE)

**[🌐 Try it live](https://julienpiron.fr/debaite/)** · **[🚀 Run it locally](#-run-it-locally)** · **[📝 Changelog](CHANGELOG.md)**

</div>

<div align="center">
<a href="https://julienpiron.fr/debaite/"><img src="docs/assets/debaite-arena.webp" width="820" alt="Debaite arena: two AI speakers face each other, the thesis on the left and the counter-argument on the right"></a>
<br><sub>The arena · <a href="https://julienpiron.fr/debaite/">try it on julienpiron.fr</a></sub>
</div>

## ✨ Why Debaite

Pick a topic, follow two AI speakers as they confront arguments and counter-arguments, then print the synthesis. Built
to help students write stronger essays by seeing the best case for both sides.

<table>
<tr>
<td width="33%">⚔️ <b>Two opposing voices</b><br>Two AI speakers argue a topic from opposite positions, thesis against counter-argument.</td>
<td width="33%">🎚️ <b>Four depth levels</b><br>Fast for the free trial; Think, Expert and Expert + Think for the accounts you grant.</td>
<td width="33%">🖨️ <b>Sourced and printable</b><br>Speakers receive Wikipedia extracts on the topic when some are found, and are told never to invent a figure or a source; the debate prints with its sources.</td>
</tr>
<tr>
<td width="33%">🎓 <b>Made for essays</b><br>See the best case for both sides before you write.</td>
<td width="33%">🪶 <b>Lightweight stack</b><br>A static frontend and a small PHP API relay, served by Apache.</td>
<td width="33%">🔓 <b>Open source</b><br>AGPL-3.0, with no secret or credential in the repository.</td>
</tr>
</table>

## 🚀 Run it locally

```bash
php -S localhost:8000
```

Then open http://localhost:8000. This shows the interface only: PHP's built-in server ignores `.htaccess`, which maps
the API routes. Debates need Apache with `mod_rewrite`, PHP 8.1 or later with the `curl` and `mbstring` extensions, the
project served under `/debaite/`, and the runtime values below in a local `.env` file (never committed).

Sign-in is required to debate: in your Google OAuth client, register `<your origin>/debaite/api/google/callback`. The
callback is HTTPS by default; on a plain HTTP `localhost`, also set `DEBAITE_LOCAL=1` and
`DEBAITE_GOOGLE_REDIRECT_URI=http://localhost/debaite/api/google/callback`. After sign-in the visitor returns to
`index.html`, the French page: the live site adds its own language selection, which is not part of this repository.

<details>
<summary><b>Runtime configuration</b></summary>

Configure these values on the server or in a local `.env` file that is never committed.

Required: a random secret, a Google OAuth client, and at least one AI provider key. Without `DEBAITE_APP_SECRET`, the
API refuses to run, except on your own machine: with `DEBAITE_LOCAL=1` it answers requests from the loopback address
without a secret, and its session cookie works over plain HTTP. Never set `DEBAITE_LOCAL` on a server.

```env
DEBAITE_APP_SECRET=
DEBAITE_GOOGLE_CLIENT_ID=
DEBAITE_GOOGLE_CLIENT_SECRET=
OPENROUTER_API_KEY=
```

Other providers, used only when their key is set, in this order: Anthropic, OpenRouter, Z.ai, DeepSeek.

```env
ANTHROPIC_API_KEY=
ZAI_API_KEY=
DEEPSEEK_API_KEY=
```

Optional access, limits and models:

```env
DEBAITE_GOOGLE_ALLOWED_EMAILS=
DEBAITE_GOOGLE_REDIRECT_URI=
DEBAITE_CONTACT_URL=
DEBAITE_USAGE_STORE=
DEBAITE_TRIAL_DEBATE_LIMIT=1
DEBAITE_TRIAL_STEP_LIMIT=8
DEBAITE_PUBLIC_IP_DAILY_STEP_LIMIT=40
DEBAITE_FAST_MAX_TOKENS=420
DEBAITE_THINK_MAX_TOKENS=520
DEBAITE_EXPERT_MAX_TOKENS=520
DEBAITE_EXPERT_THINK_MAX_TOKENS=620
OPENROUTER_MODELS=
ZAI_MODEL=
```

</details>

## ⚙️ How it works

```mermaid
flowchart LR
  U["Browser<br/>index.html · style.css · script.js"] --> G["PHP API<br/>api/generate.php"]
  G --> W["Wikipedia<br/>sources on the topic"]
  G --> M["Free models on OpenRouter<br/>then the other configured providers"]
  U --> O["Google sign-in<br/>api/google-*.php"]
```

The page only sends the topic, the step and the language: the server writes the instructions of the eight speeches,
adds Wikipedia extracts, streams the answer, and moves on to the next model when one fails, hits its token limit
before the end of the speech, or sends neither text nor reasoning for 12 seconds. A failed step is given back to the
trial.

What is included:

- Interface: `index.html` (French), `index.en.html` (English), `style.css`, `script.js`, `fonts/` (SIL Open Font License)
- Generation: `api/generate.php`, `api/lib/generation.php` (speeches, sources, providers, streaming)
- Google OAuth access flow: `api/google-start.php`, `api/google-callback.php`, `api/session.php`, `api/logout.php`
- Access and trial logic: `api/lib/access.php`
- Tests without any AI call: `tests/test_debaite.py`, run with the syntax checks by `test.ps1` (Node, PHP and Python)

Debaite is a free, non-commercial demo: there is no payment or credit system. The live site uses this code; its
documentation, privacy and terms pages stay on [julienpiron.fr](https://julienpiron.fr/en/debaite/docs.html).

## 🌍 Deployment notes

The app is designed for Apache + PHP and is currently served under `/debaite/`.

> [!IMPORTANT]
> The `.htaccess` file blocks runtime/private files and applies a strict Content Security Policy. If you deploy under
> another path, review `api/lib/access.php` and the OAuth redirect URI accordingly.

## 🔒 Privacy & security

No API key, OAuth secret, password, deployment credential, runtime database, or local environment file is
included. Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

---

<div align="center">

### More from Julien Piron

**[NexusSystem](https://github.com/pironjulien/NexusSystem)** · [julienpiron.fr](https://julienpiron.fr/) · [GitHub](https://github.com/pironjulien)

<sub>Built in France 🇫🇷 by <a href="https://github.com/pironjulien">Julien Piron</a></sub>

</div>

License: [GNU Affero General Public License v3.0](LICENSE). This is a strong copyleft license: if you modify Debaite and
run it as a network service, you must make the corresponding source code available under the same license.
