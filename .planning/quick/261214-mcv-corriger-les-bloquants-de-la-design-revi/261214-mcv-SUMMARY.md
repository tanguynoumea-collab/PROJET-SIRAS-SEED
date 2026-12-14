---
phase: quick-261214-mcv
plan: 01
subsystem: ui-stock
tags: [design-review, accessibilite, focus, css, dev]
requires: []
provides:
  - tampon dans le flux de l'étiquette (DR2-B1)
  - focus stable après un geste enregistré (DR2-B2)
  - navigation clavier du menu Autres actions (DR2-B3)
  - liste du Stock à deux niveaux sous 640 px (DR2-B4)
  - aperçu de dev sur base v1 (DR2-B5)
key-files:
  modified:
    - src/ui/stock/EtiquetteLot.tsx
    - src/ui/stock/stock.css
    - src/ui/stock/FicheLotVue.tsx
    - src/ui/stock/MenuAutresActions.tsx
    - scripts/dev/annexeDev.ts
    - .claude/launch.json
  created:
    - src/ui/stock/dispositionStock.test.ts
completed: 2026-12-14
---

# Quick 261214-mcv : correction des 5 bloquants de la design review (cycle 2, itération 1)

Tampon rangé dans le flux à côté du numéro, focus rendu après chaque geste, menu « Autres actions » navigable aux flèches, liste du Stock sur deux niveaux sous 640 px, aperçu de dev qui sert une base v1.

## Ce qui a changé et ce que l'orchestrateur doit regarder

**DR2-B1, tampon sur le numéro.** `EtiquetteLot` range le numéro et le tampon dans `div.etiquette-tete` (flex, `flex-wrap: wrap`). Le tampon n'est plus en `position: absolute` ; il garde rotation, bordure, animation de chute et `prefers-reduced-motion` (statut.css intact). À regarder : fiche du lot et étiquette fantôme de la Réception à 1280, 768 et 375 px, en clair et sombre. À 375 px le tampon doit passer sous le numéro, sans le recouvrir.

**DR2-B2, focus perdu.** `FicheLotVue` détecte un nouveau succès pour sa ligne (effet sur `dernierResultat`, valeur du montage ignorée) et place le focus sur l'action principale, sinon sur le message de succès (`tabIndex -1`). `rendreFocus` a un repli (principal puis menu). À regarder : après « Enregistrer le tri » (focus sur « Enregistrer une sortie »), après une clôture (focus sur le message), Annuler/Échap (retour au bouton d'origine).

**DR2-B3, menu.** Entrées en `tabIndex -1`, flèches haut/bas avec bouclage, Début, Fin, Tab referme sans empêcher le défaut, flèche haut sur le bouton ouvre sur la dernière entrée. À regarder : parcours au clavier du menu sur une fiche.

**DR2-B4, liste sur téléphone.** Sous 640 px, `.lot-ligne` passe en `grid-template-areas` : numéro et restant, puis espèce et statut. Au-dessus, grille à quatre colonnes inchangée. À regarder : liste du Stock à 375 px.

**DR2-B5, aperçu v1.** `construireAnnexeDev` ne signe plus une base v1 (la signature refuse le format 1, d'où l'erreur 500) : elle est servie telle quelle et l'app affiche le message D-09 (`format_ancien`). `.claude/launch.json` (configuration « base v1 », port 5175) est committé. À regarder : le message D-09 sur le port 5175.

## Commits

- 6f6d9f1 : tampon hors du numéro et liste à deux niveaux (DR2-B1, DR2-B4)
- ee87726 : focus stable après un geste enregistré (DR2-B2)
- d3b3a70 : navigation clavier du menu (DR2-B3)
- 29f873b : aperçu de dev sur base v1 (DR2-B5)
- un commit complémentaire pour le typage des tests du menu (voir déviations)

## Déviations

**1. [Rule 3 - blocage] Typage des tests du menu.** `noUncheckedIndexedAccess` a fait échouer `npm run typecheck` sur `MenuAutresActions.test.tsx` (entrées indexées possiblement `undefined`). Les entrées sont typées en tuple de cinq éléments. Aucun changement de comportement.

Sinon, le plan est exécuté tel qu'écrit.

## Known Stubs

Aucun.
