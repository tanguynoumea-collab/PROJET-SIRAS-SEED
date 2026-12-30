# Audit senior du cycle 3 (v1.2, version visée 0.3.0)

- **Périmètre :** branche `cycle/visualisation-stock`, code de `cadd9f3`, changements depuis `a197eef` (v0.2.0). Priorité à la phase 10.1 (`e3fd19e..cadd9f3`).
- **Lus :** `CLAUDE.md`, `cadrage-3.md`, `llm-council-3.md`, `audits/saas-council-2026-12-30.md`, `10.1-CONTEXT.md`, `10.1-VERIFICATION.md`.
- **Mode :** lecture seule. Seul ce fichier a été créé dans le dépôt. Sondes dans deux copies hors dépôt (code courant et tag `v0.2.0`), données fictives. Rien lu sous `donnees/`.
- **Date :** 30/12/2026.

## 0. Verdict

**Publiable. Aucun bloquant, un majeur (DS3-01), cinq mineurs.**

DS3-01 n'est pas une régression : le même code tourne déjà en v0.2.0. Garder la v0.2.0 ne protégerait donc pas l'utilisatrice. C'est la première correction à faire. Elle est petite : la passer avant la publication est possible, mais je n'en fais pas une condition.

| ID | Gravité | Origine | En une ligne |
|---|---|---|---|
| DS3-01 | Majeur | v0.2.0 | Une sortie refusée peut être réessayée sur un autre lot, avec la masse du premier |
| DS3-02 | Mineur | v0.2.0 | Geste au résultat incertain, relu depuis un autre écran : personne ne dit s'il est écrit |
| DS3-03 | Mineur | v0.2.0 | Annuler un mouvement peut marquer « annulé » son jumeau |
| DS3-04 | Mineur | cycle 3 | Une date de réception aberrante fige le tableau de bord |
| DS3-05 | Mineur | cycle 3 | La règle « est-ce bien cette fiche ? » est réécrite à cinq endroits |
| DS3-06 | Mineur | v0.2.0 | Ce qui est tapé dans Sorties pendant un enregistrement est effacé au succès |

DS3-01 et DS3-02 prolongent les limites 2 et 1 de `10.1-VERIFICATION.md`. DS3-03 prolonge sa limite 3. L'apport ici est la preuve de l'écriture sur le mauvais lot (DS3-01) et le cas de deux types différents (DS3-03).

## 1. Réponses aux quatre questions

### Peut-on publier sans risque pour les données ?

Oui, au sens où la v0.3.0 n'ajoute pas de risque que j'aie pu trouver.

- **Fiche espèce** (`src/domaine/xlsx/modifierEspece.ts`) : pas de paramètre de table, colonnes permises marquées dans `colonnesV2.ts`, ligne, code, nom et ancienne valeur exigés avant d'écrire (`:153-172`). La table est relue en entier, et la feuille doit redonner l'original au caractère près une fois les changements retirés (`:240-254`).
- **Écriture des lots** : la fin commune extraite dans `finEcriture.ts` fait les mêmes contrôles, dans le même ordre, que l'ancien code d'`operation.ts`.
- **Annulation d'un mouvement** : l'identité est vérifiée sur la base relue, avant l'écriture (`enregistrerMouvement.ts:145-150`).
- **Risque restant** : DS3-01, déjà en production.

### Compatibilité avec la v0.2.0, dans les deux sens ?

Oui, vérifié en exécutant le code du tag `v0.2.0` sur une base fictive :

1. La v0.3.0 modifie une espèce (texte avec caractères spéciaux, texte commençant par « = », nombre, case vidée), puis exporte.
2. La v0.2.0 ouvre cette base, accepte l'export, ajoute un mouvement et exporte à son tour.
3. La v0.3.0 relit le tout : attributs et lots identiques, un mouvement de plus, export de la v0.2.0 accepté.

`src/base/depot.ts`, `src/base/types.ts` et `src/plateforme` sont identiques entre le tag et HEAD : le pointeur et le rangement des versions n'ont pas changé. Une base v0.2.0 s'ouvre donc sans migration.

Pour revenir en arrière, il faut republier le code v0.2.0 et **garder la base courante**. « Revenir à cette version » ou restaurer un ancien export remplacerait tout le classeur, donc aussi les lots saisis depuis. En v0.2.0, les attributs restent dans le fichier sans être affichés.

