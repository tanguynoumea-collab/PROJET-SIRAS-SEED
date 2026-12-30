# Phase 10: Finitions, design, audits et publication de la version 0.3.0 - Context

**Gathered:** 2026-12-30
**Status:** Ready for planning
**Source:** plan de design 16.10 et 16.11 (validés par Tanguy le 30/12/2026), design reviews du cycle 2
(`.arthemis/reports/design-review-2-{1,2,3}.md`), reports de la phase 9 (`deferred-items.md`), relecture du code du 30/12/2026

<domain>
## Phase Boundary

**À planifier ici, par GSD :** le code des finitions (FIN-01, FIN-02, FIN-03), le défilement entre les écrans, l'écran Aide et les
petits reports de la phase 9.

**Hors des plans, mené ensuite par l'orchestrateur ARTHEMIS :** gate (SOC-01 à 03), revue de design (UX-01 à 03), audits (AUD-01 à
03), publication (PUB-01 à 05). Aucun plan ne monte la version, n'écrit le CHANGELOG, ne pose de tag, ne publie, ne lance Excel ou un
serveur de dev, ni ne lit `donnees/`. Aucune tâche `checkpoint:`.

**Hors phase :** nouvelle fonctionnalité, nouveau token, nouvelle dépendance ; mineurs 999.1 à 999.4 du backlog ; écriture dans la
base autre que ce qui existe déjà ; modifier une formule du classeur.

</domain>

<decisions>
## Implementation Decisions

### Fiche du lot (FIN-01, M1, M3 à M6)
- **D-01:** Bloc « Renseignements » après Tests, avant Contrôles, champs remplis seulement, bloc absent s'il n'y en a aucun. Ordre :
  Client, Second client, Collecteur, Nombre de sacs, Lieu de stockage, Date de tri, Ancien numéro, Clôture, Motif, Date de clôture,
  Fusionné dans, Clôture annulée le, Remarques. Client, collecteur, lieu et date de tri ne sont pas dans FIN-01 mais ne sont affichés
  nulle part aujourd'hui : un second client sans le premier n'aurait pas de sens.
- **D-02:** Le modèle vient de `construireFicheLot` (domaine pur), sous forme de liste ordonnée libellé et valeur. Nombre de sacs à 0
  se montre ; un texte d'espaces ne se montre pas. Remarques garde ses retours à la ligne et ne déborde pas à 375 px.
