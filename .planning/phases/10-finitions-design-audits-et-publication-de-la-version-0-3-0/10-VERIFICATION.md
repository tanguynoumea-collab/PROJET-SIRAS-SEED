---
phase: 10-finitions-design-audits-et-publication-de-la-version-0-3-0
verified: 2026-12-30T03:45:17Z
status: passed
score: 30/30 décisions tenues (périmètre « code des finitions » : D-01 à D-30, FIN-01 à FIN-03)
human_verification:
  - test: "Sous 640 px, « Sorties » : toucher « Annuler » sur la ligne la plus basse visible, juste au-dessus de la barre d'onglets"
    expected: "Les deux boutons et la phrase d'explication se lisent en entier, sans passer sous la barre"
    why_human: "scrollIntoView block:'nearest' sans scroll-margin ; jsdom ne met rien en page"
  - test: "Double clic réel (souris et doigt) sur « Annuler la clôture… » puis sur « Annuler » d'un mouvement"
    expected: "La confirmation s'affiche, rien n'est confirmé"
    why_human: "La garde lit MouseEvent.detail, que les tests injectent à la main"
  - test: "Lot clôturé par fusion : activer « Fusionné dans » avec un lecteur d'écran"
    expected: "Le nom annoncé est celui du lot de destination"
    why_human: "Le focus est posé sur la fiche avant son nouveau rendu"
---

# Phase 10 : vérification du code des finitions

**But vérifié :** fiche du lot complète, libellés et nombres unifiés, états non nominaux testés, défilement, Aide, petits reports.
**Référence :** f7a00ce -> dbce6e0. **Première vérification.**
**Statut :** `passed` (30/12/2026). Le code tient les 30 décisions ; les trois contrôles d'écran sont faits, voir « Contrôles à l'écran » en fin de rapport.