### Les stores d'espèce et de geste sont-ils encore compréhensibles ?

Oui, mais à la limite. Je n'y ai pas trouvé d'état mal géré.

- **Preuve :** marche aléatoire sur les deux vrais stores, écritures simulées (succès, refus, issue incertaine écrite ou non, relecture en panne ou en repli, lignes réordonnées). 20 000 parcours de 120 actions, soit 13 848 issues d'écriture d'espèce et 3 593 levées de doute.
- **Tenu à chaque pas :** aucun refus perdu sans geste explicite, aucun enregistrement fantôme, jamais deux écritures à la fois, aucun geste envoyé sur un autre lot, et un sort annoncé toujours conforme à la base.
- **Témoins :** deux défauts injectés dans la copie, tous deux détectés. Un troisième essai a été arrêté avant sa fin et ne compte pas.
- **Limite :** cette sonde ne monte pas les écrans. Le rendu est couvert par `BandeauRefus.test.tsx`, relancé sur `cadd9f3` : 33 tests verts.

La difficulté de lecture vient de ce que « un refus attend » n'est écrit nulle part. Il se déduit de `edition` et de `dernierResultat.ligne` (`especeStore.ts:87-93`), parmi neuf champs. Voir DS3-05.

### La dette est-elle acceptable, et que reprendre en premier ?

Acceptable pour publier. Un constat du council me paraît **sous-estimé : ARCH-203 = MAINT-202** (trois copies de la machine de store, classé mineur). DS3-01 en est la conséquence directe : la phase 10.1 a corrigé les copies espèce et geste, pas la copie sorties. Je le remonterais à majeur pour la maintenance.

Ordre proposé pour le prochain cycle :

1. DS3-01, avec son test, puis DS3-06 dans le même fichier.
2. Une machine d'écriture commune aux trois stores, qui porte la cible (ligne et identité), l'état et le message. DS3-02 et DS3-05 se ferment avec elle.
3. DS3-03, puis DS3-04.

## 2. Constat majeur

### DS3-01 : une sortie refusée peut être réessayée sur un autre lot

- **Où :** `src/store/sortiesStore.ts:248-263`, appelé par `src/ui/sorties/EcranSorties.tsx:20-26` ; `src/store/attente.ts:77-81` ne connaît que l'espèce et le geste.
- **Cause :** `preremplirLot` remplace le lot, mais garde la masse et la destination déjà saisies (`...get().formulaire`) et efface le résultat. Il ne regarde ni l'écriture en cours, ni un refus non lu. Le résultat, lui, ne dit pas de quel lot il parle.
- **Scénario 1 :**
  1. Elle enregistre 40 g pour le lot A.
  2. Pendant l'écriture, elle ouvre la fiche du lot B et clique « Enregistrer une sortie ».
  3. La connexion coupe : A est refusé. L'écran montre le lot B, 40 g, et « le mouvement n'a pas été enregistré. Réessayez. »
  4. Elle clique « Enregistrer le mouvement » : 40 g sortent de B, rien de A.
- **Scénario 2 :** le refus arrive alors qu'elle est au tableau de bord. Aucun bandeau. Elle ouvre ensuite B et « Enregistrer une sortie » : le refus de A est effacé sans avoir été lu, et la masse de A est déjà dans le formulaire de B.
- **Preuve :** les deux scénarios reproduits dans le `Shell` complet, avec les vrais stores, la vraie écriture du classeur, un stockage simulé et une panne à la première écriture. Dans les deux cas, la base relue porte un seul mouvement nouveau : 40 g sur B.
- **Pourquoi majeur :** la donnée écrite est fausse et plausible, sur le parcours le plus courant de l'app. C'est la famille de FIAB-201, classé majeur.
- **Pourquoi pas bloquant :** il faut un refus et un changement de lot. Le lot B est affiché dans le formulaire, l'erreur se corrige par « Annuler », et la v0.2.0 a le même `preremplirLot`, à l'identique.
- **Correction proposée (S, non appliquée) :**
  1. Dans `preremplirLot`, si le lot change, repartir d'un formulaire vide.
  2. Ne rien préremplir pendant une écriture ou tant qu'un refus de sortie attend, et écrire la raison.
  3. Garder l'identifiant du lot dans le refus, et l'afficher dans `BandeauRefus` comme pour un geste.
  4. Test à écrire d'abord : les deux scénarios ci-dessus.

