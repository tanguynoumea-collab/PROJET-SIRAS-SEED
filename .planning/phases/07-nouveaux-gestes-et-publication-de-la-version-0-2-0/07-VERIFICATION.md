---
phase: 07-nouveaux-gestes-et-publication-de-la-version-0-2-0
verified: 2026-12-15T15:00:00Z
status: human_needed
score: 5/5 vérités vérifiées (la 5 pour sa part GSD ; la publication est hors GSD)
re_verification: false
human_verification:
  - test: "07-D1 : ouvrir à la main le classeur de recette v2 après gestes (donnees/recette/recette-v2.xlsx, produit par scripts/recette/produire-classeur-recette-v2.ts) dans Excel"
    expected: "Aucune demande de réparation ; lot trié Disponible ; lot fusionné et destination cohérents ; clôture annulée revenue à son statut calculé ; test visible en dernier"
    why_human: "Le plan prévoit un geste humain. Une version jouée par Claude (COM, copie, 14/12) a été consignée comme passée ; si Tanguy la juge suffisante, l'item est clos."
  - test: "07-D2 : consigner le passage dans un 07-HUMAN-UAT"
    expected: "Constat déjà écrit : passé à l'écran (design-review-2-1 et 2-2, 14/12), à reporter dans le 07-HUMAN-UAT à la vérification de la phase 7"
    why_human: "Preuve existante, mais jouée par Claude à l'écran ; aucune trace dans un HUMAN-UAT de la phase. Formalité à acter par Tanguy."
---

# Phase 7 : Nouveaux gestes et publication de la version 0.2.0, rapport de vérification

**Objectif :** L'utilisatrice dispose de tous les gestes de vie d'un lot (tri, clôture, test) sur une base v2 exportable, restaurable et installable directement, et la version 0.2.0 est publiée après gate, revue de design et audits.
**Vérifié le :** 2026-12-15
**Statut :** human_needed
**Re-vérification :** Non, vérification initiale

Périmètre : les étapes gate, audits, go et publication de l'intitulé relèvent d'ARTHEMIS, hors GSD. Elles ne sont pas comptées comme écarts. Les phases 07.1 à 07.5 ont corrigé les findings d'audit après la phase 7.

## Vérités observables

| # | Vérité (critère du ROADMAP) | Verdict | Preuve |
|---|---|---|---|
| 1 | Le tri s'écrit sur la ligne existante, le lot passe de À trier à Disponible | VÉRIFIÉ | `controlerTri.ts` (domaine pur) produit des complétions ; `appliquerOperation` les écrit dans un seul zip avec relecture ; `enregistrerGeste` les appelle (`src/base/enregistrerGeste.ts`). Test réel sur la vraie base v2 : tri, masse inconnue, fusion et annulation passent (07-01). Fiche : action principale `enregistrer_tri`, tampon qui tombe (07-09). Tests relancés ici : 17 fichiers, 184 tests verts (gestes, enregistrerGeste, gesteStore, ui/stock). |
| 2 | Clôture (éliminé avec motif, fusionné avec destination, introuvable), comptage et test de germination visibles dans la fiche | VÉRIFIÉ | `controlerCloture` (fusion atomique, somme des mouvements nulle, propriété fast-check), `controlerAnnulationCloture`, `controlerTest` (comptage en graines/g, germination en fraction). `PanneauGeste` branché dans `FicheLotVue` ; `gesteStore` démarré dans `main.tsx` ; « Saisir un test » dans le bloc Tests. |
| 3 | Export, restauration de secours et installation fonctionnent avec la base v2 | VÉRIFIÉ | `ResumeExport.mouvements` et Secours en lots et mouvements (07-03). Export signé, validation et restauration par le Secours prouvés après une fusion (07-05). Signature v2 qui survit à un réenregistrement par Excel, preuve COM (07-06). `preparerTransmission` refuse le format 1. INSTALLATION.md, GUIDE.md et aide à jour du format 2 (07-10), `publication/` régénéré. Base à transmettre produite : 2 801 lots, 2 006 mouvements, `verifier-export` ok, parité 0, porte COM 65 contrôles sans écart (07-11). |
| 4 | Gate vert, revue de design et audits sans bloquant ni critique ouvert, migrations rejouables | VÉRIFIÉ | `gate-2-07.5.log` code 0, dist propre. Gate complet vert au commit bbf29d3 (1 596 tests), 1 598 après 2913720 (indiqué par le demandeur). Revue de design : DR2-B1 à B6 corrigés, zéro bloquant (`design-review-2-2.md`). `dev-senior-2-5.md` : zéro bloquant, zéro Majeur, AUD-03 cochable. Migration rejouée de bout en bout, rejeu à l'identique (empreintes identiques), tests réels de migration passés (07-11). |
| 5 | Version 0.2.0 bumpée, taguée, poussée, avec CHANGELOG, go daté, 11a en production, plan de retour arrière | HORS PÉRIMÈTRE GSD | `package.json` est encore en 0.1.0 et aucun tag v0.2.0 n'existe : c'est le pré-vol de CLOTURE_MILESTONE, étape ARTHEMIS. Non compté comme écart. |

