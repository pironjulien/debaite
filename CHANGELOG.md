# Changelog

## 2026-12-29 — Claude answers, DeepSeek model name, required secret

- Anthropic: the answer is read from the text blocks of the response, no longer from its first block, which can be a
  thinking block. Up-front thinking is turned off in the modes without reasoning.
- In the reasoning modes, `max_tokens` leaves more room for the reasoning.
- A speech cut by the token limit or by the time limit counts as a failure: the next provider writes it again, and the
  page drops the cut text. The reasoning modes have 90 seconds per provider instead of 60, and no provider starts too
  late to finish.
- Reasoning received from a model counts as activity: only a model that sends nothing for 12 seconds is abandoned.
- DeepSeek: `deepseek-flash` replaces the retired name `deepseek-v4-flash`.
- Outside local development, the API refuses to run without `DEBAITE_APP_SECRET` (HTTP 503) instead of falling back to
  the DeepSeek key or a public constant. Local development is now declared with `DEBAITE_LOCAL=1` and limited to the
  loopback address; the `Host` header no longer grants it.

## 2026-12-22 — Code of the live version

- The repository takes the current code of https://julienpiron.fr/debaite/: instructions for the eight speeches written
  by the server, Wikipedia sources, answers streamed as they are written, free OpenRouter models with fallback to the
  other configured providers, trial step given back on failure.
- Payment and credits removed (`api/checkout.php`, `api/stripe-webhook.php`): Debaite is a free, non-commercial
  demonstration.
- English page `index.en.html`, images adapted to the screen size, bundled fonts (no more calls to Google Fonts).
- Tests of the quota, access and generation (`tests/test_debaite.py`), run by `test.ps1` and by the CI.

## 2026-11-27 — CI: TruffleHog removed

- TruffleHog step removed from the `Security` workflow: Gitleaks (CI and local pre-push gate) and GitHub's secret
  detection already cover secrets.

## 2026-10-31 — Scorecard and CodeQL restored

- That same evening, OpenSSF Scorecard (workflow and README badge) and GitHub's CodeQL analysis (default setup) are restored and remain active.

## 2026-10-31 — Scorecard and CodeQL removed

- OpenSSF Scorecard (workflow and README badge) and GitHub's CodeQL analysis removed. The CI checks and Dependabot remain.

## 2026-10-28 — Security policy

- `SECURITY.md`: private reporting through GitHub, response and fix times, publication as security advisories.

## 2026-10-20 — GitHub supply chain

- GitHub Actions pinned by hash (SHA + version in a comment), checkout without persisted credentials;
  no medium or high zizmor finding.
- Dependabot restored with a 7-day cooldown and grouped updates: GitHub Actions.
- OpenSSF Scorecard workflow and badge in the README.
- `test.ps1`: offline local check (JavaScript and PHP syntax, like the CI).

## 2026-10-14 — Lighter GitHub automation

- Automatic Dependabot updates removed (`.github/dependabot.yml`); GitHub vulnerability alerts
  remain active.

## 2026-07-23

- Dependabot updates of GitHub Actions moved to a monthly schedule,
  grouped in a single PR at most.

## 2026-06-19 - Publication-ready source

- Public mirror resynchronised with the live version: credits, payment, intelligence modes, automatic reflection, mouse effect and state fixes, with no embedded secrets.
- Added a GitHub Actions CI to check JavaScript and PHP syntax on every push.
- Added a security policy, Dependabot and a weekly Gitleaks/TruffleHog GitHub Actions scan.
- Standalone repository resynchronised with the live version of `julienpiron.fr/debaite`.
- Added the Google OAuth flow, the server session and the single-trial logic.
- Removed the old local OVH/SFTP deployment scripts and obsolete assets.
- Added a source-available licence with mandatory written permission.
- Replaced the in-house licence with the well-known PolyForm Strict 1.0.0 licence.
- Replaced it with GNU AGPLv3 to use a licence recognised by GitHub and less permissive than MIT.
- Updated the README to document the server variables without exposing any secret.

## 2026-06-19

- Canonical source moved to the `debaite/` folder of the `julienpiron.fr` repository.
- Gemini relay replaced with DeepSeek (`deepseek-v4-flash` by default).
- Added the production PHP backend `api/generate.php`.
- Added Apache Basic Auth protection for the `admin` user.
- Use of an admin password dedicated to Debaite in NexusSecure.
- Added OVH SFTP deployment to the `www/debaite` folder, with secrets generated outside Git.
- Gemini keys removed from the browser code.
- Added a local server relay `/api/generate` based on `DEEPSEEK_API_KEY`.
- Display of AI answers secured against HTML injection.
- Fixed the horizontal overflow on mobile.
- Ignored PNG background replaced with a WebP version tracked by Git.
- Fixed the model label shown in the interface.
- Updated the launch and deployment documentation.