- **D-03:** « Fusionné dans » ouvre le lot de destination si son identifiant désigne exactement un lot ; sinon texte simple.
- **D-04:** « Masse triée » avec majuscule partout. Pas de nombre de graines quand le lot est épuisé ou clôturé.
- **D-05:** Le panneau du geste s'ouvre juste sous l'étiquette (et sous « Voir l'espèce »), avant le bloc Stock. Pendant « Enregistrer
  le tri » ou « Enregistrer la masse triée », l'étiquette montre la masse saisie dès qu'elle est lisible, et la retire si elle ne l'est
  plus. « Saisir un test » du bloc Tests se cache tant que le panneau est ouvert ; à la fermeture, le focus revient à l'origine.
- **D-06:** « Retour à la liste » et les icônes d'erreur ont été corrigés en phase 9 : ne pas y revenir.

### Libellés et nombres (FIN-02)
- **D-07:** « Afficher plus » partout (Stock compris) ; « Voir tout (n) » et « Voir moins » réservés aux replis de la fiche du lot.
- **D-08:** Annulation en deux temps : « Confirmer l'annulation » et « Revenir », pour un mouvement comme pour une clôture. Dans le
  panneau « Annuler la clôture », le bouton qui ferme sans rien faire dit « Revenir ». Les autres panneaux gardent « Annuler ».
  Les confirmations de restauration (« Oui, revenir à cette version », « Oui, repartir… », « Oui, remplacer… ») ne changent pas : leur
  bouton dit déjà ce qu'il fait.
- **D-09:** « Choisir une clôture », « Choisir un motif ». « Saisir un test » ouvre, « Enregistrer le test » enregistre.
- **D-10:** Séparateur de milliers partout, par les fonctions de `src/ui/formats.ts`. Les formateurs recopiés dans `src/ui`
  (`EtatBase`, `Rail`, `BoutonRelire`, `VersionsBase`, `Secours`, `formaterVersion`, `ListeLots`, `HistoriqueSorties`,
  `FormulaireSortie`) y passent quand l'affichage reste identique au caractère près ; sinon ils restent, avec la raison dans le SUMMARY.
- **D-11:** Entrée enregistre les panneaux de geste (vrai `<form>`), comme la fiche espèce. Règles : un seul envoi pour deux appuis ;
  Entrée dans une liste de propositions ouverte (`ChampLot`) choisit la proposition s'il n'en reste qu'une, met le focus sur la première
  s'il y en a plusieurs, et n'envoie rien ; pour « Annuler la clôture »,
  Entrée passe à la confirmation mais ne confirme jamais. La validation d'une fiche papier et le formulaire Sorties ne changent pas.
- **D-12:** Après « Compris », le focus va au titre de l'écran (`h2`, `tabIndex -1`), sans défiler.
- **D-13:** Un seul « Voir la fiche du lot » en fin de fiche de réception (M10). Une seule fois aussi le message d'ancien format sur la
  Réception ; l'écran Sorties dit cette raison au lieu de « Votre base n'est pas encore ouverte » ; la pastille d'en-tête dit « Base à
  l'ancien format » au lieu de « Tout est disponible » (M13, M14).
- **D-14:** DESIGN_PLAN 15.9 et 16.11 sont complétés si un libellé visible en est absent (commit `docs(arthemis)` séparé).

### Règles métier tranchées (M12)
- **D-15:** Masse triée supérieure à la brute : erreur à la réception, simple avertissement au tri, **inchangé**. À la réception les deux
  masses se corrigent sur place ; au tri la brute n'est plus modifiable dans l'app, et bloquer empêcherait d'enregistrer un tri réel.
  Un commentaire le dit aux deux endroits, et un test fixe chaque règle s'il n'existe pas.
- **D-16:** À date égale, le test retenu reste la **première ligne du classeur** : c'est la formule d'Excel, et l'app ne touche jamais aux
  formules. Mais l'app se contredit aujourd'hui : la fiche marque « dernier » la dernière ligne saisie. La mention doit suivre le calcul,
  et porter sur une mesure lisible seulement. À la saisie d'un test de même type et de même date qu'un test existant, un avertissement
  non bloquant dit que le premier saisi ce jour-là reste celui des calculs. Il s'ajoute à celui du doublon exact, jamais les deux à la fois.
- **D-17:** M11 (restant sur deux lots clôturés hérités) est une donnée : rien à faire.

### Défilement entre les écrans (vu à l'écran le 30/12)
- **D-18:** Un seul endroit s'en charge, au niveau du Shell. Une nouvelle page s'ouvre en tête. Précédent et Suivant rendent la hauteur
  laissée, une fois le contenu affiché (`history.scrollRestoration = 'manual'`). L'effet propre à `EcranEspece` disparaît.
- **D-19:** Ne font **pas** défiler : ouvrir ou fermer un lot à côté de la liste (≥ 1100 px), filtrer, « Afficher plus », enregistrer.
  Sous 1100 px, ouvrir un lot amène sa fiche en tête, et « Retour à la liste » rend la hauteur laissée ; « Retour au tableau de bord »
  fait de même depuis la fiche espèce. À partir de 1100 px, Précédent entre un lot et la liste ne bouge rien. Le bandeau des alertes garde son
  défilement vers la carte. Un champ qui prend le focus à l'ouverture (« Renseigner ») reste visible.
- **D-20:** Au retour, le tableau de bord et le Stock retrouvent l'état laissé : listes dépliées, nombre de lignes montrées, recherche
  tapée. Cet état vit en mémoire seulement. Arriver au Stock par un visuel repart d'un écran neuf (phase 8, D-18).
- **D-21:** Cela marche dans l'iframe de claude.ai : `history.state` et `scrollRestoration` peuvent être refusés ou absents. L'app reste
  alors utilisable, au pire en tête de page, sans erreur.

### États et tests (FIN-03)
- **D-22:** Tests au niveau de l'écran : Stock sans résultat par recherche texte (message, « Effacer les filtres » qui remet recherche et
  filtres à zéro) ; Sorties en chargement et base en erreur ; `PhotoLot` en chargement et sans base.
