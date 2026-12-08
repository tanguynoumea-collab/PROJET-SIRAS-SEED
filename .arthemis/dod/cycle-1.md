# Definition of Done : PROJET SIRAS, cycle 1 (milestone GSD v1.0, version cible 0.1.0)

> Une DoD par cycle : `.arthemis/dod/cycle-<N>.md`, instanciée à l'entrée en IMPLEMENTATION, gelée à la clôture.
> Chemin inscrit dans `state.json` (`dod`). Commit seul, scope `arthemis` : `docs(arthemis): DoD cycle <N> instanciée`.
> Seul critère de sortie de l'IMPLEMENTATION et porte bloquante avant tout tag (CLOTURE_MILESTONE). « Ça a l'air bon » n'en fait pas partie.
> Toute modification après instanciation est une décision datée : ligne dans `.arthemis/events.jsonl`, commit `docs(arthemis)`.

## Marqueurs (les seuls admis)

- `- [ ]` : à faire. Une seule case `- [ ]` restante bloque la CLOTURE_MILESTONE.
- `- [x] … (preuve: <sha|chemin|REQ>)` : fait. Sans preuve, la case compte « cochée sans preuve » et bloque autant qu'une case vide.
- `- [~] renoncé le <AAAA-MM-JJ> : <motif>` : renoncé. Renoncé n'est jamais fait. Compté à part, cité au go publication.

Preuves admises : un sha de commit, un chemin de rapport sous `.arthemis/reports/` ou `profil.dir_audits`, un ID d'exigence coché dans `.planning/REQUIREMENTS.md`.

## Socle commun [tous profils]

