---
phase: 06-l-app-sur-le-format-v2
plan: 06
subsystem: store/ui
tags: [format-v2, baseStore, uiStore, pastille, tampon]
requires: [06-02 (calculerVue, familleStatut), 06-05 (depot v2)]
provides: [EtatBase.pret.vue, bandeauFormat2, masquerBandeauFormat2, filtrerStock, typeMouvementDemande, PastilleStatut, tampon d'etiquette, etatPretV2]
affects: [06-07, 06-10, 06-11]
key-files:
  created:
    - src/ui/stock/PastilleStatut.tsx
    - src/ui/stock/PastilleStatut.test.tsx
    - src/ui/stock/statut.css
    - src/ui/stock/EtiquetteLot.test.tsx
    - src/ui/stock/baseDeTestV2.ts
  modified:
    - src/store/baseStore.ts
    - src/store/baseStore.test.ts
    - src/store/uiStore.ts
    - src/store/uiStore.test.ts
    - src/ui/stock/EtiquetteLot.tsx
    - src/ui/stock/stock.css
decisions:
  - "vue et bandeauFormat2 restent facultatifs dans EtatBase jusqu'a 06-13."
  - "Base v2 : bienvenue toujours false ; base v1 : bandeauFormat2 toujours false."
metrics:
  tasks: 2
  completed: 2026-12-14
---

# Phase 6 Plan 06 : etat v2, pastille et tampon

L'etat de base calcule la vue v2 et gere le bandeau « format 2 » (une seule fois par compte, preference `formatV2Vu`) ; l'etat d'interface porte le filtre de statut et le type de mouvement demande ; la pastille de statut, le tampon statique de l'etiquette et la fabrique `etatPretV2` existent.

## Commits
- f6cae10 : baseStore (vue, bandeau) et uiStore (filtre, type demande)
- af73b0d : PastilleStatut, tampon, baseDeTestV2
- e795bab : valeurs fictives dans le test de l'etiquette (garde d'anonymat)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocage] Environnement jsdom des tests de composant**
- **Issue :** les nouveaux tests `.tsx` echouaient (`document is not defined`).
- **Fix :** en-tete `// @vitest-environment jsdom` et `afterEach(cleanup)`, comme les autres tests d'ecran.
- **Commit :** af73b0d

**2. [Rule 1 - Bug] Garde d'anonymat**
- **Issue :** `EtiquetteLot.test.tsx` portait de vraies valeurs de listes (espece, site).
- **Fix :** valeurs fictives. **Commit :** e795bab

## Gate
Cibles de ce plan vertes (src/store hors receptionStore, src/ui, anonymat, verifier-tokens, build). Le gate complet est rouge a cause du travail concurrent de 06-09 (enregistrerFiche refuse le format 1 : receptionStore.test, enregistrerFiche.test, deuxAppareils.test, types de EcranValidation.test), hors perimetre de ce plan.

## Known Stubs
Aucun.

## Self-Check: PASSED
