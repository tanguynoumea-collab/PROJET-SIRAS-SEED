---
phase: quick-261214-mcv
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - src/ui/stock/EtiquetteLot.tsx
  - src/ui/stock/stock.css
  - src/ui/stock/EtiquetteLot.test.tsx
  - src/ui/stock/dispositionStock.test.ts
  - src/ui/stock/FicheLotVue.tsx
  - src/ui/stock/FicheLotVue.test.tsx
  - src/ui/stock/MenuAutresActions.tsx
  - src/ui/stock/MenuAutresActions.test.tsx
  - scripts/dev/annexeDev.ts
  - scripts/dev/annexeDev.test.ts
  - .claude/launch.json
autonomous: true
requirements: [DR2-B1, DR2-B2, DR2-B3, DR2-B4, DR2-B5]

must_haves:
  truths:
    - "Le numéro de l'étiquette (fiche du lot et étiquette fantôme de la Réception) n'est jamais recouvert par le tampon, à 1280, 768 et 375 px ; le tampon garde sa rotation, sa bordure, son animation de chute et son bloc prefers-reduced-motion"
    - "Après un geste enregistré (tri, masse triée, clôture, test, annulation de clôture), le focus est sur la nouvelle action principale de la fiche, sinon sur le message de succès (tabIndex -1), jamais sur BODY"
    - "Annuler ou Échap dans le panneau de geste rend toujours le focus au bouton d'origine quand il existe"
    - "Dans le menu « Autres actions », flèches haut et bas (avec bouclage), Début et Fin déplacent le focus ; Tab referme le menu ; flèche haut sur le bouton ouvre sur la dernière entrée"
    - "Sous 640 px, chaque ligne du Stock est sur deux niveaux : numéro et restant, puis espèce et statut ; à 640 px et plus, la grille à quatre colonnes est inchangée"
    - "L'aperçu de dev sur tests/fixtures/mini-classeur.xlsx sert la base v1 telle quelle (pas d'erreur 500), donc l'app affiche le message D-09 (format_ancien)"
  artifacts:
    - path: "src/ui/stock/EtiquetteLot.tsx"
      provides: "En-tête .etiquette-tete qui porte le numéro puis le tampon dans le flux"
      contains: "etiquette-tete"
    - path: "src/ui/stock/stock.css"
      provides: "Tampon dans le flux (plus de position absolute) ; grille à deux niveaux de .lot-ligne sous 640 px"
      contains: "grid-template-areas"
    - path: "src/ui/stock/MenuAutresActions.tsx"
      provides: "Navigation clavier du motif ARIA menu"
      contains: "ArrowUp"
    - path: "scripts/dev/annexeDev.ts"
      provides: "Base v1 servie sans signature"
      contains: "detecterFormat"
  key_links:
    - from: "src/ui/stock/FicheLotVue.tsx"
      to: "gesteStore.dernierResultat"
      via: "effet qui détecte un nouveau succès pour la ligne et place le focus"
      pattern: "dernierResultat"
    - from: "scripts/dev/annexeDev.ts"
      to: "src/domaine/xlsx/format.ts"
      via: "detecterFormat(zip) === 'v1' : pas de signerClasseur"
      pattern: "detecterFormat"
---

<objective>
Corriger les 5 écarts bloquants de la design review du cycle 2, itération 1 (`.arthemis/reports/design-review-2-1.md`) :
DR2-B1 (tampon sur le numéro), DR2-B2 (focus perdu après un geste), DR2-B3 (flèches du menu « Autres actions »),
DR2-B4 (liste du Stock sur téléphone), DR2-B5 (aperçu de dev sur une base v1).

Purpose : passer l'itération 2 de la design review (revue visuelle ciblée faite par l'orchestrateur) et rendre
jouable la moitié v1 de la recette 06-D8.
Output : CSS et composants du Stock corrigés, tests Vitest, `annexeDev` qui sert une v1, `.claude/launch.json` committé.
</objective>

