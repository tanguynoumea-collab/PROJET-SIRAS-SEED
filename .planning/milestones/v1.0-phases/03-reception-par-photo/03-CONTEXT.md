# Phase 3 : Réception par photo - Context

**Gathered:** 2026-12-07
**Status:** Ready for planning

<domain>
## Phase Boundary

L'utilisatrice photographie ses fiches de réception (modèle CANVA1). Sur son clic, Claude lit chaque fiche, l'app la contrôle, l'utilisatrice valide ou corrige, et chaque fiche validée devient une nouvelle ligne de `TabStock`, avec sa photo d'origine compressée rattachée au lot. Les fiches en cours survivent à la fermeture de l'app. Si le quota est épuisé ou la photo inutilisable, la saisie manuelle applique les mêmes contrôles. Exigences : RECEP-01 à RECEP-07.

Hors périmètre :
- les sorties (phase 4) ;
- la modification des onglets Listes ;
- l'extension du tableau au-delà des lignes préformatées ;
- les questions à Claude sur les données (v2).

</domain>

<decisions>
## Implementation Decisions

### Tranché par Tanguy le 07/12 (discussion de la phase 3)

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

### Repris des phases précédentes et du cadrage (verrouillés)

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

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Projet et exigences
- `.planning/ROADMAP.md` §Phase 3 : objectif, critères de succès et note de calibrage
- `.planning/REQUIREMENTS.md` : RECEP-01 à RECEP-07
- `CLAUDE.md` : écriture chirurgicale, §4 photos (compression, bandeaux, limites de `sample`), §5 factice, pièges des données
- `QUESTIONS_UTILISATRICE.md` : hypothèses H2 (numéro de lot) et questions sur la fiche

### Design
- `docs/design/DESIGN_PLAN.md` §5 (Réception, Validation), §6 (navigation), §7 (états), tokens §3
- `docs/design/maquette.html`

### Fiche et données
- `donnees/source/Fiche identification lots - CANVA1.pdf` : structure de la fiche (hors git)

### Décisions et preuves des phases précédentes
- `.planning/phases/01-plateforme-et-noyau-classeur/01-CONTEXT.md` : D-06 à D-09 (écriture), D-15 (numéro de lot), D-16 et D-17 (stock, masse triée 0)
- `.planning/phases/02-base-vivante-et-consultation/02-CONTEXT.md` et `02-VERIFICATION.md` : protocole d'enregistrement, réserves R1 à R3, bail non relâché
- `.arthemis/reports/spike-1.md` et `spike/resultats/contrat-reel.json` : contrat réel de `sample`, `assets` et `db`
- `src/types/claude/` : types du contrat runtime

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/domaine/xlsx/` : `ajouterLigne`, lecture par nom d'en-tête, contrôle « seule la feuille cible change »
- `src/domaine/lot/proposerNumeroLot` (D-15), `src/domaine/dates/`, `src/domaine/anomalies/`, `src/domaine/recherche/` (normalisation, utile au rapprochement des listes)
- `src/base/depot.ts` (`enregistrer`), `src/base/photos.ts`, `src/store/baseStore.ts`
- `src/plateforme/` : `resoudrePlateforme`, factice à pannes, suite de contrat
- `src/ui/stock/` (étiquette kraft, fiche du lot, emplacement de la photo d'origine), `src/ui/shell/`

### Established Patterns
- Logique pure dans `src/domaine/`, validée par zod, testée en environnement node
- Factice chargé seulement sous `DEV`, absent du build ; couleurs par variables CSS des deux thèmes
- Bundle publié dans `publication/` et installé par `INSTALLATION.md` (mise à jour sans réamorçage prouvée)

### Integration Points
- L'emplacement vide « Réception » du shell
- La fiche du lot de la phase 2 affiche déjà la photo d'origine quand un asset est rattaché

</code_context>

<specifics>
## Specific Ideas

- Le parcours cœur doit marcher même si tout le reste échoue : une fiche photographiée devient un lot juste, sans ressaisie.
- Tanguy ne maîtrise pas le métier : les questions métier vont dans `QUESTIONS_UTILISATRICE.md`, pas à lui.

</specifics>

<deferred>
## Deferred Ideas

- Calage de la lecture sur de vraies fiches remplies : vérification différée (D-03), en attente des photos de l'utilisatrice.
- Ajout de nouvelles valeurs dans les onglets Listes depuis l'app : hors phase 3.
- Todos de cadrage non intégrés : support de prise de photo, qui remplit la fiche, règle du numéro de lot et masse triée 0, en attente des réponses de l'utilisatrice (mail non envoyé).

</deferred>

---

*Phase: 03-reception-par-photo*
*Context gathered: 2026-12-07*
