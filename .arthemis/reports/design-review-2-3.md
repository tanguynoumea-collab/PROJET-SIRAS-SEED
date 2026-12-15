# DESIGN_REVIEW cycle 2, complément : vocabulaire et états non nominaux

- Date : 15/12/2026
- Objet : les deux constats que `design-review-2-1.md` et `design-review-2-2.md` ne portaient pas explicitement, pour la Definition of Done du cycle 2 (`.arthemis/dod/cycle-2.md` : « nouvelles chaînes visibles respectent le vocabulaire », « nouvel écran porteur de données a ses états vide, chargement, erreur, aucun résultat », UX-03)
- Référence : `docs/design/DESIGN_PLAN.md`, delta « Cycle 2 » (§15.5 gestes, §15.7 états non nominaux, §15.9 vocabulaire) et §7 (états du cycle 1)
- Méthode : lecture du code (`git diff v0.1.0..HEAD -- src/ui`, 67 fichiers) et des tests de composant. Lecture seule, aucun rendu, aucun serveur, `donnees/` non lu. Les écarts déjà listés en DR2-M1 à M14 sont rappelés, pas recomptés.

## Verdict

**CONFORME, zéro bloquant, 7 mineurs nouveaux (DR2-M15 à DR2-M21).**

- Vocabulaire : tous les mots de §15.9 sont employés tels quels aux bons endroits, les statuts, types, clôtures et motifs viennent des listes du classeur v2, aucun mot générique proscrit. Les écarts sont des variantes de verbe ou de libellé entre écrans, aucune ne change le sens d'une action.
- États non nominaux : tous les états prescrits par §7 et §15.7 existent dans le code. Trois d'entre eux n'ont pas de test de composant direct (voir tableau) : c'est un défaut de preuve, pas un défaut d'implémentation.
- Les trois lignes de la DoD (vocabulaire, états, UX-03) peuvent être cochées avec ce rapport, mineurs reportés en roadmap.

Note de méthode : le plan ne contient pas de liste de mots proscrits. J'ai donc vérifié (a) les mots imposés de §15.9, (b) la casse de phrase, (c) un même mot pour une même action, (d) l'absence de formules génériques (« Veuillez », « Supprimer », « Sauvegarder », « Soumettre », « Oups », « Échec », « OK » : zéro occurrence dans `src/ui`, `src/domaine/gestes`, `src/domaine/mouvements`, `src/store`).

## 1. Vocabulaire : verdict par écran

| Écran | Verdict | Détail |
|---|---|---|
| Réception, validation enrichie (`ChampsValidation.tsx`, `BandeauxValidation.tsx`, `PiedValidation.tsx`) | Conforme | Groupes Identification, Collecte, Masses, Qualité, Remarques comme §15.4 ; « N° de lot » est le libellé du wireframe du plan ; « Valider et ajouter au stock » (plan §2) ; « Les champs en ocre sont à vérifier » (§7) ; unités et « Masse triée (g) » alignées sur le Stock. Aides : « Laissez vide si le lot n'est pas encore trié : il sera À trier. » |
| Stock : liste, filtre de statut (`EcranStock.tsx`, `PastilleStatut.tsx`) | Conforme, un mineur | « Statut : tous », « Aucun lot À trier », « Effacer le filtre », « Effacer les filtres », « 1 lot sur 3 » : conformes à §7 et §15.7. Écart : DR2-M15. |
| Fiche du lot (`FicheLotVue.tsx`, `BlocsFicheLot.tsx`, `MenuAutresActions.tsx`) | Conforme | « Enregistrer une sortie », « Enregistrer le tri », « Enregistrer la masse triée », « Saisir un test », « Sortie de brut… », « Corriger la masse (ajustement) », « Clôturer le lot… », « Annuler la clôture… », « Autres actions » : mots de §15.9 et du tableau §15.5. Rappel DR2-M1 (casse « Masse brute » / « masse triée », `FicheLotVue.tsx:162-163`). |
| Panneau des gestes (`PanneauGeste.tsx`, `Geste*.tsx`) | Conforme, trois mineurs | Titres conformes à §15.9. Écarts : DR2-M16, DR2-M17, DR2-M18. Rappel DR2-M2 (« Annuler » pour fermer, `PanneauGeste.tsx:227`). |
| Formulaire de mouvement typé (`FormulaireSortie.tsx`, `ChampLot.tsx`) | Conforme, un mineur | « Nouveau mouvement », « Enregistrer le mouvement », « Sortie de brut (exception) », aide d'ajustement mot pour mot de §15.5 (`FormulaireSortie.tsx:330-331`), « Aucun lot X. Vérifier le numéro ? » (§7). Écart : DR2-M18. Rappel DR2-M13 (message D-09 / « Votre base n'est pas encore ouverte »). |
| Derniers mouvements (`HistoriqueSorties.tsx`, `BoutonAnnulerSortie.tsx`) | Conforme, deux mineurs | « Derniers mouvements », « Nouveau mouvement », « Mouvement historique non rattaché » (§15.7). Écarts : DR2-M15, DR2-M16. |
| Shell : bandeau du format 2, repli (`EtatBase.tsx`, `FrontiereErreur.tsx`) | Conforme | « Votre base est au format 2 : 2 801 lots », « 22 lots à trier », « 439 lots à masse inconnue » (§15.3), message D-09 mot pour mot. Rappel DR2-M7 (« 2 801 » / « 2801 »), DR2-M9. |
| Réglages, Export, Aide (`Secours.tsx`, `VersionsBase.tsx`, `EcranExport.tsx`, `contenuAide.ts`) | Conforme | Les nouveaux textes comptent « lots » et « mouvements » (accord singulier et pluriel testé). L'Aide reprend les libellés du plan (« Nouveau mouvement », « Derniers mouvements », « Corriger la masse (ajustement) »). |