Tests ciblés rejoués : 64 fichiers, 809 tests, tous verts. Suite complète non rejouée (2204/2204 annoncés par l'appelant).

## Décisions

Chemins relatifs à `src/`.

| D | Statut | Code | Test |
|---|---|---|---|
| 01 | tenue | `domaine/fiche/ficheLot.ts:140` ; `ui/stock/FicheLotVue.tsx:288` | `ficheLot.test.ts:143`, `:167` ; `FicheLotVue.test.tsx` (ordre Tests, Renseignements, Contrôles) |
| 02 | tenue | `ficheLot.ts:140` ; `stock.css` `.fiche-qualite dd` | `ficheLot.test.ts:171` ; `dispositionStock.test.ts` |
| 03 | tenue | `ficheLot.ts:133` | `ficheLot.test.ts:176`, `:181` ; `BlocsFicheLot.test.tsx:92` |
| 04 | tenue | `FicheLotVue.tsx:187` ; `ficheLot.ts:251` | `ficheLot.test.ts:199` |
| 05 | tenue | `FicheLotVue.tsx:32`, `:205`, `:221`, `:282` | `FicheLotVue.test.tsx`, cas « D-05 » et focus après « Annuler » |
| 06 | tenue | non repris | sans objet |
| 07 | tenue | `EcranStock.tsx:187` ; `BlocsFicheLot.tsx:34` | `EcranStock.test.tsx` |
| 08 | tenue | `BoutonAnnulerSortie.tsx:74`, `:85` ; `PanneauGeste.tsx:265` | `HistoriqueSorties.test.tsx` ; `PanneauGeste.test.tsx` |
| 09 | tenue | `GesteCloture.tsx:42`, `:64` | `GesteCloture.test.tsx` |
| 10 | tenue, une nuance | `formaterNombre` / `pluriel` ; deux formateurs gardés, raison dans 10-03-SUMMARY | `EcranStock.test.tsx` (grammes) |
| 11 | tenue | `PanneauGeste.tsx:29`, `:143`, `:150`, `:189` ; `ChampLot.tsx:59` | `PanneauGeste.test.tsx`, `GesteCloture.test.tsx` |
| 12 | tenue | `EtatBase.tsx:129` ; `BandeauxValidation.tsx:139` | `Shell.test.tsx` |
| 13 | tenue | `EcranReception.tsx:30` ; `EcranValidation.tsx` (bouton en double retiré) ; `EcranSorties.tsx:28` ; `Shell.tsx:30` | `Shell.test.tsx`, `EcranReception.test.tsx`, `EcranSorties.test.tsx` |
| 14 | tenue | `docs/design/DESIGN_PLAN.md` (af490f7, commit séparé) | sans objet |
| 15 | tenue | `controles/masses.ts:115` ; `gestes/controlerTri.ts:48` | `masses.test.ts:64` ; `controlerTri.test.ts:57` |
| 16 | tenue | `stock/statut.ts:66` ; `ficheLot.ts:164` ; `gestes/controlerTest.ts:22` | `ficheLot.test.ts:213` ; `statut.test.ts:90` ; `controlerTest.test.ts:136` |
| 17 | tenue | rien à faire | sans objet |
| 18 | tenue | `ui/navigation/defilement.ts:134`, `:149` ; `Shell.tsx:51` ; effet retiré de `EcranEspece.tsx` | `defilement.test.tsx` |
| 19 | tenue | `defilement.ts:45` ; `EcranTableau.tsx` `versCarte` inchangé | `defilement.test.tsx` (deux largeurs, focus après la hauteur) |
| 20 | tenue | `ui/navigation/memoireEcrans.tsx` ; `EcranStock.tsx:68` ; trois cartes du tableau (tous les `ListeProgressive`) | `memoireEcrans.test.tsx`, `tableauVersStock.test.tsx` |
| 21 | tenue | `defilement.ts` (chaque accès sous `try`) | `defilement.test.tsx` « historique refusé » |
| 22 | tenue | tests seulement | `EcranStock.test.tsx`, `EcranSorties.test.tsx`, `PhotoLot.test.tsx` |
| 23 | tenue | `EcranSorties.tsx:28` | `EcranSorties.test.tsx` « base indisponible » |
| 24 | tenue | `ui/aide/contenuAide.ts:130`, `:144` | `libellesCites.test.tsx`, `EcranAide.test.tsx` |
| 25 | tenue | `stock.css:102` | `dispositionStock.test.ts` |
| 26 | tenue | `scripts/fixtures/figer-export-especes.ts` ; `tests/fixtures/v2/export-especes.xlsx` | `signature.especes.test.ts` ; `signature.v020.test.ts` |
| 27 | tenue | aucun fichier de `src/store/` ni `src/base/` modifié | sans objet |
| 28 | tenue | aucun `it(` retiré ; assertions remplacées par les nouveaux libellés, une durcie | diff des tests |
| 29 | tenue | huit plans, quatre vagues, fichiers disjoints par vague | sans objet |
| 30 | tenue côté code | `.lien-carte` à 44 px ; couleurs et espaces par token | écran à contrôler |

**Nuance D-10 :** `CompteurLots` et le pied du rail disaient « 0 lots » / « 1 lots » et disent maintenant « 0 lot » / « 1 lot ».
L'affichage n'est donc pas identique au caractère près pour 0 et 1 ; c'est une correction.

## Exigences

| Exigence | Statut | Preuve |
|---|---|---|
| FIN-01 | satisfaite | D-01 à D-05 |
| FIN-02 | satisfaite | DR2-M1 à M10 et M12 à M18 traités (D-04, D-05, D-07 à D-16) ; M11 est une donnée (D-17) |
| FIN-03 | satisfaite | DR2-M19 à M21 (D-22) |

Aucune exigence orpheline dans le périmètre.

**À venir (orchestrateur, hors de cette vérification) :** UX-01 à UX-03, AUD-01 à AUD-03, PUB-01 à PUB-05 ; gate SOC-01 à SOC-03.

## Corrections après coup

| Commit | Tient | Casse une décision |
|---|---|---|
| 171b5fd (double clic, focus, barre du bas) | oui, testé pour `detail` et focus | non |
| d64473d (propositions dans le panneau, focus du lot lié) | oui | non ; les séparateurs « · » des propositions ont aussi disparu du formulaire Sorties (apparence seulement, D-11 porte sur Entrée) |

## Risques (aucun bloquant)

| # | Gravité | Constat |
|---|---|---|
| 1 | à voir à l'écran | `BoutonAnnulerSortie.tsx:33` : `block: 'nearest'` cale sur le bas de la fenêtre, où se trouve la barre d'onglets fixe (`theme/base.css`, `z-index: 20`) ; aucun `scroll-margin`. La phrase d'explication peut passer dessous. Lu dans le code, non reproduit. |
| 2 | mineur | `PanneauGeste.tsx:251-265` : à la confirmation, un double clic sur « Revenir » revient puis ferme tout le panneau, car un bouton « Revenir » reprend la même place. Sans écriture. Lu dans le code. |
| 3 | mineur | Base à l'ancien format : sur Sorties (et Stock), le message s'affiche deux fois, bandeau du Shell et `BaseIndisponible`. Conforme à D-13 et D-23 à la lettre ; même défaut que celui corrigé sur la Réception. Pour la revue de design. |
| 4 | mineur | `FicheLotVue.tsx:120-123` : focus posé avant le nouveau rendu ; le test rend la fiche avec `ligne={2}` fixe et ne prouve pas le changement de lot. La fiche n'a pas de `key` : « Voir tout » reste déplié d'un lot à l'autre. |
| 5 | preuve | L'avertissement « même date » est testé dans le domaine, pas à l'écran (il passe par `ChampDate` et `MessagesChamp`). |

Les points de `deferred-items.md` restent ouverts, au triage prévu.

## Anti-motifs

Aucun TODO, bouchon ni donnée en dur relevé dans le diff de `src/`.

---

_Vérificateur : Claude (gsd-verifier)_

## Contrôles à l'écran (orchestrateur, 30/12/2026, base fictive)

| Contrôle | Résultat |
|---|---|
| « Annuler » sur la ligne la plus basse, 375 px | Défaut confirmé : la phrase passait sous la barre d'onglets. Corrigé (7511ae8) : bas de la confirmation à 732 px, barre à 756 px. |
| Double clic réel à la souris sur les deux annulations | Conforme : la confirmation s'affiche, rien n'est confirmé (déjà vu après 171b5fd). Non essayé au doigt : aucun écran tactile. |
| Nom de la fiche après « Fusionné dans » | Conforme : focus sur la fiche, nom accessible « Fiche du lot 26 02 01 », le lot de destination. Lu dans la page, sans lecteur d'écran. |
| Avertissement « même date » (D-16) | Conforme : message visible sous la date, le premier test saisi reste « dernier ». |
