---
phase: 06-l-app-sur-le-format-v2
verified: 2026-12-14T13:00:00Z
status: human_needed
score: 5/5 must-haves verified
human_verification:
  - test: "06-D1 et 06-D2 (decision-confirm) : convention des Remarques d'un mouvement (motif en tête) et texte d'annulation « Annule le mouvement du jj/mm/aaaa »"
    expected: "Tanguy confirme ou change les deux conventions provisoires (bloquent la phase 7)"
    why_human: "Décision de l'utilisateur, provisoire par construction"
  - test: "06-D3 : Stock filtré et fiche du lot, deux thèmes, 1280 et 375 px, menu Autres actions au clavier"
    expected: "Pastilles lisibles, tampon sauf Disponible, numéro jamais coupé, fiche 440 px au-delà de 1100 px"
    why_human: "Rendu visuel et clavier"
  - test: "06-D4 : validation d'une fiche, groupes Collecte et Masses, tampon À TRIER qui tombe à la saisie de la masse triée"
    expected: "Lot enregistré et visible au Stock"
    why_human: "Parcours à l'écran"
  - test: "06-D5 : Nouveau mouvement (types, sortie de brut, refus, ajustement depuis la fiche, annulation)"
    expected: "Refus parlants, écriture et annulation justes"
    why_human: "Recette manuelle non faite (SUMMARY 06-11)"
  - test: "06-D6 : base v2 écrite par l'app, ouverte dans Excel français"
    expected: "Aucune réparation, aucun #VALEUR!, statut et restant recalculés, listes déroulantes intactes"
    why_human: "Excel réel indisponible au vérificateur ; bloque la publication"
  - test: "06-D7 : lecture de la vraie base v2 sur le poste de Tanguy"
    expected: "Test réel vert en moins de 5 s, comptes cohérents avec le rapport de migration"
    why_human: "Donnée réelle hors dépôt ; bloque la publication"
  - test: "06-D8 : état de base à modèle unique, bandeau de première ouverture, compteurs (06-13)"
    expected: "Bandeau format 2 et compteurs justes à l'ouverture"
    why_human: "Rendu et parcours d'ouverture"
---

# Phase 6 : l'app sur le format v2, rapport de vérification