### Écarts de vocabulaire nouveaux (tous mineurs)

| Réf. | Écart | Emplacement | Mot ou forme attendu |
|---|---|---|---|
| DR2-M15 | Trois formulations pour « afficher davantage » : « Afficher 100 de plus » (Stock), « Afficher plus » (Derniers mouvements), « Voir tout (n) » / « Voir moins » (blocs Mouvements et Tests de la fiche). | `src/ui/stock/EcranStock.tsx:148` ; `src/ui/sorties/HistoriqueSorties.tsx:122` ; `src/ui/stock/BlocsFicheLot.tsx:29` | Un seul verbe pour une liste paginée (« Afficher plus ») ; « Voir tout » reste défendable pour le repli de trois lignes de la fiche, à trancher et à ajouter à §15.9. |
| DR2-M16 | La confirmation en deux temps d'une annulation emploie deux paires de mots : « Oui, annuler » / « Non » pour un mouvement, « Confirmer l'annulation » / « Revenir » pour une clôture. §15.5 demande « le même motif que le Secours du cycle 1 ». | `src/ui/sorties/BoutonAnnulerSortie.tsx:55,58` ; `src/ui/stock/PanneauGeste.tsx:207,216` | Une paire unique, de préférence « Confirmer l'annulation » / « Revenir » (prolonge DR2-M2, qui ne visait que le panneau de clôture). |
| DR2-M17 | Libellés d'action absents de §15.9 : « Enregistrer le test » (le geste s'appelle « Saisir un test » partout ailleurs, alors que « Enregistrer le tri » reprend son titre), « Clôturer et fusionner », « Confirmer l'annulation ». | `src/ui/stock/PanneauGeste.tsx:29,30,216` | Compléter §15.9 avec ces trois libellés, ou aligner « Enregistrer le test » sur le motif « Enregistrer … » du plan et le consigner. Aucun sens ambigu. |
| DR2-M18 | Même invite de liste, deux mots : « Choisir… » (clôture, motif de clôture) contre « Choisir un motif » (Sorties). | `src/ui/stock/GesteCloture.tsx:42,64` ; `src/ui/sorties/FormulaireSortie.tsx:346` | « Choisir un motif » pour le motif ; « Choisir une clôture » pour la clôture. |

Rappels sans nouveau décompte : DR2-M1 (casse), DR2-M2 (« Annuler »), DR2-M10 (« Voir la fiche du lot » en double), DR2-M13 (message D-09). Hors périmètre cycle 2 : « L'Excel se télécharge depuis Exporter l'Excel. » (`FormulaireSortie.tsx:425`) date du cycle 1 (commit 01fffc7) ; la phrase est maladroite mais n'a pas été ajoutée par ce cycle.

