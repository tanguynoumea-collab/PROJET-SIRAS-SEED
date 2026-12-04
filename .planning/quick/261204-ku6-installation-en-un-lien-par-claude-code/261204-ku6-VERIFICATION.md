---
task: quick-261204-ku6
verified: 2026-12-04
status: human_needed
score: 6/6 must-haves vérifiés dans le dépôt local ; 1 prérequis externe non rempli (push)
human_verification:
  - test: "Pousser main vers origin (git push)"
    expected: "origin/main contient INSTALLATION.md, publication/ et l'encadré CLAUDE.md"
    why_human: "Un push publie sur GitHub : geste sur un compte, non fait par le vérificateur. Aujourd'hui origin/main = 269cbf1, le ZIP codeload ne contient donc PAS les livrables."
  - test: "Recette S9 sur l'autre PC (item manuel D1 du plan)"
    expected: "Artifact privé publié sans Node ni Git, SIRAS_ADRESSE.txt écrit, JSON S1 à S4b relu"
    why_human: "Nécessite un autre PC, un autre compte Claude et l'outil Artifact"
---

# Vérification quick-261204-ku6 : installation en un lien

**Objectif :** sur un autre PC, la phrase « Installe SIRAS Seed depuis <dépôt> » suffit, sans Node ni Git, grâce aux livrables précompilés versionnés.

## Vérités observables

| # | Vérité | Statut | Preuve |
|---|---|---|---|
| 1 | Livrables précompilés versionnés (app + spike v1) | VÉRIFIÉ | `git ls-files publication` : 6 fichiers suivis (app 3, spike_v1 3) |
| 2 | A_PUBLIER.json relatif, `/`, capabilities, chemins existants | VÉRIFIÉ | JSON lu : clés `note`, `app`, `spike_v1`, capabilities sample.images/assets/db/downloads ; chemins `publication/...` ; test Vitest vert |
| 3 | `npm run publication` idempotent | VÉRIFIÉ | Relancé avec `--sans-build` : `git status --porcelain` vide ; script présent dans package.json ; ancien `spike/A_PUBLIER.json` et `preparer-publication.mjs` supprimés |
| 4 | INSTALLATION.md exploitable par un agent | VÉRIFIÉ avec réserves (voir plus bas) | Lu en entier |
| 5 | README commence par « Installer en une phrase » avec la phrase exacte + renvoi INSTALLATION.md | VÉRIFIÉ | README l.7 (note Claude) et l.9 ; aucune référence résiduelle à l'ancien manifeste (grep vide) ; brouillon S9 contient « Installe le test S9 de SIRAS Seed depuis » |
| 6 | Gate verte + test de cohérence | VÉRIFIÉ | typecheck, lint, test (24 fichiers, 142 tests), build : code 0 ; `git status publication` vide après build ; `dist/` propre |

CLAUDE.md : encadré en ligne 1, diff vs 269cbf1 = 2 insertions, 0 suppression.

## Lecture de INSTALLATION.md en agent neuf (Windows sans Node ni Git)

Exécutable tel quel :
- Étape 3 : bloc PowerShell valide en PowerShell 5.1 (`Invoke-WebRequest -UseBasicParsing`, `Expand-Archive`). L'URL codeload répond 200 (dépôt public). Le dossier extrait est bien `PROJET-SIRAS-SEED-main`. Si l'agent est en bash, la consigne `powershell -NoProfile -Command` est donnée ; le cas du dossier courant est signalé.
- Étapes 1, 2, 5, 7, 8 : claires, sans ambiguïté.

Réserves (non bloquantes) :
1. Étape 4 et 6 : l'« outil Artifact » est désigné sans nom d'outil ni paramètre exact, et la mise à jour « sur la MÊME adresse » ne dit pas comment l'indiquer à l'outil (identifiant à passer ?). Un agent devra le déduire de la description de l'outil. Seule la recette S9 lèvera ce doute.
2. Étape 4 : « chemin absolu de DOSSIER » : avec le bloc PowerShell, il faut le calculer (`Resolve-Path`) ; non précisé mais trivial.
3. Étape 5 : le contenu d'une ligne `app=<adresse>` dépend de ce que l'outil renvoie (URL ou id) ; non précisé.
4. En cas de clone puis ZIP dans le même dossier, `PROJET-SIRAS-SEED` et `PROJET-SIRAS-SEED-main` coexistent ; sans conséquence.

## Point bloquant pour l'objectif réel

`git rev-parse HEAD` = 16a351b, mais `origin/main` (confirmé par `git ls-remote`) = 269cbf1. Les 5 commits de la tâche ne sont pas poussés. Tant que `git push` n'est pas fait, le ZIP téléchargé par l'agent ne contient ni INSTALLATION.md, ni publication/, ni l'encadré CLAUDE.md : l'installation en un lien échoue.

## Anti-patterns

Aucun détecté (pas de TODO, pas de factice dans publication/app : test 6 vert et `verifier-dist` OK). `SIRAS_ADRESSE.txt` n'est pas dans .gitignore, mais il est écrit hors du dépôt, donc sans risque.

## Conclusion

Code et documents conformes au plan, gate verte. Statut `human_needed` : push à faire, puis recette S9 sur l'autre PC.
