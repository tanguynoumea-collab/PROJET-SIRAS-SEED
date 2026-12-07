---
phase: 03-reception-par-photo
plan: 08
subsystem: ui-validation
tags: [react, validation, photo-zoom, champ-fiche, reglage-lecture]

requires:
  - phase: 03-reception-par-photo
    provides: receptionStore (03-06), EcranReception (03-07), ZONE_DU_CHAMP, ZONES_FICHE, controlerFiche
provides:
  - EcranValidation (remplace le bouchon de 03-06), ChampFiche, PhotoZoom, validation.css
  - ReglageLecture dans Réglages (D-04), reglageNonSauvegarde dans le store
affects: [03-09]

key-files:
  created:
    - src/ui/reception/ChampFiche.tsx
    - src/ui/reception/ChampFiche.test.tsx
    - src/ui/reception/PhotoZoom.tsx
    - src/ui/reception/validation.css
    - src/ui/reception/EcranValidation.test.tsx
    - src/ui/reglages/ReglageLecture.tsx
    - src/ui/reglages/ReglageLecture.test.tsx
  modified:
    - src/ui/reception/EcranValidation.tsx
    - src/ui/reglages/PageReglages.tsx
    - src/store/receptionStore.ts

key-decisions:
  - "Fiche enregistrée sans fiche suivante : l'écran reste ouvert sur « Lot X ajouté » avec « Voir la fiche du lot » et « Retour à la file », pour que le message ne soit pas perdu au démontage"
  - "La bulle « Les champs en ocre sont à vérifier » se souvient de sa vue dans localStorage (mémoire de session en repli)"

requirements-completed: []
requirements-covered: [RECEP-04, RECEP-06, RECEP-07]

completed: 2026-12-07
---

# Phase 3 Plan 08 : Écran de validation et réglage du modèle Summary

**Écran de validation d'une fiche : photo zoomable cadrée sur la zone du champ touché, champs à vérifier en ocre avec la transcription brute, champs sûrs repliés, candidats de liste et « Garder mon texte », étiquette fantôme qui se remplit, validation sans affichage optimiste avec refus précis, rejet et relecture confirmés, même écran pour la saisie manuelle ; réglage « Lecture des fiches » (Standard ou Approfondie) dans Réglages.**

## Task Commits

1. Tâche 1 : champ de fiche et photo cadrée : `9a4c927`
2. Tâche 2 : écran de validation d'une fiche : `7fb35e6`
3. Tâche 3 : réglage du niveau de lecture : `3ab8923`

## Tests et portail

- 30 tests ajoutés (10 ChampFiche et PhotoZoom, 15 EcranValidation, 5 ReglageLecture) ; suite complète : 60 fichiers, 545 tests verts.
- `typecheck`, `lint` (Prettier, garde verifier-tokens), `test`, `build` (garde verifier-dist) verts. Aucune couleur en dur dans `validation.css`, aucun appel `ajouterLigne` ni `depot.enregistrer` dans `src/ui`.

## Deviations from Plan

**1. [Précision] Dernière fiche enregistrée**
- Le plan dit « sinon retour à la file » : retourner à la file démontait l'écran et perdait le message « Lot X ajouté » et son lien. Quand il n'y a plus de fiche à valider, l'écran reste sur un panneau de succès avec les deux boutons. Avec une fiche suivante, le passage est automatique et le message reste affiché.

**2. [Rule 3 - Blocage] `receptionStore` étendu**
- Le comportement « échec d'écriture du réglage » exige un état lisible par l'UI : ajout de `reglageNonSauvegarde` (vrai si `ecrireNiveau` échoue). Fichier absent de `files_modified`.

**3. [Précision] Alerte de validation**
- Le bouton étant désactivé tant que le contrôle a des erreurs, `role="alert"` des champs s'active après un refus de l'enregistrement.

## Manual items

<manual-items>
  <item id="03-D3" kind="verify" source="03-08/T3" blocks="none">
    <titre>Niveau « Approfondie » sur des fiches à l'écriture difficile</titre>
    <where>App publiée sur claude.ai, Réglages › Lecture des fiches, vraies fiches de l'utilisatrice</where>
    <do>Lire 3 fiches mal lues en Standard après être passé en Approfondie ; noter les champs corrigés, la durée et la consommation de quota</do>
    <expected>Gain de lecture et surcoût consignés ; décision de garder ou non le réglage par défaut notée</expected>
    <if_fail>gap, /gsd:plan-phase 3 --gaps</if_fail>
  </item>
  <item id="03-D6" kind="verify" source="03-08/T2" blocks="publication">
    <titre>Écran de validation : ocre, champs sûrs repliés, zoom et cadrage au toucher, thèmes, téléphone et PC</titre>
    <where>Avant publication : npm run dev, sur le factice (réponses de lecture simulées avec des champs à vérifier) ; constat repris ensuite sur l'app publiée en 03-09</where>
    <do>Ouvrir une fiche à valider, toucher chaque champ ocre, pincer la photo, choisir un candidat, garder un texte hors liste, basculer le thème sombre, réduire à 375 px</do>
    <expected>La photo se cadre sur la zone du champ touché, ocre lisible dans les deux thèmes, champs sûrs repliés, aucune barre de défilement horizontale à 375 px</expected>
    <if_fail>gap, /gsd:plan-phase 3 --gaps</if_fail>
  </item>
</manual-items>

Différé : 03-D3, 03-D6. Aucun HUMAN-UAT créé.

## Known Stubs

Aucun. Le bouchon de 03-06 est remplacé.

## Self-Check: PASSED

- Fichiers présents : tous ceux de `key-files.created`.
- Commits `9a4c927`, `7fb35e6` et `3ab8923` présents.
