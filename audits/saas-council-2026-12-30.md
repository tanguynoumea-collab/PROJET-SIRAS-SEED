# Audit saas-team-council : SIRAS Seed, 2026-12-30 (fin du cycle 3)

## Couche 1 : carte d'identité

| Rubrique | Valeur |
|---|---|
| Commit audité | 38dac7a (code : 7511ae8), branche `cycle/visualisation-stock`, milestone v1.2, phases 8 à 10 |
| Périmètre | changements depuis `v0.2.0` : tableau de bord, alertes, fiche espèce modifiable, navigation, finitions (175 fichiers de `src` et `scripts`) |
| Contexte | une seule utilisatrice ; authentification claude.ai ; données personnelles quasi nulles ; aucune facturation ; v0.2.0 en production depuis le 15/12/2026 |
| Roster | architecte, mainteneur, tests, sécurité (avec le peu d'accès), fiabilité, données ; filtre sceptique |
| Non activés | IA (lecture des photos inchangée), tenancy (une seule utilisatrice ; accès regardé par la sécurité), facturation, SEO, conformité, et le tier 3, comme aux audits précédents |
| Exécution | gate vert avant l'audit (191 fichiers, 2 212 tests) ; tests ciblés et 117 mutants dans des copies hors dépôt |
| Écart au protocole | l'auditeur Données a lancé `scripts/recette/verifier-synthese.ts`, qui ouvre par défaut la vraie base sous `donnees/`. Lecture locale seule, comptes agrégés seulement, rien d'écrit ni transmis |

## Couche 2 : verdict

**Aucun Bloquant, un Majeur (FIAB-201). Aucun chemin trouvé qui perde ou abîme le classeur.** Pas livrable en l'état : FIAB-201, FIAB-202 et FIAB-204 sont à corriger avant la 0.3.0.

- **Écriture** : les essais de réécriture n'ont jamais touché une autre cellule que celles visées.
- **Retour arrière** : le code du tag v0.2.0 lit sans perte un classeur écrit par la v0.3.0, et inversement.
- **Calculs** : une seule source de vérité, 60 000 tirages sans écart, 36 ms pour 2 801 lots.
- **Sécurité** : aucune donnée réelle trouvée dans les ajouts de la branche ; dépendances inchangées. `npm audit` signale 3 failles, toutes dans des outils de développement (jsdom, parse5, minimatch) ; 0 en production.

Sceptique : 23 constats examinés, 16 confirmés, 6 abaissés, 1 invalidé. Aucun arbitrage nécessaire.

### Rectification de la revue de design

`design-review-3-1.md` déclarait DR3-B2 corrigé. **C'est vrai pour l'annulation d'un mouvement, faux pour le refus d'un geste (FIAB-202)** : le focus n'atteint pas le message et le test du dépôt passait à tort. DR3-B2 est rouvert.

### Angles morts relevés par le sceptique

| # | Sujet | Suite |
|---|---|---|
| A1 | DR3-B2 non clos (FIAB-202) | phase 10.1 |
| A2 | FIAB-204 sous-estimé : une masse « 1500 » coupée à « 15 » reste plausible | phase 10.1 |
| A3 | Même famille que FIAB-201 dans `gesteStore.ouvrir` (déjà en v0.2.0) | phase 10.1 |
| A4 | SEC-108 : un classeur à la racine de `donnees/` partirait avec `git add -A` | phase 10.1 |

### Non vérifié

claude.ai réel (délais, iframe, historique), vrai téléphone, ouverture dans Excel pendant cet audit, couverture par fichier, knip, jscpd, semgrep, gitleaks. Mutants lus dans les journaux par le sceptique, non rejoués.

## Couche 3 : plan de remédiation

### À corriger avant la 0.3.0 (phase 10.1)

| ID | Sévérité | Où | Défaut |
|---|---|---|---|
| FIAB-201 | Majeur | `EcranEspece.tsx:54-60`, `especeStore.ts:184-191` | Elle ouvre l'espèce B pendant l'enregistrement de A ; si A est refusée, ni message ni saisie. « Modifier » sur B est actif mais sans effet |
| A3 | Mineur | `gesteStore.ts:206` | Un geste ouvert sur le lot B pendant l'écriture de A est fermé par le succès de A |
| FIAB-202 | Mineur | `PanneauGeste.tsx:100-103` | Focus jamais rendu au message après un refus |
| FIAB-204 | Mineur (relevé) | `FormulaireSortie.tsx:143-147` | La fin d'une annulation prend le focus en pleine frappe |
| FIAB-203 | Mineur | `especeStore.ts:239-244`, `PanneauEspece.tsx:96-102` | « Relire la base » muet en cas d'échec, et muet sur le sort de la modification |
| SEC-108 | Mineur | `.gitignore` | `donnees/` pas ignoré en entier |
| SEC-201 | Mineur | `.planning/todos/pending/` | Prénom de l'utilisatrice dans un nom de fichier ; la garde ne lit que le contenu |
| TEST-201 | Mineur | `EcranExport.test.tsx` | Contenu du fichier exporté jamais vérifié depuis l'écran |
| TEST-202, 203, 204, 206 | Mineur | domaine, Stock, relecture, défilement | Mutants survivants |
| MAINT-206 | Mineur | `defilement.ts:1`, `syntheseStock.ts:242`, `executerEcriture.ts:1` et `:11` | Commentaires faux |

### Au triage de Tanguy (défaut : reporté)

| ID | Sévérité | Sujet |
|---|---|---|
| MAINT-201 | Mineur | `CLAUDE.md:19-20` : la règle d'écriture ignore l'exception de la fiche espèce et cite `TabSorties`. Section « Décisions » : seul Tanguy la modifie |
| ARCH-203 = MAINT-202 | Mineur | Troisième copie de la machine de store (suite de MAINT-104) |
| MAINT-203 | Mineur | Complexité : EcranEspece 31, ChampAttribut 28, PanneauEspece 26 |
| MAINT-204 | Mineur | Références `D-xx` sans numéro de phase |
| MAINT-205 | Mineur | `rapports`, `visuelsDe`, `tentative` : sans usage en production |
| MAINT-207 = ARCH-205 | Mineur | « 12 mois », tri et message recopiés |
| MAINT-208 | Mineur | Champs d'adresse recopiés dans huit actions |
| DR3-M1 à M7 | Mineur | Finitions d'écran de `design-review-3-1.md` |

### Infos

- **DATA-201** : lot « À trier » vidé de tout son brut, encore compté en stock. Aucun cas dans la base transmise (22 lots à trier, aucune sortie de brut).
- **ARCH-201 = DATA-202** : codes divergents si une espèce est écrite deux fois. 0 doublon sur 591 espèces.
- **DATA-205, DATA-206** : à écrire dans le plan de retour arrière et les consignes de livraison (export avant la première série de saisies).
- **SEC-202** : l'adresse de l'artifact de test est dans `events.jsonl`. Sans effet tant qu'il reste privé.
- **SEC-203** : des comptes agrégés réels figurent dans des rapports publics, sans nom ni masse par lot. À trancher par Tanguy.
- ARCH-204, ARCH-206, ARCH-207, FIAB-205 (= FIAB-007), MAINT-209, SEC-204, DATA-203, DATA-204, TEST-205, TEST-207 à 210.

## Annexe : écartés et abaissés

| ID | Verdict | Raison |
|---|---|---|
| ARCH-202 | Invalidé | `modifierEspece.test.ts:169-179` échoue déjà si un autre fichier cite `remplacerCellules` |
| TEST-201 | Majeur vers Mineur | Code juste, `preparerExport` testé à part, écran inchangé depuis v0.2.0 |
| MAINT-201 | Majeur vers Mineur | La consigne périmée est plus stricte que le code ; l'exception est écrite en tête du module |
| DATA-201, ARCH-201, ARCH-204, TEST-205 | Mineur vers Info | Aucun cas réel, préférence de rangement, ou régression détectée ailleurs |
