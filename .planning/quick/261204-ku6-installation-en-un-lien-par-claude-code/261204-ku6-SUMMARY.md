# Quick 261204-ku6 : installation en un lien par Claude Code, résumé

**Livrables précompilés versionnés dans `publication/` (app et spike v1), régénérés par `npm run publication`, et procédure `INSTALLATION.md` pour un agent qui installe depuis une phrase collée.**

## Commits

- ddf09a5 test : gate du bundle publication versionné (RED)
- 1b60df9 feat : `npm run publication` et livrables précompilés versionnés
- 3e8673b docs : INSTALLATION.md et encadré CLAUDE.md
- efa6010 docs : README « Installer en une phrase », brouillon S9 aligné, correction de typage du test

## Fichiers

- Créés : `scripts/publication.mjs` (ex `scripts/spike/preparer-publication.mjs`), `tests/publication.test.ts`, `INSTALLATION.md`, `publication/` (A_PUBLIER.json, app/ : index.html, assets/index-CdhNLDYL.css, assets/index-DZDZVXAE.js ; spike_v1/ : index.html, assets/index-CSL_4jrN.js, assets/seed-factice-DHsTPn7t.js).
- Modifiés : `package.json`, `.prettierignore`, `eslint.config.js`, `.gitattributes` (ligne `publication/** -text` ajoutée), `CLAUDE.md` (encadré, +2 lignes), `README.md`, `docs/PUBLICATION_BROUILLON.md`.
- Supprimé : `spike/A_PUBLIER.json`.

## Gate

typecheck, lint, test (24 fichiers, 142 tests), build : verts. Deux passages de `npm run publication` : aucun diff.

## Écarts

- [Rule 3] Le premier `git add` a échoué sur un chemin déjà renommé : le commit feat est parti sans `publication/` ; corrigé par `git commit --amend` avant tout autre commit (hash final 1b60df9).
- [Rule 1] Erreur TS18048 dans le test (`r[1]` possiblement undefined) : corrigée (`?? ''`), commitée avec la tâche 3.
- Corrections du plan checker appliquées : `.gitattributes` complété sans écrasement, prettier avant commit, regex tolérante à l'ordre des attributs, INSTALLATION.md complété (bash via `powershell -NoProfile -Command`, emplacement courant de `Expand-Archive`).

## Points restants

Recette humaine D1 (S9 sur l'autre PC) non faite. Aucun push.

## Self-Check: PASSED
