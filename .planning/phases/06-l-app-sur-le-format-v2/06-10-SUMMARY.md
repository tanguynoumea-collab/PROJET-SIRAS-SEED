---
phase: 06-l-app-sur-le-format-v2
plan: 10
subsystem: ui/reception, ui/reglages
tags: [format-v2, validation, tampon, reglages]
requires: [06-04, 06-06, 06-09]
provides: [groupes D-15 de la validation, listes commune/site/lieu de stockage, tampon A TRIER de l'etiquette, comptes v2 des reglages]
affects: [06-13, 06-14]
key-files:
  modified:
    - src/ui/reception/EcranValidation.tsx
    - src/ui/reception/EcranValidation.test.tsx
    - src/ui/reception/validation.css
    - src/ui/reception/ChampFiche.tsx
    - src/ui/reglages/Secours.tsx
    - src/ui/reglages/Secours.test.tsx
    - src/ui/reglages/VersionsBase.tsx
    - src/ui/reglages/VersionsBase.test.tsx
    - src/ui/reglages/VersionsBase.depot.test.ts
    - src/ui/reglages/BoutonRelire.tsx
    - src/ui/base/formaterVersion.ts
decisions:
  - "L'aide d'un champ passe par la prop `note` existante de ChampFiche (sous le libelle) ; l'aide de groupe est un paragraphe .validation-aide."
  - "Sans masse triee, la masse brute (« 4 200 g brut ») rejoint la ligne lieu/date de l'etiquette, comme la maquette."
  - "Replis v1 conserves (classeurV2 lu d'abord) : 06-13 et 06-14 les retirent."
metrics:
  tasks: 3
  completed: 2026-12-14
---

# Phase 6 Plan 10 : validation v2 et comptes des réglages

La validation d'une fiche montre les groupes Identification, Collecte (commune, site, collecteur, client, sacs, lieu de stockage), Masses (brute, triée facultative), Qualité (annoncée comme premier test du lot) et Remarques ; chaque liste a son « Garder mon texte » ; l'étiquette en construction porte le tampon À TRIER tant que la masse triée est vide ; les réglages comptent lots et mouvements d'une base v2.

## Commits
- a1911bb : groupes, listes, tampon et tests de l'écran (EcranValidation, validation.css, ChampFiche)
- f790378 : Secours, Versions de la base, BoutonRelire, phraseEcart, test de dépôt sur fixture v2

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] BoutonRelire comptait les lots sur l'index v1 (toujours vide en v2)**
- **Fix :** `classeurV2?.lots.length ?? index.lignes.length`. **Fichier :** src/ui/reglages/BoutonRelire.tsx (hors liste du plan). **Commit :** f790378

**2. [Rule 3 - Blocage] phraseEcart parlait toujours de « sorties »**
- **Fix :** paramètre facultatif `mot` (« sortie » par défaut, « mouvement » en v2). **Fichier :** src/ui/base/formaterVersion.ts. **Commit :** f790378

**3. Test d'écran : état de base**
- `EcranValidation.test.tsx` pose `etatPretV2(classeurV2([]))` dans baseStore (l'écran ne lit que `baseARelire`, les fiches viennent du store de réception mocké). Aucun test retiré ; 4 ajouts (groupes, Garder mon texte par champ, retrait de « site », étiquette avec et sans tampon), 1 attente adaptée (plus de « non enregistré »).
- Secours et Versions : les tests v1 existants sont gardés (repli) ; un cas v2 ajouté dans chacun ; `VersionsBase.depot.test.ts` réécrit sur `miniV2Signee` / `miniV2AvecLot`.

## Gate
Tests ciblés (src/ui/reception, src/ui/reglages, src/ui/base) verts, verifier-tokens vert, eslint vert sur mes dossiers. Voir le rapport d'exécution pour le gate global : typecheck et lint rouges uniquement dans src/ui/sorties et src/ui/stock, fichiers de 06-07 et 06-11 en cours en parallèle.

## Known Stubs
Aucun.

## Self-Check: PASSED