**Objectif :** l'utilisatrice enregistre réceptions et mouvements typés dans une base v2 depuis l'app, et voit un stock et des statuts justes, calculés depuis la masse triée et les mouvements.
**Vérifié le :** 14/12/2026
**Statut :** human_needed (tout l'automatisable est vert ; il reste les vérifications humaines prévues 06-D1 à 06-D8)
**Re-vérification :** non, vérification initiale

## Atteinte de l'objectif

### Vérités observables (critères de succès de la ROADMAP)

| # | Vérité | Statut | Preuve |
|---|--------|--------|--------|
| 1 | Chargement d'une base v2 ; écriture par nom d'en-tête, jamais dans une cellule non vide ni une colonne calculée | VERIFIE | `lectureV2.ts`, `ecritureV2.ts` (refus explicite « colonne calculée par le classeur : l'app n'y écrit jamais »), `ajouterLignes.ts` multi-tables atomique (toutes les tables calculées avant la moindre régénération) ; tests xlsx verts |
| 2 | Réception avec masse brute, commune, site, sacs, lieu de stockage ; la lecture de photo remplit ces champs | VERIFIE | `versSaisie.ts` mappe commune, nombre_sacs, lieu_stockage ; `receptionStore.ts` écrit via `reception.ecrire` ; `EcranValidation.tsx` (groupes Collecte et Masses). Lecture réelle d'une photo : non testable ici (voir humain) |
| 3 | Mouvement typé rattaché à l'identifiant unique ; refus hors Disponible, sauf sortie de brut sur lot À trier | VERIFIE | `controlerMouvement.ts` : 5 types saisis (fusions exclues), recherche par `cleIdentifiant`, codes `statut_refuse`, `brut_non_permis`, `stock_insuffisant`, messages parlants par statut ; `FormulaireSortie.tsx` « Sortie de brut » |
| 4 | Restant et statut calculés depuis masse triée et tous les mouvements ; « inconnu » seulement sans aucune masse | VERIFIE | `statut.ts` : `calculerRestantV2` (masse triée moins mouvements « trié »), `calculerStatutV2` (Masse inconnue seulement si brute et triée vides ; À trier si brute seule) ; parité Excel testée |
| 5 | Fiche du lot : statut, masses brute et triée, mouvements typés, historique des tests, dernier comptage et dernier test | VERIFIE (réserve mineure) | `FicheLotVue.tsx`, `BlocsFicheLot.tsx` (Mouvements, Tests avec marque « dernier »), `vueLots.ts` calcule `dernierComptage` et `dernierTestGermination`. Réserve : la fiche n'affiche ces deux valeurs que par la marque « · dernier » du bloc Tests, pas comme champs propres |

**Score :** 5/5

### Artefacts

| Artefact | Statut | Détail |
|----------|--------|--------|
| `src/domaine/stock/{statut,vueLots,identifiant}.ts` | VERIFIE | substantiels, câblés à la liste, à la fiche et au contrôle |
| `src/domaine/mouvements/{controlerMouvement,annulation,masse}.ts` | VERIFIE | câblés à `sortiesStore` et `FormulaireSortie` |
| `src/domaine/xlsx/{lectureV2,ecritureV2,ajouterLignes}.ts` | VERIFIE | gardes d'écriture présents |
| `src/ui/stock/*`, `src/ui/sorties/*`, `src/ui/reception/*` | VERIFIE | aucun TODO ni stub relevé dans les dossiers de la phase |
| `src/store/{baseStore,receptionStore,sortiesStore}.ts` | VERIFIE | écriture et état de base à modèle unique |
| `tests/isolation-v1.test.ts` | VERIFIE | garde d'isolation, modules v1 retirés (06-15) |

### Liens clés

| De | Vers | Statut |
|----|------|--------|
| `FormulaireSortie` | `controlerMouvement` puis `sortiesStore` puis écriture TabMouvements | CABLE |
| `EcranValidation` | `receptionStore.ecrire` (lot et tests) | CABLE |
| `vueLots` | `ListeLots`, `FicheLotVue`, `controlerMouvement` | CABLE |
| `ficheLot.TAMPONS` | `EtiquetteLot` via `FicheLotVue` | CABLE |

### Flux de données (niveau 4)

La liste du Stock, la fiche et le contrôle de mouvement lisent la même `VueBase` calculée depuis la base chargée (pas de valeur en cache d'Excel). Statut : FLOWING.

### Contrat DESIGN_PLAN §15 (lecture du code)

| Point | Statut | Preuve |
|-------|--------|--------|
| Vocabulaire §15.9 | PARTIEL, conforme au périmètre | Présents : Corriger la masse, Enregistrer une sortie, Enregistrer le mouvement, Sortie de brut, Nouveau mouvement, Derniers mouvements, Autres actions. Absents du code : Enregistrer le tri, Enregistrer la masse triée, Saisir un test, Clôturer le lot, Annuler la clôture. Ces gestes relèvent de la phase 7 (UX-01 à UX-03), pas des exigences de la phase 6 |
| Pastille de statut | CONFORME | `PastilleStatut.tsx` : mot toujours écrit, icône lucide 14 px, 5 familles de token |
| Tampon | CONFORME | `TAMPONS` : À TRIER, MASSE INCONNUE, ÉPUISÉ, ÉLIMINÉ, FUSIONNÉ, INTROUVABLE ; aucun pour Disponible ; tampon À TRIER en direct sur l'écran de validation |
| Refus parlants | CONFORME | `MESSAGES_MOUVEMENT` : clôturé, masse inconnue, épuisé, non trié (avec renvoi à la sortie de brut), stock insuffisant avec restant |
| 4 colonnes du Stock | CONFORME | `ListeLots.tsx` : Lot, Espèce avec site en dessous, Stock restant, Statut |
| Menu Autres actions réduit | CONFORME | `MenuAutresActions.tsx` : « Corriger la masse » |

### Vérifications ponctuelles

| Comportement | Commande | Résultat |
|--------------|----------|----------|
| Domaine stock, mouvements, xlsx et isolation v1 | `npx vitest run src/domaine/stock src/domaine/mouvements src/domaine/xlsx tests/isolation-v1.test.ts` | 23 fichiers, 159 tests verts |
| Gate complet | `.arthemis/reports/gate-2-06.log` | 1277 tests verts, build propre (aucun factice, aucune sourcemap, aucune ressource externe) |

### Couverture des exigences

Les 8 identifiants des PLAN (APP-01, APP-02, APP-06, APP-07, APP-08, MVT-01, MVT-03, GERM-02) figurent dans REQUIREMENTS.md et dans la ROADMAP ; aucun identifiant orphelin.

| Exigence | Plans | Statut | Preuve |
|----------|-------|--------|--------|
| APP-01 | 01, 03, 05, 09, 10, 12 à 15 | SATISFAITE | lecture et écriture v2 par en-tête, gardes |
| APP-02 | 04, 09, 10 | SATISFAITE (lecture photo réelle : humain) | champs et store de réception |
| APP-06 | 04, 08, 11 | SATISFAITE | contrôle de statut et sortie de brut |
| APP-07 | 02, 06, 13 | SATISFAITE | statut et restant calculés |
| APP-08 | 02, 07 | SATISFAITE | fiche du lot |
| MVT-01 | 04, 08, 11 | SATISFAITE | types, « porte sur », correction par ajustement |
| MVT-03 | 04, 08, 11 | SATISFAITE | rattachement à l'identifiant exact |
| GERM-02 | 02, 07 | SATISFAITE côté app (colonnes Excel : humain 06-D6) | `dernierComptage`, `dernierTestGermination` |

Les cases de REQUIREMENTS.md restent « Pending » : à cocher par l'orchestrateur après acceptation.

### Anti-patterns

Aucun TODO, FIXME ou stub dans `src/ui/stock`, `src/ui/sorties`, `src/store`, `src/domaine/mouvements`.

Points déjà connus, pour la DESIGN_REVIEW et non lacunes de phase : restant affiché sur un lot clôturé ; erreurs du formulaire visibles avant toute saisie (backlog DR1-M1). Réserve ajoutée : dernier comptage et dernier test non affichés comme valeurs dans la fiche (marque « dernier » seulement).

### Vérification humaine requise

Voir la liste en en-tête : 06-D1 et 06-D2 (décisions provisoires), 06-D3 à 06-D5 et 06-D8 (écran), 06-D6 et 06-D7 (Excel réel et vraie base, bloquent la publication).

### Synthèse

Aucune lacune bloquante. Les cinq critères de succès sont portés par du code réel, câblé et testé. Il reste uniquement les vérifications humaines prévues.

---

_Vérifié le 14/12/2026 par Claude (gsd-verifier)_
