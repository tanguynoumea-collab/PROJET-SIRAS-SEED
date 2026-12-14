# Re-vérification des findings corrigés par la phase 07.1

**Date :** 14/12/2026.
**HEAD :** fd4c51c, branche `cycle/amelioration-tableau`.
**Audit de référence :** `audits/saas-council-2026-12-14.md`.
**Mode :** `/saas-council-role`, un agent par rôle, en lecture seule :
- architecte ;
- mainteneur ;
- tests ;
- fiabilité ;
- données ;
- sécurité ;
- IA ;
- tenancy.

**Filtre :** les findings nouveaux n'ont pas été passés au sceptique. Ce sont des candidats, plafonnés à Mineur.

Les re-vérifications ont tourné juste après le re-GATE, qui était vert :
- `npm ci` ;
- typecheck : 0 erreur ;
- lint : 0 erreur, 33 avertissements de complexité ;
- 146 fichiers et 1 531 tests verts ;
- build et `verifier-dist` propres.

## Verdict

**ARCH-101, le seul Majeur, est fermé.** Il est certifié par quatre rôles, chacun avec sa preuve :
- **Architecte :** un seul comparateur, `valeurRelueConforme`, dans `operation.ts:45-54`. Il est aligné sur `nettoyerTexte` de l'écriture. La décision `ecritureRetrouvee` est dans le domaine. `mouvementConforme` et `valeurEgale` ont disparu.
- **Fiabilité :** l'exécuteur commun conserve le verrou, la base à jour, le `catch` de préparation et la relecture qui ne revient jamais à une base plus ancienne.
- **Données (DATA-109) :** la remarque, la destination et le motif sont nettoyés dans `controlerMouvement`. L'avertissement `mouvement_en_double` doit être confirmé avant d'écrire.
- **Tests :** le test D-04 prouve le cas annoncé : U+000B, panne `apresEffet`, retrouvée après la coupure, une seule ligne. Le nettoyage et le comparateur sont aussi couverts chacun par leur propre test unitaire.

**Les 26 mineurs retenus au triage :**

| Statut | Findings |
|---|---|
| Fermés (21) | FIAB-101, FIAB-102, FIAB-103, FIAB-104, DATA-103, DATA-104, ARCH-106, IA-101, SEC-101, SEC-102, TEN-102, TEST-101 à TEST-107, MAINT-103, MAINT-106, MAINT-107, MAINT-110 |
| Outillé, mesure en attente (1) | IA-102 : l'outillage est jugé suffisant ; la mesure sur de vraies fiches est l'item humain 07.1-D1 |
| Partiellement fermés (4) | MAINT-101 (avec ARCH-102), MAINT-102 (avec ARCH-104 fermé côté architecte), MAINT-104 (avec ARCH-103 fermé sur le périmètre décidé), MAINT-105 (le reste correspond aux deux reports déclarés) |

Aucune régression de comportement n'a été trouvée.

## Résidus des findings partiellement fermés

**MAINT-101 / ARCH-102, Mineur.** Des en-têtes sont encore écrits en littéraux hors de `colonnesV2.ts` :
- tables de listes dans `lectureV2.ts:146-147` et `:162-179` ;
- six en-têtes de TabStock dans `controlerReception.ts:149` et `:158-162`.

Le commentaire de `colonnesV2.ts:2-3` reste donc inexact.

**MAINT-102, Mineur, devient MAINT-112.** `v1/xlsx/ajouterLigne.ts` et `v1/xlsx/ecriture.ts` (279 lignes) n'ont plus d'importeur hors des tests. Leur en-tête dit pourtant « lu seulement par les scripts de migration ».

**MAINT-104, Mineur.**
- Il reste 51 lignes jumelles entre `gesteStore` et `sortiesStore` : le rappel de levée du blocage, `permission()` et `relireBase`.
- Le texte de `RAISON_BASE` est encore recopié en littéral 6 fois : dans `receptionStore`, `EcranExport`, `EcranValidation` et `FormulaireSortie`.
- `receptionStore.valider` garde sa propre copie de l'invariant. Ce report a été accepté (07.1-21-SUMMARY).