- [~] renoncé le 2026-12-08 : recettes 03-D1 à 03-D4 et 04-D6 (vraies fiches, iPhone, quota) reportées à l exploitation, go de Tanguy (ligne : Toutes les phases de `gsd.phases[]` ont un SUMMARY par PLAN, VERIFICATION `passed`…)
- [~] renoncé le 2026-12-08 : mêmes recettes 03-D1 à 03-D4 et 04-D6 en pending, blocks none, reportées à l exploitation, go de Tanguy (ligne : Aucun `*-UAT.md` ni `*-HUMAN-UAT.md` du cycle en `status: testing`, `partial` ou…)
- [x] Aucune VERIFICATION en `gaps_found` sans phase de gaps exécutée (`/gsd:plan-phase N --gaps` puis `/gsd:execute-phase N --gaps-only`) (preuve: grep status des VERIFICATION 2026-12-08 : aucune gaps_found ; 04.1, 04.2, 04.3 human_needed soldés par HUMAN-UAT complete)
- [x] Gate du profil vert : chaque commande de `profil.gate[]` exécutée, code de sortie 0, journal dans `.arthemis/reports/gate-<cycle>-<phase>.log` (preuve: .arthemis/reports/gate-1-cloture.log)
- [x] Tests 100 % verts ; aucun test retiré ou marqué ignoré sans décision datée dans `events.jsonl` (preuve: .arthemis/reports/gate-1-cloture.log : 954/954 (après 04.5), aucun test retiré)
- [x] Aucune valeur visuelle en dur introduite : couleur, taille, espacement hors tokens du plan de design (preuve : garde ou grep collé) [si `cycle.impact_ui`] (preuve: grep #hex et rgb() hors var(--) dans src/**/*.tsx|css : vide, 2026-12-08 ; .arthemis/reports/design-review-1-2.md)
- [x] Les nouvelles chaînes visibles respectent le vocabulaire du plan de design : mêmes mots pour mêmes actions (preuve : chemin du rapport de DESIGN_REVIEW) [si `cycle.impact_ui`] (preuve: .arthemis/reports/design-review-1-2.md)
- [x] Aucun secret introduit dans le code ou dans le dépôt (preuve: git grep clé/secret/token/password littéraux : vide, 2026-12-08)
- [x] Chaque finding critique du cycle est corrigé ET re-vérifié : aucun item `finding` en `corrige_non_certifie` dans `items_ouverts[]` (preuve: state.json items_ouverts : aucun finding corrige_non_certifie, 2026-12-08)
- [x] `.planning/REQUIREMENTS.md` : chaque exigence du milestone est `[x]` ou `Dropped` avec ligne Out of Scope datée ; aucune `Pending` (preuve: Traceability 30/30 Complete, 0 case [ ], 2026-12-08)

## Socle web_saas [web_saas]

- [x] Les 8 portes du GATE sont vertes ou explicitement NON COUVERTES avec motif, chaque porte non couverte ayant son item `porte_non_couverte` dans `items_ouverts[]` (preuve : `.arthemis/reports/gate-<cycle>-<phase>.log`) : (preuve: .arthemis/reports/gate-1-cloture.log (portes 1 à 5) ; .arthemis/reports/gate-1-04.4.log (6 non couverte GATE-1-P6, 7 sans objet, 8 informative))
  1 installation figée · 2 types · 3 lint · 4 tests · 5 build de production · 6 E2E · 7 migrations · 8 budgets
- [x] Tout nouvel écran porteur de données a ses états non nominaux : vide, chargement, erreur, « aucun résultat » s'il est filtrable (preuve: .arthemis/reports/design-review-1-2.md)
- [x] Aucun serveur : l'app ne parle qu'aux capacités claude.ai ; toute capacité absente donne un état « indisponible », jamais permissif (preuve: src/plateforme/contrat/contrat.factice.test.ts, src/plateforme/factice/creerClaudeFactice.test.ts)
- [~] renoncé le 2026-12-04 : mono-tenant (cadrage-1.md)
- [~] renoncé le 2026-12-08 : aucun réseau sortant (bloqué par la plateforme) ; lecture /_blob et appel sample sans délai max (sample arrêtable), backlog 999.3, go de Tanguy (ligne : Tout nouvel appel réseau sortant a un timeout (preuve : grep…)
- [x] Toute nouvelle variable d'environnement est dans `.env.example` ; aucun secret ne franchit la frontière serveur → client (preuve: aucun .env, aucune variable hors import.meta.env.DEV, 2026-12-08)
- [~] renoncé le 2026-12-04 : aucune migration de schéma (impact_donnees.migration = false)
- [x] Plan de retour arrière écrit dans `exploitation.plan_retour_arriere` : annulation du code, compatibilité du code d'avant avec la base d'après, sort des données écrites entre déploiement et annulation, signal de déclenchement (preuve: .arthemis/state.json extension.web_saas.exploitation.plan_retour_arriere)
- [x] Écriture xlsx : parties hors feuille identiques après écriture, patch inverse identique, recette humaine Excel sans réparation (preuve: src/domaine/xlsx/ecriture.test.ts, ecriture.proprietes.test.ts, .arthemis/reports/recette-excel-1.md A1)
- [x] Persistance : une panne injectée à chaque étape de la sauvegarde laisse un classeur valide ; amorçage refusé sur erreur db (preuve: src/base/depot.concurrence.test.ts, src/base/depot.demarrer.test.ts)

## Par exigence du milestone [tous profils]

- [x] **PLAT-01** : La propriétaire de l'app ouvre l'app sur claude.ai et voit si chaque capacité nécessaire (lecture par Claude, stockage, base, téléchargement) est disponible ou (preuve: PLAT-01)
- [x] **PLAT-02** : Le classeur est rangé dans l'app (asset texte base64, empreinte SHA-256), et le pointeur de la version courante vit dans `db` ; un enregistrement ne peut jamais (preuve: PLAT-02)
- [x] **PLAT-03** : Au premier lancement, l'app s'amorce seule avec la base préparée livrée dans le build, sans aucun import par l'utilisatrice. (preuve: PLAT-03)
- [x] **PLAT-05** : En secours de sinistre, un bouton discret des réglages restaure la base depuis un Excel exporté par l'app elle-même (empreinte vérifiée), et refuse tout autre f (preuve: PLAT-05)
- [x] **PLAT-04** : Hors claude.ai, l'app fonctionne en développement sur un adaptateur factice qui reproduit les refus réels de la plateforme ; en production, l'absence de claude. (preuve: PLAT-04)
- [x] **XLSX-01** : L'app lit le classeur par nom d'en-tête : listes (espèces et codes, sites, clients, collecteurs, destinations), lots de `TabStock`, sorties de `TabSorties`. (preuve: XLSX-01)
- [x] **XLSX-02** : L'app écrit une ligne dans la première ligne vide préformatée de `TabStock` ou de `TabSorties`, uniquement dans les cellules de saisie. Toutes les autres partie (preuve: XLSX-02)
- [x] **XLSX-03** : L'app refuse d'écrire dans une cellule non vide ou une colonne à formule, et prévient clairement quand les lignes préformatées sont épuisées. (preuve: XLSX-03)
- [x] **XLSX-04** : Après chaque écriture, l'app relit les lignes écrites et vérifie l'intégrité du classeur avant de l'enregistrer. (preuve: XLSX-04)
- [x] **XLSX-05** : Le classeur produit s'ouvre dans Excel sans réparation, avec ses formules recalculées, ses tableaux, ses couleurs et ses listes déroulantes intacts (recette hum (preuve: XLSX-05)
- [x] **BASE-01** : Nous livrons une base Excel préparée à partir du classeur du 15 octobre 2026, avec tout l'historique, dans la même structure et avec au moins 1 000 lignes préfo (preuve: BASE-01)
- [x] **BASE-02** : Les anomalies de la base (doublons, numéros hors format, années incohérentes, espèces hors liste, masse triée à 0) sont listées dans un rapport pour l'utilisatrice, s (preuve: BASE-02)
- [x] **METIER-01** : L'app propose le numéro de lot d'une nouvelle réception au format `AASSII`, selon une règle cohérente aux changements d'année, et au rang = rang maximal de la s (preuve: METIER-01)
- [x] **METIER-02** : L'app calcule elle-même le stock restant de chaque lot (masse triée moins sorties) et le nombre de graines disponibles, sans dépendre des valeurs en cache du cl (preuve: METIER-02)
- [x] **METIER-03** : Un lot dont la masse triée est inconnue ou à 0 avec une masse d'origine en remarque est affiché « stock inconnu », jamais comme un stock nul ni comme un stock d (preuve: METIER-03)
- [x] **RECEP-01** : L'utilisatrice ajoute une ou plusieurs photos de fiches de réception (appareil photo ou fichiers). (preuve: RECEP-01)
- [x] **RECEP-02** : Sur son clic, Claude lit chaque fiche (bandeaux recadrés, un appel par fiche, file séquentielle avec arrêt et reprise) et rend pour chaque champ : la transcript (preuve: RECEP-02)
- [x] **RECEP-03** : L'app contrôle chaque fiche lue : (preuve: RECEP-03)
- [x] **RECEP-04** : L'utilisatrice valide ou corrige chaque fiche sur un écran qui montre la photo (avec zoom) à côté des champs. Les champs douteux ou en erreur sont mis en évidence, et (preuve: RECEP-04)
- [x] **RECEP-05** : Les fiches en cours (à valider, validées, rejetées) et leur statut survivent à la fermeture de l'app. (preuve: RECEP-05)
- [x] **RECEP-06** : Une fiche validée devient une ligne de `TabStock`, et la photo d'origine compressée reste rattachée au lot. (preuve: RECEP-06)
- [x] **RECEP-07** : L'utilisatrice peut saisir une fiche à la main, sans lecture par Claude, avec les mêmes contrôles (en cas de quota épuisé ou de photo inutilisable). (preuve: RECEP-07)
- [x] **SORT-01** : L'utilisatrice saisit une sortie (lot, date, poids en g, destination de la liste, remarque), avec un contrôle du stock disponible qui distingue « stock insuffisant » (preuve: SORT-01)
- [x] **SORT-02** : Une sortie validée devient une ligne de `TabSorties`. (preuve: SORT-02)
- [x] **STOCK-01** : L'utilisatrice recherche un lot par numéro, espèce (nom ou code), site, client ou année. (preuve: STOCK-01)
- [x] **STOCK-02** : L'utilisatrice ouvre la fiche d'un lot : données de réception, stock restant, historique des sorties, contrôles qualité, photo de la fiche d'origine si elle existe. (preuve: STOCK-02)
- [x] **EXPORT-01** : L'utilisatrice télécharge à tout moment le classeur Excel à jour, d'un clic. (preuve: EXPORT-01)
- [x] **LIVR-01** : Le dépôt GitHub privé contient tout ce qu'il faut pour que l'utilisatrice réinstalle l'app telle quelle en demandant à Claude Code de la construire et de la publier s (preuve: LIVR-01)
- [x] **LIVR-02** : Une mise à jour de l'app se republie sur la même URL d'artifact, sans perdre la base ni les photos. (preuve: LIVR-02)
- [x] **LIVR-03** : Un guide en français, à étapes courtes, explique l'installation et l'usage quotidien. (preuve: LIVR-03)
- [x] **SOC-01** : gate du profil vert (preuve: .arthemis/reports/gate-1-cloture.log)
- [x] **PUB-02** : go publication daté et commité dans `checkpoints.go_publication` (preuve: 3df9253, checkpoints.go_publication)

## Clôture

À la CLOTURE_MILESTONE, ARTHEMIS relit ce fichier ligne par ligne. Comptes annoncés au go publication : faites avec preuve / cochées sans preuve / renoncées / restantes. Fichier gelé ensuite : plus aucune écriture, le cycle suivant instancie `cycle-<N+1>.md`.