<execution_context>
@$HOME/.claude/get-shit-done/workflows/execute-plan.md
@$HOME/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@./CLAUDE.md
@.arthemis/reports/design-review-2-1.md
@docs/design/DESIGN_PLAN.md
@src/ui/stock/EtiquetteLot.tsx
@src/ui/stock/stock.css
@src/ui/stock/statut.css
@src/ui/stock/ListeLots.tsx
@src/ui/stock/FicheLotVue.tsx
@src/ui/stock/MenuAutresActions.tsx
@scripts/dev/annexeDev.ts

<regles_executeur>
Règles à respecter (reprises des exécuteurs de la phase 7) :
- Tout en français (code, commentaires, commits, SUMMARY). Commits `fix(261214-mcv): sujet` ou `test(261214-mcv): sujet`,
  terminés par la ligne d'attribution indiquée par ton rappel système.
- Stage tes fichiers un par un : jamais `git add -A`, `git add .` ni `git commit -a`. Si git signale `index.lock`, attends
  quelques secondes et réessaie.
- Ne modifie PAS `.planning/STATE.md` ni `.planning/ROADMAP.md` : l'orchestrateur s'en charge.
- Aucune donnée réelle dans le dépôt public : exemples fictifs seulement ; `tests/anonymat-listes.test.ts` reste vert.
- Tokens CSS seuls (garde `scripts/verifier-tokens.mjs` : aucune couleur en dur hors `src/ui/theme/tokens.css`) ;
  espacements par `var(--esp-1)` (4 px) à `var(--esp-7)` (48 px).
- Ne lance JAMAIS de serveur de développement (il verrouille node_modules) : la revue visuelle est faite par l'orchestrateur.
- Avant chaque commit et avant le gate : `npx prettier --write <fichiers créés ou modifiés>` (le lint contient `prettier --check`).
- Tests ciblés d'abord ; suite complète une seule fois en fin de plan (environ 5 min). Un test qui dépasse son délai sous
  charge est relancé seul avant de conclure.
- Un échec qui révèle un problème de données réelles n'est jamais contourné : arrête-toi et écris le constat en tête du SUMMARY.
</regles_executeur>

