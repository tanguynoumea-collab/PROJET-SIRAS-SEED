---
phase: 08-calculs-tableau-de-bord-et-alertes
verified: 2026-12-30T02:15:00Z
status: human_needed
score: 4/5 critères vérifiés pleinement (le 3e : conforme au plan de design, pas à la lettre de la ROADMAP)
ecarts:
  - id: E1
    gravite: moyenne
    critere: 3 (et TDB-04)
    constat: "Sans durée de conservation, aucune espèce n'affiche « non renseigné » : un seul nombre agrégé (CeQuiVieillitCarte.tsx:58-61, 85-87), et rien que l'invitation quand aucune durée n'existe (:80-84)."
    suite: "Décision de Tanguy : accepter le report en phase 9 et l'inscrire dans ses critères de réussite, ou l'ajouter maintenant."
  - id: E2
    gravite: mineure
    critere: plan de design 16.9
    constat: "Colonnes d'histogramme sous les 24 px du minimum AA à 375 px dès 13 colonnes (cartesDroite.css, minmax(22px, 1fr) ; 294 px / 13 = 22,6 px)."
    suite: "DESIGN_REVIEW (phase 10)."
  - id: E3
    gravite: mineure
    critere: D-10
    constat: "Un lot dépassé de quelques jours s'affiche « 36 / 36 mois » : âge en mois révolus (filtreStock.ts:92), dépassement au jour près (:95)."
    suite: "Libellé à revoir en phase 10."
  - id: E4
    gravite: info
    critere: 5 (CALC-01)
    constat: "La parité ne compare pas quelques nombres affichés : ageMois et dureeMois, « sur N espèces suivies », nombre d'espèces sans durée, plusDeLots (comparer-synthese.ts:21-61). Couverts seulement par les tests unitaires."
    suite: "Facultatif : les ajouter à la référence."
  - id: E5
    gravite: info
    critere: robustesse
    constat: "Une carte qui a levé au rendu reste en échec jusqu'à ce qu'on quitte l'écran, même après relecture de la base (FrontiereErreur.tsx)."
    suite: "Phase 10."
human_verification:
  - test: "Trancher E1 (« non renseigné » par espèce)."
    expected: "Report en phase 9 accepté et inscrit dans les critères de la phase 9, ou correction demandée."
    why_human: "Écart à la lettre d'un critère de réussite : seul Tanguy peut le lever."
  - test: "Tableau de bord à 375 px en thème sombre, 13 colonnes d'histogramme à 1280 px, contour de focus au clavier."
    expected: "Aucun débordement, textes lisibles, focus visible sur planches, colonnes et liens."
    why_human: "Rendu visuel, signalé non contrôlé par 08-12."
---

# Phase 8 : Calculs, tableau de bord et alertes, rapport de vérification

**Objectif :** un Tableau de bord qui répond aux quatre questions et montre les alertes, chaque visuel menant au Stock filtré.
**Statut :** human_needed (aucun écart bloquant). **Vérification initiale.**

## Critères de réussite

| # | Critère | État | Preuves (sous src/) |
|---|---|---|---|
| 1 | Menu, et chaque visuel ouvre le Stock filtré | VÉRIFIÉ | ui/shell/Rail.tsx:38,48 ; Shell.tsx:54 ; EcranTableau.tsx:50-81 ; uiStore.filtrerStock ; tableauVersStock.test.tsx (visuel par visuel, parcours et Précédent) |
| 2 | Par espèce : trié, brut, lots, plants ou « non calculables » | VÉRIFIÉ | domaine/stock/syntheseStock.ts:65-129 ; ui/tableau/LigneEspeceVue.tsx:20-28,59-72 |
| 3 | Lots qui vieillissent, triés ; sans durée, « non renseigné » et non classés | PARTIEL | filtreStock.ts:86-97,162-173 ; CeQuiVieillitCarte.tsx:39-93. Tri et exclusion vérifiés ; rendu agrégé, voir E1 |
| 4 | Trois listes d'alertes | VÉRIFIÉ | SousLeSeuilCarte.tsx ; syntheseStock.ts:148-184 ; ACompleterCarte.tsx:40-76 ; filtreStock.ts:108-117 (12 mois pile = récent). Les lots à compter ou tester sont listés dans le Stock, par lien |
| 5 | Inconnu et non renseigné distincts de zéro ; chiffres du calcul de référence | VÉRIFIÉ | sommeG rend null (syntheseStock.ts:90-96) ; « — » (LigneEspeceVue.tsx:60) ; sachet vide (PlancheSachets.tsx) ; scripts/recette/reference-synthese.test.ts vert ; parité réelle rejouée par l'orchestrateur (non rejouée ici) |

