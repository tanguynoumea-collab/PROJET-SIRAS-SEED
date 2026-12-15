---
phase: 05-format-v2-et-migration-de-la-base
verified: 2026-12-08T18:30:00Z
status: human_needed
score: 4/5 critères vérifiés automatiquement (le 5e, MIGR-04 / critère 4, attend la recette humaine)
human_verification:
  - test: "05-D2 (MIGR-04) : ouvrir donnees/migration/Stock_graines_v2.xlsx par double-clic dans Excel"
    expected: "Aucune demande de réparation ; onglet Stock sans #VALEUR! avec masse brute, masse triée, commune, site, statut coloré, dernier comptage, dernier test, graines disponibles ; menus Espèce, Site, Type de mouvement alimentés ; ajout d'une ligne au tableau des sites visible dans le menu Site ; Instructions au format 2 ; fermer sans enregistrer"
    why_human: "Rendu, réparation à l'ouverture et menus déroulants ne se constatent que dans Excel"
  - test: "05-D1 (LOT-05) : confirmer avec l'utilisatrice le traitement des identifiants en double (9 en double, 1 corrigé) et la date d'inventaire (question 24)"
    expected: "Fichier de décisions renseigné, puis migration finale rejouée"
    why_human: "Décision métier de l'utilisatrice ; défaut provisoire en place, sans correction silencieuse"
---

# Phase 5 : Format v2 et migration de la base, rapport de vérification

**Objectif de la phase :** une base v2 existe et s'ouvre dans Excel (masses brute et triée distinctes, statuts calculés, mouvements typés, historique des tests, listes nommées), obtenue par un script de migration rejouable depuis la base v1.
**Vérifié le :** 2026-12-08
**Statut :** human_needed (aucune lacune bloquante constatée ; restent MIGR-04 et 05-D1, prévus comme interventions humaines)
**Re-vérification :** non, vérification initiale

Aucun contenu réel (espèces, sites, clients, remarques) n'est recopié ici : comptes et verdicts seulement.

## Vérités observables (critères de succès du ROADMAP)

| # | Vérité | Statut | Preuve |
|---|--------|--------|--------|
| 1 | Le script produit un classeur v2 sans toucher à la v1 et se rejoue à l'identique | VÉRIFIÉ | `Stock_graines_v2.xlsx` présent (8 onglets) ; condensat du plan et empreinte de contenu (102 869 cellules) identiques entre exécution et rejeu (`controle.json`, `rejeu/controle.json`) ; sha256 de la source vérifié avant/après (SUMMARY 05-08) ; modules `src/domaine/migration/*` et `scripts/migration/` présents, testés |
| 2 | Rapport de contrôle avant/après : mêmes lots, même masse triée, même restant, écarts listés et justifiés | VÉRIFIÉ | `controle.json` : verdict ok, motifs vides ; lots v1 2 801 = v2 2 801 ; résidu de masse 0 (différence 10 175 850,02 g entièrement expliquée par les ajustements) ; 440 lots à restant différent, 0 non expliqué ; parité TS/Excel 0 écart ; `RAPPORT_CONTROLE.md` et `controle-ecarts.csv` présents |
| 3 | Rapport d'anomalies : lots sans masse, doublons, hors format, alertes, sans correction silencieuse | VÉRIFIÉ | `RAPPORT_ANOMALIES_V2.md` et `anomalies-v2.csv` présents ; 852 anomalies par catégorie (lots sans masse 24, doublons 9, identifiants corrigés 1, hors format 26, alertes de remarque 15, etc.) ; décisions par défaut, rien d'inventé |
| 4 | Ouvert dans Excel : sans réparation, sans #VALEUR!, colonnes demandées, listes déroulantes suivant les listes nommées | À CONFIRMER (humain) | Côté machine : ouverture COM Excel 16.0, 65 contrôles, 0 écart, 0 cellule en erreur (`verifier-com.json`). Reste la recette visuelle 05-D2 |
| 5 | Instructions décrivent la v2, « Assistant N° de lot » absent, au moins 5 000 lignes de lots et 10 000 de mouvements | VÉRIFIÉ | `workbook.xml` : aucun onglet « Assistant » ; préformatées TabStock 5 000, TabMouvements 10 000, TabTests 5 000 ; contenu de l'onglet Instructions v2 à relire lors de la recette |

