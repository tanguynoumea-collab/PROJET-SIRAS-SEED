---
phase: 03-reception-par-photo
plan: 07
subsystem: ui-reception
tags: [react, ecran-reception, file-fiches, ajout-photos, glisser-deposer]

requires:
  - phase: 03-reception-par-photo
    provides: receptionStore, disponibilites, ficheOuverte (03-06) ; EtiquetteLot (phase 2)
provides:
  - EcranReception (file vide, file en cours, états non nominaux), ListeFiches, AjoutPhotos
  - Réception routée dans le Shell
affects: [03-08, 03-09]

key-files:
  created:
    - src/ui/reception/EcranReception.tsx
    - src/ui/reception/ListeFiches.tsx
    - src/ui/reception/AjoutPhotos.tsx
    - src/ui/reception/reception.css
    - src/ui/reception/EcranReception.test.tsx
  modified:
    - src/ui/shell/Shell.tsx
    - src/ui/shell/EmplacementAVenir.tsx

key-decisions:
  - "Un seul bouton « Saisir à la main » à l'écran : dans le bandeau de quota il remplace celui de la barre d'actions"
  - "Singulier « Lire la fiche restante » quand une seule fiche reste (le wireframe disait « Lire les 1 fiches »)"

requirements-completed: []
requirements-covered: [RECEP-01, RECEP-02, RECEP-05]

completed: 2026-12-07
---

# Phase 3 Plan 07 : Écran Réception Summary

**Écran Réception complet : file vide (photo, « Choisir des photos », dépôt, étiquette fantôme), file en cours triée par statut avec compteur de champs douteux, lecture lancée et arrêtée seulement sur clic (10 fiches au plus), quota sans réessai, saisie à la main, ajout par appareil photo, fichiers ou glisser-déposer avec refus lisibles.**

## Task Commits

1. Tâche 1 : écran Réception et file des fiches : `9602eba`
2. Tâche 2 : ajout de photos par appareil, fichiers ou dépôt : `bedca0e`

## Accomplissements

- `EcranReception` : file vide ou en cours selon `fiches`, ouvre `EcranValidation` quand `ficheOuverte` est non nul, aucun `useEffect`, `lireFichesRestantes` et `arreter` appelés seulement depuis des `onClick`.
- `ListeFiches` : à valider (bouton, bord ocre, nombre de problèmes non « info »), lecture (« Lecture… », `aria-busy`), en attente, enregistrement, enregistrées et rejetées dans des `<details>` repliés ; vignette `/_blob/<assetId>` avec repli sans image ; statut en texte et icône.
- `AjoutPhotos` : champ capture (une photo) et champ multiple, `accept="image/jpeg,image/png,image/webp"`, zone de dépôt, champ vidé après chaque ajout, « Préparation des photos… », refus dans une région `aria-live="polite"`, champs désactivés avec la raison si `ajoutPhoto` n'est pas permis.
- Shell : `reception` rend `EcranReception` ; annonce « à venir » de la réception retirée (`Shell.test.tsx` inchangé : aucun cas n'attendait cette annonce).

## Tests et portail

- 21 tests ajoutés (`EcranReception.test.tsx`, jsdom) ; suite complète verte, `typecheck`, `lint` (Prettier, verifier-tokens), `build` (verifier-dist) verts. `grep` de couleurs en dur dans `reception.css` et de `useEffect` dans `EcranReception.tsx` : rien.
- Le rendu n'a pas été contrôlé dans un navigateur sur le factice : laissé à 03-D5.

## Deviations from Plan

**1. [Précision] `Shell.test.tsx` non modifié.** Aucun cas ne dépendait de l'annonce de la réception ; le fichier est donc absent des commits.

**2. [Précision] Libellés.** « Lire la fiche restante » au singulier ; un seul « Saisir à la main » visible en cas de quota. Les champs fichier portent `data-testid` (`champ-capture`, `champ-fichiers`) pour les tests.

**3. [Précision] Étiquette fantôme.** Le composant `EtiquetteLot` existant est réutilisé tel quel, avec « LOT 26 _ _ _ _ », « Espèce », « Site », « Masse … ».

**4. [Précision] Zone de dépôt.** Elle englobe le bloc d'ajout (bouton principal ou « + Photo »), pas tout l'écran.

## Manual items

<manual-items>
  <item id="03-D4" kind="verify" source="03-07/T2" blocks="none">
    <titre>Photo HEIC depuis un iPhone et depuis un PC Windows</titre>
    <where>App publiée sur claude.ai : Claude mobile sur iPhone, puis navigateur du PC avec un fichier .heic</where>
    <do>Sur iPhone, choisir une photo de la photothèque par « Choisir des photos » ; sur PC, déposer un fichier .heic</do>
    <expected>iPhone : photo convertie et ajoutée ; PC : refus avec « Reprenez la photo depuis l'application », aucune fiche créée</expected>
    <if_fail>gap, /gsd:plan-phase 3 --gaps</if_fail>
  </item>
  <item id="03-D5" kind="verify" source="03-07/T1" blocks="publication">
    <titre>Écran Réception : file vide, file en cours et états, thèmes clair et sombre, téléphone et PC</titre>
    <where>Avant publication : npm run dev, sur le factice (?erreur=rate_limited pour le quota, ?cap=sans-sample pour l'absence de lecture) ; constat repris ensuite sur l'app publiée en 03-09</where>
    <do>Ouvrir la file vide, ajouter 3 photos, lancer la lecture puis Arrêter, provoquer le quota, basculer le thème sombre, réduire la fenêtre à 375 px</do>
    <expected>Étiquette fantôme lisible dans les deux thèmes, ordre des fiches conforme au design, message de quota sans réessai, aucune barre de défilement horizontale à 375 px</expected>
    <if_fail>gap, /gsd:plan-phase 3 --gaps</if_fail>
  </item>
</manual-items>

Différé : 03-D4, 03-D5. Aucun HUMAN-UAT créé.

## Known Stubs

- `src/ui/reception/EcranValidation.tsx` : bouchon de 03-06, remplacé par 03-08.

## Self-Check: PASSED

- Fichiers présents : `EcranReception.tsx`, `ListeFiches.tsx`, `AjoutPhotos.tsx`, `reception.css`, `EcranReception.test.tsx`.
- Commits `9602eba` et `bedca0e` présents.