**MAINT-105, report déclaré :**
- le découpage de `creerReceptionStore` ;
- les 33 avertissements de complexité.

## Nouveaux findings (candidats, non filtrés)

| ID | Sévérité | Rôles | Constat | Recommandation |
|---|---|---|---|---|
| SEC-108 (+IA-105, TEST-110) | Mineur | sécurité, IA, tests | `.gitignore` n'ignore que 5 sous-dossiers de `donnees/`, alors que `docs/recette/mesure-lecture.md:43` dit « `donnees/` est ignoré ». De plus, `tests/livraison.test.ts:50` appelle `git ls-files` sans `-z` : un chemin accentué sort entre guillemets et échappe à `startsWith('donnees/')`. Démontré dans un dépôt jetable. Aucune exposition aujourd'hui (0 fichier suivi sous `donnees/`). | Ignorer `donnees/` en entier. Passer `livraison.test.ts` à `-z`. Corriger la phrase du protocole. |
| IA-106 | Mineur | IA | Le protocole de mesure ne demande pas `""` pour une case vide sur le papier : une valeur inventée par Claude dans une case vide échappe à la mesure. | Au §3 du protocole, imposer `""` pour une case vide, et ajouter un test « case vide, valeur inventée ». À faire avant la mesure 07.1-D1. |
| FIAB-106 | Mineur | fiabilité | `photos.ts:12` rend `null` sur `!snap.exists` sans regarder `snap.metadata.fromCache`. Hors ligne, cela affiche à tort « Pas de photo pour ce lot ». | Si l'absence vient du cache, lever une erreur pour afficher « indisponible ». Ajouter un test avec `fromCache`. |
| DATA-110 | Mineur | données | `preparer-base.ps1:53-55` ne compare pas `-Source` et `-Cible` : avec la même valeur, la source est supprimée. Le problème existait avant la phase. | Refuser quand les chemins résolus sont égaux. |
| MAINT-112 | Mineur | mainteneur | Voir les résidus de MAINT-102. | Corriger l'en-tête, ou supprimer les deux modules avec l'accord de Tanguy. |

Findings Info, pour mémoire :
- **FIAB-105 :** une relecture de même seq peut lever le blocage d'incertitude. Le bouton « Relire » de `PanneauGeste` n'est pas grisé.
- **FIAB-107 / ARCH-108 :** une exception levée après l'écriture serait affichée « n'a pas pu être préparé ». Aucun déclencheur aujourd'hui.
- **FIAB-108 :** le bouton « Réessayer » du repli n'est pas grisé pendant une restauration.
- **ARCH-107 :** `valeurRelueConforme` gagnerait à vivre dans `cellules.ts`. Une copie alignée existe dans `v1/ajouterLigne.ts`.
- **SEC-109 :** la garde `.xlsx` ne lit pas les `<v>` des formules texte, les commentaires ni `formula1`.
- **TEST-111 :** sans `.git`, les gardes sortent par un `return` et apparaissent vertes.
- **TEST-112 :** un cas d'incertitude dans le store des sorties est simulé par `setState`.
- **TEST-113 :** le test de signature réelle utilise l'horloge murale.
- **IA-107 :** 15 fiches à 95 % donnent un pouvoir de preuve faible ; viser 20 fiches.
- **MAINT-113 :** des messages sont encore réexportés par plusieurs chemins.
- **DATA :**
  - `preparer-base.ps1:19` sort avec le code 1 au lieu de 2 ;
  - la garde de `migrer.ts` n'a pas de test.

## Non vérifié

Ces mesures n'entraient pas dans l'accord d'exécution :
- la suite complète, déjà passée au re-GATE ;
- les outils madge, knip, semgrep, gitleaks et osv-scanner ;
- la couverture par fichier.

L'exécution réelle des scripts PowerShell et de migration n'a pas été faite non plus.
