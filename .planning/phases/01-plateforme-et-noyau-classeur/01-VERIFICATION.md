---
phase: 01-plateforme-et-noyau-classeur
verified: 2026-12-04T15:31:12Z
status: passed
score: 5/5 critères de succès vérifiés ; 12/12 exigences satisfaites
re_verification: false
---

# Phase 1 : Plateforme et noyau classeur, rapport de vérification

**Objectif de la phase :** les fondations sont prouvées dans les conditions réelles. L'app s'ouvre sur claude.ai en disant ce que la plateforme permet, le noyau xlsx lit et écrit le vrai classeur sans rien abîmer, et la base préparée est livrée avec ses règles métier.
**Vérifié le :** 2026-12-04T15:31:12Z
**Statut :** passed
**Re-vérification :** non, vérification initiale

## Gate D-21 (lancée par le vérificateur)

| Commande | Résultat |
| --- | --- |
| `npm run typecheck` | OK (tsc sans erreur) |
| `npm run lint` | OK : eslint propre, « All matched files use Prettier code style! », « Tokens : aucune couleur en dur hors src/ui/theme/tokens.css » |
| `npm test` | OK : 24 fichiers, **142 tests passés**, 0 sauté. Les 4 fichiers `tests/reel/*` (13 tests sur le vrai classeur et sur la base préparée) ont bien tourné : `donnees/source` et `donnees/prepare` sont présents sur le poste (`describe.skipIf` non déclenché, contrôlé en verbose) |
| `npm run build` | OK : `dist/index.html`, 1 CSS, 1 JS (238,85 kB) ; `verifier-dist.mjs` : « dist/ propre : aucun factice, aucune sourcemap, aucune ressource externe » |

Node local 24.14.1 (jsdom épinglé en 26.1.0 en conséquence, décision consignée).

## Atteinte de l'objectif

### Critères de succès (ROADMAP)

