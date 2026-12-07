---
phase: quick-261207-eiu
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - src/ui/theme/base.css
  - src/ui/reception/reception.css
  - src/ui/reception/validation.css
  - src/ui/reception/EcranValidation.tsx
  - src/ui/reception/ChampFiche.tsx
  - src/ui/reception/PhotoZoom.tsx
  - src/ui/reception/EcranValidation.test.tsx
  - src/ui/reception/EcranReception.test.tsx
autonomous: true
requirements: [RECEP-04, RECEP-06]

must_haves:
  truths:
    - "En thème sombre, « Relire », « Compris », « Masquer la photo » / « Afficher la photo » et « Retour à la file » (fiche introuvable) sont lisibles : fond et texte viennent des variables des deux thèmes, jamais du style par défaut du navigateur"
    - "Chaque <button> rendu par EcranReception et EcranValidation porte une classe de bouton du design (btn, btn-secondaire, lien-bouton, fiche-ligne)"
    - "Fiche saisie à la main ou lecture impossible : aucun compteur « champs sûrs », aucun pli <details>, tous les champs dépliés et neutres ; seuls les champs portant un problème de contrôle sont mis en évidence"
    - "Fiche lue par Claude : comportement inchangé (compteur « N champs à vérifier », champs douteux dépliés, « N champs sûrs (déplier) », bulle ocre)"
    - "typecheck, lint (Prettier et verifier-tokens), test et build sont verts"
  artifacts:
    - path: "src/ui/theme/base.css"
      provides: "Variantes .btn-secondaire et état :disabled disponibles pour tous les écrans"
      contains: ".btn-secondaire"
    - path: "src/ui/reception/EcranValidation.tsx"
      provides: "Boutons classés, mode « sans lecture » (manuelle ou lecture impossible)"
      contains: "sansLecture"
    - path: "src/ui/reception/EcranValidation.test.tsx"
      provides: "Tests : classes des boutons sur fiche lue, lecture impossible, introuvable ; champs neutres sans lecture"
      contains: "classe de bouton"
    - path: "src/ui/reception/EcranReception.test.tsx"
      provides: "Test : classes des boutons de la file"
      contains: "classe de bouton"
  key_links:
    - from: "src/ui/reception/EcranValidation.tsx"
      to: ".btn-secondaire (src/ui/theme/base.css)"
      via: "className sur chaque <button>"
      pattern: "className=\"btn"
    - from: "src/ui/reception/EcranValidation.tsx"
      to: "indices[ficheId] et fiche.erreurLecture"
      via: "const sansLecture = manuelle || erreurLecture || indices === undefined"
      pattern: "sansLecture"
---

<objective>
Corriger deux défauts visuels relevés sur `npm run dev` (thème sombre) avant la recette 03-09.

1. Des boutons de l'écran de validation n'ont aucune classe : ils prennent le fond gris clair du navigateur avec un texte clair hérité, illisible en thème sombre.
2. Quand rien n'a été lu par Claude (saisie à la main, ou lecture impossible), les champs vides sont comptés et repliés comme « champs sûrs ». Ils doivent tous rester dépliés et neutres.

Purpose : l'écran de validation est le cœur du parcours (Core Value). La recette 03-09 (élément 03-D6 : ocre, champs sûrs repliés, thèmes) doit porter sur un écran lisible et juste.
Output : boutons classés et testés, mode « sans lecture » testé, aucun changement pour une fiche lue par Claude.
</objective>

<execution_context>
@$HOME/.claude/get-shit-done/workflows/execute-plan.md
@$HOME/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@.planning/STATE.md
@.planning/phases/03-reception-par-photo/03-08-SUMMARY.md
@docs/design/DESIGN_PLAN.md
@src/ui/reception/EcranValidation.tsx
@src/ui/reception/ChampFiche.tsx
@src/ui/reception/PhotoZoom.tsx
@src/ui/reception/validation.css
@src/ui/reception/reception.css
@src/ui/theme/base.css
@src/ui/reception/EcranValidation.test.tsx
@src/ui/reception/EcranReception.test.tsx