## 3. Constats mineurs

- **DS3-02 : geste incertain relu depuis un autre écran.** `src/store/gesteStore.ts:228` et `:321` effacent le message après une relecture réussie. Le bandeau « n'est peut-être pas enregistré » disparaît sans dire ce qu'il en est, et ouvrir un autre lot ferme la saisie. Rien de faux n'est écrit et la fiche du lot dit la vérité. Exclu par D-08, reproduit par le vérificateur ; je l'ai confirmé par lecture seulement.
- **DS3-03 : annulation attribuée au jumeau.** `src/domaine/mouvements/annulation.ts:99` rapproche une annulation d'un mouvement par lot, date, masse et « porte sur », sans le type. Une sortie chantier et une vente du même lot, même jour, même masse : annuler la vente marque la sortie « annulée » et laisse la vente annulable (sonde à l'appui). Si elle recommence, 40 g de trop reviennent au stock. Correction : comparer aussi le type, puis la destination.
- **DS3-04 : date de réception aberrante.** `src/domaine/stock/syntheseStock.ts:123` crée une colonne par année entre la première et la dernière. Mesuré sur 1 160 lots fictifs : `20250101` tapé comme nombre donne 55 320 colonnes et 4,7 s de calcul, avant même l'affichage ; l'année 9999 donne 7 977 colonnes et 0,6 s. Seule une retouche dans Excel peut l'introduire. Correction : regrouper hors d'une plage plausible.
- **DS3-05 : règle d'identité recopiée.** « Cette fiche est-elle bien celle de la saisie ? » est écrite dans `attente.ts:34-39` et `:62-64`, `EcranEspece.tsx:57-62`, `FicheLotVue.tsx:82-86`, `BandeauRefus.tsx:144-147` et dans `contexte()` de `gesteStore.ts`. Le manque trouvé par la vérification, corrigé en `cadd9f3`, venait d'un écart entre deux de ces copies. De plus, `PanneauEspece.tsx:63` écrit directement dans le store, sans passer par une action.
- **DS3-06 : saisie effacée après un enregistrement.** `FormulaireSortie.tsx:97` laisse les champs actifs pendant l'écriture, et `sortiesStore.ts:157` vide le formulaire au succès. Une saisie commencée entre-temps est perdue, visiblement. Constaté par lecture.

## 4. Ce qui est bien fait

- L'exception « réécrire une cellule remplie » est isolée dans un module, avec des contrôles qui échouent du bon côté.
- Le compte d'un visuel et la liste qu'il ouvre viennent du même prédicat (`filtreStock.ts`).
- Les attributs sont signés à part : c'est ce qui garde le retour arrière ouvert.
- L'exécuteur d'écriture est commun et court (108 lignes).

## 5. Vérifications lancées

| Vérification | Résultat |
|---|---|
| Aller-retour v0.3.0, v0.2.0, v0.3.0 (code du tag) | 3 sondes vertes |
| DS3-01, deux scénarios dans le `Shell` | reproduits, 40 g écrits sur B |
| Marche aléatoire des stores | 20 000 parcours sans écart ; 2 défauts injectés sur 2 détectés |
| DS3-03 et DS3-04 | reproduits et mesurés |
| `npx vitest run src/ui/shell/BandeauRefus.test.tsx` dans le dépôt | 33 tests verts |
| Gate 10.1 (`gate-3-10.1.log`, commit `cadd9f3`), lu, non relancé | portes 1 à 5 vertes, porte 6 non couverte |

Aucun processus de sonde ne reste actif.

## 6. Non vérifié

- claude.ai réel : délais, cadre, historique, vrai téléphone, lecteur d'écran.
- Ouverture dans Excel d'un classeur modifié par la fiche espèce (non refaite ici).
- La republication réelle de la v0.2.0 sur l'artifact : seuls les fichiers de base et d'export ont été testés.
- La vraie base : dates aberrantes et mouvements jumeaux éventuels n'y ont pas été cherchés.
- **Couverture de lecture :** chemin d'écriture, stores, bandeau, fiches espèce et lot, sorties et synthèse lus. Les cartes du tableau de bord, la navigation, l'aide et les styles n'ont pas été relus en détail ; je m'appuie sur l'audit du council et les revues de design.
