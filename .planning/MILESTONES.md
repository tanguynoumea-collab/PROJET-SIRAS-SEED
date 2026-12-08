# Milestones

## v1.0 SIRAS Seed v1 : saisie par photo, sorties, consultation (Shipped: 2026-12-08)

**Version produit :** 0.1.0 (tag v0.1.0, .arthemis/reports/publication-0.1.0.md)

**Phases completed:** 12 phases (dont 3 de backlog vides), 59 plans

**Delivered:** une Claude App qui lit les fiches de réception photographiées, contrôle les lots et les écrit dans le classeur
Excel de façon chirurgicale, avec sorties, consultation, export et installation en un lien.

**Key accomplishments:**

- Noyau classeur : lecture par nom d'en-tête, écriture chirurgicale dans le XML du `.xlsx` (JSZip), relecture et contrôle
  d'intégrité, `fullCalcOnLoad` forcé ; base rangée dans l'app avec versions gardées et restauration contrôlée.
- Base préparée à partir du classeur du 15 octobre 2026 (2 801 lots, 1 000 lignes libres) et rapport d'anomalies pour l'utilisatrice.
- Réception par photo : archive JPEG, bandeaux, un appel `sample.json` par fiche, contrôles métier partagés avec la saisie
  manuelle, file persistante et reprise sur panne prouvée par injection.
- Sorties contrôlées contre le stock (insuffisant ou inconnu), consultation et fiche d'un lot, export Excel d'un clic.
- Robustesse : plus de lot en double après accusé perdu ni de réécriture depuis un second appareil, garde d'anonymat des listes.
- Livraison : dépôt public sans données, installation en un lien, guide en français ; recette de Tanguy sur son compte le 08/12/2026.

**Known gaps / dette :** audit de milestone en `tech_debt` (`milestones/v1.0-MILESTONE-AUDIT.md`), backlog 999.1 à 999.3,
porte E2E non couverte (renoncée au go). Installation chez l'utilisatrice reportée en v0.2.0 avec la nouvelle base.

---
