---
phase: 03-reception-par-photo
plan: 06
subsystem: store-reception
tags: [zustand, file-reception, lecture-sequentielle, disponibilites, hash]

requires:
  - phase: 03-reception-par-photo
    provides: lireFiche, preparerArchive, saisieDepuisLecture (03-04) ; DepotReception, enregistrerFiche, reprendreFiches (03-05) ; controlerFiche (03-01) ; moteur d'image et factice (03-02, 03-03)
provides:
  - receptionStore, creerReceptionStore, useReception, PLAFOND_LECTURE_PAR_CLIC
  - calculerDisponibilites (Permission, Disponibilites)
  - adresse #reception/f<id> (ficheOuverte, ouvrirFiche, fermerFiche)
  - EcranValidation (bouchon, remplacé en 03-08)
affects: [03-07, 03-08, 03-09]

key-files:
  created:
    - src/store/receptionStore.ts
    - src/store/receptionStore.test.ts
    - src/store/disponibilitesReception.ts
    - src/store/disponibilitesReception.test.ts
    - src/ui/reception/EcranValidation.tsx
  modified:
    - src/store/uiStore.ts
    - src/store/uiStore.test.ts
    - src/main.tsx

key-decisions:
  - "D-05 lu comme « 10 fiches lues par clic » : la file peut contenir davantage, ajouterPhotos n'a aucun plafond"
  - "Les disponibilités se calculent depuis plateforme (injectée à demarrer) et baseStore, pas depuis capacitesStore, pour que le store soit instanciable en test (capacitesStore.definir ne se pose qu'une fois)"
  - "creerReceptionStore() est exporté en plus du singleton receptionStore : une instance neuve par test"

requirements-completed: []
requirements-covered: [RECEP-02, RECEP-05, RECEP-07]

completed: 2026-12-07
---

# Phase 3 Plan 06 : Store de la réception Summary

**Réception assemblée dans un store Zustand testable sans écran : file relue depuis db au démarrage (reprise et ménage, zéro appel à sample), photos archivées puis lues une à une sur clic (10 au plus, arrêt par AbortController, reprise au clic suivant), saisie manuelle, validation par `enregistrerFiche`, rejet, niveau de lecture, et fonctions désactivées avec leur raison quand une capacité manque.**

## Task Commits

1. Tâche 1 : disponibilités de la réception et adresse d'une fiche : `49736f3`
2. Tâche 2 : store de la réception et démarrage de la file : `343ba72`

## Accomplissements

- `calculerDisponibilites` : pur, jamais permissif (statut inconnu = refusé). Raisons distinctes pour db (« La file ne peut pas être conservée »), assets (« lecture seule »), base (« Votre base n'est pas encore ouverte. »), sample (« La lecture par Claude n'est pas disponible : … »), imagesMax < 1, modelTiers sans `complex`.
- `uiStore` : `#reception/f<id>`, `ouvrirFiche`, `fermerFiche`, `ficheOuverte` ; le comportement de `#stock/l<n>` est inchangé.
- `receptionStore` : une fiche à la fois, un `AbortController` neuf par appel, erreurs d'arrêt (quota, permanent, session, transitoire) sans réessai, réponse inexploitable ou photo rejetée basculées en saisie manuelle photo conservée, écriture db de la saisie regroupée à 600 ms avec marquage « non sauvegardée », `valider` protégé contre la double validation (`enregistrementEnCours`) et sans affichage optimiste.
- `main.tsx` : le store démarre une seule fois, au premier passage de la base à « prête », avec le moteur canvas injecté.

## Tests et portail

- 40 tests ajoutés (9 + 2 pour les disponibilités et l'adresse, 29 pour le store) ; suite complète : 56 fichiers, 494 tests verts.
- `typecheck`, `lint` (garde verifier-tokens), `test`, `build` (garde verifier-dist) verts.
- Prouvé sur le factice : 12 fiches, un clic = 10 appels séquentiels (jamais deux en parallèle), 2 restent « à lire », le clic suivant lit les 2 ; arrêt pendant un appel sans erreur affichée ; `appelsSample()` vaut 0 après démarrage.

## Deviations from Plan

**1. [Précision] Disponibilités calculées depuis la plateforme injectée**
- Le plan disait « depuis capacitesStore et baseStore ». Le store lit `deps.plateforme` (le même objet que `capacitesStore.plateforme`, figé au démarrage) : `capacitesStore.definir` ne peut se poser qu'une fois, ce qui empêcherait d'isoler les tests. Comportement identique en production.

**2. [Rule 2 - Sûreté] La lecture exige aussi `assets`**
- `calculerDisponibilites` refuse la lecture quand `assets` manque (la photo ne peut pas être relue sans lui), en plus de db, base, sample et imagesMax.

**3. [Précision] Mode de lecture enregistré**
- `lecture.mode` vaut `'page'` si l'unique image envoyée est la page, sinon `MODE_LECTURE_DEFAUT` (`'bandeaux'`).

**4. [Précision] Réponse `numero_change`**
- Quand `enregistrerFiche` refuse avec `numero_change`, le store met la fiche à jour en mémoire (nouveau numéro proposé) et programme l'écriture db regroupée.

## Manual items

Le plan 03-06 ne contient aucun bloc `<manual-items>` : rien à recopier. Reste ouvert, venant de 03-04 :

<manual-items>
  <item id="03-D1" kind="verify" source="03-04/T2" blocks="none">
    <titre>Calage de la lecture sur de vraies fiches remplies par les collecteurs (D-03)</titre>
    <where>App publiée sur claude.ai, photos de vraies fiches reçues de l'utilisatrice</where>
    <do>Lire au moins 5 vraies fiches, compter par champ les valeurs justes, à vérifier et fausses ; noter les zones du gabarit mal cadrées</do>
    <expected>Aucun champ faux marqué « sûr » ; taux de champs justes et corrections du gabarit ou du prompt consignés</expected>
    <if_fail>gap, /gsd:plan-phase 3 --gaps</if_fail>
  </item>
</manual-items>

Différé : 03-D1. Aucun HUMAN-UAT créé.

## Known Stubs

- `src/ui/reception/EcranValidation.tsx` : bouchon volontaire (titre et bouton « Retour à la file »), remplacé intégralement par 03-08 ; importé par 03-07.

## Self-Check: PASSED

- Fichiers présents : `src/store/receptionStore.ts`, `src/store/receptionStore.test.ts`, `src/store/disponibilitesReception.ts`, `src/store/disponibilitesReception.test.ts`, `src/ui/reception/EcranValidation.tsx`.
- Commits `49736f3` et `343ba72` présents.
- Portail : typecheck, lint, test, build verts.