## 2. États non nominaux

Légende : P = présent (code, puis test qui le couvre) ; P* = présent, sans test de composant direct ; SO = sans objet (motif) ; A = absent.

| Écran | Vide | Chargement | Erreur | Aucun résultat |
|---|---|---|---|---|
| **Réception, file** (non modifiée au cycle 2, états du cycle 1 rappelés) | P : `EcranReception.tsx:97` ; test `EcranReception.test.tsx:106` | P : `:27` ; test `:391` | P : `:31`, `:47`, `:90`, `:135` ; tests `:203`, `:222`, `:368`, `:400` | SO : la file n'est pas filtrable |
| **Validation enrichie** | SO : l'écran n'existe que sur une fiche ; fiche absente = « Cette fiche est introuvable. » `EcranValidation.tsx:87` (test de classe de bouton `EcranValidation.test.tsx:478`) | P : « Enregistrement… » `PiedValidation.tsx:42` ; tests `:377`, `:691`, `:720` | P : lecture impossible `BandeauxValidation.tsx:98` (test `:462`), issue incertaine `EcranValidation.tsx:196-211` (tests `:606-675`), base à relire `:68-72` (test `:801`), refus d'enregistrement (tests `:423`, `:439`) | SO : champs non filtrables |
| **Formulaire de mouvement typé** | P : formulaire vierge, erreurs reliées aux champs ; `FormulaireSortie.tsx:203-409` ; test `EcranSorties.test.tsx:324` | P : « Enregistrement… » `:418` ; test `:306` ; base en ouverture `EcranSorties.tsx:28` P* (le test de la ligne 76 ne fait que poser l'état) | P : permission refusée `FormulaireSortie.tsx:178` (test `:296`), blocage jusqu'à relecture `:185` (tests `:270`, `:285`), refus `:166` (test `:377`), masse supérieure au restant (test `:156`), refus par statut (test `:141`) ; base en erreur : voir DR2-M20 | P : « Aucun lot X. Vérifier le numéro ? » `controlerMouvement.ts:94` ; test `EcranSorties.test.tsx:165` |
| **Derniers mouvements** | P : « Aucun mouvement enregistré. » + « Nouveau mouvement » `HistoriqueSorties.tsx:47-50` ; test `HistoriqueSorties.test.tsx:149` | P* : rendu nul tant que la base n'est pas prête `:40` (l'écran parent affiche le message de chargement) ; DR2-M20 | SO côté liste (la base en erreur est dite par le Shell et par le formulaire) ; ligne « non rattachée » `:75-78`, test `:112` ; annulation en cours/refusée, tests `:66`, `:73` | SO : liste paginée, non filtrable |
| **Panneau des gestes (tri, clôture, test, annulation de clôture)** | SO : le panneau n'existe qu'ouvert sur un lot | P : « Enregistrement… » `PanneauGeste.tsx:216,237`, boutons occupés ; test `PanneauGeste.test.tsx:84` | P : base en lecture seule `:142-146` (test `:96`), refus du dernier enregistrement `:179` (test `:108`), issue incertaine + « Relire la base » `:164-178` (test `:123`), déjà trié (`enregistrerGeste.test.ts:309`, `controlerTri.test.ts:66`) | P : lot de fusion introuvable « Aucun lot ABC-26 15 04 » `gestes/commun.ts:69` ; test `GesteCloture.test.tsx:97` |
| **Fiche du lot enrichie** | P : « Aucun mouvement » `BlocsFicheLot.tsx:47` (test `BlocsFicheLot.test.tsx:46`), « Aucun test » `:97` (test `:76`), « Aucun contrôle signalé. » `FicheLotVue.tsx:258` (test `:141`), lot sans action `:239` (test `:112`) | P* : base non prête = « Ce lot n'apparaît pas dans la base affichée. Relisez la base. » `FicheLotVue.tsx:115-122`, sans squelette ; §15.7 ne prévoit pas de chargement pour la fiche et la fiche n'est atteignable que depuis un Stock prêt ; photo : « Recherche de la photo… » `PhotoLot.tsx:34` P* | P : lot disparu `:124-129` (test `:305`), base à relire ou en repli `:115-122` (test `:313`), photo indisponible + « Réessayer » `PhotoLot.tsx:37-52` (tests `PhotoLot.test.tsx:22,35`), photo absente `:35` (tests `PhotoLot.test.tsx:16`, `FicheLotVue.test.tsx:290`), permission refusée `:222-228` (tests `:89`, `:223`) | SO : la fiche n'est pas filtrable |
| **Stock avec statut** | SO : « jamais vide » (§7) ; repli « Aucun lot dans la base. » `EcranStock.tsx:120` P* | P : squelette `aria-busy` `:51-58` ; test `EcranStock.test.tsx:102` | P : base en erreur `:30-48` avec « Réessayer » (test `:114`), format 1 : message D-09 seul (test `:93`) | P : filtre de statut `:119,133` « Aucun lot Masse inconnue » + « Effacer le filtre » (test `:52`) ; recherche texte `:116,122-132` « Aucun lot pour "…" » + « Effacer les filtres » P* (aucun test ne l'asserte) |
| **Shell : bandeau du format 2, repli, erreur de base** | SO : bandeau affiché une fois, masqué par « Compris » (test `EtatBase.test.tsx:39`) | P : « Ouverture de votre base… » `EtatBase.tsx:147` ; test `Shell.test.tsx:87` | P : repli `EtatBase.tsx:45-94` (tests `Shell.test.tsx:109-153`), format 1 (test `EtatBase.test.tsx:80`), injoignable et base introuvable (tests `Shell.test.tsx:181,196,206`), frontière d'erreur `FrontiereErreur.tsx:29-50` (test `FrontiereErreur.test.tsx`) | SO |

### Écarts d'états nouveaux (tous mineurs, défauts de preuve)

| Réf. | Écart | Emplacement |
|---|---|---|
| DR2-M19 | L'état « aucun résultat » du Stock par recherche texte (« Aucun lot pour "…" », « Effacer les filtres », qui réinitialise recherche et statut) existe et correspond au plan §7, mais aucun test de composant ne l'asserte ; seul le filtre de statut est couvert. Idem le repli « Aucun lot dans la base. ». | code `src/ui/stock/EcranStock.tsx:116-132` ; tests `src/ui/stock/EcranStock.test.tsx:52` (statut seul) |
| DR2-M20 | Écran Sorties : l'état de chargement (`EcranSorties.tsx:28`) et l'état « base en erreur » n'ont pas de test au niveau de l'écran (les tests posent `chargement` seulement dans l'`afterEach`). Quand la base est en erreur, le formulaire se désactive avec sa raison, mais « Derniers mouvements » disparaît sans message (`HistoriqueSorties.tsx:40` renvoie `null`) ; le Shell porte l'explication. Sans conséquence sur un parcours. | `src/ui/sorties/EcranSorties.tsx:27-29` ; `src/ui/sorties/HistoriqueSorties.tsx:40` ; `src/ui/sorties/EcranSorties.test.tsx:73-77` |
| DR2-M21 | `PhotoLot` : l'état de chargement (« Recherche de la photo… ») et le cas « base de l'app inaccessible » (`db === null`) n'ont pas de test ; les états absent, indisponible et réessai sont couverts. | `src/ui/stock/PhotoLot.tsx:32-34` ; `src/ui/stock/PhotoLot.test.tsx` |

## 3. Classement

| Classe | Nombre | Références |
|---|---|---|
| Bloquant | 0 | |
| Mineur nouveau | 7 | DR2-M15, M16, M17, M18 (vocabulaire) ; DR2-M19, M20, M21 (états) |
| Mineur déjà listé, rappelé | 4 | DR2-M1, M2, M10, M13 |

Aucun écart ne viole le plan ni ne casse un parcours : tous les états prescrits par §7 et §15.7 existent, aucun bouton n'est désactivé sans sa raison écrite, aucun mot imposé de §15.9 n'est remplacé. Les mineurs M15 à M18 sont à traiter en une passe de libellés (avec mise à jour de §15.9 pour M17) ; M19 à M21 sont trois tests de composant à ajouter.

## Report en roadmap

DR2-M15 à DR2-M21, à joindre à DR2-M1 à DR2-M14.
