---
phase: quick-261204-kkf
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - package.json
  - package-lock.json
  - index.html
  - src/ui/shell/Shell.tsx
  - src/ui/shell/Rail.tsx
  - .claude/launch.json
  - CLAUDE.md
  - .planning/PROJECT.md
  - .planning/REQUIREMENTS.md
  - .planning/ROADMAP.md
  - .planning/research/STACK.md
  - .planning/research/SUMMARY.md
  - docs/design/DESIGN_PLAN.md
  - docs/design/maquette.html
  - scripts/spike/preparer-publication.mjs
  - spike/A_PUBLIER.json
  - README.md
  - docs/PUBLICATION_BROUILLON.md
autonomous: true
requirements: [LIVR-01]

must_haves:
  truths:
    - "L'app affiche « SIRAS Seed » (onglet du navigateur, en-tête du shell, marque du rail) ; plus aucun « SIRAS Graines » dans les fichiers du périmètre"
    - "spike/A_PUBLIER.json ne contient aucun chemin absolu ni « Tanguy » ; ses chemins sont relatifs à la racine du dépôt et désignent des fichiers qui existent"
    - "Sur un clone neuf (sans dist/), la séquence du README npm ci → npm run spike:build → node scripts/spike/preparer-publication.mjs réussit (code 0)"
    - "README.md explique l'app en 3 lignes et donne l'installation en 3 étapes avec un seul bloc PowerShell commençant par Set-Location \"$env:USERPROFILE\\Documents\""
    - "docs/PUBLICATION_BROUILLON.md ne contient plus aucun C:\\Users\\Tanguy ni CLAUDE_CONFIG_DIR ; S9 = essai sur un autre PC par clone du dépôt public"
    - "npm run typecheck, npm run lint, npm test et npm run build sont verts"
  artifacts:
    - path: "README.md"
      provides: "Présentation et installation par clone du dépôt public"
      contains: "git clone https://github.com/tanguynoumea-collab/PROJET-SIRAS-SEED.git"
    - path: "scripts/spike/preparer-publication.mjs"
      provides: "Génération de A_PUBLIER.json en chemins relatifs à la racine"
      contains: "relative"
    - path: "spike/A_PUBLIER.json"
      provides: "Fichiers et manifestes à publier, portables"
      contains: "spike/dist-v1/index.html"
    - path: "docs/PUBLICATION_BROUILLON.md"
      provides: "Procédure de publication alignée sur le README, S9 par clone"
      contains: "PROJET-SIRAS-SEED"
  key_links:
    - from: "README.md"
      to: "scripts/spike/preparer-publication.mjs"
      via: "commande node scripts/spike/preparer-publication.mjs dans le bloc PowerShell"
      pattern: "node scripts/spike/preparer-publication.mjs"
    - from: "README.md"
      to: "docs/PUBLICATION_BROUILLON.md"
      via: "même phrase de publication citée mot pour mot"
      pattern: "Publie le spike décrit dans spike/A_PUBLIER.json \\(clé spike_v1\\) comme nouvel artifact privé, avec son manifeste capabilities\\."
    - from: "scripts/spike/preparer-publication.mjs"
      to: "spike/A_PUBLIER.json"
      via: "writeFileSync, chemins path.relative(racine, …) en barres obliques /"
      pattern: "relative\\(racine"
---

<objective>
Renommer le projet en SIRAS SEED (noms affichés seulement), rendre la préparation de publication indépendante du dossier local, et écrire une procédure d'installation simple par clone du dépôt public https://github.com/tanguynoumea-collab/PROJET-SIRAS-SEED (remote origin déjà branché et poussé).

Purpose : Tanguy renomme le dossier local en « PROJET SIRAS SEED » après la session et rejoue S9 sur un autre PC par clone : rien ne doit dépendre du nom ni de l'emplacement du dossier, et le dépôt public ne doit exposer aucun chemin personnel.
Output : noms affichés mis à jour, preparer-publication.mjs portable, spike/A_PUBLIER.json régénéré, README.md, docs/PUBLICATION_BROUILLON.md aligné.