## Exigences

| Exigence | État | Remarque |
|---|---|---|
| CALC-01 | SATISFAITE | Module pur, aucune lecture de l'heure dans le domaine ; référence n'important que des types |
| TDB-01 | SATISFAITE | Le bandeau mène aux cartes, les lignes d'âge à la fiche du lot, conformément au design |
| TDB-02 | SATISFAITE | Plants arrondis à trois chiffres à l'affichage (08-12) |
| TDB-03 | SATISFAITE | E3 |
| TDB-04 | SATISFAITE avec réserve | E1 |
| ALR-01 | SATISFAITE | Espèces à 0 g ou sans lot comprises ; « à vérifier après le tri » |
| ALR-02 | SATISFAITE | |
| ALR-03 | SATISFAITE | Test sans date à part |

Aucune exigence orpheline. REQUIREMENTS.md les marque encore « Pending » (non modifié).

## Artefacts, câblage et données

- `syntheseStock.ts` -> `store/synthese.ts:21-39` (mémoïsation vue et jour) -> `EcranTableau.tsx:91` -> les quatre cartes et le bandeau : données réelles de la base ouverte, aucune valeur en dur.
- Attributs : `especes/attributs.ts` -> `xlsx/lectureV2.ts` (`attributsEspeces`) ; valeur mal typée « illisible », la base s'ouvre.
- Filtre : un seul prédicat (`filtreStock.ts:149-160`) pour le compte et la liste (`EcranStock.tsx:82-86`) ; puces effaçables, « sur N », recherche vidée à l'arrivée (:72-77).
- Signature : `SIRAS_EMPREINTE` inchangée, `SIRAS_EMPREINTE_ESPECES` à part (`base/signature.ts`) ; fixture v0.2.0 et test à constante gelée ; perte d'espèces annoncée (`ui/reglages/Secours.tsx:50-57`, `VersionsBase.tsx:83-85`).
- D-23 respecté : noms d'espèce en texte, ligne sans lot non cliquable, aucun bouton mort.
- Aucun stub ni TODO bloquant relevé dans les fichiers lus.

## Contrôles lancés

- `vitest run` ciblé (domaine stock, espèces, dates, base ; ui tableau, stock, shell ; store/synthese ; scripts/recette ; anonymat-listes) : 43 fichiers, 416 tests verts.
- `vitest run src/ui/reglages` : 6 fichiers, 45 tests verts.
- `tsc --noEmit` : code 0.
- Suite complète, lint et build : non relancés (résultat fourni par l'orchestrateur).
- Rien lu sous `donnees/`, aucun serveur lancé.

## Avis sur le « non renseigné » agrégé (E1)

Suffisant pour l'objectif de la phase 8, à condition de l'écrire ; insuffisant à la lettre du critère 3.

- Pour : le plan de design contractuel (16.8) ne demande « non renseigné » par attribut que sur la fiche espèce, et pour « Ce qui vieillit » seulement l'histogramme et l'invitation ; les espèces sans durée ne sont pas classées et la carte le dit, donc rien ne passe pour un zéro ; au premier jour, une mention répétée sur 157 espèces serait du bruit.
- Contre : dès que quelques durées existent, elle ne peut pas savoir quelles espèces restent à renseigner ; et les critères de la phase 9 dans ROADMAP.md ne mentionnent pas cet affichage, qui peut se perdre.
- Recommandation : accepter, et ajouter aux critères de la phase 9 « la fiche espèce affiche non renseigné pour chaque attribut vide, et les espèces sans durée se retrouvent depuis le tableau de bord ».

---

_Vérificateur : Claude (gsd-verifier)_
