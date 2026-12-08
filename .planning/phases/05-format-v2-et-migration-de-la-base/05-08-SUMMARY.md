---
phase: 05-format-v2-et-migration-de-la-base
plan: 08
subsystem: migration
tags: [migration-reelle, controle-excel, rejeu, remarques, recette-differee]
requires: [05-04, 05-05, 05-06, 05-07]
provides:
  - classeur v2 réel sous donnees/migration/ (non suivi par git)
  - motifs génériques de Remarques (sacs libellés, tests précédents, autres comptages)
  - tests/reel/migration-v2.test.ts (preuve locale, sautée sans données)
affects: [phase-6]
key-files:
  created:
    - tests/reel/migration-v2.test.ts
  modified:
    - src/domaine/migration/remarques.ts
    - src/domaine/migration/remarques.test.ts
decisions:
  - "Une seule passe d'ajustement des Remarques : 3 familles régulières couvertes ; « Semé le ... », « A semer » et les tests datés au mois seulement restent en texte libre (pas de clôture ni de date inventées)"
metrics:
  completed: 2026-12-08
  tasks: 2
requirements: [MIGR-01, MIGR-02, MIGR-03, MIGR-04]
---

# Phase 5 Plan 08 : migration de la vraie base

**Verdict du contrôle : POSITIF.** La base préparée du cycle 1 est migrée en classeur v2 par Excel, parité TS / Excel à zéro écart, résidu de masse nul, rejeu à l'identique. Seule la recette humaine dans Excel (05-D2) reste à jouer.

## Comptes (aucun contenu réel)

- Lots v1 2 801 -> v2 2 801 ; sorties v1 181 ; mouvements v2 2 006 (attendus 2 006) ; tests v2 2 404 (source : remarques et colonnes de la v1).
- Ajustements de reprise : 1 825 (1 470 + 355) ; somme 10 167 710 g (arrondie au gramme). Masse triée totale v1 4 288 931,67 g -> v2 14 464 781,69 g ; différence 10 175 850,02 g, entièrement expliquée, résidu 0.
- Lignes préformatées : TabStock 5 000, TabMouvements 10 000, TabTests 5 000.
- Lots par catégorie de l'audit : vide 25, zéro avec origine 1 470, entamé 355, origine inférieure 167, origine égale 3, sans origine 220, zéro sans origine 561, négative 0 (audit attendait 166 et 4 pour les deux catégories d'origine inférieure et égale : écart de 1 lot entre ces deux, total identique).
- Écarts de parité 0 ; écarts au plan 0 ; cellules en erreur 0 ; porte COM de réouverture : 65 contrôles, 0 écart, aucun processus Excel restant.
- Écarts de restant par raison : 440 lots, 0 non expliqué (masse nulle sans origine 437, masse reprise depuis la remarque 1, sortie ambiguë 2).
- Anomalies par catégorie (852 au total) : lots sans masse 24 ; lots à trier 22 ; masse nulle sans origine 437 ; masse reprise depuis la remarque 1 ; origine inférieure à la masse actuelle 167 ; masse négative 0 ; restant négatif 0 ; identifiants en double 9 ; identifiants corrigés 1 ; numéros hors format 26 ; code espèce absent 26 ; espèce hors liste 26 ; alertes de remarque 15 ; clôtures multiples 0 ; fusion vers un lot inconnu 11 ; sorties ambiguës 2 ; sorties orphelines 0 ; lieux non découpés 2 ; tests sans date 83.
- Décisions : fichier aux défauts (date d'inventaire 2026-10-15, question 24 en attente), rien d'inventé.
- Durées : exécution complète migration + contrôle 42,5 s (rejeu 38,4 s) ; construction Excel : formules 19,0 s, calcul 3,6 s, enregistrement 0,9 s ; porte COM : ouverture 2,1 s, recalcul 1,5 s.
- Taille du classeur : 1 575 932 octets (rejeu : 1 576 227 octets, octets différents, contenu identique).

## Rejeu à l'identique (D-09)

| | Exécution 1 | Rejeu |
|---|---|---|
| Condensat du plan | `20fc477c883e82211fcbc5fc2a0aef80578ab4dba65e85494fba4e75f4dfc155` | identique |
| Empreinte de contenu | `daaaa8ef5c630d6828989deb323521e49cdcfeb95dd37b542a68cd7ddf5cb17c` (102 869 cellules) | identique |

## Couverture des Remarques (comptes seulement)

- 2 276 remarques ; avec fragment 2 132 -> 2 174 ; restes non vides 635 -> 593 ; formes distinctes de restes 157 -> 147 ; alertes 15 (inchangé) ; 3 familles de formes traitées.
- Fragments par motif avant -> après : masse d'origine 1 996 -> 1 996 ; clôtures 278 -> 278 ; sorties antérieures 59 -> 59 ; lieu de stockage 4 -> 4 ; nombre de sacs 3 -> 45 ; test de germination 3 -> 26 ; comptage 0 -> 4.
- Motifs génériques ajoutés (tests sur exemples fictifs, conservation fast-check inchangée) : « Nombre de sacs (...) : N », tests « précédent(s) », « second », « autre » avec date entre parenthèses, « autre comptage effectué le ... ».

## Commits
- 91e7048 : test des formes de remarques génériques (RED)
- 570fa57 : motifs génériques de remarques (GREEN)
- 481c00e : preuve locale du classeur v2 réel

## Vérifications
`npm test` 106 fichiers, 1 170 tests verts (tests réels et garde d'anonymat non sautés) ; typecheck, lint, build (« dist/ propre ») verts. `git status` : aucun fichier sous `donnees/` suivi ; sha256 de la base source vérifiée avant et après par la commande.

## Pour la recette humaine (05-D2, MIGR-04, retient la phase 6)
Classeur : `C:\Users\Tanguy\Documents\PROGRAMMES\DEV\PROJET SIRAS\donnees\migration\Stock_graines_v2.xlsx` (rapports : `RAPPORT_CONTROLE.md`, `RAPPORT_ANOMALIES_V2.md` et CSV dans le même dossier).
À vérifier par double-clic dans Excel : aucune demande de réparation ; onglet Stock (masse brute, masse triée, commune, site, statut coloré, dernier comptage, dernier test, graines disponibles) sans #VALEUR! ; menus Espèce, Site et Type de mouvement alimentés ; ajout d'une ligne au tableau des sites puis présence dans le menu Site du Stock ; onglet Instructions au format 2 ; onglet « Assistant N° de lot » absent ; fermer sans enregistrer.

## Deviations from Plan
Aucune sur le code de migration : le contrôle est positif du premier coup, aucune réparation. Le commit `chore` de mise en forme prévu en cas de besoin n'a pas été nécessaire (prettier n'a rien changé au contenu versionné).

## Known Stubs
Aucun.

## Self-Check: PASSED
Fichiers présents (classeur v2, controle.json, verifier-com.json, rejeu/controle.json, rapports) ; commits 91e7048, 570fa57, 481c00e vérifiés ; condensats du rejeu égaux.
