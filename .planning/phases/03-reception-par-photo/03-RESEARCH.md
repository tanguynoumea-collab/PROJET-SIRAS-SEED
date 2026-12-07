# Phase 3 : Réception par photo - Research

**Researched:** 2026-12-07
**Domain:** lecture de fiches manuscrites par `sample` (images), contrôles métier purs, file persistante `db`, écriture chirurgicale dans `TabStock`, le tout dans une Claude App (artifact claude.ai)
**Confidence:** HIGH sur le contrat et le code existant ; MOYENNE sur le coût, le comportement du bail raccourci et la lecture de vraies fiches (à mesurer en recette)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

- **D-01, numéro de lot « lu, sinon proposé » :**
  - si la fiche porte un numéro, l'app le lit puis contrôle son format `AASSII`, sa cohérence avec la date de réception et l'absence de doublon dans `TabStock` ;
  - si la case est vide ou illisible, l'app propose le numéro suivant avec `proposerNumeroLot` (règle D-15 de la phase 1, hypothèse H2) ;
  - L'utilisatrice peut toujours corriger avant de valider ;
  - ce câblage termine l'écart A2 de la phase 1, car `proposerNumeroLot` n'avait pas d'appelant.
- **D-02, valeurs hors listes, « proposer, sinon texte libre » :**
  - pour l'espèce (code ou nom), le site et le client, l'app propose les candidats les plus proches des listes du classeur ;
  - L'utilisatrice peut garder sa valeur en texte libre, que l'app signale « hors liste » à la validation ;
  - les onglets Listes ne sont jamais modifiés en phase 3.
- **D-03, vraies fiches absentes, « construire, caler après » :**
  - la lecture se construit sur la fiche CANVA1 (`donnees/source/Fiche identification lots - CANVA1.pdf`), sur des fiches d'essai et sur l'adaptateur factice ;
  - le calage sur de vraies fiches remplies devient une vérification différée (HUMAN-UAT, `blocks: none`) qui ne bloque ni la fin de la phase 3 ni la phase 4 ;
  - le coût d'une fiche en quota Pro est mesuré à la recette réelle.
- **D-04, modèle « standard, réglable » :**
  - `sample` est appelé au niveau par défaut ;
  - un réglage dans Réglages permet de passer au niveau supérieur (`modelTier` « complex ») si la lecture du manuscrit est trop faible ;
  - aucun nom de modèle n'est codé en dur.
- **D-05 : écrans et états du plan de design validé** (`docs/design/DESIGN_PLAN.md`) :
  - §5 Réception (file vide, file en cours) et Validation d'une fiche ;
  - §7 états non nominaux : quota atteint, avec « Claude ne peut plus lire pour l'instant. Saisir à la main ? » et aucun réessai automatique ; schéma invalide, avec bascule en saisie manuelle et photo conservée ; doublon, cellule refusée et lignes épuisées, chacun avec son message précis ;
  - la file est plafonnée à 10 fiches par lot et peut être arrêtée ;
  - les champs douteux sont mis en ocre avec la transcription brute, et les champs sûrs sont repliés ;
  - toucher un champ cadre la photo sur sa zone (gabarit CANVA1).
- **D-06 : lecture** (CLAUDE.md §4 et RECEP-02) :
  - la fiche est découpée en 2 à 4 bandeaux recadrés, d'environ 1 Mpx chacun, car la plateforme ramène toute image à 1,2 Mpx ;
  - un seul appel `sample.json` par fiche, avec tous ses bandeaux et `cache: false` ;
  - chaque champ rend sa transcription brute, sa valeur interprétée et sa confiance (sûr, à vérifier, illisible) ;
  - un champ illisible reste vide, jamais deviné ;
  - le retour est validé par zod ;
  - les appels ne partent que sur clic de l'utilisatrice, jamais au chargement ni en boucle ;
  - le nombre d'images par appel se lit dans `sample.limits()`, sans le supposer.
- **D-07 : photo d'origine.** Le décodage passe par `createImageBitmap` avec l'orientation EXIF, puis la photo est réduite à 2 000 px de côté long au plus et réencodée en JPEG 0,82. Elle est rangée en asset, et son id est rattaché au lot dans `db`. Si le décodage échoue (HEIC sous Windows), l'app demande une nouvelle prise depuis l'app.
- **D-08 : contrôles** (RECEP-03) :
  - code espèce vers nom latin, avec candidats ;
  - numéro de lot (D-01) ;
  - doublon ;
  - site et client rapprochés des listes ;
  - conversion kg vers g dans le code, les masses étant toujours stockées en grammes ;
  - masse triée inférieure ou égale à la masse brute ;
  - dates plausibles.
  Ce sont des modules purs dans `src/domaine/`, testés sans DOM, et partagés entre la lecture et la saisie manuelle (RECEP-07).
- **D-09 : écriture**, d'après les décisions de la phase 1 (D-06 à D-09) :
  - l'app écrit avec `ajouterLigne` dans la première ligne vide de `TabStock`, uniquement dans les colonnes de saisie (jamais A, C, K, Q ni R) ;
  - le numéro de lot est toujours écrit en texte ;
  - seule la feuille Stock change ;
  - si les lignes sont épuisées, l'app refuse proprement.
- **D-10 : enregistrement.**
  - Chaque fiche validée est enregistrée tout de suite par le protocole de la phase 2 (bail, contrôle de seq, upload, pointeur, ménage, 3 versions gardées) : pas de lot groupé.
  - Le finding `bail-non-relache` doit être traité avant ces écritures en série : soit le bail est relâché après un succès, soit le même détenteur le renouvelle (C10 PASS).
- **D-11 : persistance de la file** (RECEP-05). Les fiches en cours (à lire, à valider, validées, rejetées), leurs champs lus ou corrigés et l'id de leur photo vivent dans `db`. Elles retrouvent leur statut après fermeture.
- **D-12 :** si une capacité manque (`sample`, `assets` ou `db`), la fonction concernée est désactivée avec sa raison, jamais dans l'état le plus permissif. Sans `sample`, la saisie manuelle reste disponible.

### Claude's Discretion

- Découpage exact des bandeaux sur le gabarit CANVA1, texte du prompt de lecture et schéma de sortie.
- Structure des documents `db` de la file, et ménage des fiches validées ou rejetées anciennes.
- Algorithme de rapprochement des listes (distance, normalisation des accents et de la casse) et nombre de candidats.
- Emplacement du réglage du modèle et son libellé.

### Deferred Ideas (OUT OF SCOPE)

- Calage de la lecture sur de vraies fiches remplies : vérification différée (D-03), en attente des photos de l'utilisatrice.
- Ajout de nouvelles valeurs dans les onglets Listes depuis l'app : hors phase 3.
- Todos de cadrage non intégrés : support de prise de photo, qui remplit la fiche, règle du numéro de lot et masse triée 0, en attente des réponses de l'utilisatrice (mail non envoyé).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| RECEP-01 | Ajout d'une ou plusieurs photos (appareil photo ou fichiers) | §3 : deux `<input type=file>` (avec et sans `capture`), détection HEIC par octets magiques, `createImageBitmap`, archive 2 000 px |
| RECEP-02 | Lecture sur clic, bandeaux, un appel par fiche, file séquentielle avec arrêt et reprise, brut/interprété/confiance | §1 gabarit et bandeaux, §2 prompt et schéma zod, erreurs `sample`, `AbortController` par appel |
| RECEP-03 | Contrôles : espèce, lot, doublon, site/client, kg vers g, triée <= brute, dates | §4 modules purs `controles/*` |
| RECEP-04 | Écran de validation photo + champs, rien d'enregistré sans validation | §Architecture (écran Validation), gabarit de cadrage §1 |
| RECEP-05 | Fiches en cours persistantes, statuts conservés | §5 documents `reception/<id>`, statuts, reprise |
| RECEP-06 | Fiche validée = ligne de `TabStock`, photo rattachée au lot | §5 séquence d'enregistrement, `photos/<segmentLot>`, §6 écriture |
| RECEP-07 | Saisie manuelle avec les mêmes contrôles | Même `controlerFiche` et même écran, `source: 'manuelle'`, sans photo |
</phase_requirements>

## Summary

Aucune nouvelle dépendance n'est nécessaire : `zod 4.6.7`, `jszip`, `zustand`, `react` et le noyau xlsx de la phase 1 couvrent tout. Le travail est un assemblage de cinq blocs : (1) un gabarit CANVA1 et un plan de découpe purs ; (2) un lecteur `sample.json` avec schéma zod et table de décision des erreurs ; (3) des contrôles métier purs partagés par la lecture et la saisie manuelle ; (4) une file persistante en documents `db` avec un journal d'intention qui rend l'enregistrement reprenable ; (5) l'orchestration d'enregistrement fiche par fiche sur le dépôt existant, après correction du bail.