<interfaces>
<!-- Extrait du code. L'exécutant n'a pas à explorer davantage. -->

Classes de bouton existantes :
- `src/ui/theme/base.css:263` `.btn` : bouton principal, `background: var(--accent)`, `color: var(--sur-accent)`, `min-height: 48px`, `border-radius: var(--rayon-champ)`.
- `src/ui/reception/reception.css:63` `.btn-secondaire` : `border: 1px solid var(--bordure)`, `background: var(--carte)`, `color: var(--texte)`, mêmes dimensions que `.btn`.
- `src/ui/reception/reception.css:76` `.btn:disabled, .btn-secondaire:disabled { opacity: 0.6; cursor: not-allowed; }`.
- `src/ui/stock/stock.css:155` `.btn-discret` (modificateur de `.btn`). `.lien-bouton` (reception.css:195) et `.fiche-ligne` (reception.css:114) sont des boutons stylés existants (AjoutPhotos, ListeFiches).
- `base.css:33` `button { font: inherit; color: inherit; cursor: pointer; }` : c'est ce `color: inherit` sans fond qui rend les boutons non classés illisibles.

Règles descendantes actuelles de `validation.css` qui stylent des boutons SANS classe (à remplacer) :
- l.31-44 : `.photo-zoom-boutons button, .champ-candidats button, .validation-actions button, .validation-entete button, .champ-fiche > button { ... }` (mêmes déclarations que `.btn-secondaire`).
- l.256 `.validation-actions .validation-valider { background: var(--accent); ... }`, l.263 `.validation-actions button:disabled`, l.290 `.validation-confirmation button { ... }`.
- Attention spécificité : `.validation-actions button` (0,1,1) l'emporte sur `.btn` (0,1,0). Laisser ces règles ferait perdre le fond accent d'un `.btn` placé dans `.validation-actions`.

Boutons de `EcranValidation.tsx` (ligne : libellé : classe actuelle) :
- 138 « Voir la fiche du lot » (bandeau succès) : aucune
- 149 « Retour à la file » (fiche introuvable) : aucune
- 168 « Voir la fiche du lot », 172 « Retour à la file » (fiche enregistrée/rejetée) : aucune
- 320 « ← File », 324 « Retour à la file » (en-tête) : aucune
- 345 « Relire quand même », 354 « Annuler », 360 « Relire » (bandeau lecture impossible) : aucune
- 374 « Compris » (bulle ocre) : aucune
- 389 « Masquer / Afficher la photo » : `validation-bascule-photo`
- 460 « Utiliser {numero} » (refus) : aucune
- 477 « Rejeter la fiche », 480 « Annuler » (confirmation) : aucune
- 488 « Valider et ajouter au stock » : `validation-valider`
- 498 « Rejeter » : aucune

Boutons de `ChampFiche.tsx` : 101 candidats (aucune), 106 « Garder mon texte » (`champ-garder`), 113 actions de problème (aucune).
Boutons de `PhotoZoom.tsx` : 97, 100, 103 (zoom +, zoom -, ajuster) : aucune.

Calcul actuel des champs douteux (EcranValidation.tsx 189-198, 265-267) :
```ts
const douteux = (l: LigneChamp): boolean => {
  if (manuelle) return false;
  // confiance 'a_verifier' | 'illisible' dans indices, ou problème de gravité != 'info'
};
const nbDouteux = toutes.filter(douteux).length;
const nbSurs = toutes.length - nbDouteux;
// 314 : const erreurLecture = !manuelle && fiche.erreurLecture !== null && fiche.erreurLecture !== 'manuelle';
// 371 : bulle si bulle && !manuelle && nbDouteux > 0
// 440-454 : manuelle ? groupesDe(() => true) : <>{groupesDe(douteux)} <details className="validation-sur">…</details></>
```
`indices[ficheId]` n'existe que si `fiche.lecture !== null` (receptionStore.indicesDe et lecture réussie). Après une lecture impossible, `indices` est `undefined` : tous les champs passent « sûrs » et sont repliés, c'est le défaut 2.