| # | Critère | Statut | Preuve |
| --- | --- | --- | --- |
| 1 | Publiée sur claude.ai, l'app affiche l'état de chaque capacité avec un message en français si l'une manque ; en local le factice reproduit les refus réels ; en production, sans claude.ai, « Ouvrez l'app dans Claude » sans jamais activer le factice | ✓ VÉRIFIÉ | `src/plateforme/resoudrePlateforme.ts` : une résolution unique, `use()` puis une sonde en lecture seule par capacité (`assets.list()`, `db.doc().get()`, `sample.limits()` avec `images` exigé), délai de 5 s, statuts `disponible / absente / refusee / indisponible`. Le factice ne se charge que si `env.dev`. Dans le bundle de production : `dev:!1` et `chargerFactice: () => Promise.reject(...)`. `src/ui/reglages/EtatApp.tsx` et `libellesCapacites.ts` : 4 libellés français, un message de manque par capacité. `src/ui/Application.tsx` affiche `HorsClaude` (« Ouvrez l'app dans Claude ») si le mode vaut `hors-claude`. Tests : `resoudrePlateforme.test.ts` (11 cas, dont « hors claude.ai en production : factice jamais chargé »), `EtatApp.test.tsx`, `HorsClaude.test.tsx`. Réel : `.arthemis/reports/spike-1.md`, « État de l'app » relevé par Tanguy, 4 capacités « Disponible » ; contrat C1 à C7 PASS en réel (`spike/resultats/contrat-reel.json`). Le factice est calé sur ces mesures (`unsupported_type`, `not_granted`, `images_unavailable`). `publication/app` est identique à `dist` (`diff -r` vide) |
| 2 | Le noyau lit le vrai classeur par nom d'en-tête, écrit dans la première ligne vide préformatée, laisse le reste identique octet pour octet, refuse une cellule non vide ou une colonne à formule, prévient de l'épuisement et relit | ✓ VÉRIFIÉ | `lecture.ts` : correspondance champ ↔ `ENTETES_*`, onglet Listes lu par en-tête (espèces, sites, clients, collecteurs, destinations), validation zod. `ecriture.ts` : cible = dernière ligne saisie + 1, erreurs `colonne_formule`, `cellule_non_vide` et `lignes_epuisees` (« il faut préparer de nouvelles lignes »), contrôle D-07 des colonnes à formule figées, patch inverse. `ajouterLigne.ts` : `comparerParties` sur les octets décompressés (seule la feuille cible peut changer, sinon `integrite`), puis `lireClasseur` et comparaison valeur par valeur (sinon `relecture`). Tests réels passés : `lecture-reelle` (2 801 lots, 181 sorties, 591 espèces, première ligne libre 2803/183), `ecriture-reelle` (une seule feuille change, 50 écritures successives de 2803 à 2852 relues, patch inverse = `sheet4.xml` d'origine) |
| 3 | Un classeur produit par le noyau s'ouvre dans Excel sans réparation, formules recalculées, tableaux, couleurs et listes déroulantes intacts | ✓ VÉRIFIÉ (recette humaine faite) | `.arthemis/reports/recette-excel-1.md` : porte 1 COM `verif-com.json` `"ok": true` ; porte 2 dans Excel 365 en locale française, points A1 à A6 « ok » (aucune réparation, ligne 2803 recalculée avec restante 750 et 9 000 graines, mise en forme, liste déroulante sur D2804 et D3994, Sorties ligne 183 « OK », TabStock jusqu'à 3994). Conclusion : « XLSX-05 : validée ». S6 PASS (`downloads.save` puis ouverture dans Excel) |
| 4 | Base préparée avec tout l'historique, même structure, au moins 1 000 lignes libres ; rapport d'anomalies sans correction silencieuse | ✓ VÉRIFIÉ | `donnees/prepare/Stock_graines_base_v1.xlsx` (hors git). `tests/reel/base-preparee.test.ts` passé : lots, sorties et listes **égaux** à la source, `ref` `A1:R3994`, 1 192 lignes libres (≥ 1 000), colonnes à formule A, C, K, Q, R détectées, `fullCalcOnLoad="1"` posé une seule fois, plus aucune plage fixe `$2994`, `$622` ni `$615`, écriture et 50 écritures sur la base passées. `src/domaine/anomalies/detecterAnomalies.ts` : 11 catégories (doublon, hors format, année incohérente, année civile, espèce hors liste ou vide, masse triée à 0 ou vide, etc.). `donnees/prepare/RAPPORT_ANOMALIES.md` : 45 doublons, 26 hors format, 30 années incohérentes, 26 espèces hors liste, 2 031 masses triées à 0, 2 430 signalements. `anomalies-reelles.test.ts` vérifie que le SHA de la source est inchangé |
| 5 | Numéro `AASSII` cohérent aux changements d'année (rang max + 1), stock restant et graines disponibles calculés, « stock inconnu » pour une masse triée à 0 ou inconnue | ✓ VÉRIFIÉ (au niveau du domaine, voir note) | `numeroLot.ts` : année ISO + semaine ISO (`semaineIso.ts`), rang = max de la semaine + 1, `ErreurRangEpuise` au-delà de 99 ; tests aux dates charnières (2 janvier 2027 → semaine 53 de 2026). `stock.ts` : restant = masse triée − Σ sorties, graines = restant × graines/g, sans valeur en cache ; masse `null` → `inconnu`, masse 0 avec « Masse triée d'origine » ou sans remarque → `inconnu`, « Éliminé » ou « Entièrement fourni » → `epuise` (D-17) ; `libelleStock` → « Stock inconnu », jamais « 0 g ». 13 tests dans `stock.test.ts` |

**Score :** 5/5 critères vérifiés.

### Artefacts requis

| Artefact | Attendu | Statut | Détail |
| --- | --- | --- | --- |
| `src/plateforme/resoudrePlateforme.ts` | Résolution des capacités, réel, factice ou hors Claude | ✓ VÉRIFIÉ | Câblé dans `src/main.tsx`, avant le rendu, figé dans `capacitesStore` |
| `src/plateforme/factice/*` | Factice calé sur le réel | ✓ VÉRIFIÉ | Absent du build (garde `verifier-dist.mjs`) |
| `src/ui/reglages/EtatApp.tsx`, `src/ui/HorsClaude.tsx`, `src/ui/shell/*` | Écran d'état, page « Ouvrez l'app », shell | ✓ VÉRIFIÉ | Rendus par `Application` et `Shell` ; pastille du nombre de capacités manquantes |
| `src/domaine/xlsx/{lecture,schema,ecriture,ajouterLigne,integrite,zip}.ts` | Noyau xlsx | ✓ VÉRIFIÉ | Utilisé par `scripts/recette/produire-classeur-recette.ts` et les tests réels ; pas encore par l'UI (phase 2) |
| `src/domaine/lot/numeroLot.ts`, `src/domaine/stock/stock.ts` | Règles métier | ✓ VÉRIFIÉ (orphelin côté UI, voulu par D-18) | Utilisés par `detecterAnomalies.ts` et les tests |
| `src/domaine/anomalies/*`, `scripts/base/rapport-anomalies.ts` | Rapport BASE-02 | ✓ VÉRIFIÉ | Rapport produit dans `donnees/prepare/` |
| `scripts/base/preparer-base.ps1`, `scripts/base/poser-fullcalc.ts` | Préparation de la base | ✓ VÉRIFIÉ | Résultat contrôlé par `base-preparee.test.ts` |
| `scripts/verifier-dist.mjs`, `scripts/verifier-tokens.mjs` | Gardes de build et de tokens | ✓ VÉRIFIÉ | Exécutés dans `build` et `lint` |
| `publication/app`, `publication/A_PUBLIER.json`, `capabilities.json`, `INSTALLATION.md` | Installation en un lien | ✓ VÉRIFIÉ | `publication/app` identique à `dist`, manifeste `{sample:{images:true}, assets, db, downloads}` |

### Vérification des liaisons clés

| De | Vers | Via | Statut | Détail |
| --- | --- | --- | --- | --- |
| `main.tsx` | `resoudrePlateforme` → `capacitesStore` | `await` avant `createRoot` | ✓ CÂBLÉ | |
| `Application.tsx` | `HorsClaude` / `Shell` | `mode === 'hors-claude'` | ✓ CÂBLÉ | |
| `Shell` | `EtatApp` | écran `reglages` | ✓ CÂBLÉ | |
| `resoudrePlateforme` | factice | `import()` sous `import.meta.env.DEV` | ✓ CÂBLÉ, absent en production | Bundle : `dev:!1`, rejet constant |
| `ajouterLigne` | `ecrireLigne` → `regenererClasseur` → `comparerParties` → `lireClasseur` | séquence | ✓ CÂBLÉ | |
| `fullCalcOnLoad` | classeur écrit | posé une fois dans la base (D-06), `workbook.xml` jamais modifié ensuite | ✓ CÂBLÉ (par conception) | voir avertissement A1 |

### Flux de données (niveau 4)

| Artefact | Donnée | Source | Données réelles | Statut |
| --- | --- | --- | --- | --- |
| `EtatApp` | `plateforme.capacites` | `resoudrePlateforme` (sondes réelles `use()`, `list`, `get`, `limits`) | Oui (4 « Disponible » relevés en réel) | ✓ CIRCULE |
| Écrans Réception, Sorties, Stock, Export | aucune | emplacements annoncés (D-18) | sans objet en phase 1 | ℹ️ voulu |

### Contrôles de comportement

| Comportement | Commande | Résultat | Statut |
| --- | --- | --- | --- |
| Lecture du vrai classeur | `npx vitest run tests/reel` | « Lots : 2801, sorties : 181, espèces : 591 » | ✓ PASS |
| Écriture réelle et 50 écritures | idem | lignes 2803 à 2852, une seule feuille modifiée, 619 ms par écriture | ✓ PASS |
| Base préparée | idem | 7 tests BASE-01 passés | ✓ PASS |
| Build sans factice | `npm run build` | garde OK ; le mot « factice » ne figure dans le bundle que comme libellé de mode, sans code du factice | ✓ PASS |
| Publication identique au build | `diff -r dist publication/app` | aucune différence | ✓ PASS |

### Couverture des exigences

| Exigence | Plan source | Description | Statut | Preuve |
| --- | --- | --- | --- | --- |
| PLAT-01 | 01-04, 01-06, 01-09 | État de chaque capacité avec un message en français | ✓ SATISFAITE | `EtatApp.tsx`, `libellesCapacites.ts`, relevé réel dans spike-1.md |
| PLAT-04 | 01-04, 01-06, 01-13 | Factice en dev, « Ouvrez l'app dans Claude » en production | ✓ SATISFAITE | `resoudrePlateforme.ts`, `HorsClaude.tsx`, `verifier-dist.mjs`, contrat C1 à C7 en réel |
| XLSX-01 | 01-02 | Lecture par nom d'en-tête (listes, lots, sorties) | ✓ SATISFAITE | `lecture.ts`, `lecture-reelle.test.ts` |
| XLSX-02 | 01-05, 01-08 | Première ligne vide, saisie seule, reste identique à l'octet près, `fullCalcOnLoad` | ✓ SATISFAITE | `ecriture.ts`, `ajouterLigne.ts`, `ecriture-reelle.test.ts`, `fullCalcOnLoad` dans la base (avertissement A1) |
| XLSX-03 | 01-05 | Refus d'une cellule non vide ou d'une colonne à formule, épuisement | ✓ SATISFAITE | `ecriture.ts` (codes d'erreur), `ecriture.test.ts`, `ajouterLigne.test.ts` (refus de la 30e écriture) |
| XLSX-04 | 01-05 | Relecture et intégrité après chaque écriture | ✓ SATISFAITE | `ajouterLigne.ts` (`integrite`, `relecture`), test de corruption |
| XLSX-05 | 01-08, 01-10 | Ouverture dans Excel sans réparation (recette humaine) | ✓ SATISFAITE | recette-excel-1.md, A1 à A6 ok |
| BASE-01 | 01-08 | Base préparée, tout l'historique, ≥ 1 000 lignes libres | ✓ SATISFAITE | `base-preparee.test.ts` (3994, 1 192 lignes libres) |
| BASE-02 | 01-07 | Rapport d'anomalies sans correction silencieuse | ✓ SATISFAITE | `RAPPORT_ANOMALIES.md`, `anomalies.csv`, SHA de la source inchangé |
| METIER-01 | 01-03 | Numéro `AASSII` cohérent, rang max + 1 | ✓ SATISFAITE (règle H2 à valider par l'utilisatrice) | `numeroLot.ts`, tests aux dates charnières |
| METIER-02 | 01-03 | Stock restant et graines calculés par l'app | ✓ SATISFAITE | `stock.ts` `calculerStock` |
| METIER-03 | 01-03 | « Stock inconnu », jamais nul | ✓ SATISFAITE | `stock.ts`, `libelleStock` |

Exigences orphelines : aucune. Les 12 identifiants mappés à la phase 1 dans REQUIREMENTS.md sont portés par les plans.

### Anti-patterns relevés

| Fichier | Ligne | Motif | Gravité | Impact |
| --- | --- | --- | --- | --- |
| `src/` (tout) | n/a | TODO, FIXME, XXX | aucun trouvé | n/a |
| `src/ui/shell/EmplacementAVenir.tsx` | 13-18 | Écrans métier « arrive dans une prochaine version » | ℹ️ Info | Voulu par D-18 (phase 1 = shell et écran d'état seulement) |
| `src/domaine/xlsx/ajouterLigne.ts` | n/a | `fullCalcOnLoad` ni posé ni contrôlé à l'écriture | ⚠️ Avertissement A1 | Conforme à D-06 (posé une fois dans la base, `workbook.xml` intact ensuite). Un classeur entré par un autre chemin, sans l'attribut, serait écrit sans forcer le recalcul |

### Vérification humaine

Aucune en attente. Les tests humains de la phase sont faits et consignés : S1 à S5 et C1 à C7 (01-09), recette Excel XLSX-05, S6, S7 et S8 (01-10), S9 réinstallation sur un autre PC et un autre compte en mode « un lien » (01-11, `spike/resultats/s9.json`, frictions : aucune).

### Écarts et réserves (aucun bloquant)

- **A1 (avertissement) : fullCalcOnLoad.** Il n'est garanti que par la base préparée (D-06). Pour la phase 2 (amorçage et restauration de secours PLAT-05), il faut contrôler la présence de `fullCalcOnLoad="1"` au chargement ou à la restauration d'un classeur, ou la poser à ce moment-là. Sinon, un classeur sans l'attribut serait écrit sans forcer le recalcul.
- **A2 (info) : critère 5 tenu au niveau du domaine.** `proposerNumeroLot`, `calculerStock` et `libelleStock` ne sont appelés par aucun écran. C'est voulu par D-18. Les phases 2 (fiche de lot, STOCK-02) et 3 (réception) doivent les câbler, et non réécrire la règle.
- **A3 (info) : findings F1 à F3 de la recette Excel.** `#VALEUR!` en colonne Q sur les lignes vides, colonne R dépendante de la locale, entrées vides en fin de liste Espèce. Ils sont connus, préexistants et reportés volontairement à la préparation de la base, sans toucher au noyau.
- **A4 (info) : hypothèses provisoires.** La règle H2 du numéro de lot (01-D3) et la règle d'épuisement prioritaire D-17 (01-D2, confirmée par Tanguy) restent à valider par l'utilisatrice.
- **A5 (info) : suivi.** Dans `ROADMAP.md`, le tableau Progress indique « 1/13 », et la barre de STATE.md affiche 0 %. Les deux sont périmés. C'est à corriger par les commandes GSD à la clôture de la phase, pas par le vérificateur.
- **A6 (info) : dépôt public.** `donnees/source/` et `donnees/prepare/` sont exclus par `.gitignore`. Aucun `.xlsx` ni `.csv` suivi, à part la fixture synthétique `tests/fixtures/mini-classeur.xlsx`. `publication/spike_v1` n'embarque qu'un seed factice. Conforme à la décision « les données de l'utilisatrice n'y entrent jamais tant qu'il est public ».

---

_Vérifié : 2026-12-04T15:31:12Z_
_Vérificateur : Claude (gsd-verifier)_
