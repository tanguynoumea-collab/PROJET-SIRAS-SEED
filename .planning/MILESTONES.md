# Milestones

## v1.1 Amélioration du tableau (Shipped: 2026-12-15)

**Version produit :** 0.2.0 (tag v0.2.0, .arthemis/reports/publication-0.2.0.md)

**Phases completed:** 8 phases (5, 6, 7 et 07.1 à 07.5 insérées), 63 plans ; backlog 999.1 à 999.5 non planifié

**Delivered:** la base au format 2 (masses brute et triée, statuts, identifiant unique, mouvements typés, historique des
tests) migrée depuis le classeur du 15 octobre, et l'app qui la lit et l'écrit avec les nouveaux gestes ; première
installation chez l'utilisatrice le 15/12/2026.

**Key accomplishments:**

- Format v2 du classeur et migration rejouable v1 → v2 : spécification unique, contrôle avant/après (parité TS/Excel 0,
  écarts 0, cellules en erreur 0), porte COM, rapport d'anomalies, rejeu identique.
- L'app sur le format v2 : lecture et écriture par en-tête, stock et statut calculés depuis les mouvements, réception
  enrichie (masse brute, commune et site, sacs, lieu de stockage), fiche du lot complète.
- Nouveaux gestes : tri (À trier → Disponible), clôture (éliminé, fusionné, introuvable) et son annulation, comptages et
  tests de germination, mouvements typés avec sortie de brut en exception.
- Livraison v2 : export signé « 2 », Secours, installation sur base v2, `publication/` relié au code par empreinte.
- Fiabilité de la réception : une seule règle « fiche écrite ou pas », preuve par la photo et départage par la ligne
  (DS2-01, DS2-04 à DS2-07, DS2-10, DS2-11, DS2-13 fermés).
- Audits : council (26 mineurs corrigés en 07.1), dev senior sans bloquant après 07.5, audit de milestone en `tech_debt`.

**Known gaps / dette :** audit `milestones/v1.1-MILESTONE-AUDIT.md` (`tech_debt`, 0 bloquant) ; backlog 999.4 (mineurs
du council 2, DS2-06/11 partiels, DS2-12/14/15) et 999.5 (finitions de design, champs de la fiche non affichés) ; porte E2E
renoncée au go ; mesure de lecture 07.1-D1 et installation à blanc 07-D3 sautées par décision de Tanguy ; base livrée
sans inventaire à jour (base du 15 octobre).

---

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