`ChampFiche` calcule seul son état : `erreur` si un problème de gravité `erreur`, `verifier` (ocre) si confiance douteuse ou problème non `info`, sinon `sur` (aucune règle CSS `.champ-sur` : rendu neutre). Sans `indice`, un champ vide sans problème est donc déjà neutre ; rien à changer dans sa logique d'état.

Tests existants à garder verts : EcranValidation.test.tsx « position, champs à vérifier dépliés, champs sûrs repliés… » (fiche lue avec `indices`), « saisie manuelle : pas de photo, tous les champs dépliés », « erreur de lecture : bandeau… relire avec confirmation », « bulle unique à la première ouverture » (clique « Compris » : met le drapeau module `bulleVueEnMemoire` à vrai pour la suite du fichier).
</interfaces>
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Tâche 1 : classes de bouton du design sur tous les boutons de la réception</name>
  <files>src/ui/theme/base.css, src/ui/reception/reception.css, src/ui/reception/validation.css, src/ui/reception/EcranValidation.tsx, src/ui/reception/ChampFiche.tsx, src/ui/reception/PhotoZoom.tsx, src/ui/reception/EcranValidation.test.tsx, src/ui/reception/EcranReception.test.tsx</files>
  <behavior>
    - Test « chaque bouton porte une classe de bouton » (EcranValidation.test.tsx), à placer AVANT le test « bulle unique à la première ouverture » (sinon le drapeau module de la bulle masque « Compris ») : pour chacun des états suivants, rendre l'écran puis vérifier que `container.querySelectorAll('button')` est non vide et que chaque bouton a au moins une classe parmi `btn`, `btn-secondaire`, `lien-bouton`, `fiche-ligne` (message d'échec : libellé du bouton fautif) :
      a. fiche lue : `localStorage.removeItem('siras.bulle-ocre-vue')`, `indices: { f1: { numeroLot: { confiance: 'a_verifier', brut: '261S04' } } }`, `controler` qui renvoie un problème `avertissement` sur `espece` avec `candidats: ['Acacia spirorbis']` et `action: { libelle: 'Mettre en g', valeur: '1250' }` sur `masseTriee` (fait apparaître les boutons de ChampFiche) ; vérifier que « Compris », « Masquer la photo » et les boutons de PhotoZoom sont présents ; puis ouvrir la confirmation « Rejeter » et revérifier.
      b. lecture impossible : `erreurLecture: 'schema_invalide'`, vérifier « Relire », puis cliquer « Relire » et revérifier (« Relire quand même », « Annuler »).
      c. introuvable : `fiches: []`, `ficheId="absente"`, vérifier « Retour à la file ».
      d. fiche enregistrée : `fiche('f1', 'enregistree')`.
    - Test « chaque bouton de la file porte une classe de bouton » (EcranReception.test.tsx) : file avec une fiche `a_lire` et une `a_valider` (réutiliser la fabrique `fiche` du fichier), puis file vide ; même assertion. Le test de la fiche ouverte (« une fiche ouverte rend la validation ») est couvert côté EcranValidation.
    - Les tests existants restent verts (libellés et rôles inchangés).
  </behavior>
  <action>
    1. CSS commun : déplacer `.btn-secondaire` et la règle `.btn:disabled, .btn-secondaire:disabled` de `reception.css` vers `base.css`, juste après `.btn` (déclarations identiques, donc aucun changement visuel pour Stock et Réception ; EcranValidation, ChampFiche et PhotoZoom n'importent pas reception.css, la variante doit vivre dans le socle). Couleurs uniquement par variables existantes (`--accent`, `--sur-accent`, `--carte`, `--texte`, `--bordure`) : aucune couleur en dur, verifier-tokens doit passer.
    2. `validation.css` : supprimer les règles descendantes qui stylaient des boutons sans classe (l.31-44 en entier, `.validation-actions .validation-valider`, `.validation-actions button:disabled`, `.validation-confirmation button`). Garder les règles de mise en page (`.photo-zoom-boutons`, `.validation-actions`, `.validation-confirmation > div`, `.champ-candidats`). Si `.validation-bascule-photo` a besoin d'un ajustement de placement, uniquement mise en page (pas de couleur).
    3. `EcranValidation.tsx` : poser une classe sur chaque `<button>`. `className="btn validation-valider"` pour « Valider et ajouter au stock » (seul bouton principal de l'écran, conforme au wireframe DESIGN_PLAN §5) ; `className="btn-secondaire"` pour tous les autres : « Voir la fiche du lot » (x2), « Retour à la file » (x3, dont l'état introuvable), « ← File », « Relire », « Relire quand même », « Annuler » (x2), « Compris », « Utiliser {numero} », « Rejeter la fiche », « Rejeter », et `className="btn-secondaire validation-bascule-photo"` pour la bascule photo. Ne pas inventer de variante « danger » (aucune n'existe dans le design).
    4. `ChampFiche.tsx` : `className="btn-secondaire"` sur les candidats et les actions de problème, `className="btn-secondaire champ-garder"` sur « Garder mon texte ». `PhotoZoom.tsx` : `className="btn-secondaire"` sur les trois boutons de zoom.
    5. Écrire les deux tests décrits dans `<behavior>` (helper local `attendreClassesBouton(container: HTMLElement)` dans chaque fichier de test, constante `CLASSES_BOUTON = ['btn', 'btn-secondaire', 'lien-bouton', 'fiche-ligne']`, nom du test contenant « classe de bouton »). Commit : `fix(quick-261207-eiu): classes de bouton sur l'écran de validation`.
  </action>
  <verify>
    <automated>npx vitest run src/ui/reception && npm run lint</automated>
  </verify>
  <done>Plus aucun `<button>` sans classe dans EcranValidation, ChampFiche et PhotoZoom ; `.btn-secondaire` est dans base.css ; aucune règle `… button` descendante pour la couleur dans validation.css ; les deux nouveaux tests et les tests existants de src/ui/reception passent ; lint vert (Prettier et verifier-tokens).</done>
</task>

<task type="auto" tdd="true">
  <name>Tâche 2 : champs neutres et dépliés quand rien n'a été lu par Claude</name>
  <files>src/ui/reception/EcranValidation.tsx, src/ui/reception/EcranValidation.test.tsx</files>
  <behavior>
    - Lecture impossible : fiche photo `erreurLecture: 'schema_invalide'`, aucun `indices`, textes partiels (`espece` seule), `controler` qui renvoie un problème `erreur` code `obligatoire` sur `collecteur` ; avec `localStorage.removeItem('siras.bulle-ocre-vue')` :
      · `queryByText(/champs? sûrs?/)` est null et `container.querySelector('details')` est null ;
      · `queryByText(/à vérifier/)` est null (ni compteur ni bulle) ;
      · tous les champs sont rendus hors pli : `getByLabelText('Remarques')`, `getByLabelText('Lieu de stockage')`, `getByLabelText('Taux de germination (%)')` présents ;
      · `container.querySelectorAll('.champ-verifier').length === 0` ;
      · le champ `[data-champ="collecteur"]` porte `champ-erreur`, les autres `[data-champ]` sans problème ne portent ni `champ-erreur` ni `champ-verifier` ;
      · la photo et le bandeau « Claude n'a pas pu lire cette fiche » restent affichés.
    - Saisie manuelle (`source: 'manuelle'`, `photo: null`, `erreurLecture: 'manuelle'`) avec le même `controler` : mêmes assertions sur l'absence de « champs sûrs », de `details`, de « à vérifier » et de `.champ-verifier`, et `collecteur` en `champ-erreur`.
    - Fiche lue par Claude : le test existant « position, champs à vérifier dépliés, champs sûrs repliés… » reste vert sans modification (« 1 champ à vérifier », « champs sûrs (déplier) »).
  </behavior>
  <action>
    Dans `EcranValidation.tsx` :
    1. Remonter le calcul de `erreurLecture` (aujourd'hui l.314) avant `douteux`, puis définir `const sansLecture = manuelle || erreurLecture || indices === undefined;` avec un commentaire en français : « Rien n'a été lu par Claude : pas de confiance, donc ni champ sûr ni champ à vérifier ; seuls les contrôles parlent ». `indices` n'existe que pour une fiche dont la lecture a réussi (receptionStore.indicesDe), d'où ce critère.
    2. `douteux` : remplacer `if (manuelle) return false;` par `if (sansLecture) return false;` (compteur « N champs à vérifier » et bulle ocre restent réservés à une fiche lue, puisqu'ils parlent de la lecture).
    3. Rendu des champs : remplacer la condition `manuelle ? groupesDe(() => true) : …` par `sansLecture ? groupesDe(() => true) : …`, de sorte qu'il n'y ait ni `<details className="validation-sur">` ni compte de « champs sûrs » sans lecture. Conditionner aussi la bulle à `!sansLecture` (au lieu de `!manuelle`). Ne pas toucher la colonne photo : elle reste conditionnée à `!manuelle` (la photo est conservée après une lecture impossible).
    4. Ne pas modifier `ChampFiche` : sans `indice`, un champ sans problème est déjà rendu neutre (`champ-sur`, aucune règle CSS) ; un problème `erreur` (obligatoire, incohérence) le met en rouge avec son message, un `avertissement` de contrôle garde son message et l'ocre (choix à discrétion : c'est un résultat de contrôle, pas de lecture ; le noter dans le SUMMARY pour la recette 03-09). Le blocage de validation reste porté par `raisonBloquee` (« N erreurs à corriger avant de valider »).
    5. Écrire les tests de `<behavior>` (placés avant « bulle unique à la première ouverture », pour la même raison de drapeau module). Commit : `fix(quick-261207-eiu): champs neutres et dépliés sans lecture de Claude`.
  </action>
  <verify>
    <automated>npx vitest run src/ui/reception/EcranValidation.test.tsx</automated>
  </verify>
  <done>Après une lecture impossible ou en saisie manuelle, aucun champ n'est compté ni replié comme « sûr », tous les champs sont dépliés, seuls les champs à problème de contrôle sont mis en évidence ; une fiche lue par Claude se comporte comme avant ; tests verts.</done>
</task>

</tasks>

<verification>
Portail complet, dans l'ordre, tout vert :
- `npm run typecheck`
- `npm run lint` (ESLint, Prettier, verifier-tokens : aucune couleur en dur hors tokens.css)
- `npm run test`
- `npm run build` (avec verifier-dist)

Contrôle complémentaire : `grep -n "<button" src/ui/reception/EcranValidation.tsx src/ui/reception/ChampFiche.tsx src/ui/reception/PhotoZoom.tsx` puis vérifier que chaque bouton est suivi d'un `className` contenant `btn`. Ne jamais toucher `.arthemis/`.

Constat visuel (fait par l'exécutant, boucle de recette) : `npm run dev`, thème sombre, ouvrir une fiche en lecture impossible (« Relire » lisible, tous les champs dépliés, aucun « champs sûrs »), une fiche lue (« Compris », « Masquer la photo » lisibles, champs sûrs repliés), et l'état introuvable (« Retour à la file » lisible). Capture d'écran si l'outil est disponible ; sinon, le consigner comme point de recette 03-09.
</verification>

<success_criteria>
- Les quatre boutons signalés sont lisibles dans les deux thèmes, par les classes `btn` / `btn-secondaire` et les seules variables de thème.
- Un test casse si un `<button>` de EcranReception ou EcranValidation (file, fiche lue, lecture impossible, introuvable, enregistrée) n'a pas de classe de bouton.
- Saisie manuelle et lecture impossible : aucun « champ sûr », tous les champs dépliés et neutres, seuls les champs en problème de contrôle mis en évidence ; un test le prouve.
- Fiche lue par Claude : comportement inchangé.
- Portail typecheck, lint, test, build vert. Deux commits `fix(quick-261207-eiu): …`.
</success_criteria>

<output>
After completion, create `.planning/quick/261207-eiu-corriger-boutons-illisibles-et-champs-vi/261207-eiu-SUMMARY.md`
</output>
