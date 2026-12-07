---
phase: 03-reception-par-photo
plan: 05
subsystem: base
tags: [db, file-reception, journal-intention, reprise, ajouterLigne, zod]

requires:
  - phase: 03-01
    provides: controlerFiche, SaisieFiche, ContexteControle
  - phase: 03-02
    provides: schemaLecture, ChampsLus
  - phase: 03-03
    provides: bail du dépôt raccourci, factice à pannes
provides:
  - DepotReception (documents reception/*, app/reglages-lecture, photos/<segment>, ménage)
  - enregistrerFiche (séquence normative avec journal d'intention)
  - reprendreFiches (résolution au démarrage par le seul journal)
affects: [03-06, 03-07, 03-08, 03-09]

key-files:
  created:
    - src/base/reception.ts
    - src/base/reception.test.ts
    - src/base/enregistrerFiche.ts
    - src/base/enregistrerFiche.test.ts

key-decisions:
  - "Un échec incertain de depot.enregistrer (injoignable) laisse la fiche en « enregistrement » : la remettre à valider pourrait produire une seconde ligne avec un numéro proposé recalculé ; la reprise tranche d'après la base."
  - "numero_change n'est levé que si le numéro proposé affiché (saisie.textes.numeroLot, origine « propose ») diffère du numéro recalculé ; texte vide = rien d'affiché, pas de refus."
  - "Reprise : enregistreLe du résultat = base.version.enregistreLe (pas d'horloge dans reprendreFiches)."

requirements-completed: []
requirements-covered: [RECEP-05, RECEP-06]

completed: 2026-12-07
---

# Phase 3 Plan 05 : File de réception et enregistrement Summary

**File de réception persistante dans `db` (documents validés par zod) et enregistrement fiche par fiche : journal d'intention écrit avant l'upload, `ajouterLigne` seul chemin d'écriture, reprise au démarrage fondée sur le seul journal, prouvée par une panne injectée à chaque appel.**

## Task Commits

1. **Tâche 1 : file de réception persistante dans db** - `6ac8770` (feat)
2. **Tâche 2 : enregistrement fiche par fiche et reprise** - `0abfd2b` (feat)

## Accomplissements

- `reception.ts` : `schemaFicheReception` strict (journal et résultat nullables, `lecture.champs` revalidé par `schemaLecture`), `creerDepotReception` (`creer`, `lister` qui ignore et compte les documents invalides, `ecrire` chaîné par document avec `majLe`, `rejeter`, `menage` 30 j / 7 j au mieux, `rattacherPhoto`, `lireNiveau`/`ecrireNiveau` sur `app/reglages-lecture`, sans toucher `app/preferences`).
- `enregistrerFiche.ts` : contrôle relancé sur la base à jour, numéro proposé recalculé à la validation, journal (`numeroRetenu`, `especeEcrite`, `dateReceptionSerie`, `seqAvant`, `debuteLe`) écrit avant tout upload, puis `ajouterLigne`, `depot.enregistrer` (`origine: 'ecriture'`), `depot.charger`, photo, statut final. Refus précis par `CodeRefus`.
- `reprendreFiches` : une fiche « enregistrement » est retrouvée par `numeroRetenu` + `especeEcrite` + `dateReceptionSerie` ; sinon remise « à valider » avec journal effacé. `saisie.textes` n'est jamais lu.

## Tests

45 tests ajoutés (18 dans `reception.test.ts`, 27 dans `enregistrerFiche.test.ts`) ; `npm test` : 454 tests, 54 fichiers ; `tests/reel` : 16 tests. Les deux tests nommés par le plan sont présents et verts : « fermeture après upload, numéro proposé, reprise : une seule ligne » et « espèce saisie en code, reprise retrouvée ». La boucle « panne à chaque appel, avant et après effet » vérifie, après reprise : au plus une ligne, jamais d'état « enregistrement », une re-validation ne produit jamais de seconde ligne, base toujours relisible.

## Deviations from Plan

**1. [Écart de fixture] Espèce fictive de la fixture au lieu de « Fictivia exempla » / « FEX »**
- `tests/fixtures/mini-classeur.xlsx` ne contient pas ces valeurs (elles vivent dans les tests purs de 03-01). Le test « espèce saisie en code » utilise le code fictif `ASP`, écrit « Acacia spirorbis », propriété identique (texte saisi différent de la valeur écrite). Aucune donnée de l'utilisatrice.

**2. [Rule 2 - Sûreté] Échec incertain de l'enregistrement : fiche laissée en « enregistrement »**
- Le plan listait des refus avec remise à « à valider ». Pour `injoignable` (connexion perdue possiblement après le `set` du pointeur), remettre à valider ouvrirait la porte à une seconde ligne. La fiche reste donc en « enregistrement » avec son journal et le refus porte un message dédié ; la reprise tranche. Les refus certains (base_modifiee, verrou_occupe, lecture_seule, capacite_absente, vérification, erreurs d'écriture) remettent bien à « à valider ». Idem si `depot.charger` échoue après l'upload.

**3. Précision de comportement** : `refusee` `numero_change` renvoie la fiche avec `saisie.textes.numeroLot` mis à jour au numéro recalculé (non persisté par ce module ; l'écran le fera).

## Known Stubs

Aucun.

## Manual items

Le plan 03-05 ne contient aucun bloc `<manual-items>` : rien à recopier. Aucun HUMAN-UAT créé.

## Self-Check: PASSED

- Fichiers présents : `src/base/reception.ts`, `src/base/reception.test.ts`, `src/base/enregistrerFiche.ts`, `src/base/enregistrerFiche.test.ts`.
- Commits `6ac8770` et `0abfd2b` présents.
- `grep ecrireLigne|regenererClasseur src/base/enregistrerFiche.ts` : aucun résultat.
- Portail : typecheck, lint, test, build, `tests/reel` verts.
