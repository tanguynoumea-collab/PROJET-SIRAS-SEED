# Phase 7: Nouveaux gestes et publication de la version 0.2.0 - Research

**Researched:** 2026-12-14
**Domain:** écriture chirurgicale OOXML (compléter une cellule vide d'une ligne existante), gestes de vie du lot dans la fiche, livraison sur base v2, migration rejouée
**Confidence:** HIGH (tout vient du code réel et des SUMMARY ; aucune bibliothèque nouvelle)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Repris du cycle (validés par Tanguy)**
- **D-01:** Excel reste la base ; écriture chirurgicale ; jamais une cellule non vide réécrite ; jamais une colonne calculée.
- **D-02:** Nouvelle opération `completerLigne` (council, `.arthemis/reports/llm-council-2.md` §4) : ligne retrouvée par l'**identifiant en colonne de saisie** (une seule correspondance), liste figée de colonnes complétables (Masse triée, Date de tri, Clôture, Motif de clôture, Fusionné dans, Date de clôture, Clôture annulée), cellule existante et vide, précondition métier `attendu` revérifiée sur les octets, toutes les cellules d'un geste dans un seul jeu de patchs, même contrôle d'intégrité, relecture des cellules écrites et du reste de la ligne. Noyau commun avec `ecrireLignesV2`.
- **D-03:** Gestes et textes : `docs/design/DESIGN_PLAN.md` §15.5 (panneau de geste dans la fiche, une action principale selon le statut, menu « Autres actions »), vocabulaire §15.9 mot pour mot, états §15.7.
- **D-04:** Enregistrer le tri (lot À trier) et Enregistrer la masse triée (lot Masse inconnue) : Masse triée (g) obligatoire et strictement positive, Date de tri (aujourd'hui par défaut) ; le tampon tombe, le statut passe Disponible.
- **D-05:** Clôturer : Éliminé (motif de liste), Fusionné (lot de destination), Introuvable. **Fusion** = clôture « Fusionné » + « Fusionné dans » sur le lot source, et deux mouvements : « fusion sortie » du restant sur le source et « fusion entrée » (masse négative, qui ajoute) sur le destinataire, **en une seule opération atomique**. Récapitulatif avant le bouton (« 342 g seront ajoutés au lot … »).
- **D-06:** Annuler une clôture : date dans « Clôture annulée » (ajout seul), confirmation en deux temps ; la clôture n'est plus prise en compte dans le statut. Limite assumée : une seule annulation par lot depuis l'app (la cellule Clôture ne se réécrit pas) ; une nouvelle clôture après annulation se fait dans Excel.
- **D-07:** Saisir un test : une ligne de TabTests (Comptage avec graines par gramme, ou Germination avec taux en %, date).
- **D-08:** Corriger la masse = mouvement « ajustement d'inventaire » (phase 6, inchangé).
- **D-09:** Conventions confirmées le 14/12 : motif en tête des Remarques du mouvement ; annulation « Annule le mouvement du jj/mm/aaaa ».
- **D-10:** Le menu « Autres actions » reçoit en phase 7 tous les gestes de §15.5 (il n'avait en phase 6 que « Corriger la masse »).

**Livraison (APP-09)**
- **D-11:** Export Excel, restauration de secours (n'accepte qu'un export v2 signé « 2 » par l'app) et installation fonctionnent sur la base v2 ; textes du secours et résumé d'export parlent de « mouvements » (renommage `ResumeExport.sorties` → `mouvements` reporté ici depuis la phase 6).
- **D-12:** Scripts de livraison et de recette (`scripts/recette/produire-base-livraison.ts`, `preparer-transmission.ts`, preuve COM de la signature v2, etc.) passent au v2 ; `INSTALLATION.md` et `GUIDE.md` décrivent la base v2 et les gestes ; `publication/` précompilé est régénéré.
- **D-13:** **Doublons d'identifiant :** suffixes -B/-C gardés à l'installation, signalés au rapport d'anomalies, renommables plus tard dans Excel (Tanguy, 14/12 ; 05-D1 fermé).
- **D-14:** **Base installée :** migration rejouée sur l'**inventaire à jour transmis par Tanguy**, juste avant le go (Tanguy, 14/12). C'est une intervention B1 (valeur consommée : le fichier d'inventaire) : plan bloquant en dernière vague, préparé de façon idempotente (contrôle, rapports, parité, empreinte), qui attend le chemin du fichier.

### Claude's Discretion
- Découpage en plans et vagues (gestes avant livraison, plan bloquant de l'inventaire en dernier).
- Accélération de `lireClasseurV2` (≈ 1 s sur la vraie base, suite de tests à ~5 min) : seulement si un geste la rend gênante ; sinon backlog.

### Deferred Ideas (OUT OF SCOPE)
- Graphiques : cycle de visualisation.
- Accélération de la lecture v2 et de la suite de tests : backlog si non nécessaire ici.

**Hors plans GSD (étapes ARTHEMIS de fin de cycle) :** gate (SOC-01, SOC-02, SOC-04), DESIGN_REVIEW (UX-01 à UX-03), audits council et dev-senior (AUD-01 à AUD-03, SOC-03), clôture du milestone, go et publication (PUB-01 à PUB-05). Les plans ne contiennent aucune tâche `checkpoint:` pour ces points.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| APP-03 | Enregistrer le tri : masse triée écrite sur la ligne existante, lot À trier → Disponible | `completerLigne` (§Pattern 1), `controlerTri`, état fiche (§Pattern 4) ; la règle de statut gère déjà le passage (§Pattern 3) |
| APP-04 | Clôturer (éliminé avec motif, fusionné avec deux mouvements, introuvable) et annuler une clôture | Opération atomique complétion + ajouts (§Pattern 2), règle « Clôture annulée » déjà en parité (§Pattern 3), fusion (§Pitfalls 3, 4, 5) |
| APP-05 | Saisir un comptage ou un test de germination | Ajout d'une ligne TabTests par `ajouterLignes` existant (§Pattern 5), contrôle pur à écrire |
| APP-09 | Export, secours, installation sur base v2 ; installation directe avec la base v2 | Inventaire v1 restant (§Livraison), renommage `sorties` → `mouvements`, scripts, docs, `publication/`, migration rejouée (§Migration) |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- Tout en **français** (interface, messages, commentaires, commits `type(scope): sujet`).
- Logique métier dans des modules **purs** `src/domaine/`, testés sans DOM ; toute donnée entrante validée avant usage ; masses en **grammes** ; couleurs par variables CSS (deux thèmes).
- Écriture **chirurgicale** dans le XML (JSZip) : jamais une formule, une mise en forme conditionnelle ou une validation touchée ; `fullCalcOnLoad` forcé ; aucune bibliothèque qui réécrit le classeur.
- Absence de capacité = jamais l'état le plus permissif.
- Dépôt GitHub **public** sans aucune donnée de l'utilisatrice ; `donnees/` ignoré ; garde d'anonymat locale (`donnees/garde/empreintes-listes.json`).
- Expressions régulières avec `[0-9]` (jamais `\d`) ; scripts de plus de 3 lignes écrits avec Write puis exécutés (Windows).
- Travail via GSD (`/gsd:execute-phase`) ; `.planning/` écrit par les commandes GSD seulement ; un plan ne contient aucun `checkpoint:` pour gate/audits/publication.
- Skill de projet `gsd-file-manuelle` : l'inventaire à jour est **B1** (valeur consommée), `<blocking kind="B1" consumer="...">` obligatoire sur la tâche checkpoint.
- Tests retirés ou transformés : décision datée à consigner (SOC-02) ; les SUMMARY de la phase 6 le font déjà (même pratique).
- Ne rien ouvrir sous `donnees/` pendant la recherche (respecté) ; `donnees/source/` ne contient aujourd'hui que le classeur du 15 octobre, **l'inventaire à jour n'y est pas encore**.

## Summary

La phase 7 ne demande aucune nouvelle bibliothèque : tout se construit sur les briques de la phase 6 (`ajouterLignes`, `ecrireLignesV2`, `enregistrerMouvement`, `sortiesStore`, `calculerVue`). Le seul vrai travail de fond est `completerLigne` : écrire dans des cellules **vides mais existantes** d'une ligne déjà remplie du tableau `TabStock`, et pouvoir, dans la **même** régénération du zip, ajouter des lignes à `TabMouvements` (fusion). L'architecture à retenir est un **noyau d'opération unique** (`appliquerOperation`) dont `ajouterLignes` devient une fine enveloppe, plus une fonction pure `completerCellulesV2` à côté de `ecrireLignesV2`. La relecture, le contrôle d'intégrité (`comparerParties`), la vérification des patchs (`annulerPatchs`) et le dépôt (verrou, accusé perdu, `base_modifiee`) sont réutilisés tels quels.

Bonne nouvelle vérifiée dans le code : **la règle « Clôture annulée » existe déjà partout** (`calculerStatutV2` dans `statut.ts`, formule Excel de la colonne Statut dans `colonnesV2.ts`, cas 13 de `verite.json`). Il n'y a rien à ajouter à la règle ni à la formule, seulement à prolonger la table de vérité si on veut couvrir « annulée + clôture texte » ; la parité reste à zéro écart sans toucher au classeur. Le vrai piège est ailleurs : après une annulation, la cellule Clôture reste remplie, donc la fiche ne doit **pas** proposer « Clôturer le lot… » (D-06), sinon `completerLigne` refusera `cellule_non_vide`.

Côté livraison, le code de l'app (export, secours, dépôt, signature) est **déjà v2** ; ce qui reste câblé v1 est l'outillage : `scripts/base/preparer-transmission.ts` (source par défaut v1), `scripts/recette/produire-base-livraison.ts` (source `mini-classeur.xlsx` v1 : **cassé** car `signerClasseur` refuse le v1), `produire-export-signe.ts`, `verifier-export.ts` (`--depuis`/`--sorties-depuis` sur les tableaux v1), `produire-classeur-recette.ts` (v1), `verifier-excel-com.ps1`/`verifier-signature-com.ps1` (chemins v1), `INSTALLATION.md`/`GUIDE.md`/aide de l'app, et `ResumeExport.sorties`. La migration rejouée s'enchaîne en sept commandes déjà existantes (préparation v1 par COM, rapport d'anomalies, plan seul, migration complète, porte COM, transmission signée, tests réels) ; il faut les **empaqueter dans un script idempotent** écrit avant l'arrivée du fichier.

**Primary recommendation:** noyau `appliquerOperation` (complétions + ajouts, une seule régénération du zip) → domaine pur `src/domaine/gestes/` → `base/enregistrerGeste.ts` (queue commune extraite d'`enregistrerMouvement`) → `gesteStore` + panneau de geste dans `FicheLotVue` → livraison v2 → plan bloquant B1 de l'inventaire en dernière vague.

## Standard Stack

Aucune nouvelle dépendance. Versions réellement installées (package.json) : `jszip 3.10.2`, `xlsx` SheetJS CE 0.20.3 (lecture seule), `zod 4.6.7`, `zustand 5.1.0`, `react 19.3.1`, `vitest 5.1.2`, `fast-check 4.11.0`, `jsdom 26.1.0`, `@testing-library/react 16.3.3`, `tsx 4.23.15`, `lucide-react 1.87.0`. Node du poste : 24.14.1, npm 11.11.0.

### Core
| Module existant | Rôle dans la phase | À faire |
|---|---|---|
| `src/domaine/xlsx/cellules.ts` | `localiserCellule`, `construireCellule`, `annulerPatchs`, `ErreurEcriture` | Ajouter les codes `ligne_introuvable`, `identifiant_ambigu`, `precondition_echouee`, `colonne_non_completable` à `CodeErreurEcriture` |
| `src/domaine/xlsx/ecritureV2.ts` | `ecrireLignesV2`, `verifierAccordV2`, `typeConforme` | Ajouter `completerCellulesV2` (pure) ; exporter `typeConforme` |
| `src/domaine/xlsx/ajouterLignes.ts` | Écriture multi-tables atomique + relecture | Extraire le noyau en `appliquerOperation` ; `ajouterLignes` reste l'API publique (aucun test existant à casser) |
| `src/base/enregistrerMouvement.ts` | Queue d'écriture (dépôt, accusé perdu, relecture) | Extraire la queue commune (`confirmerEcriture`) |
| `src/store/sortiesStore.ts` | Modèle du store de geste | Copier la structure dans `gesteStore.ts` |
| `src/domaine/stock/statut.ts`, `vueLots.ts` | Règle de statut et vue calculée | Aucune modification de règle (voir Pattern 3) |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Retrouver la ligne par `lireTables` (SheetJS) | Index de chaînes partagées + scan regex de la colonne Identifiant | Plus rapide (~50 ms au lieu de ~0,5–1 s sur la vraie base) mais ajoute un lecteur de `sharedStrings.xml` à tester (texte riche `<r>`, entités, `xml:space`). Retenir `lireTables` : un seul chemin de lecture, déjà éprouvé, et le coût est négligeable face au dépôt réseau. Optimiser seulement si un geste devient gênant (discrétion D-… « accélération de `lireClasseurV2` ») |
| Dupliquer la queue d'écriture dans `enregistrerGeste.ts` | Extraire `confirmerEcriture` partagée | Dupliquer est sans risque pour les ~40 tests d'`enregistrerMouvement.test.ts` mais double ~100 lignes critiques (accusé perdu). Retenir l'extraction, protégée par ces tests |

**Installation :** aucune. `npm ci` du gate suffit.

## Architecture Patterns

### Recommended Project Structure
```
src/domaine/xlsx/
├── ecritureV2.ts          # + completerCellulesV2 (pure, sur chaînes)
├── operation.ts           # NOUVEAU : appliquerOperation({completions, ajouts}) = noyau commun
├── ajouterLignes.ts       # enveloppe mince autour d'appliquerOperation (API inchangée)
└── completerLigne.ts      # NOUVEAU : localisation par identifiant, liste figée, préconditions
src/domaine/gestes/        # NOUVEAU, pur, sans DOM
├── controlerTri.ts        # tri et masse triée (même contrôle)
├── controlerCloture.ts    # éliminé / fusionné / introuvable + construction des 3 écritures
├── controlerAnnulationCloture.ts
├── controlerTest.ts       # comptage / germination
└── types.ts               # DemandeGeste, OperationGeste, problèmes
src/base/
├── confirmerEcriture.ts   # NOUVEAU : queue commune (depot.enregistrer, accusé perdu, relecture)
├── enregistrerMouvement.ts# utilise confirmerEcriture
└── enregistrerGeste.ts    # NOUVEAU
src/store/gesteStore.ts    # NOUVEAU (modèle : sortiesStore)
src/ui/stock/
├── PanneauGeste.tsx       # conteneur, focus, états §15.7
├── GesteTri.tsx · GesteCloture.tsx · GesteTest.tsx · GesteAnnulerCloture.tsx
└── FicheLotVue.tsx, MenuAutresActions.tsx, BlocsFicheLot.tsx (bouton « Saisir un test »)
```

### Pattern 1 : `completerLigne` = noyau pur + enveloppe zip

**What:** `completerCellulesV2(xml, schema, spec, ligne, valeurs)` (pure, comme `ecrireLignesV2`) : pour chaque colonne de la liste figée, `localiserCellule(xml, `${lettre}${ligne}`)`, la forme doit être `^<c r="REF"(?: s="N")?(?:/>|></c>)$` (cellule vide), puis `construireCellule(ref, style, valeur)` ; application des remplacements de la fin vers le début ; rend `{xml, patchs}`. La validation des types réutilise `typeConforme` d'`ecritureV2.ts` (date → `{type:'date', serie}`, masse → `nombre`, textes → `texte`).

**Liste figée (D-02), en entêtes de SPEC_V2 :** `Masse triée (g)`, `Date de tri`, `Clôture`, `Motif de clôture`, `Fusionné dans`, `Date de clôture`, `Clôture annulée`. Toute autre colonne (calculée ou non) lève `colonne_non_completable`/`colonne_formule`. Constantes dérivées de `tableV2('TabStock')` (jamais de lettre en dur).

**Localisation par identifiant (sur les octets, pas sur l'écran) :** `lireTables(bytes, {tables:['TabStock'], saisieSeulement:true})` ; filtrer `valeurs['Identifiant']` par `cleIdentifiant` (même règle que la vue : comparaison sans casse). Exiger **exactement une** correspondance et que son numéro de ligne soit celui attendu (`ligneAttendue` fournie par l'écran = `LotV2.ligne`) ; sinon `identifiant_ambigu` ou `ligne_introuvable`. Une lecture de table unique évite le coût de `lireClasseurV2`.

**Précondition métier `attendu` :** objet `{ [entête]: null | valeur }` comparé aux valeurs relues **de cette ligne** juste avant l'écriture (ex. tri : `Masse triée (g)=null`, `Clôture=null` ; clôture : `Clôture=null`, `Masse…` inchangée ; annulation : `Clôture≠null` et `Clôture annulée=null`). Un échec lève `precondition_echouee` (message « Ce lot a changé entre-temps »). C'est la garde qui rend une **reprise après accusé perdu sûre** : si la première écriture a réussi, la cellule n'est plus vide et l'opération entière est refusée (aucun doublon de mouvements de fusion).

**Contrôle supplémentaire peu coûteux :** après écriture, `annulerPatchs(xmlNouveau, patchs) === xmlAncien` prouve que la feuille ne diffère que par les patchs (helper déjà dans `cellules.ts`).

**Relecture :** `lireTables(nouveau, {tables:['TabStock', …], saisieSeulement:true})` : (a) chaque cellule écrite relue égale à la valeur écrite (même comparateur que `ajouterLignes` : texte normalisé `\r\n`, nombre à 1e-9, date = série) ; (b) **toutes les autres colonnes de saisie de la ligne égales au relevé d'avant** ; (c) lignes voisines inchangées couvert par `comparerParties` + `annulerPatchs`.

### Pattern 2 : une seule opération atomique (complétion + ajouts)

**What:** `appliquerOperation(bytes, { completions: CompletionLigne[], ajouts: LigneAEcrire[] })`. Le corps actuel d'`ajouterLignes` (ouvrir le zip, `detecterFormat === 'v2'`, `lireSchemasTables`, calculer **toutes** les feuilles avant la moindre régénération, `regenererClasseur`, `comparerParties` avec seules les feuilles cibles modifiées, relecture) devient ce noyau ; on y ajoute l'étape complétion **avant** les ajouts (si les deux visent la même feuille, appliquer la complétion d'abord : `ecrireLignesV2` recalcule la première ligne libre sur le XML déjà complété). Les feuilles sont un `Map<chemin, xml>` : une feuille touchée par plusieurs étapes est transformée en séquence.

**Fusion :** une seule opération = `completion(TabStock, source: Clôture='Fusionné', Fusionné dans=<dest>, Date de clôture)` + `ajouts: [TabMouvements fusion sortie (source), TabMouvements fusion entrée (dest)]`. Si l'un des trois échoue (cellule non vide, lignes épuisées, relecture), **rien n'est écrit** : le zip n'est régénéré qu'une fois, après tous les calculs, et `depot.enregistrer` n'est appelé qu'avec ce résultat.

**Résultat :** `{ bytes, lignes: Record<NomTableV2, number[]>, patchs, cheminsFeuilles, lignesCompletees: number[] }`. `ajouterLignes` renvoie le même type qu'aujourd'hui (aucun test d'`ajouterLignes*.test.ts` ne bouge).

### Pattern 3 : règle de statut et « Clôture annulée » (VÉRIFIÉ, rien à ajouter)

- `statut.ts` `calculerStatutV2` : `cloturee && !annulee` → la clôture ; sinon Masse inconnue / À trier / Épuisé / Disponible. La notion « annulée » est déjà prise en compte (test `statut.test.ts` lignes 49-61 ; `verite.json` cas « 13 clôture annulée »).
- Formule Excel (`colonnesV2.ts`, colonne Statut) : `IF(AND([@Clôture]<>"",[@[Clôture annulée]]=""),[@Clôture], …)`. Identique.
- `vueLots.ts` passe `clotureAnnulee` à `calculerStatutV2`. `vueLots.parite.test.ts` rejoue `verite.json` contre l'oracle TS ; la parité Excel est jouée par COM (phase 5).
- **À faire seulement :** (1) ajouter à `verite.json` un cas « clôture annulée + masse triée vide » (→ À trier) et « annulée + restant ≤ 0 » (→ Épuisé) si on veut verrouiller le comportement après geste ; la table sert d'oracle commun TS/Excel, toute nouvelle ligne doit aussi passer la porte COM de parité (`tests/migration/parite-fixture.test.ts` et `verifier-*-com.ps1`). (2) Modifier `construireFicheLot.actions()` : après une annulation, `lot.cloture !== null` mais le statut redevient calculé ; **ne pas offrir « Clôturer le lot… »** quand `lc.lot.cloture` est non vide (limite D-06), afficher « Cette clôture a été annulée : une nouvelle clôture se fait dans Excel. »
- `Épuisé (historique)` (clôture issue de la migration) se traite comme toute clôture : « Annuler la clôture… » seul.

### Pattern 4 : écrans (FicheLotVue, menu, panneau)

État actuel (code lu) : `ficheLot.ts` expose `ActionFiche = 'enregistrer_sortie'` et `AutreAction = 'corriger_masse'` ; `actions(lc)` rend pour À trier / Masse inconnue / clôturé : aucune action, juste un texte ; `MenuAutresActions.tsx` n'a que `corriger_masse` (appelle `ouvrirSortie(ligne, "ajustement d'inventaire")`) et un vrai menu clavier (flèches, Échap, `role="menu"`) à conserver.

Cible (§15.5, tableau) :

| Statut | `actionPrincipale` | `autresActions` |
|---|---|---|
| À trier | `enregistrer_tri` | `saisir_test`, `sortie_brut`, `cloturer` |
| Masse inconnue | `enregistrer_masse_triee` | `saisir_test`, `cloturer` |
| Disponible | `enregistrer_sortie` | `saisir_test`, `corriger_masse`, `cloturer` |
| Épuisé | aucune | `saisir_test`, `corriger_masse`, `cloturer` |
| Clôturé | aucune | `annuler_cloture` (remplace le menu) |
| Clôture annulée (lot rouvert) | selon statut calculé | idem sans `cloturer` |

`FicheLotVue` : le bouton principal devient générique (sortie ouvre Sorties, tri/masse triée ouvrent le panneau). Le **panneau de geste remplace le bloc d'actions** (`div.fiche-actions`), un seul à la fois, titre du geste, 2 à 4 champs, « Annuler » et le bouton qui dit ce qu'il fait ; focus sur le premier champ à l'ouverture, retour au bouton d'origine à la fermeture (§15.10). `BlocTests` reçoit un bouton « Saisir un test » (ouvre le même panneau). « Sortie de brut… » appelle `ouvrirSortie(ligne)` (la case brut est dans le formulaire des Sorties ; `preremplirLot` remet `brut=false`, donc prévoir un paramètre `brut` ou accepter que l'utilisatrice coche la case).

À créer :
- `gesteStore.ts` (modèle `sortiesStore.ts`) : `geste: {type, ligne} | null`, formulaire par geste, `controler()`, `valider()`, `enregistrementEnCours`, `bloqueJusquaRelecture`, `dernierResultat`, mêmes garde-fous (`prendreEcriture`, `assurerBaseAJour`, `remplacer`/`marquerARelire`, abonnement à `relectures`). **`DetenteurEcriture` dans `baseStore.ts` doit gagner la valeur `'geste'`** (aujourd'hui `'reception' | 'sortie' | 'restauration'`). Le panneau se ferme si `ligne` change ou si le lot disparaît de la vue.
- `base/enregistrerGeste.ts` : `DemandeGeste` = `{type:'tri'|'masse_triee', ligne, masseTexte, dateIso} | {type:'cloture', …} | {type:'annulation_cloture', …} | {type:'test', …}` ; mêmes issues que `IssueMouvement` (`enregistree` / `refusee` / `incertaine`) avec les codes d'`ErreurEcriture` supplémentaires.
- Composants `GesteTri`, `GesteCloture`, `GesteTest`, `GesteAnnulerCloture` + CSS dans `stock.css`/`statut.css` (tokens existants uniquement : §15 interdit tout nouveau token ; `verifier-tokens.mjs` du gate le vérifie).
- `ChampLot` a un `id="sortie-lot"` et un libellé « Lot » **en dur** : ajouter des props `id` et `libelle` pour l'utiliser dans « Fusionné dans » (deux champs sur la même page sinon `id` en double).

États §15.7 à couvrir par des tests d'écran : bouton occupé « Enregistrement… » sans affichage optimiste ; cellule déjà remplie (`cellule_non_vide`/`precondition_echouee`) → « Ce lot a déjà une masse triée : corrigez-la par un ajustement » ; lot de fusion introuvable → « Aucun lot ABC-26 15 04 » ; base en lecture seule (`permission()` de `sortiesStore`, via `calculerDisponibilites`) : geste **désactivé avec sa raison** ; base en repli ou à relire : refus. « Aha » du cycle : le tampon `À TRIER` quitte l'étiquette en direct (aperçu : passer `tampon={null}` à `EtiquetteLot` quand la masse tapée est valide ; animation ≤ 400 ms, aucune si `prefers-reduced-motion`).

### Pattern 5 : contrôles purs des gestes (règles prescrites)

Tout dans `src/domaine/gestes/`, sur `VueBase` + `ListesV2`, sans DOM, mêmes types de problèmes que `controlerMouvement` (`{code, champ, gravite, message}`), masses lues par `analyserPoids` (virgule française, 2 décimales).

- **Tri / masse triée (D-04) :** lot trouvé par identifiant exact (`vue.parCle`, un seul), statut ∈ {À trier, Masse inconnue}, `lot.masseTrieeG === null` ; masse `> 0` (strictement) ; date de tri ≤ aujourd'hui (erreur), < réception (avertissement), très ancienne (< 2016, avertissement comme `controlerMouvement`) ; **avertissement** (pas blocage) si masse triée > masse brute. Écrit `Masse triée (g)` + `Date de tri`.
- **Clôture (D-05) :** lot non clôturé et `lot.cloture === null` (sinon refus « déjà clôturé… ») ; `Éliminé` → motif ∈ `listes.motifs` obligatoire, écrit `Clôture`, `Motif de clôture`, `Date de clôture` ; `Introuvable` → `Clôture`, `Date de clôture` ; `Fusionné` → voir Pitfalls 3 à 5. `Épuisé (historique)` n'est pas proposé (réservé à la migration). Date de clôture défaut aujourd'hui.
- **Annulation de clôture (D-06) :** exige `lot.cloture !== null` et `lot.clotureAnnulee === null` ; écrit `Clôture annulée` = date (défaut aujourd'hui, ≥ date de clôture sinon avertissement). Confirmation en deux temps dans l'UI (mêmes mots que le Secours).
- **Test (D-07) :** `Type` ∈ `listes.typesTest` (`comptage`, `germination`, valeurs écrites en **minuscules** comme la liste : la formule Excel compare sans casse mais `dernierTest` TS lit `type?.toLowerCase()`), date requise ≤ aujourd'hui, comptage → `Graines par gramme` > 0 (nombre, décimales permises), germination → taux saisi en % dans [0 ; 100], **écrit en fraction** (÷ 100, arrondi à 4 décimales avant écriture : `formaterNombre` refuse les exposants, un résultat comme `1e-7` lèverait `valeur_invalide`). Colonne `Source` laissée vide. Écrit une ligne `TabTests` via l'ajout (aucune complétion). Doublon exact (même lot, date, type, valeur) : avertissement.

### Anti-Patterns to Avoid
- **Écrire depuis les données de l'écran sans revérifier les octets** : la vue peut être en retard ; `completerLigne` relit et compare `attendu` sur les octets, après `assurerBaseAJour`.
- **Deux écritures pour la fusion** (clôture puis mouvements) : une coupure entre les deux laisse un lot « Fusionné » sans mouvement. Une seule `appliquerOperation`.
- **Retrouver la ligne par numéro de lot ou par la seule ligne affichée** : D-02 exige l'identifiant ; l'identifiant en double (`identifiantEnDouble`) doit refuser le geste avec le message déjà utilisé par `controlerMouvement` (`lotEnDouble`).
- **Réécrire `Clôture`** pour une nouvelle clôture après annulation : la cellule n'est pas vide, `completerLigne` refuse ; ne pas contourner.
- **`DOMParser`/`XMLSerializer` sur les feuilles** : interdit (CLAUDE.md, §3 de la pile).
- **Masse de fusion arrondie au centième** alors que le restant est calculé à 3 décimales (Pitfall 4).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Remplacer une cellule dans le XML | un nouvel éditeur XML | `localiserCellule` + `construireCellule` + patchs de `cellules.ts` | Déjà éprouvés (propriétés fast-check dans `ecritureV2.proprietes.test.ts`) ; échappements, `xml:space`, `_xHHHH_` |
| Annuler/prouver les patchs | comparaison ad hoc | `annulerPatchs` | Prouve que la feuille ne diffère que par les cellules patchées |
| Intégrité du zip | comparaison d'octets du zip | `comparerParties` (octets décompressés) | JSZip recompresse différemment |
| Relecture de contrôle | un lecteur dédié | `lireTables(..., {saisieSeulement:true})` | Même lecteur que `ajouterLignes` |
| Queue d'écriture (verrou, `base_modifiee`, accusé perdu) | une copie | extraire et réutiliser celle d'`enregistrerMouvement` | `depot.enregistrer` porte le verrou et la comparaison de `seq` |
| Statut, restant, derniers tests | recalcul dans l'écran | `calculerVue` / `calculerStatutV2` | Parité Excel ; le statut vient de la vue, jamais de l'écran (D-23 phase 6) |
| Lecture d'un poids français | `parseFloat` | `analyserPoids` | Virgule, centièmes, refus des exposants |
| Date du jour locale | `new Date().toISOString()` | `serieDuJourLocal(horloge())` | Fuseau UTC+11 de la Nouvelle-Calédonie |
| Champ « Lot » avec suggestions | un nouveau composant | `ChampLot` (avec props `id`/`libelle`) | Jamais de choix silencieux |
| Statut visuel | nouvelle pastille | `PastilleStatut`, `EtiquetteLot` | Aucun nouveau token (§15) |

**Key insight:** la sûreté vient de la **superposition de gardes** déjà présentes (valeurs vides, patchs uniques, intégrité par partie, relecture, verrou, seq). `completerLigne` n'ajoute qu'un maillon : la précondition `attendu` sur la ligne relue.

## Runtime State Inventory

Cette phase n'est **pas** un renommage, mais le plan bloquant de l'inventaire est une migration de données. Inventaire de l'état d'exécution :

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | Base livrée = fichier `SIRAS_base_AAAAMMJJ.xlsx` (signé) ; chez l'utilisatrice, `db` pointeur `base/pointeur` + `assets` : **aucun** (pas encore installée, décision du 08/12, PROJECT.md) ; chez Tanguy, l'artifact de test v0.1.0 contient une base **v1** (le dépôt lève `format_ancien`) | Aucune migration de données utilisateur. Le test de Tanguy sur v0.1.0 reste sur v1 : la mise à jour de cet artifact vers v0.2.0 afficherait `format_ancien`. **Ne pas** mettre à jour l'artifact de test sans le réinstaller à neuf avec la base v2 (voir Open Question 1) |
| Live service config | Aucune (pas de service externe). Capacités déclarées dans `capabilities.json` : `sample` (images), `assets`, `db`, `downloads` : inchangées | Aucune |
| OS-registered state | Aucun (Excel COM lancé par script, instance propre, jamais attachée) | Aucune |
| Secrets/env vars | Variables facultatives de dev : `SIRAS_ANNEXE_SOURCE`, `SIRAS_BASE`, `SIRAS_V2`, `SIRAS_CLASSEUR` ; aucun secret | Aucune |
| Build artifacts | `publication/` (suivi par git, noms de fichiers hachés) et `dist/` ; `donnees/` ignoré ; `publication/A_PUBLIER.json` | Régénérer `publication/` (`npm run publication`) **en dernier**, après tout changement de code ; `tests/publication.test.ts` casse si le manifeste diverge |

## Livraison v2 (APP-09) : ce qui est encore câblé v1

Constaté dans le code (grep + lecture) :

| Fichier | État | Action |
|---|---|---|
| `src/domaine/base/signature.ts` | v2 (signature « 2 »), mais `ResumeExport.sorties` (commentaire « renommage en phase 7 ») | Renommer `sorties` → `mouvements` ; adapter `Secours.tsx` (l.127), `signature.test.ts` (l.92), `Secours.test.tsx` (l.87, 154), `tests/reel/signature-reelle.test.ts` (l.25), `scripts/recette/verifier-export.ts` (l.41) |
| `src/ui/reglages/Secours.tsx` | affiche déjà « mouvement » | Passe sur le champ renommé |
| `src/ui/base/formaterVersion.ts` + `VersionsBase.tsx` | `Effectifs.sorties`, mot par défaut `'sortie'` | Renommer le champ en `mouvements`, mot par défaut `'mouvement'` ; tests `formaterVersion.test.ts`, `VersionsBase.test.tsx` |
| `src/ui/export/EcranExport.tsx` | v2, rien de v1 | Aucun changement de code ; ajouter test « export d'une base après geste » si utile |
| `src/ui/aide/contenuAide.ts` | sections « Enregistrer une sortie », « Corriger une sortie » (vocabulaire cycle 1) | Ajouter « Enregistrer le tri », « Clôturer un lot / Annuler la clôture », « Saisir un test » ; renommer « sortie » → « mouvement » où le §15.9 l'exige (l'écran/rail « Sorties » garde son nom) ; adapter `EcranAide.test.tsx` |
| `scripts/base/preparer-transmission.ts` | source par défaut `donnees/prepare/Stock_graines_base_v1.xlsx` (v1 : `signerClasseur` lève) | Défaut → `donnees/migration/Stock_graines_v2.xlsx` ; afficher aussi le nombre de mouvements ; refuser un v1 avec un message clair |
| `scripts/recette/produire-base-livraison.ts` | source `tests/fixtures/mini-classeur.xlsx` (v1) : **cassé** | Source `CHEMIN_MINI_V2` (`tests/fixtures/v2/mini-v2.xlsx`) |
| `scripts/recette/produire-export-signe.ts` | `SIRAS_BASE` défaut v1 | Défaut v2 |
| `scripts/recette/verifier-signature-com.ps1` | chemins `donnees\prepare\recette-signature\` | Garder (indépendant du format) ; le valider avec un export v2 |
| `scripts/recette/verifier-export.ts` | `--depuis` (`lignesAjoutees.ts`) et `--sorties-depuis` (`sortiesAjoutees.ts`) lisent `colonnes.ts` v1 et `TabSorties` | Remplacer par un contrôle v2 des lignes ajoutées par tableau (modèle : `produire-classeur-recette-v2.ts`) ou retirer les options avec décision datée et leurs tests (`lignesAjoutees.test.ts`, `sortiesAjoutees.test.ts`) |
| `scripts/recette/produire-classeur-recette.ts`, `verifier-excel-com.ps1` | v1 (base préparée v1, `TabSorties`) | Remplacer par `produire-classeur-recette-v2.ts` (déjà là) étendu aux gestes (tri, clôture, fusion, test) + porte COM v2 ; retirer les v1 |
| `scripts/recette/generer-empreintes.ts`, `verifier-anonymat.ts` | lisent le **classeur v1** (`lireClasseur`) | Conserver tel quel : l'inventaire brut transmis par Tanguy est un classeur v1 (voir Migration) |
| `scripts/dev/annexeDev.ts` | choisit `donnees/prepare/Stock_graines_base_v2.xlsx` sinon la mini v2 | Déjà v2 ; après la migration, copier la base v2 à cet emplacement pour la recette |
| `src/domaine/base/annexe.ts` | `FORMAT_ANNEXE = 'siras-base-v1'` | **Ne pas renommer** : c'est l'enveloppe JSON de l'annexe (nom, sha256, b64), pas le format du classeur ; `preparer-annexe.ps1` et `depot.demarrer` en dépendent. Documenter pour éviter une fausse alerte d'audit |
| `INSTALLATION.md` | structurellement correct (annexe, `base/pointeur`, mise à jour) ; ne cite aucun format | Ajouter une ligne précisant que la base transmise est au **format 2** et que la mise à jour d'une installation v1 est refusée (`format_ancien`) ; `tests/livraison.test.ts` garde `base/pointeur`, `"base/SIRAS_base.json": null`, « ne retire PAS l'annexe » : conserver ces phrases |
| `GUIDE.md` | « enregistrer une sortie et la corriger », « vos sorties » | Réécrire avec les gestes v2 (tri, mouvements, clôture, test) ; **sans** les mots interdits par `tests/livraison.test.ts` (`artifact`, `db`, `seq`, `npm`) ; garder les deux phrases à coller mot pour mot |
| `publication/` | précompilé de v0.1.0 | `npm run publication` en dernière tâche de code (build + `spike:build` + copie + `A_PUBLIER.json`) ; commit `chore(07-NN): publication régénérée` comme aux phases précédentes |
| `scripts/verifier-dist.mjs` | gardes en place (factice, `.map`, base64 ≥ 100 000, `SIRAS_MIGRATION_V2_c41e`) | Rien à changer ; **les nouveaux modules `gestes/` ne doivent pas importer `src/domaine/migration/`** (`tests/migration/isolation.test.ts`) |

La version `package.json` (0.1.0) et le CHANGELOG sont du ressort d'ARTHEMIS (PUB-01), pas des plans ; la version n'est pas incrustée dans le bundle (grep `0.1.0` dans `src/` : aucun résultat).

## Migration rejouée sur l'inventaire à jour (plan bloquant B1)

### Chaîne exacte, vérifiée dans les scripts

L'entrée de `migrer.ts` est une **base v1 « préparée »** (`donnees/prepare/Stock_graines_base_v1.xlsx`), pas le classeur brut. Le brut passe d'abord par `preparer-base.ps1` (COM, étend `TabStock` à 3 994 lignes, remplace les plages `$2994`/`$622`/`$615`). Séquence à rejouer (PowerShell, depuis la racine du projet, journalisée) :

1. **Dépôt du fichier** sous `donnees/source/` (action humaine B1 ; état ARTHEMIS `inventaire-a-jour` à lever). Calculer son sha256 et le noter au journal.
2. **Préparation v1 :** `powershell -NoProfile -ExecutionPolicy Bypass -File scripts\base\preparer-base.ps1 -Source "donnees\source\<inventaire>.xlsx" -Cible "donnees\prepare\inventaire\Stock_graines_base_v1.xlsx" -Journal "donnees\prepare\inventaire\preparer-base.json"` (la source n'est jamais ouverte en écriture ; le journal compare les comptes avant/après).
3. **Rapport d'anomalies v1 :** `npx tsx scripts/base/rapport-anomalies.ts` (voir ses arguments avant usage).
4. **Plan seul, avec les décisions existantes :** `npx tsx scripts/migration/migrer.ts --source "donnees/prepare/inventaire/Stock_graines_base_v1.xlsx" --decisions "donnees/migration/decisions.json" --sortie "donnees/migration/inventaire" --nom "Stock_graines_v2.xlsx" --plan-seulement`. Les décisions portent `ligneV1` **et** `numeroLot` : si l'inventaire a déplacé des lignes, `construirePlan` **refuse** (garde « protège le rejeu sur l'inventaire à jour », `decisions.ts`). Code de sortie 2 = refus : il faut alors mettre à jour `decisions.json` (hors dépôt) avec Tanguy avant de continuer.
5. **Migration complète :** même commande sans `--plan-seulement` (construction Excel par COM ≈ 25 s, contrôle ≈ 40 s ; code de sortie 0 = verdict positif ; 1 = échec ; 2 = refus). Écrit `plan.json`, `RAPPORT_ANOMALIES_V2.md`, `RAPPORT_CONTROLE.md`, CSV, `controle.json` (verdict, empreinte de contenu) et le classeur v2.
6. **Porte COM de réouverture :** `powershell -NoProfile -ExecutionPolicy Bypass -File scripts\migration\verifier-v2-com.ps1 -Classeur "<v2>" -Plan "<plan.json>" -Journal "<verifier-com.json>"` (**n'est pas** lancée par `migrer.ts` ; attendu : 65 contrôles, 0 écart).
7. **Contrôle croisé à zéro écart :** parité TS/Excel = 0, écarts au plan = 0, cellules en erreur = 0, résidu de masse = 0, 0 écart non expliqué de restant ; **rejeu à l'identique** (même condensat de plan, même empreinte de contenu) en relançant 5 avec un autre `--sortie`.
8. **Transmission signée :** `npx tsx scripts/base/preparer-transmission.ts "donnees/migration/inventaire/Stock_graines_v2.xlsx"` (après correction du défaut v1 de l'argument) → `donnees/prepare/transmission/SIRAS_base_AAAAMMJJ.xlsx` : `signerClasseur` pose la signature « 2 », `fullCalcOnLoad` et `validerExportSiras` relit le fichier produit (comptes `LOTS`, `mouvements`, empreinte).
9. **Tests réels** sur le poste (déjà `skipIf` sans données) : `SIRAS_V2=<v2 inventaire>` pour `tests/reel/migration-v2.test.ts` et `lecture-v2-reelle.test.ts` ; `tests/reel/signature-*.test.ts` sur la base de transmission ; régénérer la garde d'anonymat `npx tsx scripts/recette/generer-empreintes.ts "<inventaire brut>"` (les listes ont pu changer) puis lancer `tests/anonymat-listes.test.ts`.
10. **Transmission à l'utilisatrice** par mail ou clé (hors chat, hors dépôt) : le fichier `SIRAS_base_*.xlsx`, consommé par `preparer-annexe.ps1` à l'installation. La première installation sur compte pro se fait **avec cette base** (APP-09).

### À préparer avant l'arrivée du fichier (idempotent)

- **Script d'enchaînement** `scripts/migration/rejouer-inventaire.ps1` (Write puis exécution ; sortie journalisée dans `donnees/migration/inventaire/rejeu-AAAAMMJJ.log`, relue par Claude) : paramètre unique `-Inventaire "<chemin>"` ; étapes 2 à 8 ; s'arrête au premier code ≠ 0 ; **jamais d'écrasement** de `donnees/prepare/Stock_graines_base_v1.xlsx` ni de `donnees/migration/Stock_graines_v2.xlsx` du 15 octobre (sorties sous des sous-dossiers `inventaire/`) pour garder la base de référence des tests réels (`tests/reel/*` épinglent 2 801 lots, 2 031 masses à zéro, première ligne libre 2 803 sur le classeur du 15 octobre). Il écrit en tête un **préflight** : `detecterFormat` = v1 (sinon refus : l'inventaire n'est pas au format attendu), noms de feuilles et de tableaux `TabStock`/`TabSorties`, plages fixes `2994`/`622`/`615` retrouvées (si l'inventaire a d'autres bornes, `preparer-base.ps1` ne les remplace pas : alerter), nombres de lots/sorties.
- **Comparatif** inventaire vs 15 octobre (comptes seulement, jamais de valeurs) : lots, lignes ajoutées/retirées, `numeroLot` des lignes visées par `decisions.json`.
- **Corriger `preparer-transmission.ts`** (défaut v2) et ajouter à sa sortie `MOUVEMENTS` ; lui donner un test (`scripts/base/preparer-transmission.test.ts` n'existe pas) sur la mini v2.
- **Test de non-régression de la chaîne** sur le mini (déjà : `tests/migration/bout-en-bout.test.ts`) : conserver ; ajouter un test du script d'enchaînement sur `tests/fixtures/mini-classeur.xlsx` v1 si le script est en TypeScript (un `.ps1` n'est pas testable en Vitest : préférer un orchestrateur `.ts` qui appelle les `.ps1` existants par `spawnSync`, comme `migrer.ts`).
- **Ne rien committer de `donnees/`** ; les rapports n'entrent jamais dans le dépôt (`tests/migration/gitignore-migration.test.ts` et `tests/gitignore-recette.test.ts` le gardent).

### Structure du plan bloquant (skill gsd-file-manuelle)

Un plan, dernière vague, `autonomous: false`, deux tâches :
1. `checkpoint:human-action` avec `<blocking kind="B1" consumer="07-NN/T2">` : « Tanguy dépose l'inventaire à jour sous `donnees/source/` et donne le chemin à Claude ». `<resume-signal>` : le chemin du fichier.
2. Tâche auto (consomme le chemin) : exécute `rejouer-inventaire.ps1 -Inventaire <chemin>`, relit le journal, vérifie les critères de réussite ci-dessus, produit `SIRAS_base_*.xlsx`. Critères de sortie : verdict positif, parité 0, COM 0 écart, rejeu identique, transmission validée par `validerExportSiras`, tests réels verts.

Le plan **ne contient aucune** tâche `checkpoint:` pour gate, audits, go ou publication.

## Common Pitfalls

### Pitfall 1 : cellule « vide » absente ou non conforme dans une ligne de lot
**What goes wrong:** `localiserCellule` lève `cellule_introuvable` (Excel n'émet pas `<c>` pour une cellule sans valeur ni style) ou `cellule_non_vide` (cellule `t="s"` pointant une chaîne vide, ou `<v></v>`).
**Why:** `ecrireLignesV2` ne cible que des lignes **libres préformatées** ; `completerLigne` cible une ligne **déjà remplie** dont certaines cellules, selon l'auteur du fichier (Excel via COM pour la base migrée, l'app via inlineStr), peuvent être absentes.
**How to avoid:** tester `completerLigne` sur trois sources : mini-v2, mini-v2 + lot écrit par l'app, et **le vrai classeur** (`tests/reel/gestes-reels.test.ts`, `skipIf`) en complétant un lot À trier, un lot Masse inconnue, un lot à clôturer. Si une cellule manque, **ne pas** l'insérer à la volée (hors périmètre « existante et vide ») : refus clair (`cellule_introuvable`) + test réel qui alerte tôt.
**Warning signs:** refus systématique sur la vraie base seulement.

### Pitfall 2 : lot À trier sans tampon qui tombe, ou statut qui ne change pas
**What goes wrong:** le geste réussit mais la fiche montre encore « À trier » : la base affichée n'a pas été remplacée.
**How to avoid:** comme `sortiesStore` : n'afficher le nouveau statut qu'après `baseStore.remplacer(issue.base)` (aucun affichage optimiste, §15.7) ; si `issue.base === null`, `marquerARelire`.

### Pitfall 3 : fusion sur un lot de destination inadapté
**What goes wrong:** une « fusion entrée » sur un lot À trier / Masse inconnue est perdue (restant = vide, la somme ne s'affiche pas) ; fusion d'un lot dans lui-même ; dans un lot déjà clôturé ; dans un lot en doublon d'identifiant.
**How to avoid (règles prescrites) :** destination = identifiant exact d'**un seul** lot, différent de la source, non clôturé (`famille !== 'cloture'`), avec `restantG !== null` (Disponible ou Épuisé). Source de la fusion : statut **Disponible** (restant > 0) ; pour un lot Épuisé, À trier ou Masse inconnue, ne pas proposer « Fusionné » (le texte du panneau l'explique) : D-05 ne définit les mouvements qu'avec un restant.

### Pitfall 4 : masse de fusion arrondie différemment des deux côtés
**What goes wrong:** `analyserPoids` arrondit au centième alors que `calculerRestantV2` arrondit à 3 décimales : écrire `342,13` pour un restant de `342,125` laisse un résidu de 0,005 g sur la source et fausse le destinataire.
**How to avoid:** écrire **exactement** `lot.restantG` (arrondi à 3 décimales par `arrondir3`) : `+restant` sur le source (« fusion sortie »), `-restant` sur le destinataire (« fusion entrée », masse négative qui ajoute, cf. `colonnesV2.ts`). `formaterNombre` accepte les décimales simples. Test fast-check : somme des deux mouvements = 0.

### Pitfall 5 : convention de texte et de date des mouvements de fusion
**Recommandation (à confirmer, même statut que 06-D1) :** date des deux mouvements = date de clôture ; `Porte sur` = `trié` ; `Remarques` : source « Fusion dans <identifiant destination> », destinataire « Fusion depuis <identifiant source> » ; pas de destination/chantier. Les types `fusion sortie` / `fusion entrée` sont déjà dans `TYPES_MOUVEMENT` et `Liste_TypesMouvement`. `construireAnnulation`/`TYPES_ANNULABLES` ne les reconnaissent pas : une fusion ne s'annule pas via l'écran Sorties (voulu).

### Pitfall 6 : « Annuler la clôture » d'un lot fusionné laisse les deux mouvements
**What goes wrong:** annuler la clôture « Fusionné » rend le source à son statut calculé, mais ses mouvements de fusion existent toujours : il passe **Épuisé** et le destinataire garde la masse reçue.
**How to avoid:** décision à prendre (Open Question 2) ; défaut prescrit : autoriser l'annulation, mais afficher dans la confirmation « Les mouvements de fusion restent écrits : corrigez les masses par un ajustement si besoin. » Ne pas écrire de mouvements inverses (hors D-06).

### Pitfall 7 : identifiant sans casse et doublons
La vue compare par `cleIdentifiant` (sans casse). Le contrôle de `completerLigne` doit utiliser **la même clé**, sinon `abc-260101` et `ABC-260101` seraient deux lignes pour l'un et une pour l'autre. Les suffixes `-B`/`-C` (D-13) rendent les identifiants uniques à l'installation ; un doublon créé plus tard dans Excel fait refuser le geste (message `lotEnDouble`).

### Pitfall 8 : accusé perdu pendant un geste
La reprise ne se fonde pas sur un journal mais sur la base relue (comme `enregistrerMouvement`). La fonction de vérification passée à la queue commune doit contrôler **toutes** les écritures de l'opération : cellules complétées de la ligne attendue **et** lignes de mouvements prévues (`premiereLigneLibre.TabMouvements`, +1). `relu.seq > base.seq` est nécessaire (un autre onglet ayant écrit la même chose reste un cas à traiter comme `base_modifiee`). Si l'opération a abouti, un clic de nouvelle tentative est refusé par `precondition_echouee` : message « Le geste a déjà été enregistré ».

### Pitfall 9 : performances des tests
La suite complète tourne ≈ 5 min (1 299 tests, 127 fichiers au 06-12). Les tests de gestes doivent utiliser **mini-v2** (quelques dizaines de lignes) et des fabriques (`tests/fabriques/classeurV2.ts`, `baseDeTestV2.ts`) ; limiter fast-check à `numRuns` ≈ 50 pour les propriétés d'écriture ; ne lire la vraie base que dans `tests/reel/` (`skipIf`). Les tests d'écran (jsdom) se font sur `etatPretV2(classeurV2(...))`, sans zip. La relecture `lireTables` d'une table coûte ≈ 0,5 s sur la vraie base : éviter plus d'un appel par test réel.

### Pitfall 10 : prettier/lint de l'espacement des nouveaux fichiers
Le gate lance `eslint . && prettier --check . && node scripts/verifier-tokens.mjs` : tout nouveau CSS doit n'utiliser que des variables de thème existantes ; tout nouveau `.ts`/`.tsx`/`.ps1`/`.md` doit passer prettier (le 06-15 a laissé deux fichiers non formatés : lancer `npm run format` en fin de plan).

### Pitfall 11 : tests à modifier ou retirer
`ficheLot.test.ts` (102 lignes), `FicheLotVue.test.tsx`, `MenuAutresActions.test.tsx` affirment aujourd'hui « aucune action » pour À trier/Masse inconnue/clôturé et « menu = Corriger la masse » : à **modifier** (changement de règle D-10), pas à supprimer ; consigner chaque modification de comportement dans le SUMMARY (SOC-02).

## Code Examples

### Noyau pur de complétion (esquisse prescriptive, mêmes primitives qu'`ecrireLignesV2`)
```ts
// Source : lecture de src/domaine/xlsx/ecritureV2.ts et cellules.ts (phase 6)
export const COLONNES_COMPLETABLES = [
  'Masse triée (g)', 'Date de tri', 'Clôture', 'Motif de clôture',
  'Fusionné dans', 'Date de clôture', 'Clôture annulée',
] as const;

export function completerCellulesV2(
  xml: string, schema: SchemaTableGenerique, spec: TableV2, ligne: number,
  valeurs: Readonly<Record<string, ValeurCellule>>,
): { xml: string; patchs: Patch[] } {
  verifierAccordV2(schema, spec);
  const remplacements: { debut: number; fin: number; patch: Patch }[] = [];
  for (const [nom, valeur] of Object.entries(valeurs)) {
    if (!(COLONNES_COMPLETABLES as readonly string[]).includes(nom))
      throw new ErreurEcriture('colonne_non_completable', `La colonne « ${nom} » ne se complète pas.`);
    const colonne = spec.colonnes.find((c) => c.entete === nom); // rôle saisie + typeConforme
    const lettre = schema.colonnes.find((c) => c.entete === nom)?.lettre;
    const ref = `${lettre}${ligne}`;
    const trouvee = localiserCellule(xml, ref);          // introuvable / multiple => erreur typée
    const forme = new RegExp(`^<c r="${ref}"(?: s="([0-9]+)")?(?:/>|></c>)$`).exec(trouvee.element);
    if (forme === null) throw new ErreurEcriture('cellule_non_vide', `La cellule ${ref} n'est pas vide.`);
    remplacements.push({ debut: trouvee.debut, fin: trouvee.fin,
      patch: { cellule: ref, avant: trouvee.element, apres: construireCellule(ref, forme[1], valeur) } });
  }
  let resultat = xml; // de la fin vers le début
  for (const r of [...remplacements].sort((a, b) => b.debut - a.debut))
    resultat = resultat.slice(0, r.debut) + r.patch.apres + resultat.slice(r.fin);
  return { xml: resultat, patchs: remplacements.map((r) => r.patch) };
}
```

### Opération atomique de fusion (forme de la demande)
```ts
// Source : composition d'ajouterLignes (phase 6) ; forme prescrite pour la phase 7
await appliquerOperation(bytes, {
  completions: [{
    table: 'TabStock', identifiant: source.identifiant, ligneAttendue: source.ligne,
    attendu: { 'Clôture': null, 'Clôture annulée': null },
    valeurs: { 'Clôture': texte('Fusionné'), 'Fusionné dans': texte(dest.identifiant),
               'Date de clôture': date(serie) },
  }],
  ajouts: [
    { table: 'TabMouvements', valeurs: { Identifiant: texte(source.identifiant), Date: date(serie),
        'Type de mouvement': texte('fusion sortie'), 'Porte sur': texte('trié'),
        'Masse (g)': nombre(restant), Remarques: texte(`Fusion dans ${dest.identifiant}`) } },
    { table: 'TabMouvements', valeurs: { Identifiant: texte(dest.identifiant), Date: date(serie),
        'Type de mouvement': texte('fusion entrée'), 'Porte sur': texte('trié'),
        'Masse (g)': nombre(-restant), Remarques: texte(`Fusion depuis ${source.identifiant}`) } },
  ],
});
```

### Store de geste : squelette d'exécution (calqué sur `sortiesStore.executer`)
Même ordre : refus si `bloqueJusquaRelecture` ou écriture en cours ; `permission()` ; `baseStore.prendreEcriture('geste')` ; `assurerBaseAJour()` (`repli`/`echec` → message) ; `enregistrerGeste(demande, {depot, base, horloge})` ; `finally libererEcriture` ; traitement des issues `enregistree` (`remplacer`/`marquerARelire`) / `refusee` (`baseRelue` → `remplacer`) / `incertaine` (`bloqueJusquaRelecture`).

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Une cellule = une opération d'ajout de ligne (v1 `ajouterLigne`, `TabSorties`) | Ajout multi-tables atomique (`ajouterLignes`) puis, en phase 7, complétion + ajouts atomiques | Phase 6 → 7 | La fusion est enfin atomique |
| `ResumeExport.sorties` | `ResumeExport.mouvements` | Phase 7 (D-11) | Textes et tests alignés sur le vocabulaire §15.9 |
| Gestes en v1 : « Enregistrer une sortie » seul | Gestes de vie : tri, test, clôture, annulation, fusion | Phase 7 | Menu et panneau |

**Deprecated/outdated :** `xlsx/lecture.ts`, `ajouterLigne.ts`, `ecriture.ts`, `modele/{types,colonnes,schemas}.ts` ne sont conservés que comme outillage de migration et de tests réels (06-15) ; `tests/isolation-v1.test.ts` interdit tout import v1 depuis `src/ui`, `src/store`, `src/base` : les nouveaux modules `gestes/`, `confirmerEcriture`, `enregistrerGeste` doivent le respecter.

## Open Questions

1. **Mise à jour de l'artifact de test v0.1.0 de Tanguy**
   - Connu : sa base rangée est v1 ; le dépôt refuse le format 1 (`format_ancien`, D-09/D-25) ; l'utilisatrice n'a pas d'installation.
   - Flou : la publication v0.2.0 « sur la même adresse » rendrait l'artifact de test inutilisable sans réinstallation.
   - Recommandation : le go (ARTHEMIS) prévoit une **nouvelle installation** de test avec la base v2 transmise ; pas de plan GSD, à consigner dans les notes de passation.
2. **Annuler la clôture d'un lot fusionné** (Pitfall 6)
   - Défaut prescrit : autoriser, avertir dans la confirmation, ne rien écrire d'autre. À valider par Tanguy si la fusion lui paraît devoir se défaire entièrement (alors : deux mouvements inverses dans la même opération, hors D-06).
3. **Clôture « Éliminé » avec stock restant**
   - Le texte §15.5 dit « 342 g restants partiront avec la clôture ». D-05 ne définit **aucun mouvement** pour Éliminé/Introuvable : prescription = clôture seule (le statut devient « Éliminé », le restant calculé reste dans le classeur sans effet de total). À confirmer si Tanguy attendait un mouvement « élimination » du restant.
4. **Forme exacte de l'inventaire**
   - Connu : attendu = même classeur v1 mis à jour (feuilles Stock/Sorties/Listes).
   - Flou : bornes des plages, lignes déplacées (garde `numeroLot` des décisions), nouveaux doublons ou nouvelles espèces hors liste (décisions supplémentaires).
   - Recommandation : le préflight du script et le plan seul (étape 4) tranchent avant la construction ; tout refus (code 2) remonte à Tanguy avec des comptes, jamais des valeurs.
5. **« Sortie de brut… » depuis le menu d'un lot À trier**
   - `ouvrirSortie(ligne)` puis case à cocher ; à défaut d'un paramètre `brut` dans `uiStore`/`sortiesStore.preremplirLot`, la case reste à cocher à la main. Recommandation : ajouter un paramètre optionnel `brut` à `ouvrirSortie`/`preremplirLot` (2 petits tests).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | gate, `tsx`, tests | ✓ | 24.14.1 | — |
| npm | gate | ✓ | 11.11.0 | — |
| Excel (COM, bureau Windows) | migration rejouée, porte COM, preuve de la signature v2 | ✓ | 16.0 | aucun (bloquant pour l'inventaire : sans Excel, pas de construction du v2) |
| PowerShell 5.1 | scripts `.ps1` | ✓ (poste Windows) | — | — |
| Git | gardes `check-ignore`, commits | ✓ | — | — |
| Inventaire à jour | plan bloquant B1 | ✗ | — | **aucun** : attendre le fichier de Tanguy (`donnees/source/` ne contient que le classeur du 15 octobre) |
| Compte claude.ai / outil Artifact | publication | n/a (ARTHEMIS) | — | hors plans GSD |

**Missing dependencies with no fallback:** l'inventaire à jour (B1).
**Missing dependencies with fallback:** aucune.

## Validation Architecture

`workflow.nyquist_validation` est `false` dans `.planning/config.json` : section omise comme prévu. Rappel pratique pour les plans : framework Vitest 5.1.2 (config dans `vite.config.ts`, environnements `node` par défaut, `// @vitest-environment jsdom` pour les écrans), commande rapide `npx vitest run <fichier>`, suite complète `npm test` (≈ 5 min), gate `npm ci && npm run typecheck && npm run lint && npm test && npm run build`. Fichiers de test à créer : `completerLigne.test.ts`, `completerLigne.proprietes.test.ts` (fast-check : n'écrit que les cellules visées ; la feuille revient à l'identique par `annulerPatchs`), `operation.test.ts` (atomicité : un ajout qui échoue n'écrit pas la complétion), `gestes/*.test.ts`, `enregistrerGeste.test.ts` (calqué sur `enregistrerMouvement.test.ts` : accusé perdu, verrou, `base_modifiee`, repli, lecture seule), `gesteStore.test.ts`, `PanneauGeste.test.tsx`, `tests/reel/gestes-reels.test.ts` (`skipIf`), ajout de cas dans `verite.json`.

## Découpage recommandé en plans et vagues

Les numéros de plan sont indicatifs ; chaque plan est dimensionné pour l'exécuteur (≈ 2 à 3 tâches).

**Vague 1 : écriture et domaine pur (parallélisables ; aucun écran)**
- **07-01 Noyau d'écriture.** `completerCellulesV2` (+ liste figée, codes d'erreur), `completerLigne.ts` (localisation par `lireTables`, `attendu`), `operation.ts` (`appliquerOperation`), `ajouterLignes` devient une enveloppe ; tests unitaires, propriétés, atomicité (complétion + ajouts dans un zip, un échec n'écrit rien), refus `cellule_non_vide`/`ligne_introuvable`/`identifiant_ambigu`/`precondition_echouee`, intégrité (`comparerParties`, `annulerPatchs`), relecture du reste de la ligne. Tests existants d'`ajouterLignes*.test.ts` inchangés et verts (preuve de non-régression).
- **07-02 Domaine des gestes.** `src/domaine/gestes/*` (contrôles tri/masse triée, clôture avec fusion, annulation, test), construction des valeurs d'écriture, extension de `ficheLot.ts` (`actionPrincipale`, `autresActions`, règle « pas de Clôturer si `lot.cloture` renseigné »), cas supplémentaires dans `verite.json`/`statut.test.ts`.

**Vague 2 : base et stores**
- **07-03 Queue commune et `enregistrerGeste`.** Extraire `confirmerEcriture` d'`enregistrerMouvement` (tests existants = filet), `enregistrerGeste.ts` (tous les gestes, issues, accusé perdu avec vérification de la ligne complétée et des mouvements), `DetenteurEcriture` + `'geste'`.
- **07-04 `gesteStore`.** Modèle `sortiesStore` ; tests (états §15.7, blocage jusqu'à relecture, verrou).

**Vague 3 : écrans**
- **07-05 Panneau de geste et fiche.** `PanneauGeste` + 4 gestes, `FicheLotVue` (bouton principal générique), `MenuAutresActions` (tous les gestes, clavier), `BlocTests` (« Saisir un test »), `ChampLot` (`id`/`libelle`), aperçu du tampon, CSS aux tokens existants, aide (`contenuAide.ts`) ; tests jsdom pour chaque état de §15.7.

**Vague 4 : livraison v2 (APP-09)**
- **07-06 Export, secours, versions.** Renommage `sorties` → `mouvements` (signature, Secours, formaterVersion, VersionsBase, tests, `verifier-export.ts`), test « export après geste puis secours ».
- **07-07 Outillage de livraison et recette v2.** `preparer-transmission.ts`, `produire-base-livraison.ts`, `produire-export-signe.ts`, `produire-classeur-recette-v2.ts` étendu aux gestes, preuve COM de la signature v2 (exécutée), retrait des scripts v1 de recette (avec décision datée), `tests/reel/gestes-reels.test.ts`, script d'enchaînement `rejouer-inventaire` avec préflight (testé sur la mini).
- **07-08 Documents et publication précompilée.** `INSTALLATION.md`, `GUIDE.md` (gardes de `tests/livraison.test.ts`), aide de l'app, puis **en dernier** `npm run publication` (`publication/` régénéré, `tests/publication.test.ts` vert, `npm run build` garde dist).

**Vague 5 : plan bloquant**
- **07-09 Inventaire à jour (B1, `autonomous: false`).** Checkpoint humain (chemin du fichier) puis exécution de la chaîne de la section Migration ; produit `SIRAS_base_AAAAMMJJ.xlsx`. Dépend de 07-07 (script) et se place **après** la régénération de `publication/` car la base ne voyage pas dans le dépôt ; ne modifie aucun fichier suivi par git.

Risques majeurs : (1) cellules absentes dans les vraies lignes (Pitfall 1) : le test réel de 07-07 doit passer **avant** de poser les écrans en recette ; (2) parité : aucune règle n'est modifiée, mais tout cas ajouté à `verite.json` doit repasser la porte COM de parité ; (3) atomicité de la fusion : couverte par `operation.test.ts` et par le contrôle de reprise ; (4) durée des tests : mini-v2 uniquement ; (5) inventaire différent du 15 octobre : refus des décisions, à traiter avec Tanguy.

## Sources

### Primary (HIGH confidence : code et documents du dépôt, lus le 2026-12-14)
- `src/domaine/xlsx/{ecritureV2,ajouterLignes,cellules,integrite,lectureV2,tables,schema,zip}.ts` : écriture, intégrité, relecture
- `src/domaine/stock/{statut,vueLots,valeursV2,verite.json}` et `src/domaine/modele/{colonnesV2,typesV2}.ts` : règle de statut, formule Excel, colonnes et types
- `src/domaine/mouvements/{controlerMouvement,annulation,masse}.ts`, `src/base/{enregistrerMouvement,types}.ts`, `src/store/{sortiesStore,uiStore,baseStore}.ts`
- `src/domaine/fiche/ficheLot.ts`, `src/ui/stock/*`, `src/ui/sorties/ChampLot.tsx`, `src/ui/export/EcranExport.tsx`, `src/ui/reglages/Secours.tsx`, `src/domaine/base/{signature,annexe}.ts`
- `scripts/{migration,base,recette,installation,dev}/*`, `scripts/{publication,verifier-dist}.mjs`, `tests/{livraison,publication}.test.ts`, `INSTALLATION.md`, `GUIDE.md`, `capabilities.json`, `package.json`, `vite.config.ts`
- `.planning/phases/05-…/05-07-SUMMARY.md`, `05-08-SUMMARY.md`, `06-…/06-12` à `06-15-SUMMARY.md`, `06-HUMAN-UAT.md`, `07-CONTEXT.md`, `.planning/REQUIREMENTS.md`, `.planning/STATE.md`, `.arthemis/state.json`
- `docs/design/DESIGN_PLAN.md` §15 ; `.arthemis/reports/llm-council-2.md` §4
- Poste : Node 24.14.1, npm 11.11.0, Excel 16.0 (COM) disponibles

### Secondary (MEDIUM confidence)
- Aucune source externe n'a été nécessaire : aucune bibliothèque nouvelle, pas de Context7 consulté.

### Tertiary (LOW confidence)
- Conventions de texte des mouvements de fusion (Pitfall 5) et clôture sans mouvement pour Éliminé/Introuvable (Open Question 3) : propositions de recherche, pas des décisions de Tanguy.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH : aucune dépendance nouvelle, versions lues dans `package.json`.
- Architecture: HIGH pour le noyau (déduit du code et du council §4) ; MEDIUM pour la queue commune (refactor à protéger par les tests existants).
- Pitfalls: HIGH pour 1, 3, 4, 7, 8, 9 (déduits du code) ; MEDIUM pour 5 et 6 (conventions et décisions produit à confirmer).
- Migration: HIGH sur la chaîne de commandes (lue dans les scripts) ; MEDIUM sur le contenu de l'inventaire (fichier absent, non ouvert).

**Research date:** 2026-12-14
**Valid until:** 2026-12-28 (code actif sur la branche `cycle/amelioration-tableau` ; relire si les plans de la phase 6 sont rouverts)