<interfaces>
Extrait du code actuel (pas besoin d'explorer davantage) :

src/ui/stock/EtiquetteLot.tsx : `<div className={`etiquette etiquette-${variante}`}>` contient dans l'ordre
`p.donnees.etiquette-numero`, `p.etiquette-espece`, `p.etiquette-detail` (0 à 2), puis le `span.tampon`
(classes `tampon tampon-{famille} [tampon-sortant] [tampon-tombe]`). Utilisé par FicheLotVue (variante fiche) et par
src/ui/reception/EcranValidation.tsx (variante fantome, tampon « À TRIER »).

src/ui/stock/stock.css (actuel) :
```css
.etiquette { position: relative; min-width: 260px; max-width: 100%; padding: var(--esp-4) var(--esp-4) var(--esp-4) var(--esp-6); ... }
.tampon { position: absolute; right: var(--esp-4); top: var(--esp-3); transform: rotate(-8deg);
  font: 700 13px var(--police-donnees); letter-spacing: 0.12em; border: 2px solid currentColor; padding: 2px 6px; border-radius: 3px; }
.etiquette-numero { font-size: 22px; font-weight: 700; letter-spacing: 0.04em; }
.lot-ligne { display: grid; grid-template-columns: max-content minmax(0, 1fr) max-content max-content; align-items: center; gap: var(--esp-3); ... }
@media (max-width: 639px) { .lot-site { display: none; } }   /* ligne ~147 */
```
src/ui/stock/statut.css : `@keyframes tampon-tombe { from { opacity:1; transform: rotate(-8deg) translateY(0) } to { opacity:0; transform: rotate(-14deg) translateY(12px) } }`,
`.tampon-sortant`, `.tampon-tombe`, bloc `prefers-reduced-motion` : NE PAS MODIFIER (ils marchent sur un élément dans le flux).

src/ui/stock/ListeLots.tsx : `button.lot-ligne` > `span.lot-numero`, `span.lot-identite` (> `.lot-espece`, `.lot-site`),
`span.lot-restant`, `span.lot-statut`.

src/store/gesteStore.ts : sur un enregistrement réussi, `set({ geste: null, dernierResultat: { type: 'succes', message, ligne } })`
en un seul appel (ligne ~180) : le panneau se démonte SANS appeler `onFerme`. `fermer()` (Annuler/Échap) fait `set({ geste: null })`
puis PanneauGeste appelle `onFerme` → `rendreFocus` de FicheLotVue.

src/ui/stock/FicheLotVue.tsx : refs `refPrincipal`, `refMenu`, `refTests` ; `origine = useRef<'principal'|'menu'|'tests'>` ;
`rendreFocus()` (ligne ~117) focalise la ref d'origine en `setTimeout(0)` ; message de succès
`{succes && dernierResultat !== null ? <p role="status" className="doux">…</p> : null}` (ligne ~165) ;
`fiche.actionPrincipale: 'enregistrer_sortie' | 'enregistrer_tri' | 'enregistrer_masse_triee' | null` (null pour un lot clôturé).

src/domaine/xlsx/format.ts : `export function detecterFormat(zip: ZipClasseur): 'v2' | 'v1' | 'inconnu'`.
src/domaine/base/signature.ts : `signerClasseur(octets, exporteLe)` lève « Signature : seul le format 2 est signé. » hors v2 ;
`lireSignature(zip): Signature | null`.
src/base/depot.ts (amorçage, ligne ~306) : une annexe dont `detecterFormat` vaut 'v1' lève `ErreurDepot('format_ancien')`
AVANT `validerExportSiras` : une v1 non signée suffit donc à afficher le message D-09.

Fixtures : `tests/fixtures/mini-classeur.xlsx` (v1, fictive), `tests/fixtures/v2/mini-v2.xlsx` (v2).
Fabriques de test de la fiche : `src/ui/stock/baseDeTestV2.ts` (`lotV2`, `classeurV2`, `etatPretV2`, `mouvementV2`, `testV2`),
voir la fonction `base()` de FicheLotVue.test.tsx (ligne 2 Disponible, 3 À trier, 4 Épuisé, 5 Éliminé).
</interfaces>
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Tâche 1 : tampon hors du numéro (DR2-B1) et liste du Stock à deux niveaux sous 640 px (DR2-B4)</name>
  <files>src/ui/stock/EtiquetteLot.tsx, src/ui/stock/stock.css, src/ui/stock/EtiquetteLot.test.tsx, src/ui/stock/dispositionStock.test.ts</files>
  <behavior>
    - EtiquetteLot : le numéro et le tampon sont deux enfants d'un même `div.etiquette-tete`, numéro en premier ; sans tampon, l'en-tête ne contient que le numéro.
    - Les classes du tampon (`tampon`, `tampon-{famille}`, `tampon-sortant`, `tampon-tombe`) et les tests existants de EtiquetteLot.test.tsx restent valides.
    - dispositionStock.test.ts (garde sur le texte de stock.css, lu par `readFileSync('src/ui/stock/stock.css', 'utf8')`, environnement node) : la règle `.tampon { … }` ne contient plus `position: absolute` ; `.etiquette-tete` a `flex-wrap: wrap` ; un bloc `@media (max-width: 639px)` contient `grid-template-areas` pour `.lot-ligne` et des `grid-area` pour `.lot-numero`, `.lot-restant`, `.lot-identite`, `.lot-statut` ; la règle `.lot-ligne` hors média garde `grid-template-columns: max-content minmax(0, 1fr) max-content max-content`.
  </behavior>
  <action>
DR2-B1, réserver la place du tampon au lieu de le poser par-dessus le texte (correction proposée par la review) :
1. EtiquetteLot.tsx : envelopper le `p.donnees.etiquette-numero` et le `span.tampon` dans `<div className="etiquette-tete">`
   (numéro d'abord, tampon ensuite ; le tampon quitte la fin du composant). Le reste (espèce, détails) suit l'en-tête. Aucune
   autre prop ne change ; la Réception (variante fantôme) profite du même correctif sans modification d'EcranValidation.tsx.
2. stock.css :
   - nouvelle règle `.etiquette-tete { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; column-gap: var(--esp-4); row-gap: var(--esp-3); }` ;
   - `.etiquette-numero` : ajouter `min-width: 0;` (garder taille, graisse, espacement ; ne pas ajouter d'ellipse : le numéro n'est jamais coupé) ;
   - `.tampon` : retirer `position: absolute`, `right`, `top` ; ajouter `flex: none; white-space: nowrap; margin-block: var(--esp-2);`
     (la marge absorbe le débord de la rotation, environ 10 px pour « MASSE INCONNUE ») ; GARDER `transform: rotate(-8deg)`,
     la police, la bordure, le padding, le rayon et les couleurs `.tampon-{famille}`. Mettre à jour le commentaire :
     « Tampon statique de statut (D-11), dans le flux : il ne recouvre jamais le numéro (DR2-B1). »
   - Quand la place manque (375 px), le flex-wrap fait passer le tampon sous le numéro : c'est le comportement voulu.
   - Ne pas toucher `statut.css` (keyframes `tampon-tombe`, `.tampon-sortant`, bloc `prefers-reduced-motion`) : la transform
     de l'animation s'applique aussi bien à un élément dans le flux.
DR2-B4, liste à deux niveaux sur téléphone (DESIGN_PLAN « Tables sur téléphone » et §15, < 640 px) :
3. stock.css, dans le bloc existant `@media (max-width: 639px)` qui masque `.lot-site` (ligne ~147), ajouter :
   `.lot-ligne { grid-template-columns: minmax(0, 1fr) max-content; grid-template-areas: 'numero restant' 'identite statut'; row-gap: var(--esp-1); }`
   puis `.lot-numero { grid-area: numero; }`, `.lot-restant { grid-area: restant; }`, `.lot-identite { grid-area: identite; }`,
   `.lot-statut { grid-area: statut; }`. Les `grid-area` restent DANS le média : au-dessus de 640 px rien ne change.
   Aucune modification de ListeLots.tsx (l'ordre DOM numéro, identité, restant, statut reste celui lu par les lecteurs d'écran).
4. Écrire `src/ui/stock/dispositionStock.test.ts` (gardes de texte décrites dans behavior ; extraire une règle par une regex
   bornée du type `/\.tampon\s*\{[^}]*\}/` ; préférer `[ ]`/`[0-9]` aux `\d` dans les motifs, cf. piège connu) et ajouter à
   EtiquetteLot.test.tsx un test « le tampon est dans l'en-tête, après le numéro » (`.etiquette-tete > .etiquette-numero + .tampon`).
5. `npx prettier --write` sur les 4 fichiers, puis commit `fix(261214-mcv): tampon hors du numéro et liste du Stock à deux niveaux sur téléphone (DR2-B1, DR2-B4)`.
  </action>
  <verify>
    <automated>npx vitest run src/ui/stock/EtiquetteLot.test.tsx src/ui/stock/dispositionStock.test.ts src/ui/stock/FicheLotVue.test.tsx src/ui/reception/EcranValidation.test.tsx src/ui/stock/EcranStock.test.tsx && node scripts/verifier-tokens.mjs</automated>
  </verify>
  <done>Le tampon est dans le flux à côté (ou sous) le numéro, avec rotation et bordure ; les tests d'étiquette, de fiche, de Réception et de Stock passent ; la garde de disposition passe ; aucune couleur en dur.</done>
</task>

<task type="auto" tdd="true">
  <name>Tâche 2 : focus après un geste enregistré (DR2-B2) et flèches du menu « Autres actions » (DR2-B3)</name>
  <files>src/ui/stock/FicheLotVue.tsx, src/ui/stock/FicheLotVue.test.tsx, src/ui/stock/MenuAutresActions.tsx, src/ui/stock/MenuAutresActions.test.tsx</files>
  <behavior>
    FicheLotVue (ajouts à FicheLotVue.test.tsx, avec `base()` et les fabriques existantes) :
    - Tri réussi : fiche ligne 3 (À trier), clic « Enregistrer le tri », puis dans `act` : base remplacée avec le lot 3 à `masseTrieeG: 500` et `gesteStore.setState({ geste: null, dernierResultat: { type: 'succes', message: 'Tri enregistré.', ligne: 3 } })` → `waitFor` : `document.activeElement` est le bouton « Enregistrer une sortie ».
    - Clôture réussie sans action principale : fiche ligne 2, `gesteStore.getState().ouvrir('cloture', 2)`, puis base où le lot 2 a `cloture: 'Éliminé'` et succès pour la ligne 2 → `waitFor` : `document.activeElement` est `screen.getByRole('status')`, qui a `tabIndex === -1`.
    - Un succès déjà présent au montage de la fiche ne vole pas le focus (`document.activeElement` reste BODY après un tick).
    - Le test existant « Annuler rend le focus au bouton d'origine » reste vert sans modification.
    MenuAutresActions (ajouts à MenuAutresActions.test.tsx, avec les 5 actions `['saisir_test','sortie_brut','corriger_masse','cloturer','annuler_cloture']`) :
    - Les entrées ont `tabIndex === -1`.
    - Flèche bas sur le bouton → focus sur la 1re entrée ; flèche bas → 2e ; depuis la dernière, flèche bas → 1re (bouclage).
    - Flèche haut sur la 1re entrée → dernière ; Début → 1re ; Fin → dernière.
    - Flèche haut sur le bouton fermé → menu ouvert, focus sur la dernière entrée.
    - Tab sur une entrée : `fireEvent.keyDown` renvoie `true` (défaut non empêché) et le menu se ferme (`waitFor` : `queryByRole('menu')` nul).
    - Les tests existants (Échap rend le focus au bouton, clic hors du menu, ordre et cibles des gestes) restent verts.
  </behavior>
  <action>
DR2-B2 (FicheLotVue.tsx) : rendre le focus à un point stable après tout enregistrement réussi (« même règle pour toutes les
fermetures de panneau de geste », review) :
1. Ajouter `const refSucces = useRef<HTMLParagraphElement>(null);` et poser `ref={refSucces}` et `tabIndex={-1}` sur le
   `<p role="status" className="doux">` du message de succès.
2. Ajouter un effet clé sur `dernierResultat` qui détecte un NOUVEAU succès : `const resultatVu = useRef(dernierResultat)`
   initialisé à la valeur du montage (un succès déjà présent au montage ne déclenche rien) ; dans l'effet, si
   `dernierResultat !== resultatVu.current`, mettre à jour la ref, puis si `dernierResultat?.type === 'succes' && dernierResultat.ligne === ligne`,
   faire `setTimeout(() => { const p = refPrincipal.current; if (p && !p.disabled) p.focus(); else refSucces.current?.focus(); }, 0)`.
   Placer l'effet AVANT les `return` anticipés (règles des hooks) ; mémoriser l'id du minuteur et le nettoyer au démontage
   (le minuteur du tampon existe déjà, suivre le même modèle). Commentaire : « DR2-B2 : le bouton d'origine disparaît avec
   le changement de statut ; le focus va à la nouvelle action principale, sinon au message de succès. »
3. `rendreFocus` (Annuler/Échap) : garder la ref d'origine en premier, avec repli si elle est nulle :
   `ref.current ?? refPrincipal.current ?? refMenu.current` (jamais BODY si un bouton existe). Le comportement actuel
   (retour au bouton d'origine) ne change pas : Annuler ne modifie pas `dernierResultat`, donc l'effet du point 2 ne s'y mêle pas.
DR2-B3 (MenuAutresActions.tsx), motif ARIA menu :
4. Remplacer la ref `premiere` par `const entrees = useRef<(HTMLButtonElement | null)[]>([])` (ref callback
   `ref={(el) => { entrees.current[i] = el; }}`) et une fonction `focaliser(i)` qui fait `entrees.current[(i + n) % n]?.focus()`
   avec `n = actions.length`. Chaque entrée reçoit `tabIndex={-1}` (focus itinérant : Tab sort du menu).
5. Ouverture : une ref `cibleOuverture = useRef<'premiere' | 'derniere' | null>(null)` et un `useEffect` sur `[ouvert]` qui,
   si le menu vient de s'ouvrir avec une cible, focalise la 1re ou la dernière entrée puis remet la cible à null
   (remplace le `setTimeout` actuel). Sur le bouton : ArrowDown → cible 'premiere' + ouvrir ; ArrowUp → cible 'derniere' + ouvrir
   (`preventDefault` dans les deux cas). Le clic souris garde son comportement (ouvre/ferme sans déplacer le focus).
6. `onKeyDown` sur le `div role="menu"` : identifier l'index courant par `entrees.current.indexOf(document.activeElement as HTMLButtonElement)` ;
   ArrowDown → `focaliser(i + 1)`, ArrowUp → `focaliser(i - 1 + n)`, Home → `focaliser(0)`, End → `focaliser(n - 1)`, chacun
   avec `preventDefault`. Tab (avec ou sans Maj) : NE PAS empêcher le défaut (le navigateur déplace le focus hors du menu),
   puis `setTimeout(() => setOuvert(false), 0)` sans rendre le focus. Échap reste géré par le `div.menu-actions` existant.
7. `npx prettier --write` sur les 4 fichiers ; commits séparés :
   `fix(261214-mcv): focus stable après un geste enregistré (DR2-B2)` puis
   `fix(261214-mcv): navigation au clavier du menu Autres actions (DR2-B3)`.
  </action>
  <verify>
    <automated>npx vitest run src/ui/stock/FicheLotVue.test.tsx src/ui/stock/MenuAutresActions.test.tsx src/ui/stock/PanneauGeste.test.tsx src/ui/stock/GesteCloture.test.tsx src/ui/stock/BlocsFicheLot.test.tsx</automated>
  </verify>
  <done>Après un enregistrement réussi, le focus est sur la nouvelle action principale ou sur le message de succès ; Annuler/Échap rendent le focus à l'origine ; le menu se parcourt aux flèches avec bouclage, Début, Fin, et Tab le referme ; tous les tests ciblés passent.</done>
</task>

<task type="auto" tdd="true">
  <name>Tâche 3 : annexe de dev servie telle quelle pour une base v1 (DR2-B5), launch.json et gate complet</name>
  <files>scripts/dev/annexeDev.ts, scripts/dev/annexeDev.test.ts, .claude/launch.json</files>
  <behavior>
    - `construireAnnexeDev(octets de tests/fixtures/mini-classeur.xlsx, 'mini-classeur.xlsx')` se résout (ne lève pas « seul le format 2 est signé ») ;
      `decoderAnnexe` rend des octets égaux à la source ; `detecterFormat(await ouvrirClasseur(octets)) === 'v1'` ; `lireSignature(...) === null`.
    - Les tests existants (v2 signée et valide, pas de re-signature d'un classeur déjà signé, choix de la source, apply 'serve') restent verts.
  </behavior>
  <action>
1. annexeDev.ts : ouvrir le zip une fois (`const zip = await ouvrirClasseur(octets)`), importer `detecterFormat` depuis
   `../../src/domaine/xlsx/format`, et ne signer que si `detecterFormat(zip) !== 'v1' && lireSignature(zip) === null`.
   Commentaire : « DR2-B5 : une base au format 1 est servie telle quelle (la signature refuse le format 1) ; l'app la refuse
   alors avec le message D-09 (format_ancien), ce que la recette 06-D8 doit voir à l'écran. » Ne rien changer à
   `choisirSource` ni au middleware.
2. annexeDev.test.ts : ajouter le test v1 décrit dans behavior (fixture fictive `tests/fixtures/mini-classeur.xlsx`, lue par
   `readFileSync` en chemin relatif comme le test existant).
3. `.claude/launch.json` : la configuration « SIRAS Seed (dev, base v1) » (port 5175, `SIRAS_ANNEXE_SOURCE=tests\\fixtures\\mini-classeur.xlsx`)
   est déjà dans l'arbre de travail : ne pas la réécrire ; passer `npx prettier --write .claude/launch.json` (il peut
   recompacter `runtimeArgs`) et l'inclure dans le commit.
4. `npx prettier --write scripts/dev/annexeDev.ts scripts/dev/annexeDev.test.ts .claude/launch.json` puis commit
   `fix(261214-mcv): aperçu de dev sur une base v1 sans signature (DR2-B5)` (fichiers stagés un par un).
5. Gate final (dans cet ordre, sans serveur de dev) : `npx prettier --write` sur tous les fichiers du plan (déjà fait,
   revérifier), `npm run typecheck`, `npm run lint`, `npx vitest run scripts/dev/annexeDev.test.ts src/ui/stock`, puis
   `npm test` (suite complète, environ 5 min) et `npm run build`. Si le gate oblige à retoucher un fichier, commit
   `fix(261214-mcv): …` complémentaire.
6. SUMMARY : `.planning/quick/261214-mcv-corriger-les-bloquants-de-la-design-revi/261214-mcv-SUMMARY.md`, en français,
   avec pour chaque écart DR2-B1 à DR2-B5 ce qui a changé et ce que l'orchestrateur doit regarder à l'écran
   (numéro non recouvert à 1280/768/375 en clair et sombre, focus après « Enregistrer le tri », flèches du menu, liste
   à 375 px, message D-09 sur le port 5175). Ne pas modifier STATE.md ni ROADMAP.md.
  </action>
  <verify>
    <automated>npx vitest run scripts/dev/annexeDev.test.ts && npm run typecheck && npm run lint && npm test && npm run build</automated>
  </verify>
  <done>L'annexe de dev d'une base v1 se construit sans erreur et reste non signée ; launch.json committé ; typecheck, lint (prettier, tokens), suite complète et build verts ; SUMMARY écrit.</done>
</task>

</tasks>

<verification>
- `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` verts.
- `git log --oneline -5` montre les commits `fix(261214-mcv)` ; `git status` ne montre plus `.claude/launch.json` modifié.
- `grep -n "position: absolute" src/ui/stock/stock.css` ne vise plus `.tampon`.
- Revue visuelle (hors plan, par l'orchestrateur) : étiquettes à 1280, 768 et 375 px en clair et sombre, focus après un tri,
  menu au clavier, liste à 375 px, port 5175 qui affiche le message D-09.
</verification>

<success_criteria>
- DR2-B1 : le tampon est dans le flux de `.etiquette-tete`, jamais par-dessus le numéro ; animation et réduction de mouvement intactes.
- DR2-B2 : focus sur la nouvelle action principale ou sur le message de succès (tabIndex -1) après un geste réussi ; retour à l'origine sur Annuler/Échap.
- DR2-B3 : flèches avec bouclage, Début, Fin, Tab qui referme, flèche haut sur le bouton qui ouvre sur la dernière entrée ; tests Vitest.
- DR2-B4 : `.lot-ligne` sur deux niveaux sous 640 px, inchangée au-dessus.
- DR2-B5 : `construireAnnexeDev` sert une v1 non signée ; test unitaire sur la fixture v1 ; launch.json committé.
</success_criteria>

<output>
Après exécution, créer `.planning/quick/261214-mcv-corriger-les-bloquants-de-la-design-revi/261214-mcv-SUMMARY.md`
</output>
