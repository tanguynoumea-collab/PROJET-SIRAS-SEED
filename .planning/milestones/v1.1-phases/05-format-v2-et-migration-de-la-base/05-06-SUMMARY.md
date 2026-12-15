---
phase: 05-format-v2-et-migration-de-la-base
plan: 06
subsystem: migration
tags: [excel-com, powershell, fixture, contrat-structure, parite]
requires: [05-01, 05-02, 05-03]
provides:
  - construire-v2.ps1 (constructeur COM piloté par le plan JSON), localisation.ps1
  - plan-synthetique.ts, tests/fixtures/v2/{plan-mini-v2.json,mini-v2.xlsx}
  - tests contrat-v2, parite-fixture, ecriture-fixture
affects: [05-05, 05-07, 05-08, phase-6]
key-files:
  created:
    - scripts/migration/localisation.ps1
    - scripts/migration/construire-v2.ps1
    - scripts/migration/plan-synthetique.ts
    - tests/fixtures/v2/plan-mini-v2.json
    - tests/fixtures/v2/mini-v2.xlsx
    - tests/migration/contrat-v2.test.ts
    - tests/migration/parite-fixture.test.ts
    - tests/migration/ecriture-fixture.test.ts
decisions:
  - "Colonne calculée de format texte (Statut) : aucun format posé (General). Le format @ fait stocker la formule comme du texte."
  - "Noms de liste : plage dynamique INDEX/COUNTA via cellule jetable et RefersToLocal (spike 05-01) ; Assert-NomNeutre accepte cette forme en plus de =TabX[Col] et =\"valeur\""
metrics:
  completed: 2026-12-08
---

# Phase 5 Plan 06 : constructeur COM, fixture v2, contrat et parité

Le constructeur PowerShell bâtit seul le classeur v2 depuis `plan.spec` et `plan.tables` (aucun nom de feuille, de colonne ni formule en dur). La fixture synthétique écrite par Excel passe le contrat de structure, la parité TS / cache Excel à zéro écart, et l'écriture JSZip dans une cellule vide stylée.

## Commits
- 545e6a6 : constructeur COM et module de localisation
- 6ce315d : plan synthétique et contrat de structure v2
- ecff826 : fixture v2 écrite par Excel (1,1 Mo)
- 37b2c2b : parité TS / Excel et écriture sur la fixture

## Tests
`npx vitest run tests/migration/` : 4 fichiers, 32 tests verts (contrat 25, parité 4, écriture 1, gitignore 2), sans Excel. typecheck, eslint et prettier verts sur les fichiers touchés. Parité : 29 lots, zéro écart sur restant, statut, derniers comptage et germination, graines disponibles ; 26 lots égaux à `attendu` de la table de vérité ; 4 971 lignes préformatées vides sans valeur calculée.

## Durées COM (fixture, ms)
feuilles 1 712 ; passe 1 (tableaux, 5 000 / 10 000 / 5 000 lignes préformatées) 1 496 ; formules 385 ; noms 472 ; validations 113 ; mises en forme 105 ; instructions 97 ; calcul 96 ; enregistrement 564. Total environ 6 s. Instance Excel propre, aucune instance préexistante (journal : `pidExcelAvant` vide), aucun processus tué.

## Deviations from Plan

**1. [Rule 1 - Bug] Statut stocké comme texte au lieu de formule**
- **Trouvé pendant :** test de contrat (Statut non calculée). La colonne Statut, de format `texte`, recevait `@` avant la formule : Excel écrivait la formule en texte constant.
- **Fix :** une colonne `calculee` de format `texte` ne reçoit pas de format (General). Essayer `NumberFormat = 'General'` lève une erreur COM sur ce poste, d'où l'absence de pose. Fixture régénérée.
- **Fichier :** `scripts/migration/construire-v2.ps1`. **Commit :** 6ce315d.

**2. [Rule 3 - Adaptation] `Assert-NomNeutre` accepte la plage dynamique INDEX/COUNTA**
- Le spike 05-01 impose cette forme pour les noms de liste ; la garde du plan (`=TabX[Col]` ou `="..."`) les aurait refusés. Les chaînes envoyées à `Names.Add` restent neutres (formule anglaise, relue par FormulaLocal).

**3. Écart mineur :** bloc de saisie injecté en un seul `Value2` seulement si les colonnes de saisie sont en tête (sinon erreur explicite) ; la feuille jetable de conversion des noms est créée puis supprimée. Le plan ne parlait pas de feuille jetable.

## Known Stubs
Aucun. Données 100 % fictives (listes comprises).

## Self-Check: PASSED
Fichiers présents (constructeur, localisation, plan synthétique, fixture, plan, trois tests) ; commits 545e6a6, 6ce315d, ecff826, 37b2c2b présents ; `git ls-files tests/fixtures/v2` liste la fixture et le plan.