Périmètre verrouillé par Tanguy. NE PAS toucher : PLAN/SUMMARY historiques sous .planning/phases/**, .arthemis/** (rapports, events.jsonl, state : gérés par l'orchestrateur), .planning/STATE.md, les identifiants techniques (variables d'environnement SIRAS_*, MARQUEUR_FACTICE, préfixe de log [SIRAS], « sigle SIRAS »), les chemins C:\Users\Tanguy\AppData\... cités comme sources de recherche (CLAUDE.md ligne 179, .planning/research/*.md) : ce sont des références documentaires, hors périmètre.
Français partout ; commits `type(quick-261204-kkf): sujet`.
</objective>

<execution_context>
@$HOME/.claude/get-shit-done/workflows/execute-plan.md
@$HOME/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@./CLAUDE.md
@.planning/STATE.md
@docs/PUBLICATION_BROUILLON.md
@scripts/spike/preparer-publication.mjs

<interfaces>
Occurrences relevées (grep « SIRAS Graines|siras-graines », hors .planning/phases et .arthemis) :
- package.json:2 et package-lock.json:2 et :8 → `"name": "siras-graines"`
- index.html:6 → `<title>SIRAS Graines</title>`
- src/ui/shell/Shell.tsx:34 → `<h1 className="entete-titre">SIRAS Graines</h1>`
- src/ui/shell/Rail.tsx:36-37 → `<span className="marque-nom">SIRAS</span>` / `<span className="marque-sous">Graines</span>` (marque affichée, à passer en « Seed »)
- scripts/spike/preparer-publication.mjs:55 → consigne "Nouvel artifact privé : l'app SIRAS Graines (shell et état des capacités)."
- .claude/launch.json:5 → `"name": "SIRAS Graines (dev)"`
- CLAUDE.md:1 `# CLAUDE.md : PROJET SIRAS` ; CLAUDE.md:51 `**SIRAS Graines : Claude App de gestion du stock de semences**`
- .planning/PROJECT.md:1, .planning/REQUIREMENTS.md:1, .planning/ROADMAP.md:1, .planning/research/STACK.md:1 (titres) ; .planning/research/SUMMARY.md:3 (`**Projet :** SIRAS Graines (...)`, ligne 1 = « # Synthèse de la recherche projet » reste inchangée)
- docs/design/DESIGN_PLAN.md:1 (titre) et :98 (maquette ASCII `│ SIRAS Graines   2 801 lots│` : remplacer par `│ SIRAS Seed      2 801 lots│` en gardant exactement la même largeur de colonne, 27 caractères entre les │)
- docs/design/maquette.html:6 (`<title>`) et :99 (`<h1>`)
- Aucun test ne vérifie « SIRAS Graines » (seuls « Graines parasitées » et « Graines disponibles » apparaissent : données métier, ne pas toucher).

État actuel de scripts/spike/preparer-publication.mjs : `racine` est déjà calculée par `resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')`, mais `bloc()` écrit des chemins ABSOLUS (`join(dir, 'index.html')`, `lister(dir)`), d'où `C:\\Users\\Tanguy\\...\\PROJET SIRAS\\...` dans spike/A_PUBLIER.json, fichier SUIVI par git dans un dépôt PUBLIC. De plus `bloc('dist', ...)` lève une erreur si dist/index.html manque : sur un clone neuf qui ne lance que `npm run spike:build`, le script échoue (code 1).

.prettierignore exclut `*.md`, `docs`, `.planning`, mais PAS `spike/A_PUBLIER.json` ni `.claude/launch.json` ni `scripts/` : ils doivent rester conformes à Prettier.
</interfaces>
</context>

<tasks>

<task type="auto">
  <name>Tâche 1 : Renommer les noms affichés en SIRAS Seed</name>
  <files>package.json, package-lock.json, index.html, src/ui/shell/Shell.tsx, src/ui/shell/Rail.tsx, .claude/launch.json, CLAUDE.md, .planning/PROJECT.md, .planning/REQUIREMENTS.md, .planning/ROADMAP.md, .planning/research/STACK.md, .planning/research/SUMMARY.md, docs/design/DESIGN_PLAN.md, docs/design/maquette.html</files>
  <action>
Remplacements exacts (outil Edit, une occurrence à la fois, pas de sed global) :
- package.json `"name": "siras-graines"` → `"name": "siras-seed"` ; package-lock.json : les DEUX occurrences (ligne 2 et `packages[""].name` ligne 8) → `"siras-seed"`. Ne pas lancer `npm install` (lockfile inchangé par ailleurs).
- index.html `<title>SIRAS Graines</title>` → `<title>SIRAS Seed</title>`.
- src/ui/shell/Shell.tsx:34 `SIRAS Graines` → `SIRAS Seed`.
- src/ui/shell/Rail.tsx:37 `<span className="marque-sous">Graines</span>` → `<span className="marque-sous">Seed</span>` (marque-nom « SIRAS » inchangée).
- .claude/launch.json `"SIRAS Graines (dev)"` → `"SIRAS Seed (dev)"`.
- CLAUDE.md ligne 1 → `# CLAUDE.md : PROJET SIRAS SEED` ; ligne 51 → `**SIRAS Seed : Claude App de gestion du stock de semences**`. Rien d'autre dans CLAUDE.md.
- Titres : .planning/PROJECT.md `# SIRAS Seed : Claude App de gestion du stock de semences` ; .planning/REQUIREMENTS.md `# Requirements: SIRAS Seed` ; .planning/ROADMAP.md `# Roadmap : SIRAS Seed` ; .planning/research/STACK.md `# Stack technique : SIRAS Seed` ; .planning/research/SUMMARY.md ligne 3 `**Projet :** SIRAS Seed (Claude App de gestion du stock de semences)`.
- docs/design/DESIGN_PLAN.md ligne 1 `# Plan de design : SIRAS Seed` ; ligne 98 `SIRAS Graines   2 801 lots` → `SIRAS Seed      2 801 lots` (même nombre de caractères : 3 espaces ajoutés pour compenser les 3 lettres de moins, l'alignement de la boîte ASCII doit rester intact).
- docs/design/maquette.html : `<title>SIRAS Seed : maquette v0.2 (PC d'abord)</title>` et `<h1 class="page">SIRAS Seed : maquette v0.2, PC d'abord</h1>`.
Ne pas toucher aux fichiers listés hors périmètre dans l'objectif (phases historiques, .arthemis, STATE.md, identifiants SIRAS_*, chemins de sources de recherche). Commit : `refactor(quick-261204-kkf): renommer les noms affichés en SIRAS Seed`.
  </action>
  <verify>
    <automated>cd "C:/Users/Tanguy/Documents/PROGRAMMES/DEV/PROJET SIRAS" && ! grep -rn "SIRAS Graines\|siras-graines" package.json package-lock.json index.html src .claude/launch.json CLAUDE.md .planning/PROJECT.md .planning/REQUIREMENTS.md .planning/ROADMAP.md .planning/research docs/design && grep -c "siras-seed" package-lock.json && npm run typecheck && npx vitest run src/ui</automated>
  </verify>
  <done>Aucun « SIRAS Graines »/« siras-graines » dans le périmètre (scripts/spike/preparer-publication.mjs est traité en tâche 2) ; package-lock.json compte 2 « siras-seed » ; typecheck et tests UI verts ; ligne 98 de DESIGN_PLAN.md de même longueur qu'avant.</done>
</task>

<task type="auto">
  <name>Tâche 2 : Rendre preparer-publication.mjs portable et régénérer spike/A_PUBLIER.json</name>
  <files>scripts/spike/preparer-publication.mjs, spike/A_PUBLIER.json</files>
  <action>
Dans scripts/spike/preparer-publication.mjs (garder `racine = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')`, aucun chemin codé en dur, rien ne dépend du nom du dossier) :
1. Importer `relative` et `sep` de `node:path`. Ajouter `const rel = (chemin) => relative(racine, chemin).split(sep).join('/');`.
2. Dans `bloc()`, faire les contrôles sur les chemins absolus comme aujourd'hui, mais RETOURNER `file_path: rel(index)` et `files: files.map(rel)`. Résultat attendu : `"spike/dist-v1/index.html"`, `"spike/dist-v1/assets/index-xxxx.js"`, `"dist/index.html"`…
3. Rendre la clé `app` facultative : si `dist/index.html` n'existe pas, ne pas lever d'erreur ; omettre `app` de la sortie et afficher `dist/ absent : clé app omise (lancer npm run build pour la produire).` Les clés spike_v1 et spike_v2 restent obligatoires (erreur et code 1 si absentes, message existant). La boucle d'affichage finale ne parcourt que les clés présentes.
4. Ajouter en tête de l'objet de sortie, après `genereLe`, un champ `note: "Chemins relatifs à la racine du dépôt : ouvrir Claude Code dans ce dossier avant de publier."`.
5. Consigne de `app` : `"Nouvel artifact privé : l'app SIRAS Seed (shell et état des capacités)."`.
6. Mettre à jour le commentaire d'en-tête (chemins relatifs à la racine, clé app facultative).
Puis régénérer : `npm run spike:build`, `npm run build`, `node scripts/spike/preparer-publication.mjs` (A_PUBLIER.json final avec les trois clés). Contrôler aussi le cas clone neuf : renommer temporairement dist/ en dist-tmp-kkf/, lancer le script (doit sortir 0 sans clé app), restaurer dist/, relancer le script pour la version finale à committer. `npx prettier --check scripts/spike/preparer-publication.mjs spike/A_PUBLIER.json` doit passer (sinon `npx prettier --write` sur ces deux fichiers). Commit : `fix(quick-261204-kkf): chemins de publication relatifs à la racine du dépôt`.
  </action>
  <verify>
    <automated>cd "C:/Users/Tanguy/Documents/PROGRAMMES/DEV/PROJET SIRAS" && node scripts/spike/preparer-publication.mjs && ! grep -n "Users\|Tanguy\|:\\\\\\\\\|SIRAS Graines" spike/A_PUBLIER.json && node -e "const j=require('./spike/A_PUBLIER.json');const fs=require('fs');for(const k of ['spike_v1','spike_v2','app']){const b=j[k];if(!b)throw k;for(const f of [b.file_path,...b.files]){if(f.includes('\\\\')||require('path').isAbsolute(f)||!fs.existsSync(f))throw f}}console.log('OK')" && npx prettier --check scripts/spike/preparer-publication.mjs spike/A_PUBLIER.json</automated>
  </verify>
  <done>A_PUBLIER.json ne contient que des chemins relatifs en « / » qui existent depuis la racine, aucun « Users »/« Tanguy »/lettre de lecteur ; le script sort 0 sans dist/ (clé app omise) et avec dist/ (trois clés) ; Prettier vert.</done>
</task>

<task type="auto">
  <name>Tâche 3 : README d'installation par clone et brouillon de publication aligné, puis gate</name>
  <files>README.md, docs/PUBLICATION_BROUILLON.md</files>
  <action>
Créer README.md (n'existe pas) en français, phrases courtes, pour une utilisatrice non développeuse sous Windows :
- `# SIRAS Seed` puis 3 lignes : Claude App (claude.ai) de gestion du stock de graines de SIRAS Pacifique ; les fiches papier de réception photographiées sont lues par Claude, contrôlées puis enregistrées dans le classeur Excel qui reste la base ; tout se fait dans Claude, sans ressaisie.
- `## Installer en 3 étapes`.
  - Prérequis : Git pour Windows ; Node.js 22.12 ou plus ; Claude Code installé et connecté au compte Claude qui sera PROPRIÉTAIRE de l'app.
  - `### 1. Préparer les fichiers` : un seul bloc ```powershell, exactement dans cet ordre :
    `Set-Location "$env:USERPROFILE\Documents"` / `git clone https://github.com/tanguynoumea-collab/PROJET-SIRAS-SEED.git` / `Set-Location "$env:USERPROFILE\Documents\PROJET-SIRAS-SEED"` / `npm ci` / `npm run spike:build` / `node scripts/spike/preparer-publication.mjs` / `claude`.
  - `### 2. Publier` : dire à Claude Code, mot pour mot (citation reprise de docs/PUBLICATION_BROUILLON.md) : `> Publie le spike décrit dans spike/A_PUBLIER.json (clé spike_v1) comme nouvel artifact privé, avec son manifeste capabilities.` ; accepter les demandes d'accès ; Claude Code rend une adresse claude.ai/artifact/….
  - `### 3. Essayer dans claude.ai` : ouvrir l'adresse avec le même compte, accepter les accès, cliquer « Lancer S1 à S4 ».
- `## Sans Git` : sur la page GitHub du dépôt, bouton Code > Download ZIP, extraire dans Documents (le dossier extrait s'appelle `PROJET-SIRAS-SEED-main` : le renommer `PROJET-SIRAS-SEED`), puis lancer le même bloc sans les deux premières lignes.
- `## Confidentialité` : l'artifact publié reste PRIVÉ, ne jamais activer le partage public ; le dépôt est public et ne contient aucune donnée de l'utilisatrice (le dossier `donnees/` est exclu par .gitignore).
Puis réécrire docs/PUBLICATION_BROUILLON.md aligné sur le README : supprimer toute mention de `C:\Users\Tanguy` et la phrase « Pas encore de dépôt GitHub… » (le dépôt existe : tanguynoumea-collab/PROJET-SIRAS-SEED, public) ; « Avant de commencer » = mêmes prérequis que le README ; étape 1 = même bloc PowerShell que le README (clone) ; étapes 2 à 4, « Mettre à jour sans perdre la base » et « Ne jamais partager » conservées (titre ligne 1 : `# Brouillon de PUBLICATION : (ré)installer SIRAS Seed par Claude Code`) ; ajouter une phrase sous l'étape 1 : les chemins de spike/A_PUBLIER.json sont relatifs au dossier du dépôt, Claude Code doit être ouvert dedans. Section S9 remplacée : « S9 : essai sur un autre PC par clone du dépôt public », à jouer sur l'autre PC avec le compte Claude connecté à son Claude Code, en suivant le README à la lettre (étapes 1 à 3 puis étape 4 de relecture) ; noter chaque friction (étape incomprise, message inattendu, demande d'approbation) et la durée totale. Supprimer entièrement le bloc CLAUDE_CONFIG_DIR.
Enfin lancer la gate complète et corriger tout écart. Commit : `docs(quick-261204-kkf): README d'installation par clone et brouillon de publication aligné`.
  </action>
  <verify>
    <automated>cd "C:/Users/Tanguy/Documents/PROGRAMMES/DEV/PROJET SIRAS" && grep -q 'Set-Location "$env:USERPROFILE\\Documents"' README.md && grep -q "git clone https://github.com/tanguynoumea-collab/PROJET-SIRAS-SEED.git" README.md && grep -q "Publie le spike décrit dans spike/A_PUBLIER.json (clé spike_v1) comme nouvel artifact privé, avec son manifeste capabilities." README.md && grep -q "Publie le spike décrit dans spike/A_PUBLIER.json (clé spike_v1) comme nouvel artifact privé, avec son manifeste capabilities." docs/PUBLICATION_BROUILLON.md && ! grep -n "Users\\\\Tanguy\|CLAUDE_CONFIG_DIR" docs/PUBLICATION_BROUILLON.md README.md && npm run typecheck && npm run lint && npm test && npm run build</automated>
  </verify>
  <done>README.md présent avec présentation 3 lignes, 3 étapes, bloc PowerShell unique dans l'ordre imposé, repli ZIP et avertissement de confidentialité ; PUBLICATION_BROUILLON.md sans chemin personnel ni CLAUDE_CONFIG_DIR, S9 par clone sur un autre PC ; typecheck, lint, test et build verts.</done>
</task>

</tasks>

<verification>
- `grep -rn "SIRAS Graines\|siras-graines"` hors .planning/phases, .arthemis, .planning/STATE.md, node_modules, dist : aucun résultat.
- `grep -rn "Users\\\\Tanguy" README.md docs/PUBLICATION_BROUILLON.md spike/A_PUBLIER.json scripts/spike` : aucun résultat.
- Le script de préparation sort 0 avec et sans dist/.
- Gate : npm run typecheck, npm run lint, npm test, npm run build verts.
</verification>

<success_criteria>
- Les noms affichés disent « SIRAS Seed » partout dans le périmètre verrouillé, rien hors périmètre n'est modifié.
- Le dépôt public ne contient plus de chemin personnel dans A_PUBLIER.json ni dans la doc de publication, et rien ne dépend du nom du dossier local.
- Une personne sur un autre PC peut installer et publier en suivant le README seul.
- Gate verte.
</success_criteria>

<output>
After completion, create `.planning/quick/261204-kkf-renommage-siras-seed-et-procedure-d-inst/261204-kkf-SUMMARY.md`
</output>