- **D-23:** Sorties, base en erreur : même message et même action que le Stock (`BaseIndisponible`), au lieu d'un formulaire désactivé.

### Aide
- **D-24:** Nouvelles sections « Voir l'état du stock » (tableau de bord, un clic mène aux lots) et « Renseigner une espèce » (seuil,
  durée, « Vider », « Espèce suivante à renseigner »), en français simple. « Annuler cette sortie » n'existe plus dans l'app : corriger la
  section « Corriger une sortie » (l'annulation se fait dans « Derniers mouvements ») et « Bon à savoir ». Un test vérifie que les
  libellés cités pour les nouveautés de ce cycle existent dans l'interface.

### Petits reports
- **D-25:** Contour de focus des lignes du Stock entièrement visible, comme sur la fiche espèce (phase 9, 09-09).
- **D-26:** Une fixture signée et figée, produite par la version actuelle et fictive, prouve qu'un export portant
  `SIRAS_EMPREINTE_ESPECES` sera encore accepté plus tard ; un export de la v0.2.0, sans cette empreinte, reste accepté.
- **D-27:** L'accusé perdu puis recouvert pour les lots reste au triage des audits : ne pas y toucher.

### Méthode
- **D-28:** Aucun test existant retiré ni affaibli ; ceux qui citent un ancien libellé sont mis à jour. Tests par rôle et nom accessible.
- **D-29:** Vagues parallèles dans le même dossier : deux plans d'une même vague n'ont aucun fichier en commun, `stock.css` et
  `FicheLotVue.tsx` compris. Mesurer avant de couper : 5 à 8 plans suffisent.
- **D-30:** Couleurs et espaces par token ; cibles d'au moins 44 px ; aucun débordement à 375 px. L'orchestrateur contrôle l'écran.

### Claude's Discretion
Forme du module de défilement, découpage des composants, noms internes.

</decisions>

<canonical_refs>
## Canonical References

- `docs/design/DESIGN_PLAN.md` §15 et §16 (16.10 et 16.11 surtout)
- `.arthemis/reports/design-review-2-1.md`, `design-review-2-2.md`, `design-review-2-3.md` : constat et fichiers de chaque mineur
- `.planning/REQUIREMENTS.md` : FIN-01 à FIN-03
- `.planning/phases/09-fiche-espece-editable/deferred-items.md`
- `.planning/phases/08-calculs-tableau-de-bord-et-alertes/08-CONTEXT.md` : D-18 (arrivée par un visuel)

</canonical_refs>

<code_context>
## Existing Code Insights

- `src/ui/stock/FicheLotVue.tsx`, `BlocsFicheLot.tsx`, `PanneauGeste.tsx`, `EtiquetteLot.tsx` (prop `masseTriee`, passée à `null`)
- `src/domaine/fiche/ficheLot.ts` : `dernier` est posé dans l'ordre d'affichage (ligne décroissante), alors que
  `dernierTest` (`src/domaine/stock/statut.ts`) retient la première ligne : c'est la contradiction de D-16
- `src/store/uiStore.ts` : l'adresse est posée par `location.hash`, puis `hashchange` relit l'adresse
- `.stock-fiche` est collante à partir de 1100 px (`src/ui/stock/stock.css`)
- `src/ui/tableau/ListeProgressive.tsx`, `CeQuiVieillitCarte.tsx` (`SansDuree`), `StockParEspeceCarte.tsx` : états locaux à retrouver
- `src/ui/espece/PanneauEspece.tsx` : modèle de `<form>` ; `src/ui/formats.ts` : `formaterNombre`, `pluriel`
- `src/ui/aide/contenuAide.ts` ; `src/domaine/base/signature.ts`

</code_context>

<deferred>
## Deferred Ideas

- Finitions 999.1 à 999.4 : restent au backlog, à trier avec les audits.
- Corriger un test déjà enregistré : aucune écriture de ce genre n'existe, à proposer au retour roadmap.

</deferred>

---

*Phase: 10-finitions-design-audits-et-publication-de-la-version-0-3-0*
*Context gathered: 2026-12-30*
