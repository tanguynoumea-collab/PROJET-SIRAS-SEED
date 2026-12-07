# Phase 4 : Sorties et livraison - Research

**Researched:** 2026-12-07
**Domain:** saisie de sorties dans `TabSorties` (domaine pur + dépôt de la base + UI React), puis livraison (installation et mise à jour par Claude installateur, guide en français)
**Confidence:** HAUTE sur le code existant (lu ligne à ligne) ; MOYENNE sur le comportement de l'outil Artifact (`files: {chemin: null}`) et sur la lecture de `base/pointeur` par l'installateur, qui ne se prouvent qu'en réel (D-08).

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Décisions reprises des phases précédentes (non rediscutées)**
- **Écrans** : ceux du plan de design validé (`docs/design/DESIGN_PLAN.md` §6 et §7).
  - Écran **Sorties** : formulaire « Nouvelle sortie » (lot, date, poids en g, destination, remarque) et historique récent.
  - Fiche du lot : « Enregistrer une sortie », préremplie avec le lot.
  - État vide : « Aucune sortie enregistrée », avec un bouton « Nouvelle sortie ».
  - Lot introuvable : « Aucun lot 26xxxx. Vérifier le numéro ? ».
- **Contrôle du stock** (plan de design §7) :
  - un stock insuffisant **bloque** la sortie ;
  - un stock inconnu donne un **avertissement** (« masse d'origine connue, stock non suivi »), sans bloquer.
- **Calcul du stock** : stock restant = masse triée − somme des sorties du lot, rectifications négatives comprises (phase 1, D-16 ; `src/domaine/stock/stock.ts`).
- **Écriture dans le classeur**, la même que pour le Stock (phase 1, D-06 à D-08) :
  - écriture chirurgicale dans `sheet5.xml`, sur la première ligne vide de `TabSorties` ;
  - colonnes de saisie A à E seulement, jamais F (formule) ni G ;
  - numéro de lot écrit en texte (`inlineStr`), pour que la correspondance exacte de `Sorties!F` et de la colonne K du Stock fonctionne.
- **Enregistrement** : il passe par le dépôt de la base (bail, contrôle de seq, 3 versions gardées), comme `enregistrerFiche` en phase 3.
- **Masses** : toujours stockées en grammes.

**Correction d'une sortie**
- **D-01 :** une sortie mal saisie se corrige par une **ligne de rectification**.
  - Chaque sortie de l'historique a un bouton « Annuler cette sortie ».
  - L'app ajoute alors une nouvelle ligne avec le même lot et le poids opposé (négatif), à la date du jour, et la remarque « Annule la sortie du JJ/MM/AAAA ».
  - L'app ne modifie ni ne supprime jamais une ligne existante.
  - Pour corriger un poids ou un lot, l'utilisatrice annule la sortie, puis saisit la bonne.
- **D-02 :** la rectification n'est jamais bloquée par le contrôle de stock, puisqu'elle remet du stock.
  - Une sortie déjà annulée ne propose plus le bouton.
  - Le planner choisit comment l'app reconnaît une sortie déjà annulée (remarque, champ de suivi dans db ou autre).

**Lots en double**
- **D-03 :** une sortie sur un numéro de lot porté par plusieurs lots est **bloquée**.
  - Message : « Ce numéro est porté par plusieurs lots : la sortie ne peut pas être rattachée. »
  - Raison : la correspondance exacte du classeur compterait la sortie pour chacun de ces lots.
  - Le blocage dure jusqu'à la réponse de l'utilisatrice (question 22) et la renumérotation dans la base préparée.

**Guide**
- **D-04 :** le guide a deux supports.
  - **Dans l'app** : un écran « Aide » pour l'usage quotidien (réception par photo, validation, sorties, recherche, export, secours). L'utilisatrice ne quitte pas Claude.
  - **Dans le dépôt** : un `GUIDE.md` pour l'installation et la mise à jour, lisible par l'utilisatrice et par le Claude installateur.
- **D-05 :** le style est en français simple, à étapes courtes et numérotées, sans jargon technique. Les phrases à coller dans Claude sont données mot pour mot.

**Dépôt et livraison**
- **D-06 :** le dépôt reste **PUBLIC**, sans aucune donnée de l'utilisatrice (décision de Tanguy du 04/12, confirmée le 07/12).
  - La base arrive à part et l'installateur l'embarque (phase 2, D-02 et D-03).
  - L'utilisatrice installe en collant un seul lien, sans compte GitHub.
  - LIVR-01 et PROJECT.md doivent être mis à jour : « dépôt GitHub » au lieu de « dépôt GitHub privé ».
- **D-07 :** une mise à jour retire l'annexe `base/SIRAS_base.json` des fichiers publiés quand l'app a déjà une base (réserve R1 de la phase 2, `02-VERIFICATION.md`).
  - Avant de retirer l'annexe, il faut prouver que `base/pointeur` existe.
  - Une mise à jour ne touche jamais `base/*` ni `photos/*` dans db.
- **D-08 :** la preuve de LIVR-01 et LIVR-02 se fait sur le **second compte Claude de Tanguy**, par une installation à blanc, comme le spike S9.
  - L'installation réelle chez l'utilisatrice est une action humaine, à faire après le GATE.

### Claude's Discretion
- Le planner choisit la mise en page exacte de l'écran Sorties et de l'écran Aide, dans le respect du plan de design.
- Il choisit aussi la saisie de la date (aujourd'hui par défaut), l'ordre de l'historique récent et le nombre de lignes affichées.
- Si `TabSorties` n'a plus de ligne libre, l'app refuse proprement la sortie, comme pour le Stock.
- Le planner choisit enfin la recherche du lot dans le formulaire : il peut réutiliser `src/domaine/recherche/`.

### Deferred Ideas (OUT OF SCOPE)
- Renumérotation des lots en double : elle attend la réponse de l'utilisatrice à la question 22.
- Hors périmètre de la phase : exploitation (EXPL-01 à 04, v2) ; extension des lignes préformatées ; saisie de la qualité (comptage, germination).
- Todos revus et laissés hors phase : support de prise de photo, calage de la lecture sur les vraies fiches (03-D1), qui remplit la fiche, réponses aux questions 10 à 20, cas des 2 031 lots à masse triée 0 (question 9), règle du numéro de lot AASSII.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| SORT-01 | Saisie d'une sortie (lot, date, poids g, destination de la liste, remarque) ; contrôle du stock distinguant « stock insuffisant » de « stock inconnu » | §Architecture : `controlerSortie` pur (ordre des contrôles, arrondi, `calculerStock`, `occurrencesNumero`), écran Sorties, fiche du lot préremplie, pièges de date (fuseau UTC+11) |
| SORT-02 | Une sortie validée devient une ligne de `TabSorties` | `ajouterLigne(…, 'TabSorties', …)` est déjà prêt et testé (fixture ligne 6, vrai classeur ligne 183) ; `enregistrerSortie` calqué sur `enregistrerFiche` sans journal ; relecture par `baseStore.remplacer` |
| LIVR-01 | Le dépôt GitHub (public, D-06) contient tout ce qu'il faut pour installer sur son compte | `INSTALLATION.md` + `publication/` précompilé déjà éprouvés (S9, recette 03) ; reformulation du texte « privé » dans REQUIREMENTS, PROJECT, ROADMAP, CLAUDE.md, README ; `GUIDE.md` |
| LIVR-02 | Mise à jour sur la même URL sans perdre base ni photos | Deux mises à jour réelles déjà faites en recette 03 (pointeur inchangé) ; reste le retrait de l'annexe (D-07) dans `INSTALLATION.md` §6 et sa preuve sur le second compte |
| LIVR-03 | Guide en français à étapes courtes (installation et usage quotidien) | Écran `aide` (nouvelle entrée `Ecran`) + `GUIDE.md` ; contenu listé en §Guide |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- Tout en français : interface, messages, commentaires, commits `type(scope): sujet`.
- Domaine pur dans `src/domaine/` (tests `node`, sans DOM) ; toute donnée entrante validée avant usage ; couleurs par variables CSS (deux thèmes, `scripts/verifier-tokens.mjs` dans `npm run lint`).
- Écriture chirurgicale JSZip uniquement ; jamais de formule, de mise en forme conditionnelle ni de validation touchée ; masses en grammes.
- L'absence de capacité ne donne jamais l'état le plus permissif.
- **Ne rien lire dans `donnees/`** (confidentiel) ; le dépôt est public (D-06). Cette recherche n'a lu aucun fichier de `donnees/`.
- Workflow GSD obligatoire avant tout edit ; Windows/PowerShell ; un script de plus de 3 lignes s'écrit avec Write.
- **Contradiction à corriger** : `CLAUDE.md` du projet dit encore « Livraison : un dépôt GitHub privé » et « Dépôt GitHub privé uniquement » (contraintes). La décision D-06 (public, sans donnée) la remplace : à reformuler dans le même plan que LIVR-01 (la confidentialité de la base est assurée par l'annexe hors dépôt, pas par le dépôt).

## Summary

**Le noyau d'écriture est prêt.** `ajouterLigne(octets, 'TabSorties', valeurs)` est générique, déjà testé sur la fixture (`ajouterLigne.test.ts` : ligne 6, seule `sheet3.xml` change, poids 12,5 relu) et sur le vrai classeur (`tests/reel/ecriture-reelle.test.ts` : ligne 183, seule `sheet5.xml` change). `ecrireLigne` accepte les colonnes A à E (nom d'en-tête exact : « Numéro de lot », « Date de sortie », « Poids fourni (g) », « Destination / Chantier », « Remarques »), refuse F et G, impose un numéro de lot en texte (`inlineStr`), écrit la date en série et un nombre négatif tel quel (`formaterNombre(-12.5)` donne `-12.5`). La fixture contient déjà une rectification (poids −10 dans les 4 sorties lues). Ce qui manque est uniquement de la couche au-dessus : contrôle métier, `enregistrerSortie`, store, UI, détection des annulations.

**Le travail se découpe en trois blocs.** (1) Domaine pur : `controlerSortie` (ordre des blocages, stock insuffisant ≠ inconnu, lots en double), rectification et détection des sorties annulées dérivée du classeur lui-même (aucun état dans db), date du jour en heure **locale** (piège UTC+11 : le code existant calcule « aujourd'hui » en UTC). (2) Dépôt et UI : `src/base/enregistrerSortie.ts` calqué sur `enregistrerFiche` mais sans journal (la reprise se fait en relisant la base), `sortiesStore`, écran Sorties, fiche du lot câblée, écran Aide. (3) Livraison : édition de `INSTALLATION.md` §6 (retrait de l'annexe après preuve de `base/pointeur`), reformulation « dépôt public » partout, `GUIDE.md`, régénération et commit de `publication/` (`npm run publication`, gardé par `tests/publication.test.ts`), puis installation à blanc + mise à jour sur le second compte (recette humaine).

**Primary recommendation:** ajouter `src/domaine/sorties/` (contrôle + rectification + annulations) testé en `node` d'abord, puis `src/base/enregistrerSortie.ts` testé avec le même banc que `enregistrerFiche.test.ts`, puis l'UI ; la livraison (INSTALLATION.md, GUIDE.md, publication/) vient en dernier car `publication/` dépend du build final.

## Standard Stack

Aucune nouvelle dépendance. Tout est déjà dans `package.json` (versions lues dans le dépôt, 2026-12-07).

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| jszip | 3.10.2 | écriture chirurgicale `sheet5.xml` via `ajouterLigne` | décision projet, déjà utilisé |
| zod | 4.6.7 | validation de la saisie de sortie avant usage (règle CLAUDE.md) | déjà utilisé pour `schemaSortie` |
| zustand | 5.1.0 | `sortiesStore` (un store par écran, comme `receptionStore`) | décision socle |
| react / react-dom | 19.3.1 | UI | socle |
| lucide-react | 1.87.0 | icônes ; `CircleHelp` (alias de `CircleQuestionMark`) et `LifeBuoy` présents (vérifié dans `lucide-react.d.ts`) | déjà utilisé par `Rail.tsx` |
| vitest + @testing-library/react + jsdom 26 | 5.x / 16.3.3 / 26.1.0 | tests domaine (node) et UI (jsdom) | socle |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Annulation dérivée de la remarque (recommandé) | champ de suivi dans `db` (`sorties/annulees`) | db n'est ni exporté ni restauré avec l'Excel : une restauration ou un export ouvert dans Excel perdrait le lien. Le classeur est la seule vérité (décision projet). |
| Annulation par colonne G « Colonne1 » | écrire un marqueur en G | interdit : G n'est ni saisie ni formule, jamais écrit (D-06 phase 1) |

**Installation :** aucune. `npm ci` suffit. Node poste 24.14.1 (< 24.15 conseillé, blocage connu, sans effet sur cette phase).

## Architecture Patterns

### Structure recommandée (ajouts)
```
src/domaine/sorties/
├── controlerSortie.ts        # pur : saisie + classeur/index -> {pret, problemes, valeurs}
├── rectification.ts          # pur : marquerAnnulations(sorties), construireRectification(sortie, auj)
├── saisieSortie.ts           # pur : analyse du texte (poids « 12,5 », date AAAA-MM-JJ) -> nombres
└── *.test.ts
src/domaine/dates/serie.ts    # AJOUT : serieDuJourLocal(d: Date), serieDepuisIso('AAAA-MM-JJ')
src/base/enregistrerSortie.ts # dépôt : contrôle -> ajouterLigne -> depot.enregistrer -> charger
src/store/sortiesStore.ts     # état du formulaire, enregistrementEnCours, dernier résultat
src/ui/sorties/
├── EcranSorties.tsx          # formulaire + historique récent
├── ChampLot.tsx              # recherche de lot (réutilise rechercher)
├── HistoriqueSorties.tsx     # tableau, bouton « Annuler cette sortie »
└── sorties.css
src/ui/aide/EcranAide.tsx     # + aide.css, contenu en données (tableau d'étapes), pas de HTML en dur
GUIDE.md                      # racine du dépôt
```

### Pattern 1 : écriture dans TabSorties (déjà prête)
**What:** réutiliser `ajouterLigne` tel quel ; seul le dictionnaire de valeurs change.
**Example:**
```typescript
// Source : src/domaine/xlsx/ajouterLigne.ts + ecriture.ts (lus) ; ENTETES_SORTIES dans colonnes.ts
import { ENTETES_SORTIES } from '../modele/colonnes';
const valeurs: Record<string, ValeurCellule> = {
  [ENTETES_SORTIES.numeroLot]: { type: 'texte', valeur: numeroLot },       // inlineStr obligatoire
  [ENTETES_SORTIES.dateSortie]: { type: 'date', serie },                    // série Excel entière
  [ENTETES_SORTIES.poidsFourni]: { type: 'nombre', valeur: poidsG },        // négatif pour rectification
  [ENTETES_SORTIES.destination]: { type: 'texte', valeur: destination },
  // remarque : n'ajouter la clé que si non vide (construireCellule refuse un texte vide : valeur_invalide)
};
```
Points vérifiés dans le code : `construireCellule` lève `valeur_invalide` pour un texte vide (n'inclure ni destination ni remarque vides) ; `formaterNombre` refuse l'exponentielle (`1e-7`) ; `derniereLigneSaisie` ne regarde que A à E et le dernier rang contenant `<v>` ou `<t>`.
Le test de relecture `verifierRelecture` compare chaque valeur écrite (champs `CHAMPS_SORTIES`), donc une destination ou une remarque mal écrite est détectée avant l'enregistrement.

### Pattern 2 : `enregistrerSortie` calqué sur `enregistrerFiche`, SANS journal
Ordre de `enregistrerFiche` : contrôle sur la base à jour -> ligne libre -> journal -> `ajouterLigne` -> `depot.enregistrer({seqCharge: base.seq, origine: 'ecriture'})` -> `depot.charger()` -> photo -> statut. Le journal et la photo n'ont pas d'équivalent pour une sortie (aucun brouillon persistant). Reproduire :
1. Recontrôler avec `controlerSortie` sur `base.classeur` (le stock a pu changer depuis l'affichage). Rectification : saute le contrôle de stock (D-02), garde les contrôles de forme.
2. `base.classeur.premiereLigneLibre.sorties === null` ou `> schemas.sorties.derniereLigne` -> refus `lignes_epuisees`, message « Toutes les lignes préparées des Sorties sont remplies : demandez à Tanguy d'en ajouter. » (calqué sur `MESSAGE_LIGNES_EPUISEES`).
3. `ajouterLigne(base.octets, 'TabSorties', valeurs)` ; traduire `ErreurEcriture` comme `enregistrerFiche` (codes `lignes_epuisees`, `cellule_non_vide`, `colonne_formule`, `integrite`, `relecture`, sinon `controle`).
4. `depot.enregistrer(octets, {seqCharge: base.seq, origine: 'ecriture'})` ; traduire `ErreurDepot` (`base_modifiee`, `verrou_occupe`, `lecture_seule`, `capacite_absente`, `verification`, sinon incertain).
5. `depot.charger()` puis rendre `{type:'enregistree', base, ligne, valeurs}` ; l'appelant fait `baseStore.getState().remplacer(issue.base)` (c'est ce qui rafraîchit stock et historique : `FicheLotVue` lit `index.sortiesParNumero`).

**Issue incertaine (accusé perdu) sans journal :** si `depot.enregistrer` échoue avec un code autre que ceux ci-dessus, ne pas conclure. Appeler `depot.charger()` : si `relu.seq > base.seq` et que la ligne `ligne` (celle prévue par `ajouterLigne`) porte exactement le lot, la date, le poids et la remarque voulus, c'est un succès ; sinon rien n'a été écrit. Si `charger()` échoue aussi, rendre `injoignable` avec le message `MESSAGE_INTERROMPU` et **bloquer le formulaire** jusqu'à relecture de la base (sinon un second clic crée un doublon). Ne pas toucher `enregistrerFiche` (587 lignes de tests, vérifié en réel) : extraire au besoin un petit utilitaire de traduction d'erreurs dans un nouveau fichier, utilisé seulement par `enregistrerSortie`.

**Concurrence :** deux écritures simultanées dans le même onglet (une fiche de réception qui s'enregistre pendant une sortie) lisent la même `seq` : la seconde échoue en `base_modifiee`. Ajouter à `sortiesStore.valider` le garde `receptionStore.getState().enregistrementEnCours !== null` -> refus `verrou_occupe` (même texte que `MESSAGE_VERROU`) et un `enregistrementEnCours` propre au store pour bloquer le double clic. Sur `base_modifiee`, relire la base (`depot.charger()` puis `baseStore.remplacer`) et demander à l'utilisatrice de revérifier (le stock affiché a changé) au lieu de « rechargez la page ».

### Pattern 3 : contrôle d'une sortie (`controlerSortie`, pur)
Entrées : `{numeroLot, dateSerie|null, poidsG|null, destination, remarque}` + `{classeur, index (occurrencesNumero), aujourdhui}`. Ordre des problèmes, premier bloquant d'abord :

| # | Cas | Gravité | Message (français simple) |
|---|-----|---------|---------------------------|
| 1 | numéro vide | erreur | « Indiquez le lot. » |
| 2 | numéro absent de `classeur.lots` | erreur | « Aucun lot 26xxxx. Vérifier le numéro ? » (texte du plan §7, avec le numéro saisi) |
| 3 | `occurrencesNumero.get(numero) > 1` | erreur | « Ce numéro est porté par plusieurs lots : la sortie ne peut pas être rattachée. » (D-03, texte verbatim) |
| 4 | poids absent, non fini, ≤ 0, ou < 0,01 après arrondi | erreur | « Indiquez un poids en grammes supérieur à 0. » |
| 5 | date absente ou postérieure à demain, ou antérieure à 2016 | erreur (futur), avertissement (très ancienne) | « La date est dans le futur. » |
| 6 | date antérieure à la date de réception du lot | avertissement | « Cette date est avant la réception du lot. » |
| 7 | destination absente ou hors liste `classeur.listes.destinations` | erreur | « Choisissez une destination dans la liste. » |
| 8 | stock `connu` et `poids > restantG` (restant arrondi au centième, comparaison au centième) ; ou restant déjà négatif | erreur « stock insuffisant » | « Stock insuffisant : il reste {restant} g. » |
| 9 | stock `epuise` | erreur (à confirmer, voir Questions) | « Ce lot est marqué épuisé (« {motif} »). » |
| 10 | stock `inconnu` | **avertissement**, ne bloque pas | « Masse d'origine connue, stock non suivi. » (si `masseOrigineG` connue, l'ajouter : « environ {x} g à l'origine ») |

Notes : `calculerStock` arrondit déjà le restant au centième ; le poids doit être arrondi au centième avant comparaison et avant écriture (`Math.round(x*100)/100`), sinon `0,1 + 0,2` donne des flottants qui échouent à `formaterNombre` ou à la relecture `Math.abs(lu - v) < 1e-9`. Poids tapé en français : accepter la virgule (`12,5`) et rejeter le reste (`1 000`, `1e3`). `statut.type === 'connu'` n'inclut pas le cas « lot en double » : le cas 3 passe avant. Les sorties du lot viennent de `index.sortiesParNumero.get(numero)`.

### Pattern 4 : rectification et détection d'une sortie annulée (D-01, D-02)
**Décision recommandée : dériver l'état « annulée » du classeur, jamais d'un champ db.** Raison : une ligne écrite dans l'Excel est la seule donnée qui survit à un export, à une restauration et à l'ouverture dans Excel ; db est une copie de travail.

- Rectification écrite : même `numeroLot`, `poidsFourniG = -poids` de l'original, `dateSortie` = date du jour (heure locale), destination = celle de l'original (le plan ne la précise pas ; la reprendre garde l'historique lisible), remarque exacte `Annule la sortie du JJ/MM/AAAA` (date de la sortie annulée). Format fixe, formaté à la main (pas `toLocaleDateString`, dépendant de la locale).
- Reconnaître une rectification : `poidsFourniG < 0` ET remarque conforme à `^Annule la sortie du ([0-9]{2})/([0-9]{2})/([0-9]{4})$` (regex avec `[0-9]`, pas `\d`, convention du projet). Une ligne négative d'une autre origine (historique de l'utilisatrice, p. ex. le −10 de la fixture) n'est PAS une rectification de l'app : elle s'affiche normalement et ne propose pas de bouton.
- Marquer une sortie comme annulée : pour chaque groupe `(numeroLot, date, poids)` de sorties positives, compter les rectifications qui visent ce groupe (même lot, date = celle de la remarque, poids = −poids, tolérance `1e-9`). Les `k` premières sorties du groupe (par n° de ligne) sont annulées. Le comptage par groupe gère deux sorties identiques le même jour (une seule annulée -> l'autre garde son bouton).
- Pas de bouton sur : une ligne négative, une sortie déjà annulée, une sortie sans poids. Sortie sans date : remarque `Annule la sortie sans date` (variante acceptée par la même regex) ; à trancher par le planner, cas rare.
- Si l'utilisatrice édite à la main la remarque dans Excel, la détection échoue en sûreté : le bouton réapparaît. Garde-fou : refuser d'annuler si le total net du lot (`somme des sorties`) deviendrait supérieur à la masse triée (cas peu probable, test de bon sens), ou afficher un avertissement. Acceptable de ne pas implémenter : noter en limite connue dans le guide.
- Rectification d'un lot à numéro en double : voir Questions ouvertes (1). La recherche conseille de l'autoriser (elle compense exactement la ligne déjà comptée pour chaque lot), en le notant à Tanguy.

### Pattern 5 : navigation et écrans
- `uiStore` : `Ecran` contient déjà `'sorties'`. Ajouter `'aide'` à `Ecran` et à `ECRANS`, et un hash `sorties/l<ligne>` dans `analyserHash` (réutilise le champ `ligneLot`) avec une action `ouvrirSortie(ligne)` ; **ne pas** utiliser `aller('sorties')` depuis la fiche (il remet `ligneLot` à `null`). Mettre à jour `uiStore.test.ts` (le défaut d'un hash inconnu reste `reception`).
- `Shell.tsx` : brancher `EcranSorties` et `EcranAide` ; `EmplacementAVenir.tsx` perd l'annonce `sorties` (son `TITRES` reste utilisé : y ajouter `aide: 'Aide'`, le type `Record<Ecran, string>` l'exige).
- `Rail.tsx` : l'entrée Sorties existe déjà (rail et onglets). Ajouter `{ ecran: 'aide', libelle: 'Aide', Icone: CircleHelp }` aux `ENTREES` du rail (PC). Sur mobile, l'onglet « Plus » mène à `reglages` : mettre en tête de `PageReglages` un bouton « Aide et guide » vers `aller('aide')` (le plan de design place le reste du « Plus » dans Réglages).
- `FicheLotVue.tsx` : remplacer le bouton désactivé (lignes 154 à 159) par un `btn` « Enregistrer une sortie » -> `ouvrirSortie(fiche.ligne)` ; désactivé avec raison si le lot est en double (D-03 : afficher le message plutôt qu'un bouton mort) ou si la base n'est pas `pret`. Ajouter à chaque ligne de l'historique de la fiche le bouton « Annuler cette sortie » (colonne d'action) et un libellé « Annulée » / « Rectification » ; passer par un champ `annulee` / `rectification` ajouté dans `FicheLot.sorties` (`construireFiche.ts`, qui reçoit déjà `sortiesLot`).
- `EcranSorties` : carte « Nouvelle sortie » (lot, date, poids, destination, remarque) puis carte « Dernières sorties ». Historique : ordre **par numéro de ligne décroissant** (ordre réel de saisie ; les dates de l'historique peuvent être nulles ou incohérentes), 20 lignes puis « Afficher plus » ; état vide « Aucune sortie enregistrée » + bouton « Nouvelle sortie » (plan §7). Un `<button>` sans classe fait échouer les tests de boutons : n'utiliser que `btn`, `btn-secondaire`, `btn-discret` (+ `lien-bouton` / `fiche-ligne`), comme le helper `CLASSES_BOUTON` de `EcranReception.test.tsx`.
- Champ lot : `<input>` + liste de suggestions alimentée par `rechercher(index, requete)` (déjà gérée : 3 à 6 chiffres = préfixe de numéro, texte libre = espèce/site/client, année) limitée à 6 résultats ; un lot choisi n'est jamais « deviné » (comme la règle « jamais de choix silencieux » de `rapprocher.ts`).
- Destination : liste fermée (`classeur.listes.destinations`), champ avec filtre ; si la liste est vide, afficher « La liste des destinations est vide dans votre base » et bloquer (état permissif interdit). Réutiliser `preparerListe` / `rapprocher` (`src/domaine/controles/rapprocher.ts`) pour proposer des candidats quand le texte tapé ne correspond pas.
- Après succès : message « Sortie enregistrée : {poids} g du lot {numéro} » avec le nouveau stock restant et les boutons « Voir la fiche du lot » / « Nouvelle sortie » (calqué sur le bandeau `validation-succes` de `EcranValidation`). Garder la destination saisie pour enchaîner ; vider lot et poids. Rappel : l'export Excel est un autre geste (écran Export).

### Pattern 6 : date du jour en heure locale
`dateUtcVersSerie(d)` lit `getUTCFullYear/Month/Date` : à Nouméa (UTC+11), de minuit à 11 h locales la date UTC est celle de la veille. Ajouter dans `src/domaine/dates/serie.ts` :
```typescript
/** Série Excel du jour LOCAL de d (Nouméa = UTC+11 : ne jamais passer par getUTC*). */
export function serieDuJourLocal(d: Date): SerieExcel {
  return dateUtcVersSerie(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())));
}
```
`<input type="date">` rend `AAAA-MM-JJ` ; le convertir par `Date.UTC(a, m-1, j)`. Tester `serieDuJourLocal` avec un `Date` fabriqué en composants locaux (jamais `new Date('2026-12-07T…Z')`, qui dépend du fuseau du poste de test). Le contrôle de phase 3 (`verifierDateReception`) utilise la version UTC : ne pas la modifier dans cette phase, signaler seulement.

### Anti-Patterns to Avoid
- **Écrire la rectification autrement que par `ajouterLigne`** (modifier ou supprimer la ligne d'origine, écrire en G) : interdit par D-01 et par la règle d'écriture.
- **Stocker l'état « annulée » dans db** : divergence avec l'Excel après export/restauration.
- **Contrôler le stock sur l'état affiché** : toujours recontrôler dans `enregistrerSortie` sur `base.classeur` (comme `enregistrerFiche` recalcule le numéro).
- **Écrire le numéro de lot en nombre** : `ecrireLigne` le refuse déjà (`valeur_invalide`) ; la correspondance exacte `Sorties!F` et K du Stock exige du texte.
- **Cacher le blocage « lot en double »** derrière un bouton gris sans explication : afficher le message D-03.
- **Copier `enregistrerFiche`** en entier (journal, photo) : la sortie n'a ni brouillon ni photo.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Écrire une ligne de TabSorties | un patch XML maison | `ajouterLigne(…, 'TabSorties', …)` | intégrité, relecture, une seule feuille modifiée, `lignes_epuisees` déjà gérés et testés |
| Stock restant | une somme ad hoc | `calculerStock` / `index.parLigne.get(l).statut` | règles inconnu/épuisé/arrondi déjà tranchées (D-16, D-17) |
| Lots en double | un recomptage | `index.occurrencesNumero` | déjà calculé par `indexerLots`, déjà utilisé par `construireFiche` |
| Recherche de lot | un filtre maison | `rechercher(index, q)` | numéro, espèce, code, site, client, année, normalisation des accents |
| Liste fermée de destinations | une comparaison de chaînes | `preparerListe` + `rapprocher` | accents, casse, candidats sans choix silencieux |
| Enregistrement atomique | un `assets.upload` direct | `depot.enregistrer` | bail, contrôle de seq, vérification, 3 versions |
| Date → série | `Date.parse` | `dateUtcVersSerie` + `serieDuJourLocal` | système 1900, pas de dérive de fuseau |
| Téléchargement/export du classeur | rien de neuf | écran Export existant | hors périmètre |

**Key insight :** tout le risque de cette phase est dans la justesse du contrôle et de la rectification, pas dans l'écriture XML, qui est déjà prouvée.

## Runtime State Inventory

Phase de fonctionnalité et de livraison, pas un renommage ; mais la reformulation « dépôt privé » -> « dépôt GitHub » touche des textes, et la mise à jour touche un état vivant :

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | `base/pointeur` et versions en assets ; `photos/<segmentLot>` ; `reception/*` dans db de l'artifact de Tanguy et de l'utilisatrice | **Aucune migration.** Aucune écriture de sortie dans db. Une mise à jour ne touche jamais `base/*` ni `photos/*` (D-07) |
| Live service config | artifact claude.ai publié (URL, capacités `sample.images`, `assets`, `db`, `downloads`) ; l'annexe `base/SIRAS_base.json` y est encore servie (R1) | retrait à faire par republication avec `files: {"base/SIRAS_base.json": null}` (voir §Livraison) |
| OS-registered state | aucun (aucune tâche planifiée ; `SIRAS_ADRESSE.txt` est un fichier local hors dépôt) | none, vérifié par lecture de `INSTALLATION.md` et `.gitignore` |
| Secrets/env vars | aucun secret ; jamais demandé (INSTALLATION §7) | none |
| Build artifacts | `publication/app/assets/index-*.js` et `.css` hachés, `publication/A_PUBLIER.json` : périmés dès qu'un fichier de l'app change | `npm run publication` puis commit de `publication/` (les anciens hachés sont supprimés par le script) ; `tests/publication.test.ts` casse sinon |

Textes à reformuler (code edit) : `REQUIREMENTS.md` LIVR-01, `PROJECT.md`, `ROADMAP.md` (phase 4, « dépôt privé »), `CLAUDE.md` (Contexte, Contraintes), `QUESTIONS_UTILISATRICE.md` (question 5 « Tanguy lui créera un compte GitHub » devenue sans objet), commentaire de `.gitignore`.

## Common Pitfalls

### Pitfall 1 : « aujourd'hui » décalé d'un jour à Nouméa
**What goes wrong:** une sortie ou une rectification saisie le matin porte la date de la veille.
**Why:** `dateUtcVersSerie(new Date())` lit les composants UTC ; Nouvelle-Calédonie est UTC+11.
**How to avoid:** `serieDuJourLocal` (Pattern 6) pour le défaut du champ date, pour la date de la rectification, et pour le « JJ/MM/AAAA » de la remarque (de la sortie annulée, formaté depuis la série par `formaterDate` de `construireFiche.ts`, UTC pur sur une série, donc sûr).
**Warning signs:** test qui passe sur le poste de Tanguy mais dépend de l'heure ; utiliser une horloge injectée (`horloge: () => Date`, déjà le patron).

### Pitfall 2 : flottants et notation exponentielle
**What goes wrong:** `formaterNombre` lève `valeur_invalide` pour `1e-7`, la relecture échoue pour `0.30000000000000004`.
**How to avoid:** arrondir au centième avant tout, rejeter < 0,01, parser le texte soi-même (virgule française).

### Pitfall 3 : première ligne libre et lignes épuisées de TabSorties
**What goes wrong:** `TabSorties` est borné à la ligne 3025 (≈ 2 844 lignes libres dans la base d'origine) ; la dernière ligne préformatée refuse proprement (`lignes_epuisees`).
**How to avoid:** tester le refus avec un classeur à lignes épuisées (le test `ajouterLigne.test.ts` le fait pour le Stock : le dupliquer pour `TabSorties`) et vérifier le message de l'UI.

### Pitfall 4 : Excel et la correspondance exacte du numéro
**What goes wrong:** la formule F de Sorties et la colonne K du Stock comparent le numéro **exactement**. Un lot « 265304 » écrit en nombre, avec espace ou en minuscules, ne s'agrège pas. Les 21 numéros en double sont comptés pour chaque lot qui les porte.
**How to avoid:** numéro choisi dans la liste (jamais retapé librement dans la ligne écrite : on écrit `lot.numeroLot` du classeur), D-03 pour les doubles, `inlineStr` forcé par `ecrireLigne`.

### Pitfall 5 : valeurs en cache des formules
**What goes wrong:** après écriture, `Sorties!F` et `Stock!K` gardent l'ancien `<v>` jusqu'à un recalcul d'Excel.
**How to avoid:** ne jamais lire ces colonnes (l'app recalcule via `calculerStock`) ; `fullCalcOnLoad` est déjà forcé par le dépôt à l'enregistrement et à l'export (`assurerFullCalc`).

### Pitfall 6 : double clic et issue incertaine
**What goes wrong:** deux sorties identiques écrites (double clic, ou reconnexion après accusé perdu).
**How to avoid:** `enregistrementEnCours` dans `sortiesStore` (bouton occupé, comme « Enregistrement… » de la validation), contrôle de relecture décrit au Pattern 2, et formulaire verrouillé tant que la base n'a pas été relue.

### Pitfall 7 : deux onglets ouverts (étape sautée en 03-09)
**What goes wrong:** l'autre onglet a écrit entre-temps : `depot.enregistrer` lève `base_modifiee` (seq) ou `verrou_occupe`.
**How to avoid:** couvert par tests (`creerBanc().depotAutreOnglet()` existe dans `enregistrerFiche.test.ts`) ; à **rejouer en réel** pendant la recette de phase 4 (demande explicite du CONTEXT) pour une sortie ET une fiche.

### Pitfall 8 : boutons sans classe, tokens de couleur
**What goes wrong:** les tests `attendreClassesBouton` et `npm run lint` (`scripts/verifier-tokens.mjs` : pas de couleur en dur) échouent.
**How to avoid:** classes `btn` / `btn-secondaire` / `btn-discret`, variables CSS des deux thèmes (`src/ui/theme/tokens.css`). Le bouton « Annuler cette sortie » est un `btn-secondaire` (jamais rouge en dur : utiliser un token existant ; vérifier `tokens.css` avant d'en créer un).

### Pitfall 9 : `publication/` périmé ou « factice » embarqué
**What goes wrong:** `tests/publication.test.ts` casse si `A_PUBLIER.json` ne liste pas les nouveaux fichiers hachés ; le build ne doit contenir ni `creerClaudeFactice`, ni `SIRAS_FACTICE_7f3a`, ni `adaptateur factice actif`, ni `installerFactice` (aussi vérifié par `scripts/verifier-dist.mjs`) ; aucun `.xlsx`, aucun `/base/` ni longue chaîne base64 (100 000 caractères) dans `publication/` (hors seed du spike).
**How to avoid:** écrire l'écran Aide sans ces expressions (ne pas citer « adaptateur factice actif » dans le texte d'aide), lancer `npm run publication` en dernier plan de code, committer tout `publication/`.

### Pitfall 10 : l'annexe retirée trop tôt
**What goes wrong:** retirer `base/SIRAS_base.json` d'un artifact dont `base/pointeur` n'existe pas : l'app ne peut plus s'amorcer (`annexe_absente`).
**How to avoid:** preuve préalable (voir §Livraison) ; sinon conserver l'annexe. Le secours PLAT-05 (restauration d'un Excel exporté) reste le filet.

## Code Examples

### Rectification (domaine pur)
```typescript
// Source : à écrire ; règles D-01, formatage à la main (convention du projet : [0-9], pas \d)
const RE_RECTIF = /^Annule la sortie (?:du ([0-9]{2})\/([0-9]{2})\/([0-9]{4})|sans date)$/;

export function construireRectification(s: Sortie, aujourdhuiSerie: SerieExcel) {
  if (s.poidsFourniG == null || s.poidsFourniG <= 0) throw new Error('Sortie non annulable.');
  return {
    numeroLot: s.numeroLot,
    dateSerie: aujourdhuiSerie,
    poidsG: Math.round(-s.poidsFourniG * 100) / 100,
    destination: s.destination,
    remarque: s.dateSortie == null ? 'Annule la sortie sans date' : `Annule la sortie du ${jjmmaaaa(s.dateSortie)}`,
  };
}
```

### Contrôle : stock insuffisant ≠ stock inconnu
```typescript
// Source : calculerStock / StatutStock (src/domaine/stock/stock.ts)
const statut = index.parLigne.get(lot.ligne)!.statut;           // déjà calculé par indexerLots
if (statut.type === 'connu' && (statut.restantG < poidsG || statut.restantG < 0)) -> erreur « stock insuffisant »
if (statut.type === 'inconnu') -> avertissement (non bloquant)
```

### Test du banc dépôt (modèle)
`src/base/enregistrerFiche.test.ts` : `creerBanc()` (factice `creerClaudeFactice`, `creerDepot`, amorçage sur `tests/fixtures/mini-classeur.xlsx`, `depotAutreOnglet()`, pannes injectées par `pannes.sur(op, n, chemin)`, `vi.mock` de `ajouterLigne` pour forcer une `ErreurEcriture`). Copier ce banc pour `enregistrerSortie.test.ts` : lignes libres épuisées, `base_modifiee` via un second dépôt, accusé perdu (panne après upload) puis relecture, double appel.

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Dépôt GitHub privé, l'utilisatrice créant un compte | Dépôt PUBLIC sans donnée ; base transmise à part (annexe) ; un seul lien collé | 04/12, confirmé 07/12 (D-06) | INSTALLATION.md déjà conforme ; textes de cadrage à reformuler |
| Annexe toujours republiée/servie | Annexe retirée à la mise à jour quand `base/pointeur` existe | D-07 (phase 4) | `INSTALLATION.md` §6 dit aujourd'hui l'inverse (« ne l'associe pas à null ») : à réécrire |
| Bouton « Enregistrer une sortie » désactivé | câblé sur l'écran Sorties | phase 4 | |

**Deprecated/outdated :** la phrase de `INSTALLATION.md` §6 « ne republie pas `base/SIRAS_base.json` et ne l'associe pas à null » (remplacée par D-07) ; les mentions « dépôt privé » (voir inventaire).

## Livraison (LIVR-01, LIVR-02, LIVR-03)

### État réel (lu dans le dépôt)
- `INSTALLATION.md` décrit déjà : téléchargement du ZIP sans Git, base à part (§3 bis, `scripts/installation/preparer-annexe.ps1`), publication de `publication/app` en artifact **privé**, `SIRAS_ADRESSE.txt` hors dépôt, mise à jour sur la même adresse (`url` de l'outil Artifact, lecture préalable `read`), interdits (§7).
- Deux familles d'outils observées (S9 et recettes) : outil Artifact unique (`publish`, `files`, `capabilities`, `url`) ou `publish_files` + `declare_capabilities` ; la lecture db existait via `db_get` (S9, `spike/resultats`).
- Preuves réelles déjà acquises : S9 PASS sur un autre PC et un autre compte (≈ 5 min, aucune friction utilisatrice) ; recette 03 : deux mises à jour successives (`1796636630-1b1b`, `1796639275-3f20`) avec « anciens fichiers retirés » et pointeur inchangé (seq 2) ; recette 02 : F5 et mise à jour sans réamorçage.
- `scripts/publication.mjs` : build + copie, `A_PUBLIER.json` (clés `app` et `spike_v1`, schéma strict dans `tests/publication.test.ts`). Il n'embarque **pas** l'annexe (qui vit hors dépôt, `SIRAS_ANNEXE/base/SIRAS_base.json`).

### Retrait de l'annexe (D-07) : procédure à écrire dans INSTALLATION.md §6
1. Mise à jour = `SIRAS_ADRESSE.txt` a une ligne `app=`. Lire l'artifact (`read`, `url`).
2. **Preuve que `base/pointeur` existe** : lire le document db `base/pointeur` avec l'outil de lecture db de la session (`db_get` chemin `base/pointeur`, déjà utilisé en S9) ; il doit renvoyer un objet avec `schema: 1` et `courant`. Fichier d'intérêt : `src/base/depot.ts`, constante `CHEMIN_POINTEUR = 'base/pointeur'`, schéma `schemaPointeur` dans `src/base/types.ts`.
3. Pointeur présent : republier avec les fichiers de `publication/app` **et** `"base/SIRAS_base.json": null` dans le tableau associatif `files` (retrait demandé dans la consigne de la phase ; l'outil Artifact accepte `null` pour retirer, comme `INSTALLATION.md` le prescrit déjà pour les anciens `assets/…` hachés et comme la recette 03 l'a observé : « anciens fichiers retirés »).
4. Pointeur absent, **ou aucun outil de lecture db dans la session** : ne pas retirer l'annexe (la publier comme à la première installation si l'artifact n'en a plus, sinon la laisser) et le dire à l'utilisatrice ; ne jamais créer un nouvel artifact. R1 n'est pas une fuite (artifact privé, dépôt sans donnée) : garder l'annexe est toujours sûr, la retirer sans preuve ne l'est pas.
5. Ne toucher à aucun document `base/*` ni `photos/*` de db : la mise à jour ne fait que republier des fichiers statiques.
6. Après republication, recharger l'app : elle doit ouvrir la même base (nombre de lots, dernière sortie) ; `base/SIRAS_base.json` ne doit plus être servi (si l'outil `read` liste les fichiers, vérifier son absence).

Confiance : HAUTE sur ce que le code fait (`demarrer()` ne lit l'annexe que si le pointeur est absent et hors cache ; `restaurer()` couvre le sinistre) ; MOYENNE sur la sémantique exacte `null` selon la famille d'outil (déclarée par la consigne de phase et déjà employée pour les hachés) ; BASSE sur la disponibilité d'une lecture db dans toute session installatrice (observée une fois, S9). D'où le repli de l'étape 4 et la preuve sur le second compte (D-08).

### Scénario de preuve (second compte, D-08), à planifier comme tâche humaine
1. Compte neuf, dossier vierge : « Installe SIRAS Seed depuis <lien> » avec une base de recette (jamais la base de l'utilisatrice). Noter la durée et les frictions (modèle : `.arthemis/reports/spike-1.md` S9).
2. Ouvrir l'app, vérifier l'amorçage (seq 1), saisir une sortie, lire une fiche avec photo (ou en saisir une à la main), vérifier l'historique du lot.
3. Mise à jour (« Mets à jour SIRAS Seed depuis <lien> ») avec une version qui change l'écran (p. ex. un commit vide de contenu mais nouveau build) : base, sortie et photo toujours là (LIVR-02) ; annexe retirée après preuve du pointeur.
4. Rejouer les deux onglets ouverts en même temps (étape sautée en 03-09) et relever le quota consommé par une lecture de fiche (demandes du CONTEXT).

### Guide (LIVR-03, D-04, D-05)
- **GUIDE.md (dépôt, racine)** : public, pour l'utilisatrice et pour le Claude installateur. Sections : ce dont elle a besoin (Pro, app Claude desktop, onglet Code) ; installer (la phrase exacte : « Installe SIRAS Seed depuis https://github.com/tanguynoumea-collab/PROJET-SIRAS-SEED ») ; ce qu'elle voit et accepte ; mettre à jour (« Mets à jour SIRAS Seed depuis https://github.com/tanguynoumea-collab/PROJET-SIRAS-SEED », dans le même dossier) ; que faire si ça bloque. Étapes courtes numérotées, aucun jargon (« artifact », « db », « seq » interdits dans le texte lu par elle). Aucune donnée de l'utilisatrice, aucune adresse d'artifact (`SIRAS_ADRESSE.txt` n'est pas committé). `README.md` garde la version développeur et renvoie vers `GUIDE.md`.
- **Écran Aide (dans l'app)** : `src/ui/aide/EcranAide.tsx`, contenu en données (tableau de sections), sections : réception par photo, valider une fiche, saisir à la main, enregistrer une sortie et l'annuler, retrouver un lot, exporter l'Excel, secours (restaurer), limites (lignes de Stock et de Sorties qui s'épuisent : « demandez à Tanguy d'en ajouter »). Les titres suivent les libellés exacts de l'interface. Test jsdom : chaque section présente, aucun bouton sans classe, aucun texte interdit (motifs factices) pour ne pas faire casser `verifier-dist`.
- Les messages d'erreur de l'app sont déjà en français simple ; l'Aide cite ceux que l'utilisatrice verra (« Stock insuffisant », « Ce numéro est porté par plusieurs lots », « Toutes les lignes préparées des Sorties sont remplies »).

### Garde-fous à ajouter (tests)
- `tests/livraison.test.ts` : `GUIDE.md` existe et contient les deux phrases exactes ; `INSTALLATION.md` mentionne `base/pointeur` et `null` pour l'annexe ; aucun fichier suivi par git sous `donnees/` ni `SIRAS_base*` (déjà couvert en partie par `.gitignore` et `tests/publication.test.ts`) ; aucun « dépôt privé » résiduel dans `README.md`, `GUIDE.md`, `INSTALLATION.md`.

## Open Questions

1. **Rectification d'une sortie portée par un numéro de lot en double**
   - Connu : D-03 bloque la *nouvelle* sortie ; D-02 dit que la rectification n'est jamais bloquée par le *stock*. Le contrôle à 21 numéros en double ne mentionne pas la rectification. La rectification compense exactement la ligne déjà comptée par chaque lot du même numéro.
   - Recommandation : autoriser (c'est le seul moyen de corriger l'une des sorties existantes sur un numéro en double) ; message d'information « Cette annulation compense la sortie pour tous les lots portant ce numéro ». À valider par Tanguy pendant le plan.
2. **Lot « épuisé » (masse 0 avec « Éliminé » / « Entièrement fourni »)**
   - Connu : le plan §7 ne distingue que insuffisant (bloque) et inconnu (avertit). `calculerStock` rend aussi `epuise`.
   - Recommandation : bloquer comme « stock insuffisant » avec le motif (le restant connu est 0). Alternative laxiste rejetée (« état le plus permissif » interdit par CLAUDE.md).
3. **Destination obligatoire ?** Le plan de design la met dans le formulaire ; SORT-01 dit « destination de la liste ». Recommandation : obligatoire et fermée ; remarque facultative. À confirmer si l'utilisatrice a des sorties sans destination dans l'historique (non vérifié : `donnees/` non lu).
4. **Sortie sans date dans l'historique** (annulation) : variante de remarque « Annule la sortie sans date » proposée ; cas probablement rare, à trancher.
5. **Quota Pro d'une lecture de fiche** (03-D3) : à mesurer en recette, sans lien avec le code de cette phase.
6. **Verrou d'écriture partagé** entre réception et sorties dans le même onglet : garde simple recommandé (lecture de `receptionStore.enregistrementEnCours`) ; un verrou commun dans `baseStore` serait plus propre mais touche du code vérifié en phase 3.

## Environment Availability

Step 2.6 : pas de dépendance externe nouvelle côté code (aucun outil CLI ajouté). Côté preuve de livraison : un second compte Claude et son app desktop (humain, D-08) ; Node 24.14.1 présent sur le poste (< 24.15 conseillé, sans effet) ; PowerShell 5.1 (INSTALLATION.md l'a déjà prévu). Rien de bloquant côté recherche.

## Validation Architecture

Sautée : `workflow.nyquist_validation` vaut `false` dans `.planning/config.json`. Pour mémoire, l'infrastructure de test existante suffit (vitest, jsdom, fixtures `tests/fixtures/mini-classeur.xlsx`, banc dépôt de `enregistrerFiche.test.ts`) ; les tests `tests/reel/*` lisent le vrai classeur hors dépôt et ne tournent qu'avec les données locales (ne pas les étendre sans nécessité).

## Sources

### Primary (HIGH confidence)
- Code du dépôt, lu en entier ou en partie : `src/domaine/xlsx/{ajouterLigne,ecriture}.ts`, `src/domaine/modele/{colonnes,types,schemas}.ts`, `src/domaine/stock/stock.ts`, `src/domaine/recherche/{rechercher,indexer}.ts`, `src/domaine/controles/rapprocher.ts`, `src/domaine/fiche/construireFiche.ts`, `src/domaine/dates/serie.ts`, `src/base/{enregistrerFiche,depot,erreurs,types}.ts`, `src/store/{baseStore,receptionStore,uiStore,disponibilitesReception}.ts`, `src/ui/{shell,stock,reglages}/*`, `src/main.tsx`
- Tests lus : `ajouterLigne.test.ts` (cas TabSorties), `ecriture.test.ts`, `lecture.test.ts` (sorties −10), `tests/reel/ecriture-reelle.test.ts` (ligne 183), `tests/publication.test.ts`, `EcranReception.test.tsx` (`CLASSES_BOUTON`), `enregistrerFiche.test.ts` (banc)
- Livraison : `INSTALLATION.md`, `README.md`, `scripts/publication.mjs`, `publication/A_PUBLIER.json`, `scripts/installation/preparer-annexe.ps1`, `.gitignore`, `capabilities.json`
- Historique : `.arthemis/reports/spike-1.md` (S9), `.arthemis/reports/recette-reception-3.md`, `02-VERIFICATION.md` (R1), `03-VERIFICATION.md`, `docs/design/DESIGN_PLAN.md` §5 à §7, `QUESTIONS_UTILISATRICE.md` (questions 5, 22)
- `node_modules/lucide-react/dist/lucide-react.d.ts` : `CircleHelp`, `CircleQuestionMark`, `LifeBuoy` présents

### Secondary (MEDIUM confidence)
- Sémantique `files: {chemin: null}` de l'outil Artifact : consigne de phase + usage déjà prescrit dans `INSTALLATION.md` §6 pour les hachés, confirmé par « anciens fichiers retirés » en recette 03 ; non relue dans une documentation publique de l'outil.

### Tertiary (LOW confidence)
- Disponibilité d'une lecture de `base/pointeur` dans toute session installatrice (`db_get` observé en S9 uniquement) : d'où le repli « garder l'annexe ».

## Metadata

**Confidence breakdown:**
- Standard stack : HAUTE (aucune nouvelle dépendance ; versions lues dans le dépôt)
- Architecture (sorties) : HAUTE (le noyau d'écriture est prouvé ; le patron `enregistrerFiche` est lu intégralement)
- Pitfalls : HAUTE pour les pièges de code (fuseau UTC+11, flottants, ligne libre, correspondance exacte, `publication/`) ; MOYENNE pour la livraison (retrait de l'annexe)
- Livraison réelle : MOYENNE jusqu'à la preuve sur le second compte

**Research date:** 2026-12-07
**Valid until:** 2026-12-21 (l'outil Artifact et ses familles d'outils évoluent vite ; le code du dépôt est stable)