Le contrat runtime 0.2.103 est identique au 0.2.100 copié pour `sample` et `assets` (seule la ligne d'en-tête diffère). `db` ne diffère que par des commentaires : les erreurs `revoked` et `unavailable` sont précisées (un appel peut échouer en `revoked`, `not_granted` ou `unavailable`, ce dernier pouvant arriver après environ deux minutes). Conséquence pratique : une écriture `db` peut mettre jusqu'à deux minutes à échouer, l'interface ne doit jamais attendre ce `set` pour rester utilisable et doit afficher « non sauvegardée » en cas d'échec.

Deux points demandent attention du planificateur. D'abord, le spike S7 a mesuré la page entière (1 image, 5,0 s, 13/13) au moins aussi bonne que les bandeaux (4 images, 10,5 s, 13/13) sur une fiche factice à police manuscrite : la conclusion du spike était « page par défaut, bandeaux en repli », ce qui contredit D-06 et RECEP-02. D-06 est verrouillé et la fiche d'essai est plus facile qu'une vraie écriture : on garde les bandeaux, avec la page entière en 4e image, et on rend le mode paramétrable pour que le calage UAT tranche. Ensuite, le bail `base/verrou` n'a aucun verbe de relâchement ; le renouvellement par le même détenteur suffit pour des écritures en série dans un onglet (déjà prouvé, C10), et le raccourcissement par `acquire({ttlMs: 1000})` est une hypothèse à prouver.

**Primary recommendation :** construire dans cet ordre : domaine pur (gabarit, découpe, schéma, contrôles) testé en node, puis file `db` et enregistrement reprenable testés sur le factice à pannes, puis UI ; ne rien écrire dans `TabStock` hors de `ajouterLigne` ; n'enregistrer une fiche qu'après `statut: 'enregistrement'` écrit dans `db` (journal d'intention) ; recalculer le numéro proposé au moment de la validation, jamais à la lecture.

## Écarts de contrat : 0.2.100 (copié dans `src/types/claude/`) contre 0.2.103

Comparaison par `diff` des fichiers `sample.d.ts`, `assets.d.ts`, `db.d.ts` (HAUTE).

| Fichier | Écart | Impact |
|---|---|---|
| `sample.d.ts` | Aucun (seule la ligne 1, « Contrat runtime ... 0.2.100 », est propre à la copie) | `modelTier` (`default`, `complex`, `quick`, plus `inherit`), `images`, `limits()` (`maxPromptBytes`, `images`, `tools`, `modelTiers`), les 19 codes d'erreur : inchangés |
| `assets.d.ts` | Aucun | `upload`, `list`, `delete`, types acceptés (image/jpeg, image/webp, png, gif) et 20 Mio : inchangés |
| `db.d.ts` | Seulement le commentaire de `onSnapshot` sur `unavailable` et `revoked` (lignes 211-224) | `unavailable` : un écouteur reçoit l'erreur aussi quand sa mise en place n'est pas servie. `revoked` : peut aussi venir d'une mise à jour ou d'un changement de connecteur qui laisse la page sans store ; les appels échouent ensuite en `revoked`, `not_granted` ou `unavailable` (jusqu'à environ 2 min) ; « dans de rares cas le store revient ». Pas de nouveau code, pas de nouvelle méthode |

Actions : (a) mettre à jour la copie versionnée `src/types/claude/db.d.ts` vers 0.2.103 en changeant la ligne d'en-tête (les deux autres fichiers aussi, par cohérence) ; (b) dans le code, traiter `revoked` comme `lecture_seule` ou « base de l'app inaccessible » (`traduire` dans `depot.ts` ne connaît aujourd'hui que `invalid_argument` et `not_granted` : `revoked` tomberait en `injoignable`, ce qui est acceptable mais à tester pour la file) ; (c) `sample.json` ne rend pas `modelTierApplied` (seulement `sample()` le rend) : on ne peut pas afficher quel niveau a répondu avec `json`, et le réglage D-04 ne peut pas être « confirmé » à l'écran.

Valeurs réelles mesurées au spike (contrat 0.2.101, claude.ai desktop, `src/plateforme/factice/limites.ts`) : `images.maxCount` = 4, `maxInputBytes` = 20 000 000, `maxPromptBytes` = 262 144, assets 5 000 fichiers et 1 Gio. `modelTiers` n'a pas été relevé : absent = supposer `default`, `complex`, `quick` (contrat). `limits().images` n'est présent que si le manifeste déclare `sample: {images: true}` : c'est le cas (`capabilities.json`).

## Standard Stack

### Core (déjà installé, aucune installation)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| zod | 4.6.7 | Schéma du retour `sample.json`, documents `db` de la file | Règle projet « toute donnée entrante est validée » ; `.nullable()`, `.catch()`, `.transform()`, `.check()` existent en v4 (Context7) ; `superRefine` est déprécié, préférer `.refine`/`.check` |
| jszip | 3.10.2 | Écriture chirurgicale (via `ajouterLigne`) | Décision du projet |
| zustand | 5.1.0 | Store `receptionStore` (file, lecture séquentielle) | Socle ARTHEMIS |
| react 19.3.1, lucide-react | idem | UI | Déjà là |
| vitest 5.1.2 (env `node` par défaut, jsdom 26.1.0 par docblock pour les composants) | idem | Tests | Déjà là |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Levenshtein maison (30 lignes) | `fastest-levenshtein`, `fuse.js` | Les listes font 591 espèces et 66 sites : un calcul exhaustif tient en quelques ms ; zéro dépendance de plus dans un bundle publié, comportement testable par propriétés. Écarté : fuse.js (poids, scoring opaque) |
| `browser-image-compression` | canvas natif | Déjà écarté par CLAUDE.md §4 |
| Lecture page entière seule | bandeaux (D-06) | Voir Summary : le spike mesure la page plus rapide et égale ; D-06 verrouille les bandeaux |

**Installation :** aucune. `npm view` non nécessaire : aucune dépendance ajoutée.

## Architecture Patterns

### Recommended Project Structure

```
src/domaine/
├── fiche-papier/            # gabarit CANVA1, pur
│   ├── gabarit.ts           # champs, rectangles relatifs, bandeaux, mapping colonnes
│   ├── planDecoupe.ts       # (w,h,maxCount) -> rectangles pixels + tailles de sortie
│   ├── schemaLecture.ts     # zod du retour sample, normalisation (illisible => valeur null)
│   └── promptLecture.ts     # construirePrompt(bandeaux) -> string
├── controles/
│   ├── rapprocher.ts        # listes : normalisation, distance, candidats
│   ├── masses.ts            # analyse "1,25" + unité -> grammes
│   ├── datesFiche.ts        # JJ/MM/AAAA -> série, plausibilité (horloge injectée)
│   ├── numeroLotFiche.ts    # lu/proposé, format, cohérence date, doublon
│   └── controlerFiche.ts    # agrège -> { valeursTabStock, problemes[] }
├── image/
│   ├── formats.ts           # détection JPEG/PNG/WebP/HEIC par octets magiques
│   ├── echelle.ts           # calculerEchelle, tailleSortie (pur)
│   └── moteurImage.ts       # interface MoteurImage (décoder, découper) ; l'implémentation canvas vit dans src/plateforme/image/
src/base/
├── reception.ts             # DepotReception : lecture/écriture des documents reception/<id>
├── enregistrerFiche.ts      # orchestration ajouterLigne + depot + photos + statut
src/plateforme/image/canvasMoteur.ts   # createImageBitmap + canvas (non testé en node)
src/plateforme/lireFiche.ts            # wrapper sample.json (erreurs -> états)
src/store/receptionStore.ts
src/ui/reception/        # EcranReception, ListeFiches, AjoutPhotos, Validation, ChampFiche, PhotoZoom
```

### Pattern 1 : séparer le calcul pur de l'appel canvas

Le canvas n'existe pas en node ni dans jsdom (pas de paquet `canvas`). Tout ce qui est arithmétique (échelle, rectangles, tailles, choix du nombre de bandeaux selon `maxCount`, détection de format) est pur et testé en node. Le moteur n'expose que trois gestes derrière une interface injectable :

```typescript
// src/domaine/image/moteurImage.ts (interface seule, aucun DOM)
export interface PhotoDecodee {
  largeur: number;
  hauteur: number;
  /** Découpe le rectangle source (px) et le rend en JPEG à la taille donnée. */
  rendre(src: Rect, sortie: { largeur: number; hauteur: number }, qualite: number): Promise<Blob>;
  fermer(): void;
}
export interface MoteurImage {
  decoder(fichier: Blob): Promise<PhotoDecodee>; // rejette ErreurPhoto('illisible' | 'trop_grande' | 'heic')
}
```

L'implémentation réelle (`createImageBitmap(f, {imageOrientation:'from-image'})`, `<canvas>`, `toBlob`) reprend `spike/src/bandeaux.ts` (prouvé sur iPhone, Claude mobile, S7/S8). Un faux moteur (rendu = Blob d'octets fixes, enregistre les appels) sert aux tests du plan de découpe et du store.

### Pattern 2 : journal d'intention pour l'enregistrement

`depot.enregistrer` est atomique pour la base, mais « base écrite » et « fiche marquée enregistrée » sont deux écritures distinctes (db). Une fermeture entre les deux ferait écrire la fiche une seconde fois. Remède : écrire d'abord `statut: 'enregistrement'` + `numeroLot` dans le document de la fiche, puis la base, puis la photo, puis `statut: 'enregistree'`. Au démarrage, une fiche en `enregistrement` est résolue en cherchant son numéro dans la base chargée (voir §5).

### Anti-Patterns to Avoid

- **Proposer le numéro de lot à la lecture :** deux fiches de la même semaine reçoivent le même numéro. Recalculer avec `proposerNumeroLot(date, numerosDeLaBaseCourante)` au moment de la validation si l'origine du numéro est `propose`.
- **Laisser Claude convertir kg vers g :** l'app convertit, avec l'unité lue séparément. L'« interprété » de Claude n'est qu'un indice comparé à ce que l'app re-déduit du brut.
- **`db.doc('app/preferences').set(...)` pour un nouveau réglage :** `set` remplace tout le document ; `masquerBienvenue` y écrit `{bienvenueVue: true}` et effacerait le réglage. Utiliser un document à part (`app/reglages-lecture`).
- **Écrire dans `db` à chaque frappe :** une écriture à la fois par document, uniquement sur changement réel ; regrouper (pause de 600 ms, blur, validation).
- **Retry automatique après `rate_limited` ou `invalid_json` :** interdit par le contrat et par D-05.
- **Lire `calculerStock` sur la ligne neuve depuis le classeur :** les colonnes A, C, K, Q, R gardent leur valeur en cache périmée ; le stock se calcule dans l'app (déjà le cas).

## 1. Fiche CANVA1 : champs, colonnes, bandeaux, gabarit

La fiche (une page A4 portrait, 1 page) a cinq blocs. Colonnes de `TabStock` : B numéro de lot, D espèce, E date de réception, F lieu de collecte, G client, H collecteur, I masse brute (g), J masse triée (g), L date de comptage, M nb de graines/g, N date de mise en germination, O taux de germination (fraction 0 à 1 dans le classeur), P remarques. A, C, K, Q, R sont des formules : jamais écrites.

| Bloc / champ de la fiche | Colonne TabStock (en-tête) | Traitement |
|---|---|---|
| Espèce (code SIRAS ou nom latin) | D « Espèce » = nom latin exact de la liste (A « Code espèce » se calcule seul à partir de D) | Rapprocher code puis nom ; écrire le nom de liste. Hors liste = texte libre signalé, A restera vide |
| Numéro de lot (`26 _ _ _ _`, préimprimé « 26 ») | B « Numéro de lot » | Texte `AASSII` (D-01). Retirer espaces et points avant `^[0-9]{6}$` |
| Date de réception (JJ/MM/AAAA) | E | Date -> série Excel (`{type:'date', serie}`) |
| Client (préimprimé, ex. « Routine ») | G | Rapprocher de `listes.clients` ; la fiche peut porter une valeur imprimée (Claude la lit comme les autres) |
| Commune et site de collecte (deux cases) | F « Lieu de collecte » | Une seule colonne pour deux cases : voir Question ouverte 1. 38 des 66 entrées de la liste portent une parenthèse (structure, pas de valeur recopiée) : le format probable est « Commune (site) ». Rapprocher d'abord la combinaison, puis chaque case |
| Collecteur | H | Rapprocher de `listes.collecteurs` (4 valeurs en liste, la question 17 dit « Interne/Externe ») |
| Masse brute + case kg/g | I (grammes) | Convertir (§4) |
| Nombre de sacs | aucune colonne | Conservé dans le document de la fiche, non écrit dans Excel (question 13 en attente) ; l'afficher en lecture seule |
| Masse triée + case kg/g | J (grammes) | Convertir (§4) |
| Remarques | P | Texte, recopié tel quel (retours à la ligne autorisés) |
| Date et résultat du comptage | L (date), M (nb de graines/g) | Nombre décimal, virgule acceptée |
| Date et résultat du test de germination | N (date), O (taux) | `85 %` -> `0.85` (fraction) ; > 100 refusé |
| Lieu de stockage | aucune colonne dans `TabStock` | Conservé dans le document, non écrit (question 13) |
| Étiquettes pépinière / vente (8 cases) | `TabSorties` (phase 4) | Ignoré en phase 3, ne pas lire |

Constat : la question 13 de `QUESTIONS_UTILISATRICE.md` dit que la masse brute ne figure pas dans l'Excel, mais `TabStock` a bien une colonne « Masse brute (g) » (I) : on l'écrit. À corriger dans le fichier de questions par le planificateur de recette, pas par la phase.

### Découpage en bandeaux (3 + 1)

Raison du choix : la plateforme ramène chaque image à environ 1,2 Mpx. Une demi-page à 1 Mpx n'apporte que 1,3 fois la résolution de la page entière ; un quart de page environ 2 fois. Donc on découpe suivant les colonnes de la fiche, pas par tranches horizontales :

| # | Bandeau | Rectangle relatif (x0, y0, x1, y1) | Contient |
|---|---|---|---|
| 1 | `gauche` | 0.04, 0.03, 0.52, 0.48 | Identification (espèce, lot, date) et Remarques |
| 2 | `droite` | 0.50, 0.03, 0.96, 0.48 | Client, Données de collecte (site, collecteur, masses, sacs) |
| 3 | `qualite` | 0.04, 0.49, 0.96, 0.70 | Comptage, germination, lieu de stockage |
| 4 | `page` (seulement si `maxCount >= 4`) | 0, 0, 1, 1 | Vue d'ensemble, contexte et recoupement |

Chevauchement de 2 à 3 % sur les bords : une photo mal cadrée ne coupe pas un champ. `planDecoupe(largeur, hauteur, maxCount)` choisit : `maxCount >= 4` -> bandeaux 1 à 3 + page ; `maxCount == 3` -> bandeaux 1 à 3 ; `maxCount == 2` -> `gauche+droite` fusionnés en `haut` (0.04, 0.03, 0.96, 0.48) et `qualite` ; `maxCount == 1` -> page seule ; `maxCount` absent ou < 1 -> pas de lecture (D-12). Sortie de chaque image : `scale = min(1, sqrt(1_000_000 / (w*h)))` (jamais d'agrandissement), JPEG 0,85.

Limite à connaître : après fermeture de l'app, le fichier d'origine n'existe plus ; la lecture se fait alors sur l'archive de 2 000 px (D-07). Pour une photo cadrée sur la fiche, le bandeau `gauche` y mesure environ 0,6 Mpx (aucun sous-échantillonnage) : gain de résolution d'environ 1,5 fois sur la page entière à 1,2 Mpx, pas 2 fois. Acceptable ; exposer `COTE_ARCHIVE_PX = 2000` comme constante unique, à relever (2 400) si le calage UAT montre un manque.

### Gabarit pour le cadrage au toucher

Coordonnées relatives à la page, relevées sur le rendu 828 x 1170 de la fiche (précision environ 1 %). Valeurs de départ pour `gabarit.ts` ; le calage final se fait sur de vraies photos (UAT). Le zoom ajoute une marge de 4 % autour du rectangle.

| Champ | x0 | y0 | x1 | y1 |
|---|---|---|---|---|
| espece | 0.085 | 0.095 | 0.470 | 0.125 |
| numero_lot | 0.088 | 0.153 | 0.468 | 0.184 |
| date_reception | 0.085 | 0.217 | 0.462 | 0.246 |
| remarques | 0.085 | 0.307 | 0.470 | 0.451 |
| client | 0.520 | 0.041 | 0.915 | 0.101 |
| commune | 0.545 | 0.171 | 0.730 | 0.202 |
| site | 0.735 | 0.171 | 0.920 | 0.202 |
| collecteur | 0.545 | 0.239 | 0.920 | 0.265 |
| masse_brute (y compris cases kg/g) | 0.545 | 0.299 | 0.920 | 0.328 |
| nombre_sacs | 0.545 | 0.362 | 0.920 | 0.389 |
| masse_triee (y compris cases kg/g) | 0.545 | 0.423 | 0.920 | 0.451 |
| date_comptage | 0.090 | 0.568 | 0.275 | 0.598 |
| resultat_comptage | 0.283 | 0.568 | 0.467 | 0.598 |
| date_germination | 0.547 | 0.568 | 0.730 | 0.598 |
| resultat_germination | 0.738 | 0.568 | 0.923 | 0.598 |
| lieu_stockage | 0.090 | 0.635 | 0.467 | 0.664 |

Le gabarit suppose que la photo est la fiche (cadrée à peu près pleine page). Si la photo contient beaucoup de marge, le cadrage est approximatif : c'est un confort, jamais une donnée. Un redressement automatique (détection du bord de la fiche) est hors périmètre ; une bascule « cadrage manuel du coin » est une piste à ne pas planifier maintenant.

## 2. Lecture : prompt, schéma zod, contraintes `sample.json`, coût, erreurs

### Contraintes du contrat (HAUTE, `sample.d.ts`)

- `sample.json(input, {images, cache:false, signal, modelTier})` : un seul appel par fiche, `images` = tableau de `Blob` (JPEG), au plus `limits().images.maxCount` (mesuré : 4). Texte 256 Kio au plus : sans objet ici.
- Le retour est « n'importe quel JSON, rien n'est validé à l'exécution » : le schéma zod est obligatoire. La lecture est tolérante : réponse entière en JSON, sinon une clôture Markdown, sinon du premier `{` au dernier `}`. Deux objets ou du JSON noyé dans une phrase : `invalid_json` avec `e.text` brut.
- Il n'y a pas de prompt système : la consigne, les noms de champs et le format vont dans `input`. Le contrat dit aussi que la plateforme prévient Claude que la réponse sera lue par une machine.
- Premier appel d'une vue : fenêtre de consentement ; un refus rend `not_granted` pour toute la vue. L'appel attend la décision (ne pas interpréter le délai comme une panne ; aucun minuteur côté page).
- Pas de `cache` par défaut sur nos appels (D-06 : `cache:false`). Conséquence : une relecture de la même fiche est payante ; ne jamais relire sans clic.
- `images` doit être déclaré dans le manifeste (c'est fait : `capabilities.json` contient `sample.images: true`) ; un viewer qui avait autorisé avant la déclaration est redemandé.
- Temps : « default » réfléchit en silence, premier texte en 5 à 60 s, jusqu'à 2 min pour un prompt structuré long. Spike mesuré : 5,0 s pour 1 image, 10,5 s pour 4 images. Prévoir un état « Lecture… » avec bouton Arrêter (un `AbortController` NEUF par appel ; un signal réutilisé fait rejeter tous les appels suivants en `cancelled`).
- `modelTier` : `limits().modelTiers` (présent ou absent). Réglage D-04 : `'default'` (omis) ou `'complex'` ; proposer « complex » seulement si `modelTiers` est absent ou l'inclut. `effort` et `model` : ne pas utiliser (aucun nom de modèle en dur).

### Coût

Aucune mesure de quota. Seules données : 1 appel = 1 à 4 images re-lues une fois (pas d'outils, donc pas de relecture à chaque tour), 5 à 11 s. « complex » réfléchit plus longtemps et consomme davantage. À mesurer à la recette (§7) : fraction de quota Pro consommée par une fiche en `default`, puis en `complex`. Ne pas affirmer de chiffre au planificateur ni à l'utilisatrice avant cette mesure. LOW tant que non mesuré.

### Table de décision des erreurs `sample` (jamais de retry en boucle)

| Code | Cause | Comportement de l'app |
|---|---|---|
| `not_granted`, `sampling_disabled`, `not_declared`, `capability_disabled`, `capability_removed`, `images_unavailable` | Permanent pour la vue | Arrêter la file, griser « Lire » avec la raison (D-12), proposer la saisie manuelle. Fiche reste `a_lire` |
| `rate_limited` (avec ou sans `reason: 'usage_limit'`) | Quota ou trop d'appels | Arrêter la file, message D-05 « Claude ne peut plus lire pour l'instant. Saisir à la main ? », aucun réessai ; l'utilisatrice peut recliquer plus tard. Fiche reste `a_lire` |
| `session_expired` | Reconnexion | Arrêter, « rouvrez l'app dans Claude », fiche reste `a_lire` |
| `image_rejected` | Image illisible, trop grande, mauvais type | Marquer la fiche `a_valider` en saisie manuelle avec « photo inutilisable », photo d'archive conservée |
| `invalid_json`, `refused`, `empty_completion`, schéma zod invalide | Réponse inexploitable | Fiche -> `a_valider` en saisie manuelle, photo conservée (D-05 « partiel »), bouton « Relire » manuel |
| `upstream_error` ou code inconnu | Transitoire | Arrêter la file, « Lecture interrompue », fiche reste `a_lire`, relance manuelle |
| `cancelled` | Arrêt demandé | Fiche reste `a_lire`, aucun message d'erreur |
| `prompt_too_large`, `invalid_request`, `transform_error`, `queue_overflow` | Bug de la page | Traiter comme `upstream_error` et journaliser ; tester qu'ils n'arrivent pas |

File séquentielle : une fiche à la fois (le contrat dit qu'un couple d'appels tourne en parallèle, quelques-uns attendent, un flot est rejeté : on ne s'approche pas de la limite). Un clic = « Lire les N fiches restantes » (plafond 10), la boucle s'arrête à la première erreur « arrêt » du tableau ci-dessus et à tout clic sur Arrêter ; reprise = nouveau clic sur les fiches encore `a_lire`.

### Prompt (français, à placer dans `promptLecture.ts`)

```text
Tu lis les images d'UNE fiche d'identification de lot de graines (modèle CANVA1), remplie à la main.
Images, dans l'ordre : 1 = colonne de gauche (espèce, numéro de lot, date de réception, remarques) ;
2 = colonne de droite (client, commune et site, collecteur, masse brute, nombre de sacs, masse triée) ;
3 = bandeau qualité (comptage, germination, lieu de stockage) ; 4 = page entière, pour recouper.
Recopie, ne corrige pas. Réponds par UN SEUL objet JSON, sans autre texte :
{ "fiche_lisible": boolean,
  "champs": { "<nom>": { "brut": string|null, "valeur": string|null, "confiance": "sur"|"a_verifier"|"illisible" } } }
Noms de champs : espece, numero_lot, date_reception, client, commune, site, collecteur, masse_brute,
masse_brute_unite, nombre_sacs, masse_triee, masse_triee_unite, remarques, date_comptage, resultat_comptage,
date_germination, resultat_germination, lieu_stockage.
- "brut" = ce qui est écrit, caractère par caractère. "valeur" = ta lecture normalisée : dates JJ/MM/AAAA,
  nombres avec point décimal, sans unité ; pour *_unite, "kg" ou "g" selon la case cochée, sinon null.
- Une case vide ou illisible : "brut": null, "valeur": null, "confiance": "illisible". Ne devine JAMAIS.
- "a_verifier" dès qu'un caractère est ambigu (0/O, 1/I, 5/S) ou qu'une case kg/g n'est pas nette.
- Si la photo n'est pas une fiche CANVA1 ou est inutilisable : "fiche_lisible": false et "champs": {}.
```

Le prompt reste de l'ordre du Kio, très en dessous de 256 Kio. Ne pas y mettre les listes d'espèces : le rapprochement est local (§4).

### Schéma zod (à écrire dans `schemaLecture.ts`)

```typescript
// Zod 4 : .nullable(), .catch(), .transform() ; pas de superRefine (déprécié).
import { z } from 'zod';

export const CONFIANCES = ['sur', 'a_verifier', 'illisible'] as const;

const champBrut = z.object({
  brut: z.string().nullable(),
  valeur: z.string().nullable(),
  confiance: z.enum(CONFIANCES).catch('a_verifier'),
});

/** Règle D-06 appliquée par le code, pas par la confiance du modèle : illisible => vide. */
const champ = champBrut.transform((c) => {
  const vide = (c.brut ?? '').trim() === '' && (c.valeur ?? '').trim() === '';
  if (c.confiance === 'illisible' || vide) {
    return { brut: c.brut, valeur: null, confiance: 'illisible' as const };
  }
  return c;
});

export const NOMS_CHAMPS = [
  'espece','numero_lot','date_reception','client','commune','site','collecteur',
  'masse_brute','masse_brute_unite','nombre_sacs','masse_triee','masse_triee_unite',
  'remarques','date_comptage','resultat_comptage','date_germination','resultat_germination','lieu_stockage',
] as const;

export const schemaLecture = z.object({
  fiche_lisible: z.boolean(),
  champs: z.object(
    Object.fromEntries(NOMS_CHAMPS.map((n) => [n, champ.optional()])) as Record<
      (typeof NOMS_CHAMPS)[number],
      z.ZodOptional<typeof champ>
    >,
  ),
});
```

Règles de consommation : un champ absent de `champs` = `illisible` (jamais « présent par défaut ») ; `fiche_lisible === false` ou `champs` vide -> même traitement que schéma invalide (saisie manuelle). Les `valeur` de Claude ne sont jamais écrites telles quelles : `controlerFiche` re-analyse le `brut` (dates, masses, nombres) et, si son résultat diffère de `valeur`, le champ passe `a_verifier`. L'unité kg/g absente ou `null` bloque la conversion (erreur « choisir kg ou g »), jamais un défaut silencieux (CLAUDE.md : l'absence ne donne pas l'état permissif).

### Factice et tests de lecture

Le factice (`creerClaudeFactice`) fournit déjà `reponsesSample(prompt)`, `erreurs.sample` limité à `rate_limited` et `invalid_json`, `limits()` avec `images.maxCount` 4, et refuse plus de `maxCount` images (`image_rejected`). À étendre (petit travail, plan 03-04) : `limits().modelTiers`, `erreurs.sample` pour `not_granted`, `session_expired`, `upstream_error`, `refused`, `image_rejected`, un délai simulé, la prise en compte de `signal` (abandon -> `cancelled`), et `reponsesSample(input, opts)` pour voir les images et le `modelTier` demandés. Ajouter à la suite de contrat une entrée « sample.json accepte `images` et rejette au-delà de `maxCount` ».

## 3. Photos : décodage, compression, découpage, HEIC

Pur (testé en node, aucun DOM) :

```typescript
export const COTE_ARCHIVE_PX = 2000;
export const QUALITE_ARCHIVE = 0.82;
export const QUALITE_BANDEAU = 0.85;
export const MPX_BANDEAU = 1_000_000;

export function calculerEchelle(l: number, h: number, coteMax: number): number {
  return Math.min(1, coteMax / Math.max(l, h));
}
export function tailleBandeau(wSrc: number, hSrc: number, cible = MPX_BANDEAU) {
  const e = Math.min(1, Math.sqrt(cible / (wSrc * hSrc)));
  return { largeur: Math.max(1, Math.round(wSrc * e)), hauteur: Math.max(1, Math.round(hSrc * e)) };
}
```

Détection de format sans décoder (octets magiques) : JPEG `FF D8 FF` ; PNG `89 50 4E 47` ; WebP `RIFF....WEBP` ; HEIC/HEIF : `ftyp` aux octets 4-7 suivi d'une marque `heic`, `heix`, `hevc`, `mif1`, `msf1`. Fonction pure `detecterFormat(octets: Uint8Array)`. Un HEIC détecté court-circuite le décodage et affiche « Cette photo est au format HEIC, que cet ordinateur ne sait pas lire. Reprenez la photo depuis l'application » (D-07).

Appels canvas (non testés en node, `src/plateforme/image/canvasMoteur.ts`) :
- `createImageBitmap(fichier, { imageOrientation: 'from-image' })` ; `bitmap.close()` dans un `finally` ; un rejet devient `ErreurPhoto('illisible')`. Prouvé sur iPhone (S7/S8) pour la lecture ; l'application de l'orientation EXIF est aussi le comportement par défaut moderne.
- Refuser avant dessin `largeur * hauteur > 64e6` (plafond plateforme) avec « Photo trop grande ».
- `canvas.toBlob(cb, 'image/jpeg', q)` ; `toBlob` peut rendre `null` : traiter comme erreur.
- Décoder une seule fois par photo et réutiliser le bitmap pour l'archive ; la lecture, elle, repart de l'archive rechargée (voir §1, limite).

Champs de saisie : deux `<input type="file">` : l'un avec `capture="environment"` (« Photographier une fiche »), l'autre sans, avec `multiple` (« Choisir des photos »), tous deux `accept="image/jpeg,image/png,image/webp"` : sur iOS et Android, un `accept` explicite fait convertir le HEIC en JPEG au moment du choix (MEDIUM, comportement connu des navigateurs mobiles, non vérifié dans cette session ; à constater à la recette sur iPhone). Glisser-déposer pour le bureau. Plafond de 10 fiches non terminées (D-05).

Rangement : l'archive JPEG (300 à 700 Ko, `assets.upload(blob, {type:'image/jpeg'})`) est téléversée à l'ajout, avant toute lecture, pour que la fiche survive à la fermeture. La relecture d'un asset image : `fetch('/_blob/' + id)` (même origine) ; `Plateforme.lireAssetTexte` n'existe que pour le texte : ajouter `lireAssetBlob` (et son pendant `lireBlob` dans le factice). Budget assets : base (3 versions, environ 0,9 Mo chacune) et photos (0,5 Mo environ) pour 280 lots par an : très en dessous de 1 Gio et de 5 000 fichiers.

## 4. Modules purs de contrôle

Tous prennent leurs dépendances par paramètre (listes, base, horloge) : aucune lecture de `Date.now()`, aucun accès au store.

### Rapprochement des listes (`rapprocher.ts`)

Réutiliser `normaliserTexte` (NFD, minuscules, apostrophes) de `src/domaine/recherche/normaliser.ts`. Algorithme :

1. Normaliser la saisie et toutes les entrées (précalculer une fois par base chargée).
2. Score : exact après normalisation = 1,0 ; égalité du code (insensible à la casse, après repli des confusions de caractères 0/O, 1/I/l, 5/S, appliqué seulement aux codes) = 0,98 ; préfixe ou inclusion de mots = 0,85 ; sinon `1 - distanceDamerauLevenshtein / max(longueurs)`.
3. Rendre `{ statut: 'exact' | 'candidats' | 'aucun', valeur?, candidats: {valeur, score}[] }` avec au plus 5 candidats de score >= 0,6 ; `exact` seulement si l'unique meilleur est >= 0,95 et distinct du suivant d'au moins 0,1. Plusieurs ex æquo = `candidats`, jamais un choix silencieux.
4. Espèce : on teste d'abord le code (`EspeceListe.code`) puis le nom latin ; la valeur retenue est toujours le nom de liste (colonne D) pour que la formule A retrouve son code.
5. Site : comparer la combinaison « commune site » aux entrées de la liste, puis chaque case seule (Question ouverte 1).
6. Rien n'est écrit dans les Listes (D-02) : un choix « garder mon texte » produit `horsListe: true`, affiché à la validation.

### Masses (`masses.ts`)

- Analyse par chaîne, pas par `parseFloat` : accepter `1,25`, `1.25`, `1 250`, `1250 g`, retirer les espaces fines ; refuser lettres hors unité.
- Ambiguïté milliers : « 1.250 » avec kg peut être 1,25 kg ou 1 250 kg ; avec trois chiffres exactement après le séparateur et une unité g, signaler `a_verifier`. Ne pas deviner.
- Conversion kg vers g par décalage décimal sur la chaîne ou `Math.round(x * 1000 * 100) / 100`, jamais `x * 1000` brut (`1.005 * 1000` donne 1004.9999999999999). Conserver 2 décimales au plus (le classeur contient des masses comme 100,25).
- Unité manquante : erreur bloquante « choisir kg ou g ». Masse <= 0 : erreur. Masse brute ou triée > 200 000 g : avertissement (probable erreur d'unité, question 15).
- `masseTriee <= masseBrute` : erreur bloquante avec message précis. Masse triée 0 : autorisée avec avertissement « stock inconnu » (cohérent avec D-16/D-17 de la phase 1) ; la décision sur la règle reste en attente de l'utilisatrice (question 9).

### Dates (`datesFiche.ts`)

- Analyse `J/M/AA(AA)` avec séparateurs `/ . - espace` ; année à 2 chiffres -> 20AA ; refuser les dates impossibles (31/02) en validant par aller-retour `dateUtcVersSerie` -> `serieVersDateUtc`.
- Plausibilité (horloge injectée) : réception entre le 01/01/2016 (historique repris) et aujourd'hui + 1 jour (erreur au-delà) ; réception à plus de 12 mois en arrière : avertissement ; comptage et germination >= réception (sinon erreur) et <= aujourd'hui + 1 jour. Les bornes sont des constantes nommées, à confirmer par l'utilisatrice.
- Sortie : `SerieExcel` (entier) pour `{type:'date', serie}`.

### Numéro de lot (`numeroLotFiche.ts`)

Entrée : numéro lu (brut), date de réception, numéros existants (base courante + numéros déjà retenus dans la file), origine. Sortie : `{ numero, origine: 'lu' | 'propose' | 'saisi', problemes[] }`.

1. Nettoyage : retirer espaces, points, tirets ; si `^[0-9]{6}$` échoue -> `hors_format` ; si un numéro lu existe mais est invalide ET que la date est valide, proposer `proposerNumeroLot` et garder le brut visible (« lu : 261S04 », exemple du design).
2. Cohérence avec la date (si valide) : AA doit valoir l'année ISO modulo 100 ; si AA vaut l'année civile mais pas l'ISO : avertissement `annee_formule_civile` (même règle que `detecterAnomalies`) ; autre AA : erreur `annee_incoherente`. SS différent de la semaine ISO : avertissement (le numéro peut avoir été attribué plus tôt).
3. Doublon : numéro déjà dans `classeur.lots` (21 numéros sont déjà portés par plusieurs lots : question 22) ou dans une autre fiche en cours : erreur bloquante avec action « utiliser le numéro suivant » (`proposerNumeroLot`). `ErreurRangEpuise` (99 rangs) : message dédié.
4. Écriture : toujours `{type:'texte', valeur}` (`ecrireLigne` refuse sinon).
5. Une origine `propose` est recalculée à l'enregistrement : si le numéro est devenu pris, le recalculer, prévenir, ne pas échouer.

### Agrégat `controlerFiche`

`controlerFiche(saisie, contexte): { valeurs: Record<string, ValeurCellule>; problemes: Probleme[]; pret: boolean }` où `contexte = { listes, numerosExistants, horloge }`. `valeurs` est indexé par les noms de `ENTETES_STOCK` et ne contient jamais A, C, K, Q, R ; les champs vides sont omis (une valeur `texte` vide est refusée par `ecrireLigne`). Un `Probleme` porte `{champ, gravite: 'erreur' | 'avertissement' | 'info', code, message}`. `pret` = aucune erreur. La saisie manuelle (RECEP-07) et la lecture appellent la même fonction : c'est elle qui garantit « mêmes contrôles ».

## 5. File persistante `db` et enregistrement

### Contraintes `db` (HAUTE, `db.d.ts` 0.2.103)

Corps de document : objet JSON, 256 Kio et 32 niveaux au plus (la limite réelle n'a pas été mesurée au spike : conserver 256 Kio provisoire) ; 25 000 documents au plus ; écritures « dernier gagnant », sans transaction ; une seule écriture à la fois par document, uniquement si la donnée a changé ; `update` fusionne les objets mais remplace les tableaux ; filtres et tri sans index (collection modeste). Il n'existe aucun verbe de relâchement du bail.

### Documents

Un document par fiche, `reception/<ficheId>` (identifiant généré par `db.collection('reception').doc().id` ou équivalent respectant la grammaire de segment déjà utilisée par `segmentLot`) :

```jsonc
{
  "schema": 1,
  "id": "…",
  "statut": "a_lire" | "a_valider" | "enregistrement" | "enregistree" | "rejetee",
  "source": "photo" | "manuelle",
  "creeLe": "ISO", "majLe": "ISO",
  "photo": { "assetId": "…", "largeur": 1414, "hauteur": 2000, "octets": 412345 } | null,
  "lecture": { "lueLe": "ISO", "modeleReglage": "default" | "complex",
               "mode": "bandeaux" | "page", "champs": { /* sortie zod : brut, valeur, confiance */ } } | null,
  "erreurLecture": "rate_limited" | "invalid_json" | … | null,
  "saisie": { "numeroLot": "…", "origineNumero": "lu"|"propose"|"saisi", "espece": "…",
              "dateReception": 46000, "lieu": "…", "client": "…", "collecteur": "…",
              "masseBruteG": 120.5, "masseTrieeG": 100.25, "dateComptage": null,
              "grainesParGramme": null, "dateGermination": null, "tauxGermination": null,
              "remarques": "…", "horsListe": ["client"], "nombreSacs": "…", "lieuStockage": "…" },
  "resultat": { "numeroLot": "…", "ligne": 2803, "seqBase": 12, "enregistreLe": "ISO" } | null
}
```

Taille typique : 3 à 6 Kio. `en_lecture` n'est jamais persisté : c'est un état de mémoire ; à la réouverture une fiche mal terminée est `a_lire`. Écriture de `saisie` : regroupée par pause (600 ms), au blur et à la validation, chaînée par fiche (une promesse en cours par document). Liste au démarrage : `collection('reception').get()` une fois (modeste), pas de `onSnapshot` (une utilisatrice, un onglet ; si un abonnement est voulu, une seule fois dans un `useEffect` avec désabonnement).

Réglage du modèle : document séparé `app/reglages-lecture` = `{ niveau: 'default' | 'complex' }`, lu au démarrage, écrit au changement. Emplacement : Réglages, bloc « Lecture des fiches », libellés « Standard » et « Approfondie (plus lente, consomme plus de votre quota) ». Absent ou illisible = « Standard » ; si `modelTiers` existe et n'inclut pas `complex`, option grisée avec sa raison.

Ménage : au démarrage, supprimer au mieux les documents `enregistree` de plus de 30 jours (l'asset est conservé : il est lié par `photos/<segment>`), les `rejetee` de plus de 7 jours avec leur asset (`assets.delete`, `deleted: false` est un succès), jamais une fiche `a_lire`, `a_valider` ou `enregistrement`.

Rattachement de la photo : `photos/<segmentLot>` = `{ assetId, ficheId, creeLe }`. `lirePhotoLot` lit déjà `assetId` : compatible. Attention aux numéros portés par plusieurs lots (question 22) : la photo est rattachée au numéro, pas à la ligne ; un second lot de même numéro écraserait la photo du premier. Comme le doublon est refusé à la validation, c'est sans objet pour les nouvelles fiches.

### Enregistrement fiche par fiche (séquence normative)

Pré-conditions : `baseStore.etat.statut === 'pret'`, `plateforme.db`, `assets` et le dépôt non null ; sinon bouton désactivé avec raison (D-12).

1. Relire le contexte à jour (`base.classeur`), relancer `controlerFiche` ; si un numéro `propose` est devenu pris : recalculer et revenir à l'écran avec un message. Si `classeur.premiereLigneLibre.stock === null` ou `> schemas.stock.derniereLigne` : refuser « lignes épuisées ».
2. `doc(reception/id).update({statut:'enregistrement', saisie, majLe})` : journal d'intention.
3. `ajouterLigne(base.octets, 'TabStock', valeurs)` -> octets. Erreurs typées (`ErreurEcriture.code`) : `lignes_epuisees`, `cellule_non_vide`, `colonne_formule`, `integrite`, `relecture` -> messages précis, statut remis à `a_valider`.
4. `depot.enregistrer(octets, { seqCharge: base.seq, origine: 'ecriture' })`. `base_modifiee` : recharger (`baseStore.reessayer`), message, la fiche reste `a_valider`. `verrou_occupe` : message « un autre onglet enregistre, réessayez dans une minute ». `lecture_seule` : désactiver.
5. `depot.charger()` puis `baseStore.remplacer(base)` : l'index, les anomalies et le compteur se mettent à jour, le prochain `seqCharge` est le bon.
6. Si une photo existe : `doc(photos/<segmentLot>).set({assetId, ficheId, creeLe})`. Échec : le lot est écrit, la photo non rattachée : la fiche reste `enregistrement` avec `photoAttachee: false` et se rattrape au démarrage.
7. `doc(reception/id).update({statut:'enregistree', resultat})`. Échec : sans gravité, rattrapé au démarrage.

Reprise au démarrage (après chargement de la base) : pour chaque fiche `enregistrement` -> si un lot de même numéro existe dans la base (et même date de réception et même espèce) : exécuter les étapes 6 et 7 ; sinon : repasser en `a_valider`. C'est ce qui empêche une double ligne.

Coût d'une fiche : une écriture de base = `db.get` + upload base64 d'environ 1 Mo (spike : envoi 734 ms, relecture 375 ms) + `db.set` + 1 suppression ; environ 2 à 4 s. Dix fiches validées à la suite : une demi-minute, acceptable, d'où « pas de lot groupé » (D-10).

### Finding « bail non relâché » (`depot.enregistrer`, ttl 60 s)

État des faits : `db` n'a aucun verbe de relâchement ; « les baux expirent d'eux-mêmes, préférer un `ttlMs` court et renouveler en travaillant » (contrat). Le renouvellement par le même détenteur (`holder: dep.idOnglet`, constant par onglet) est déjà prouvé : `demarrer()` puis `enregistrer()` dans le même onglet n'échoue pas ; C10 PASS en réel. Donc des écritures en série dans un onglet fonctionnent sans modification : le finding ne concerne que le second onglet (qui recevrait `verrou_occupe` pendant la minute qui suit).

Recommandation (deux gestes, le second sans risque) :
1. Raccourcir : `ttlMs` de 60 000 à 30 000 dans `enregistrer`, et renouveler (`acquire` du même détenteur) juste avant le `set` du pointeur, pour qu'un upload lent n'expire pas le bail en cours de route.
2. Relâcher au mieux après la fin (succès ou échec, dans un `finally` protégé) : `acquire({ holder, ttlMs: 1000 })` (TTL minimal du contrat, borne basse 1 000 ms). Hypothèse : un renouvellement par le même détenteur fixe l'échéance à maintenant + ttl, donc raccourcit. Cela n'est pas écrit dans le contrat : le tester au réel (nouvelle entrée de la suite de contrat, C11 : `acquire` 60 s puis `acquire` 1 s du même détenteur, puis `acquire` d'un autre détenteur après 1,5 s) ; le code doit rester correct si l'hypothèse est fausse (le bail expire alors seul, comme aujourd'hui). Le factice l'implémente déjà de cette façon (`expiresAt = maintenant + ttl`, borne basse 1 000 ms) : le test factice est utile mais ne prouve rien sur la plateforme.

Attention aux tests existants : `depot.enregistrer.test.ts` injecte une panne « à chaque appel » et compte les appels ; ajouter des appels `acquire` en fin de séquence change l'indexation (adapter le test, ne pas l'affaiblir).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Écrire dans `TabStock` | Une nouvelle écriture XML | `ajouterLigne` (`src/domaine/xlsx/ajouterLigne.ts`) | Contrôle d'intégrité, relecture, refus des cellules non vides et des colonnes à formule déjà prouvés (phase 1) |
| Enregistrer la base | Un nouvel upload ou pointeur | `depot.enregistrer` | Bail, seq, SHA, 3 versions, atomicité prouvée par panne |
| Numéro de lot | Une seconde règle de rang | `proposerNumeroLot`, `analyserNumeroLot`, `semaineIso` | Règle H2 déjà testée, aux changements d'année |
| Normalisation de texte | Un nouveau `toLowerCase` accentué | `normaliserTexte` | Règle unique de la recherche et des remarques |
| Date <-> série Excel | Arithmétique locale | `dateUtcVersSerie`, `serieVersDateUtc` | Système 1900, UTC |
| Validation du retour de Claude et des documents `db` | Contrôles `typeof` à la main | zod (déjà utilisé : `schemaPointeur`) | `sample.json` ne valide rien |
| Format d'image | Se fier à `blob.type` ou à l'extension | Octets magiques (`detecterFormat`) | HEIC avec extension .jpg, type vide sur Windows |
| Segment de chemin `db` d'un lot | Concaténation brute | `segmentLot` | Un chemin invalide lève un `TypeError` synchrone |

Exception assumée : le rapprochement flou est écrit à la main (30 lignes) plutôt que par bibliothèque, pour les raisons du tableau des alternatives.

## Common Pitfalls

### Pitfall 1 : deux fiches de la même semaine, même numéro proposé
**What goes wrong :** les deux sont validées avec 264904. **Why :** numéro calculé à la lecture. **How to avoid :** calcul à la validation sur la base courante plus les numéros déjà retenus dans la file ; test « deux fiches, une semaine -> rangs consécutifs ». **Warning signs :** le doublon apparaît à la seconde validation.

### Pitfall 2 : numéro de lot saisi comme nombre
**What goes wrong :** `264903` écrit en nombre perd son sens et `ecrireLigne` le refuse (`valeur_invalide`). **How to avoid :** `{type:'texte'}` partout, y compris en saisie manuelle ; test sur « 000102 » (zéros en tête conservés).

### Pitfall 3 : écrire dans une colonne calculée ou dans une ligne non vide
**What goes wrong :** `colonne_formule`, `cellule_non_vide`. **How to avoid :** `controlerFiche` ne produit que les en-têtes de saisie (B, D à J, L à P) ; un test de propriété vérifie que `Object.keys(valeurs)` ⊆ colonnes de saisie. Message précis pour `lignes_epuisees` (la base préparée livre 1 192 lignes libres, de 2803 à 3994).

### Pitfall 4 : taux de germination
**What goes wrong :** « 85 » écrit au lieu de 0,85 (le classeur stocke la fraction, max observé 1). **How to avoid :** convertir `%` -> fraction ; refuser > 100 ; si le brut est <= 1 sans signe %, passer `a_verifier`.

### Pitfall 5 : écriture `db` bloquée ou échouée pendant deux minutes
**What goes wrong :** `unavailable` n'arrive qu'après environ 2 min (contrat 0.2.103). **How to avoid :** l'état en mémoire est la vérité de la session ; indicateur « non sauvegardée » par fiche ; aucune action utilisateur ne dépend de la fin d'un `set` de brouillon ; l'enregistrement du lot, lui, attend ses accusés (pas d'affichage optimiste, D-05).

### Pitfall 6 : document `app/preferences` écrasé
Voir Anti-Patterns : `set` remplace tout.

### Pitfall 7 : quota `sample` consommé sans clic
**What goes wrong :** un effet React ou un rendu relance la lecture. **How to avoid :** la lecture ne part que d'un gestionnaire de clic ; test : le factice compte les appels, 0 au chargement, 0 après changement d'écran ; `AbortController` neuf à chaque appel.

### Pitfall 8 : fiche relue sans qu'on le veuille
`cache:false` rend toute relecture payante : « Relire » demande confirmation et n'existe que sur une fiche en échec ou à la demande explicite.

### Pitfall 9 : hors claude.ai ou capacité absente
`db`, `assets` ou `sample` à `null` : la fonction est désactivée avec sa raison (`capacites[nom].detail`), jamais activée par défaut. Sans `sample` : la saisie manuelle fonctionne si `db` et `assets` existent ; sans `assets`, pas de photo (saisie manuelle sans photo possible) ; sans `db`, pas de file : saisie manuelle directe avec enregistrement immédiat uniquement si `depot` existe (sinon désactivée).

### Pitfall 10 : décodage HEIC, photo énorme, `toBlob` nul
Voir §3 ; chaque cas a un message français et la photo n'entre pas dans la file.

### Pitfall 11 : fuite du moteur factice ou des images dans le bundle
Le build vérifie déjà l'absence du factice (`verifier-dist`). Ne pas importer `canvasMoteur` depuis le domaine ; garder `src/domaine/` sans `document`, `window`, `Blob` DOM (types `Blob` seulement dans l'interface du moteur).

### Pitfall 12 : texte des remarques
`nettoyerTexte` retire les caractères interdits XML ; les retours à la ligne `\r\n` sont normalisés à la relecture. Un test avec accents, guillemets, `&`, `<`, retour à la ligne.

## Code Examples

### Appel de lecture (squelette, `src/plateforme/lireFiche.ts`)

```typescript
// Source : sample.d.ts 0.2.103 (json, images, cache, signal, modelTier, limits)
export async function lireFiche(
  sample: NonNullable<Plateforme['sample']>,
  images: Blob[],
  opts: { niveau: 'default' | 'complex'; signal: AbortSignal },
): Promise<ResultatLecture> {
  try {
    const brut = await sample.json<unknown>(construirePrompt(images.length), {
      images,
      cache: false,
      signal: opts.signal,
      ...(opts.niveau === 'complex' ? { modelTier: 'complex' as const } : {}),
    });
    const analyse = schemaLecture.safeParse(brut);
    if (!analyse.success || !analyse.data.fiche_lisible) return { type: 'schema_invalide' };
    return { type: 'lue', champs: analyse.data.champs };
  } catch (e) {
    return decisionErreur(e); // table de décision §2 ; jamais de retry ici
  }
}
```

### Plan de découpe pur (`planDecoupe.ts`)

```typescript
export interface Rect { x0: number; y0: number; x1: number; y1: number } // relatifs 0..1

export const BANDEAUX: Record<'gauche' | 'droite' | 'qualite' | 'page', Rect> = {
  gauche:  { x0: 0.04, y0: 0.03, x1: 0.52, y1: 0.48 },
  droite:  { x0: 0.50, y0: 0.03, x1: 0.96, y1: 0.48 },
  qualite: { x0: 0.04, y0: 0.49, x1: 0.96, y1: 0.70 },
  page:    { x0: 0, y0: 0, x1: 1, y1: 1 },
};

export function planDecoupe(w: number, h: number, maxCount: number | null) {
  if (maxCount === null || maxCount < 1) return [];
  const noms = maxCount >= 4 ? ['gauche', 'droite', 'qualite', 'page']
    : maxCount === 3 ? ['gauche', 'droite', 'qualite']
    : maxCount === 2 ? ['haut', 'qualite'] : ['page'];
  // ... pour chaque nom : source en px (arrondie, bornée à l'image), sortie via tailleBandeau
}
```

### Écriture d'une ligne (existant, à appeler tel quel)

```typescript
// Source : src/domaine/xlsx/ajouterLigne.ts, src/domaine/modele/colonnes.ts
const { bytes } = await ajouterLigne(base.octets, 'TabStock', {
  [ENTETES_STOCK.numeroLot]: { type: 'texte', valeur: '264904' },
  [ENTETES_STOCK.espece]: { type: 'texte', valeur: 'Acacia simplex' },
  [ENTETES_STOCK.dateReception]: { type: 'date', serie: 46345 },
  [ENTETES_STOCK.masseTriee]: { type: 'nombre', valeur: 1250 },
});
const version = await depot.enregistrer(bytes, { seqCharge: base.seq, origine: 'ecriture' });
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Page entière à 1,2 Mpx pour du manuscrit | Découpe en quarts de page (3 + vue d'ensemble) | Spike S7 (2026-12) : page 13/13, bandeaux 13/13 sur police manuscrite factice | Le gain des bandeaux n'est pas prouvé sur écriture réelle ; mode paramétrable, calage UAT |
| `zod` `superRefine` | `.check()` / `.refine()` | zod 4 | Ne pas écrire `superRefine` |
| `sample({prompt})` (0.2) | `sample.json(input, options)` | contrat 0.2.100+ | Le prompt passe en premier argument |

**Deprecated/outdated :** `xlsx@0.18.5` (lecture seule déjà gérée) ; aucun changement de contrat 0.2.100 -> 0.2.103 pour `sample` et `assets`.

## Open Questions

1. **Format de « Lieu de collecte » face à deux cases (commune, site)**
   - Known: une colonne, une liste de 66 entrées dont 38 avec parenthèse (structure relevée sans valeurs).
   - Unclear: ordre et forme exacts (« Commune (site) » probable) ; cas où seule la commune est renseignée.
   - Recommendation: rapprocher d'abord la combinaison, puis chaque case ; toujours demander confirmation par candidats ; question à ajouter à `QUESTIONS_UTILISATRICE.md`, pas à Tanguy (consigne de cadrage).
2. **Mode de lecture : bandeaux (D-06) ou page entière (spike S7)**
   - Known: page 13/13 en 5,0 s, bandeaux 13/13 en 10,5 s, sur police manuscrite à l'écran.
   - Unclear: écriture réelle de collecteurs.
   - Recommendation: bandeaux + page en 4e image, constante `MODE_LECTURE` ; le calage UAT compare avec la page seule et peut simplifier sans réécriture.
3. **Effet réel de `acquire({ttlMs: 1000})` sur un bail détenu** : C11 au réel (§5). Code correct dans les deux cas.
4. **Coût en quota Pro d'une fiche** : non mesuré ; recette réelle.
5. **Taille maximale d'un document `db` et d'un asset image** : valeurs du contrat conservées (256 Kio, 20 Mio) ; nos documents font quelques Kio et nos JPEG moins d'un Mo.
6. **Plafond « 10 fiches par lot » (D-05)** : lu comme « au plus 10 fiches non terminées (à lire ou à valider) dans la file, et une lecture traite au plus 10 fiches par clic ». À confirmer au plan de l'UI (sans incidence sur le domaine).
7. **`photos/<numéro>` pour un numéro en double déjà dans la base (question 22)** : sans objet pour les fiches nouvelles (doublon refusé).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | build, tests | oui | 24.14.1 (le projet installe jsdom 26.1.0, qui n'exige pas 24.15) | (CLAUDE.md note 24.15 pour jsdom 31 ; sans objet ici) |
| `npm test` (vitest 5.1.2) | tous les plans | oui | en place : 42 fichiers, 273 tests au dernier contrôle de phase 2 | - |
| Contrat 0.2.103 | comparaison | oui | lu dans `C:\Users\Tanguy\AppData\Local\Temp\claude\bundled-skills\2.1.331\d5170c1796b4d6e2639c268452821138\artifact-capabilities\0.2.103\` | - |
| claude.ai (publication, `sample` réel, iPhone) | recette | geste humain | - | factice pour tout sauf la recette |
| Vraies fiches de l'utilisatrice | calage | non (D-03) | - | fiche d'essai CANVA1 remplie à la main (Tanguy), factice |

Vérification de la présence des listes réelles : `donnees/source/Stock_graines_15 oct 2026.xlsx` est lu avec succès par `lireClasseur` (591 espèces avec code, 66 sites, 15 clients, 4 collecteurs, 1 192 lignes libres : `premiereLigneLibre.stock` 2803, `derniereLigne` 3994).

## Validation Architecture

Section omise : `workflow.nyquist_validation` vaut `false` dans `.planning/config.json`. Pour mémoire, l'infrastructure existe (vitest, env `node`, composants en jsdom par docblock `// @vitest-environment jsdom`, tests réels dans `tests/reel/` sautés si la source est absente) ; commande rapide `npx vitest run src/domaine/controles` ; suite complète `npm test` ; garde `npm run typecheck && npm run lint && npm run build`.

## Découpage suggéré en plans et en vagues (granularité grossière)

| Vague | Plan | Contenu | Exigences |
|---|---|---|---|
| 1 | 03-01 | Domaine contrôles purs : `rapprocher`, `masses`, `datesFiche`, `numeroLotFiche`, `controlerFiche` (+ tests de propriété : jamais de colonne formule, kg vers g exact, ordre des rangs) | RECEP-03, RECEP-07 (cœur), A2 |
| 1 | 03-02 | Fiche papier : `gabarit`, `schemaLecture`, `promptLecture`, interprétation brut -> saisie, `planDecoupe`, `calculerEchelle`, `detecterFormat` + interface `MoteurImage` et faux moteur | RECEP-02, RECEP-01 (pur) |
| 1 | 03-03 | Plateforme et dépôt : bail (ttl, renouvellement, relâchement au mieux), `lireAssetBlob`, extension du factice (`modelTiers`, erreurs `sample`, annulation, délai), entrée C11 de la suite de contrat, mise à jour de `db.d.ts` 0.2.103, `limitesSample.modelTiers` | D-10, D-12 |
| 2 | 03-04 | `canvasMoteur` (réel) + `lireFiche` (appel `sample.json`, table d'erreurs) + `DepotReception` (documents `reception/*`, `photos/*`, `app/reglages-lecture`, ménage) testés sur le factice à pannes | RECEP-01, RECEP-02, RECEP-05 |
| 2 | 03-05 | `enregistrerFiche` : séquence normative, journal d'intention, reprise au démarrage, `baseStore.remplacer` ; tests de panne à chaque appel (base écrite sans fiche marquée, photo non rattachée) | RECEP-06, D-10 |
| 3 | 03-06 | `receptionStore` : file, lecture séquentielle avec arrêt et reprise, plafond 10, un `AbortController` par appel, état des capacités ; saisie manuelle | RECEP-02, RECEP-05, RECEP-07 |
| 4 | 03-07 | UI : écran Réception (vide, en cours), ajout de photos (deux champs, glisser-déposer), états de la table §7 du design, branchement dans `Shell` à la place de `EmplacementAVenir` | RECEP-01, D-05 |
| 4 | 03-08 | UI : écran Validation (photo avec zoom et cadrage au toucher, champs ocre, champs sûrs repliés, candidats de liste, « hors liste », étiquette fantôme), messages de refus précis, réglage de modèle dans Réglages | RECEP-04, RECEP-06, D-04 |
| 5 | 03-09 | BLOQUANT : build, `publication/`, recette réelle (voir ci-dessous) | tous |

Les plans 03-01 à 03-03 sont indépendants (fichiers disjoints) et peuvent partir en parallèle ; 03-07 et 03-08 le peuvent aussi une fois le store posé. `Shell.tsx`, `EmplacementAVenir.tsx` et `PageReglages.tsx` sont touchés par 03-07 et 03-08 : les attribuer à un seul plan chacun pour éviter les conflits (Shell et EmplacementAVenir en 03-07, PageReglages en 03-08).

### Ce que doit tester la recette réelle (selon `.claude/skills/gsd-file-manuelle/SKILL.md`)

Classement proposé (le planificateur reste seul juge) :

- **Bloquant B3 (mains humaines), un seul point de contrôle dans 03-09 :** publication, fenêtre de consentement du premier appel `sample` avec images (geste humain, refus = `not_granted` pour toute la vue), photo réelle d'une fiche d'essai prise depuis l'iPhone (Claude mobile) et depuis le PC. Le critère B1 (valeur consommée par une tâche auto ultérieure) ne s'applique pas si les trois points suivants sont conçus pour être corrects quel que soit le résultat : bail raccourci (code correct dans les deux cas), coût (aucune tâche ne le consomme), calage (D-03 : ne bloque rien).
- **Parcours à jouer dans la recette (preuve exigée : relevé dans `.arthemis/reports/recette-reception-3.md`) :**
  1. Capacités : `sample` avec images, `assets`, `db` disponibles ; `limits().images.maxCount` relevé (attendu 4) et `modelTiers` relevé (présent ou non).
  2. Ajout de 3 fiches d'essai (une photo prise, deux choisies) ; archive 2 000 px de moins d'un Mo chacune ; fermeture puis réouverture de l'app : les 3 fiches reviennent avec leur statut (RECEP-05).
  3. Lecture : un clic, séquentielle, bouton Arrêter fonctionnel, reprise ; champs avec brut, interprété et confiance ; champs illisibles vides ; durée par fiche relevée.
  4. Validation de 2 fiches à la suite (écritures en série : seq +1 puis +1, 3 versions gardées), numéros consécutifs pour une même semaine, la 3e rejetée ; la photo apparaît dans la fiche du lot (Stock).
  5. Export : télécharger l'Excel et l'ouvrir dans Excel sans réparation, vérifier les deux lignes ajoutées (colonnes de saisie seulement, formules A, C, K, Q, R recalculées, numéro de lot en texte) avec `scripts/recette/verifier-export.ts`.
  6. États : doublon (même numéro ressaisi), masse triée > brute, kg/g non choisi, date future ; saisie manuelle complète avec les mêmes contrôles.
  7. Deuxième onglet : enregistrer dans l'onglet 1, puis dans l'onglet 2 immédiatement : relever `verrou_occupe` ou non (C11).
  8. Coût : relever la consommation de quota avant et après 3 lectures en Standard, puis 1 lecture en Approfondie (relevé de Tanguy sur la page d'usage de Claude ; pas de valeur à inventer).
- **Différables (`<manual-items>` dans le plan qui construit la fonctionnalité, HUMAN-UAT, `blocks: none`) :** calage sur de vraies fiches remplies (D-03), comparaison page seule contre bandeaux, essai « Approfondie » sur écriture réelle, essai d'une photo HEIC, vérification visuelle des états ocre et du zoom sur téléphone et bureau, thèmes clair et sombre.

## Sources

### Primary (HIGH confidence)
- `src/types/claude/{sample,assets,db}.d.ts` (copie 0.2.100) et `...\artifact-capabilities\0.2.103\{sample,assets,db}.d.ts` : comparés par `diff` ; contrat de `sample.json`, `limits`, erreurs, `acquire`, limites `db`
- `src/base/depot.ts`, `src/base/types.ts`, `src/base/photos.ts`, `src/domaine/xlsx/{ajouterLigne,ecriture}.ts`, `src/domaine/modele/{colonnes,types}.ts`, `src/domaine/lot/numeroLot.ts`, `src/domaine/anomalies/detecterAnomalies.ts`, `src/plateforme/*`, `src/store/*`, `src/ui/shell/*`, `src/ui/stock/PhotoLot.tsx` : lus
- `.planning/phases/02-base-vivante-et-consultation/02-VERIFICATION.md` : finding bail, C10, écarts A1 et A2
- `.arthemis/reports/spike-1.md`, `src/plateforme/factice/limites.ts` : valeurs réelles (maxCount 4, S7)
- `donnees/source/Fiche identification lots - CANVA1.pdf` : structure de la fiche (lue, rien recopié)
- `donnees/source/Stock_graines_15 oct 2026.xlsx` : statistiques de structure des listes uniquement (aucune valeur reportée)
- Context7 `/colinhacks/zod` : `nullable`, `catch`, `transform`, `safeParse`, `superRefine` déprécié

### Secondary (MEDIUM confidence)
- Comportement du HEIC converti par `accept` explicite sur iOS et Android : connaissance du domaine, non vérifié dans cette session

### Tertiary (LOW confidence)
- Raccourcissement du bail par `acquire({ttlMs:1000})` : hypothèse à prouver (C11)
- Coût en quota d'une fiche : non mesuré
- Rectangles du gabarit : relevés à l'œil sur le rendu du PDF (précision environ 1 %), à caler sur de vraies photos

## Metadata

**Confidence breakdown:**
- Standard stack : HIGH, aucune dépendance nouvelle, tout est déjà installé et utilisé
- Architecture : HIGH pour la séquence d'enregistrement et la file (contraintes `db` lues dans le contrat et le code) ; MOYENNE pour le découpage en bandeaux (gain réel non mesuré sur manuscrit)
- Pitfalls : HIGH pour ceux issus du code (numéro en texte, colonnes formule, `set` qui remplace, bail) ; MOYENNE pour HEIC et `accept`

**Research date :** 2026-12-07
**Valid until :** 2026-12-21 (contrat runtime artifact en évolution rapide : 0.2.100 -> 0.2.103 en quelques jours ; relire le contrat avant exécution)
