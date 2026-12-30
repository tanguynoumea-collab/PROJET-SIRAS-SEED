---
phase: 08-calculs-tableau-de-bord-et-alertes
plan: 03
subsystem: domaine
tags: [signature, compatibilite, secours, versions, vitest]

requires:
  - phase: 08-01
    provides: "export v0.2.0 figé, EMPREINTE_V020, compat-v020.mjs verifier"
  - phase: 08-02
    provides: "ClasseurV2.attributsEspeces, compterEspecesRenseignees, avecEspeces"
provides:
  - "SIRAS_EMPREINTE_ESPECES et empreinteEspeces ; resume.especesRenseignees"
  - "compterEspeces et phrasePerteEspeces"
  - "Secours et « Revenir à cette version » annoncent la perte d'espèces renseignées"
affects: [exports, secours, fiche espèce (écriture des attributs, phase 9)]

tech-stack:
  added: []
  patterns: ["empreinte complémentaire : absente acceptée, présente et fausse refusée"]

key-files:
  created: []
  modified:
    - src/domaine/base/signature.ts
    - src/domaine/base/signature.test.ts
    - src/ui/base/formaterVersion.ts
    - src/ui/base/formaterVersion.test.ts
    - src/ui/reglages/Secours.tsx
    - src/ui/reglages/Secours.test.tsx
    - src/ui/reglages/VersionsBase.tsx
    - src/ui/reglages/VersionsBase.test.tsx

key-decisions:
  - "Les attributs des espèces sont signés à part ; SIRAS_EMPREINTE et le format de signature '2' ne changent pas"

requirements-completed: [CALC-01]

completed: 2026-12-30
---

# Phase 8 Plan 03 : empreinte des espèces et annonce des pertes, résumé

**Les attributs d'espèce sont signés par une seconde empreinte sans toucher à celle de la v0.2.0, et les deux écrans de restauration disent combien d'espèces renseignées seraient perdues.**

## Commits

1. **Tâche 1** : `d524785` (test, en échec), `ddfe8ea` (feat)
2. **Tâche 2** : `85b02dd` (test, en échec), `897a09e` (feat)

## Preuve inverse

Export signé par le code courant, attributs remplis (données fictives, script jetable et fichier hors dépôt), contrôlé par le code du tag avec `node scripts/fixtures/compat-v020.mjs verifier`, code 0 :

`v0.2.0 : export accepté`

Aucun worktree temporaire restant (`git worktree list`).

## Vérifications

- `npx vitest run src/domaine/base src/ui/reglages src/ui/base src/base` : 21 fichiers, 359 tests réussis.
- Tâche 1, `npx vitest run src/domaine/base src/base/depot.demarrer.test.ts src/ui/export` : 5 fichiers, 62 tests réussis.
- `npm run typecheck` : sans erreur.
- `npm run lint` : 0 erreur, 34 avertissements de complexité (aucun dans les fichiers de ce plan), Prettier et tokens conformes.
- `signature.v020.test.ts` : inchangé (`git diff --stat` vide) et vert.
- `serialiserContenuV2` : aucune ligne modifiée.
- `grep -c SIRAS_EMPREINTE_ESPECES src/domaine/base/signature.ts` : 3.
- `it(` : 20 dans `Secours.test.tsx`, 13 dans `VersionsBase.test.tsx` (deux ajoutés par fichier), aucun `it.skip`.

## Changement de libellé voulu (D-05)

Les textes attendus des tests de Secours et des versions portent désormais le nombre d'espèces renseignées (« …, 2 mouvements, 0 espèce renseignée. »). Les classeurs et résumés simulés ont reçu `attributsEspeces: []` et `especesRenseignees: 0`. Aucun test supprimé.

## Écarts au plan

**1. [Règle 1] Complexité de `Secours`**
- **Trouvé en :** tâche 2.
- **Problème :** l'ajout portait la fonction à 25 pour un seuil de 20.
- **Correction :** la comparaison avec la base passe dans `comparerALaBase(etat, etape)`, hors du composant.
- **Commit :** `897a09e`.

**2.** Les commits sont signés `Claude Sonnet 5.6`, le modèle qui les a écrits, et non `Claude Opus 5.6` comme le dit le plan.

## Stubs connus

Aucun.

## Points à surveiller

- Une écriture future dans TabEspeces (phase 9) n'a rien à faire de plus : `signerClasseur` signe les attributs lus au moment de l'export.
- `empreinteEspeces` est à son tour un contrat : changer l'ordre des clés ou la forme d'un attribut ferait refuser les exports déjà signés par cette version. Aucune fixture ne la fige encore ; à figer à la publication de la v0.3.0.
- Un export dont la propriété des espèces est retirée est accepté (D-03) : c'est voulu, la signature écarte l'accident, pas un attaquant.

## Self-Check: PASSED

Fichiers modifiés présents ; commits `d524785`, `ddfe8ea`, `85b02dd`, `897a09e` trouvés dans l'historique.