**Score :** 4/4 vérités relevant de GSD vérifiées ; la 5 est portée par ARTHEMIS.

## Artefacts et câblage

| Artefact | Statut | Détail |
|---|---|---|
| `src/domaine/xlsx/completerLigne.ts`, `operation.ts` | VÉRIFIÉ | Noyau atomique, appelé par `enregistrerGeste` |
| `src/domaine/gestes/*` (4 contrôles + types) | VÉRIFIÉ | Purs, testés, consommés par `enregistrerGeste` |
| `src/base/confirmerEcriture.ts`, `enregistrerGeste.ts` | VÉRIFIÉ | Queue commune avec `enregistrerMouvement`, accusé perdu géré |
| `src/store/gesteStore.ts` | VÉRIFIÉ | Appelle `enregistrerGeste` (ligne 141), démarré dans `main.tsx` |
| `src/ui/stock/PanneauGeste.tsx` et formulaires `Geste*.tsx` | VÉRIFIÉ | Seul consommateur : `FicheLotVue.tsx` |
| `scripts/migration/rejeu.ts`, `rejouer-inventaire.ts` | VÉRIFIÉ | Exécuté en 07-11, code 0 |
| `scripts/base/preparer-transmission.ts` | VÉRIFIÉ | Format 2 par défaut, refus du format 1 |

Flux de données (niveau 4) : les gestes écrivent dans le xlsx puis la base est relue ; aucun affichage optimiste. Le panneau affiche l'aperçu contrôlé par le domaine. Aucune donnée codée en dur.

## Exigences

APP-03, APP-04, APP-05, APP-09, SOC-01 à SOC-04, UX-01 à UX-03 : satisfaites par les plans 07-01 à 07-11 (les modifications de tests de phase 6 sont consignées avec décision datée en 07-06 et 07-09). AUD-01 à AUD-03 : revue de design et audits clos sans bloquant. PUB-01 à PUB-05 : portées par ARTHEMIS (CLOTURE_MILESTONE), non évaluées ici ; PUB-04 (installation réelle) fait foi pour l'installation.

## Déviations acceptées (pas des écarts)

- **07-11 sans inventaire à jour** (décision de Tanguy, 15/12/2026) : la base du 15 octobre a été rejouée ; la base livrée n'intègre aucun mouvement postérieur à cette date. Le critère « inventaire à jour » du plan est levé par décision.
- **07-D3 (installation à blanc) : renoncé** par décision de Tanguy du 15/12/2026. L'installation réelle chez l'utilisatrice (PUB-04) fera foi. Ce n'est ni un écart ni un élément en attente.

## Anti-patterns

Aucun TODO ni stub signalé dans les SUMMARY (« Known Stubs : aucun » sur chaque plan). Les remarques mineures (DR2-M1 à M14, règles 6 et 7 de la revue de design) sont reportées en roadmap, non bloquantes.

## Vérifications humaines restantes

1. **07-D1** (blocks=publication) : le plan prévoit un geste humain dans Excel. Une preuve existe : Claude a joué la recette par COM sur une copie du classeur de recette (synthétique) le 14/12, avec le verdict « passé » (`.arthemis/reports/notes-design-review-2.md`, confirmé par `events.jsonl`). Aucune ouverture manuelle par Tanguy n'est consignée. À clore explicitement, ou à rejouer à la main (ouvrir `donnees/recette/recette-v2.xlsx` dans Excel et contrôler l'absence de réparation, les statuts et les restants).
2. **07-D2** (blocks=none) : passé à l'écran (revue de design 2, itérations 1 et 2, 14/12), dans la limite de ce que Claude a vu. La consigne de `design-review-2-2.md` est de le reporter dans un `07-HUMAN-UAT` : aucun fichier de ce nom n'existe, à créer par l'orchestrateur ou à acter.

07-D3 : renoncé (voir plus haut).

## Résumé

Le but de la phase, côté GSD, est atteint : les gestes existent, sont câblés de bout en bout, la base v2 s'exporte, se restaure et se transmet, et les audits et la revue de design sont clos sans bloquant. Il reste à consigner 07-D1 et 07-D2, jouées par Claude et non par Tanguy, puis à laisser ARTHEMIS conduire le bump, le tag et la publication.

---

_Vérifié : 2026-12-15_
_Vérificateur : Claude (gsd-verifier)_
