# Changelog

## 2026-12-22 — Code de la version en ligne

- Le dépôt reprend le code actuel de https://julienpiron.fr/debaite/ : consignes des huit interventions rédigées par
  le serveur, sources Wikipédia, réponses diffusées au fil de l'eau, modèles gratuits d'OpenRouter avec relais vers les
  autres fournisseurs configurés, étape d'essai rendue en cas d'échec.
- Paiement et crédits retirés (`api/checkout.php`, `api/stripe-webhook.php`) : Debaite est une démonstration gratuite et
  non commerciale.
- Page anglaise `index.en.html`, images adaptées à la taille de l'écran, polices incluses (plus d'appel à Google Fonts).
- Tests du quota, de l'accès et de la génération (`tests/test_debaite.py`), lancés par `test.ps1` et par la CI.

## 2026-11-27 — CI : retrait de TruffleHog

- Étape TruffleHog retirée du workflow `Security` : Gitleaks (CI et barrière pre-push locale) et la détection de
  secrets de GitHub couvrent déjà les secrets.

## 2026-10-31 — Retour de Scorecard et CodeQL

- Le soir même, OpenSSF Scorecard (workflow et badge du README) et l'analyse CodeQL de GitHub (configuration par défaut) sont rétablis et restent actifs.

## 2026-10-31 — Retrait de Scorecard et CodeQL

- OpenSSF Scorecard (workflow et badge du README) et l'analyse CodeQL de GitHub retirés. Restent les contrôles de la CI et Dependabot.

## 2026-10-28 — Politique de sécurité

- `SECURITY.md` : signalement privé par GitHub, délais de réponse et de correction, publication en avis de sécurité.

## 2026-10-20 — Chaîne d'approvisionnement GitHub

- Actions GitHub épinglées par empreinte (SHA + version en commentaire), checkout sans identifiants persistés ;
  zizmor sans trouvaille moyenne ni haute.
- Dependabot rétabli avec un délai de 7 jours (cooldown) et un regroupement des mises à jour : GitHub Actions.
- Workflow OpenSSF Scorecard et badge dans le README.
- `test.ps1` : contrôle local hors ligne (syntaxe JavaScript et PHP, comme la CI).

## 2026-10-14 — Automatisations GitHub allégées

- Mises à jour Dependabot automatiques retirées (`.github/dependabot.yml`) ; les alertes de faille
  GitHub restent actives.

## 2026-07-23

- Passage des mises à jour GitHub Actions de Dependabot à un rythme mensuel,
  regroupées dans une seule PR au maximum.

## 2026-06-19 - Publication-ready source

- Resynchronisation du miroir public avec la version live : crédits, paiement, modes d'intelligence, reflet automatique, effet souris et corrections d'état sans secrets embarqués.
- Ajout d'une CI GitHub Actions pour verifier la syntaxe JavaScript et PHP a chaque push.
- Ajout d'une politique de securite, de Dependabot et d'un scan GitHub Actions Gitleaks/TruffleHog hebdomadaire.
- Resynchronisation du depot autonome avec la version vivante de `julienpiron.fr/debaite`.
- Ajout du flux Google OAuth, de la session serveur et de la logique d'essai unique.
- Retrait des anciens scripts locaux de deploiement OVH/SFTP et des assets obsoletes.
- Ajout d'une licence source available avec permission ecrite obligatoire.
- Remplacement de la licence maison par la licence connue PolyForm Strict 1.0.0.
- Remplacement par GNU AGPLv3 pour utiliser une licence reconnue par GitHub et moins permissive que MIT.
- Mise a jour du README pour documenter les variables serveur sans exposer de secret.

## 2026-06-19

- Migration de la source canonique vers le dossier `debaite/` du repo `julienpiron.fr`.
- Remplacement du relais Gemini par DeepSeek (`deepseek-v4-flash` par défaut).
- Ajout du backend PHP de production `api/generate.php`.
- Ajout d'une protection Apache Basic Auth pour l'utilisateur `admin`.
- Utilisation d'un mot de passe admin dédié à Debaite dans NexusSecure.
- Ajout du déploiement SFTP OVH vers le dossier `www/debaite` avec secrets générés hors Git.
- Retrait des clés Gemini du code navigateur.
- Ajout d'un relais serveur local `/api/generate` basé sur `DEEPSEEK_API_KEY`.
- Sécurisation de l'affichage des réponses IA contre l'injection HTML.
- Correction du débordement horizontal sur mobile.
- Remplacement du fond PNG ignoré par une version WebP suivie par Git.
- Correction du libellé du modèle affiché dans l'interface.
- Mise à jour de la documentation de lancement et de déploiement.