**Score :** 4/5 vérités vérifiées par la machine, la 4e en attente de la recette humaine.

## Couverture des exigences (15/15 IDs des plans, aucun orphelin)

Les 15 IDs de la phase (ROADMAP) figurent dans les `requirements` des plans 05-01 à 05-08 et dans REQUIREMENTS.md ; aucun ID de REQUIREMENTS.md rattaché à la phase 5 n'est sans plan.

| Exigence | Statut | Preuve |
|----------|--------|--------|
| MIGR-01 | SATISFAITE | Migration rejouable, source intacte, condensats identiques au rejeu |
| MIGR-02 | SATISFAITE | Contrôle positif, résidu 0, 0 écart non expliqué |
| MIGR-03 | SATISFAITE | Rapport d'anomalies à 19 catégories, sans correction silencieuse |
| MIGR-04 | RECETTE HUMAINE EN ATTENTE (05-D2) | Contrôle COM positif, recette visuelle non jouée |
| LOT-01 | SATISFAITE | Masse brute et masse triée distinctes ; total triée repris des remarques et masse actuelle conservée (1 996 masses d'origine reprises) |
| LOT-02 | SATISFAITE (côté base) | Statuts calculés et clôtures par les mouvements ; parité TS/Excel 0 écart |
| LOT-03 | SATISFAITE | Commune et site séparés, 2 lieux non découpés signalés en anomalie |
| LOT-04 | SATISFAITE | Colonnes sacs, stockage, ancien numéro, second client ; motifs de remarques étendus (sacs 3 -> 45) |
| LOT-05 | SATISFAITE, avec réserve 05-D1 | Identifiant figé écrit par la migration ; doublons tranchés par défaut provisoire, à confirmer |
| LOT-06 | SATISFAITE | 0 cellule en erreur, colonnes mortes retirées (à reconfirmer visuellement en 05-D2) |
| MVT-02 | SATISFAITE | 1 825 ajustements de reprise (somme 10 167 710 g), restant inchangé |
| GERM-01 | SATISFAITE | TabTests : 2 404 tests repris, 83 sans date signalés |
| LIST-01 | SATISFAITE (à confirmer en 05-D2 pour les menus) | Listes en tableaux nommés |
| LIST-02 | SATISFAITE | Tableau des espèces avec colonnes d'attributs |
| CLAS-01 | SATISFAITE | Pas d'onglet Assistant ; 5 000 / 10 000 lignes préformatées |

## Vérifications automatiques relancées

| Commande | Résultat |
|----------|----------|
| `npm test` | 106 fichiers, 1 170 tests verts (tests réels et garde d'anonymat inclus) |
| `npm run typecheck` | vert |
| `npm run lint` (eslint, prettier, tokens) | vert |
| `npm run build` | vert, « dist/ propre » |
| `git check-ignore donnees/migration` | ignoré ; `git status` propre |

## Anti-patterns

Aucun bloquant relevé : pas de stub (SUMMARY 05-08 « Known Stubs : aucun », confirmé par les tests réels verts).

Points mineurs (info) :
- `verifier-com.json` montre un PID Excel après la porte COM alors que le SUMMARY dit « aucun processus Excel restant » ; `tasklist` ne montre plus d'Excel actif au moment de la vérification (processus terminé depuis).
- Le workbook ne porte pas `fullCalcOnLoad` : le classeur est calculé et enregistré par Excel (COM), valeurs en cache vérifiées à 0 erreur. À regarder lors de la recette.
- Écart de 1 lot entre deux catégories d'audit (origine inférieure 167 au lieu de 166, égale 3 au lieu de 4), total identique : documenté.

## Vérification humaine requise

1. **05-D2 (MIGR-04)** : recette Excel décrite dans le front matter, classeur `donnees/migration/Stock_graines_v2.xlsx`. Retient la phase 6.
2. **05-D1** : confirmer avec l'utilisatrice les doublons d'identifiant et la date d'inventaire (question 24), puis rejouer la migration finale.

## Synthèse

Aucune lacune de code ou de câblage : migration rejouable, contrôle positif (résidu 0, parité 0 écart), rapports d'anomalies présents, structure conforme (pas d'Assistant, 5 000 / 10 000 lignes), suites de tests, typecheck, lint et build verts. Seules les deux interventions humaines prévues restent ouvertes.

---

_Vérifié : 2026-12-08_
_Vérificateur : Claude (gsd-verifier)_
