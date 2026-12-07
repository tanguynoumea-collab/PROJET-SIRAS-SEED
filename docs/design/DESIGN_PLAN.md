# Plan de design : SIRAS Seed

> Contrat de design. Validé le : 04/12/2026 par Tanguy · Mode : CRÉATION · Version : 0.2 (charte verte SIRAS, PC d'abord : retours de Tanguy du 04/12/2026)
> Toute valeur visuelle du code dérive de ce document. Un écart entre le code et ce plan est un écart, pas une évolution : s'il est volontaire, mettre ce plan à jour.

---

## 1. Ancrage dans le sujet

- **Métier du produit :** SIRAS Pacifique récolte des graines d'espèces natives de Nouvelle-Calédonie pour revégétaliser des sites miniers. Chaque lot reçu est trié, pesé, compté, stocké, puis sort vers une pépinière ou un chantier.
- **Utilisatrice type :** l'utilisatrice, responsable du stock. Elle n'est pas développeuse.
  - Elle reçoit des piles de fiches papier remplies à la main par les collecteurs.
  - Elle travaille **principalement au bureau sur PC** (photos ou scans des fiches), et parfois dans le local de stockage avec son téléphone.
  - Contraintes : écriture manuscrite parfois difficile, quota Claude limité, zéro tolérance pour une masse fausse dans la base.
- **Job unique de l'écran principal :** **transformer une fiche papier en lot juste**, c'est-à-dire photographier, vérifier, valider.
- **Ce que le sujet impose au visuel :**
  - **Un monde matériel**, pas numérique : sachets kraft, étiquettes de lot tamponnées, chiffres qui comptent (grammes, numéros de lot). **L'identité est celle de SIRAS Pacifique** : vert SIRAS, feuille vert vif, pins colonnaires, filet rouge (relevés sur le logo de la signature de l'utilisatrice ; le site siras.nc ne livre pas son CSS).
  - **Un outil de vérification, pas un tableau de bord** : l'œil doit tomber sur ce qui est douteux, jamais sur de la décoration.
  - **PC d'abord** : l'app s'ouvre en plein écran depuis claude.ai sur le PC de l'utilisatrice (1280 px et plus). Le panneau d'artifact étroit (environ 700 px) et le téléphone (375 px) sont des formes dégradées prévues, pas la cible.

## 2. Parcours d'activation

| Étape | Ce que voit l'utilisatrice | Ce qu'on lui demande | Peut-on la supprimer ? |
|---|---|---|---|
| 0 | Ouverture de l'app. Une ligne de statut : « Votre base est prête : 2 801 lots » (amorçage automatique, invisible) | Rien | Déjà supprimée : l'amorçage est automatique (PLAT-03) |
| 1 | Écran Réception, vide : une grande zone de dépôt « Glissez ici les photos ou les scans des fiches » (sur téléphone : bouton « Photographier une fiche ») et, à côté, une étiquette fantôme qui montre ce qu'une fiche va devenir | Déposer les photos ou scans (plusieurs à la fois) | Non : c'est la valeur |
| 2 | La fiche apparaît dans la file, « Lecture par Claude… » (squelette des champs) | Rien (clic « Lire » si plusieurs fiches) | Lecture automatique quand il n'y a qu'une seule fiche |
| 3 | Écran de validation : photo + champs. Seuls les champs douteux sont dépliés. L'étiquette du lot se remplit en bas | Corriger ce qui est signalé, puis « Valider et ajouter au stock » | Non : la validation humaine est obligatoire (RECEP-04) |
| 4 | L'étiquette se « tamponne » : « Lot 261504 ajouté au stock », avec un lien « Voir le lot » | Rien | |

- **Le « aha » visé :** voir sa fiche griffonnée devenir, en moins d'une minute, une étiquette de lot propre, avec le nom latin retrouvé depuis le code « ASI » et la masse convertie en grammes.
- **Nombre d'étapes avant la première valeur :** 2 gestes, photographier puis valider.
- **Base vide :** n'arrive jamais, la base est amorcée. Une **file de réception vide** n'est pas un écran blanc : elle montre une invitation à photographier, l'étiquette fantôme, et le compteur de lots de la base, qui prouve que la base est bien là.

## 3. Système de tokens

### Couleurs (contrastes AA vérifiés par script, voir le journal)

| Token (rôle) | Clair | Sombre | Usage | Contraste vérifié |
|---|---|---|---|---|
| `--surface` | `#F2F5EF` vert très pâle | `#111813` | Fond de page | — |
| `--carte` | `#FCFDFB` | `#1A231C` | Cartes, panneaux, champs | — |
| `--rail` | `#0F4F27` vert SIRAS profond | `#0C130E` | Barre de navigation latérale (PC) | texte `#E6F0E2` ☑ |
| `--kraft` | `#E9DCC3` | `#3A3327` | **Étiquette de lot uniquement** (signature) | — |
| `--texte` | `#1B2A20` | `#E6EDE6` | Texte principal | ☑ clair ☑ sombre |
| `--texte-doux` | `#55625A` | `#A3B0A6` | Libellés, aide | ☑ ≥ 4,5 sur les trois fonds |
| `--accent` vert SIRAS | `#12622F` (logo) | `#8BC34A` (feuille éclaircie) | Action primaire, focus, liens | ☑ 6,8:1 clair · 8,6:1 sombre |
| `--accent-vif` feuille | `#7AB51D` (logo) | `#8BC34A` | Décor seulement : feuille de la marque, liseré du menu actif. **Jamais pour du texte** en clair | — |
| `--sur-accent` | `#FFFFFF` | `#111813` | Texte sur un bouton accent | ☑ 7,5 / 8,6 |
| `--bordure` | `#D6DED3` | `#2E3A31` | Séparations | — |
| `--ok` | `#2A6B5B` vert-bleu | `#6FC3A0` | Enregistré, contrôle passé (distinct de l'accent par la teinte et l'icône ✓) | ☑ |
| `--a-verifier` | `#8A5300` | `#E3B04B` | Champ à vérifier | ☑ |
| `--erreur` | `#A8382C` (filet rouge du logo) | `#F2837A` | Illisible, contrôle en échec, refus | ☑ |

La couleur sémantique n'est jamais le seul signal : chaque état porte aussi une icône et un mot.

### Typographie (aucune police téléchargée : la page n'a pas de réseau)

| Rôle | Police | Tailles | Graisse | Interligne |
|---|---|---|---|---|
| Titrage | `"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif` (registre étiquette d'herbier) | 20 / 24 / 30 px (fluide, `clamp`) | 600 | 1,2 |
| Corps | `system-ui, "Segoe UI", Roboto, sans-serif` | 15 / 16 / 17 px | 400, 600 | 1,5 |
| Données | `ui-monospace, "Cascadia Mono", Consolas, monospace` + `font-variant-numeric: tabular-nums` | 15 / 22 / 32 px | 500 | 1,3 |

Les données en chasse fixe (numéros de lot, masses, dates, codes espèce) sont toujours alignées. Les noms latins sont en italique dans le corps.

### Espacement, rayons, élévations

- **Espacement :** 4, 8, 12, 16, 24, 32, 48.
- **Rayons :**
  - 6 px : champs et boutons ;
  - 10 px : cartes ;
  - 2 px : l'étiquette de lot, qui a des angles presque vifs, avec une encoche de perforation.
- **Élévations :**
  1. La carte posée : bordure seule.
  2. Le panneau actif (feuille de validation sur téléphone) : ombre douce en clair, surface `--carte` plus claire en sombre.
  3. Le toast « lot ajouté ».

## 4. Grille et points de rupture

- **Cible principale : PC 1280 à 1440 px.** Rail de navigation de 220 px à gauche ; le contenu occupe le reste, sans largeur maximale pour les tables (Stock, file de réception), avec une largeur maximale de 1200 px pour les formulaires.
- **Points de rupture :**
  - < 640 px : une colonne, barre d'onglets en bas ;
  - ≥ 640 px : rail de navigation à gauche ;
  - ≥ 900 px : écran de validation en deux colonnes, photo et champs.

  Formes dégradées : en dessous de 1100 px (panneau d'artifact), le rail se réduit aux icônes et la fiche du lot passe sous la table ; en dessous de 640 px (téléphone), barre d'onglets en bas et validation en une colonne.
- **Tables sur téléphone :** il n'y a pas de table. La liste des lots est une liste de lignes à deux niveaux : numéro de lot et code espèce en chasse fixe, puis nom latin en italique, et le stock restant aligné à droite. Sur bureau, la même liste gagne des colonnes (site, client, date), mais reste une liste triable, pas une grille éditable.
- **Navigation PC :** rail vert SIRAS : Réception (avec le nombre de fiches à valider), Sorties, Stock, Exporter l'Excel, Réglages ; état de la base en pied de rail. **Navigation mobile :** 4 onglets en bas : **Réception, Sorties, Stock, Plus**. Les cibles font au moins 48 px et sont atteignables au pouce.

## 5. Wireframes

### Écran : Réception (file vide, premier usage)

```
[téléphone ~375]                         [bureau ~900]
┌───────────────────────────┐            ┌────┬──────────────────────────────────────┐
│ SIRAS Seed      2 801 lots│ ③          │ ▣  │ Réception              2 801 lots ③  │
├───────────────────────────┤            │Réc.│                                      │
│ Réception                 │            │ ↗  │  ┌──────────────────┐  ┌───────────┐ │
│                           │            │Sor.│  │ ◉ Photographier  │  │ étiquette │ │
│  ┌─────────────────────┐  │            │ ▤  │  │   une fiche  ①   │  │  fantôme  │ │
│  │ ◉ Photographier     │  │ ①          │Stk │  └──────────────────┘  │ ②         │ │
│  │   une fiche         │  │            │ ⋯  │  ou glissez des photos  └───────────┘ │
│  └─────────────────────┘  │            │Plus│                                      │
│  Choisir des photos       │            └────┴──────────────────────────────────────┘
│                           │
│  ┌ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┐  │ ②  étiquette fantôme (kraft pâle, pointillés) :
│    LOT 26 _ _ _ _         │     « ce que deviendra votre fiche »
│    Espèce · Site · Masse  │
│  └ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┘  │
├───────────────────────────┤
│ Récep  Sorties Stock  Plus│
└───────────────────────────┘
```

Hiérarchie : ① le bouton photo ; ② l'étiquette fantôme ; ③ la preuve que la base est là.

### Écran : Réception (file en cours)

```
[téléphone]
┌───────────────────────────┐
│ Réception        [+ Photo]│
│ 4 fiches · 1 à valider ①  │
│ ┌───────────────────────┐ │
│ │▌[vign] À valider    ⚠2│ │ ① ligne « à valider » en premier, compteur de champs douteux
│ │ ASI · 21/11/2026      │ │
│ ├───────────────────────┤ │
│ │ [vign] Lecture…  ░░░  │ │
│ ├───────────────────────┤ │
│ │ [vign] En attente     │ │
│ ├───────────────────────┤ │
│ │ [vign] ✓ Lot 264702   │ │ ③ enregistrées, repliées
│ └───────────────────────┘ │
│ [ Lire les 1 fiches restantes ] ② (lot plafonné à 10, arrêt possible)
└───────────────────────────┘
```

### Écran : Validation d'une fiche (cœur)

```
[téléphone ~375]                         [bureau ≥ 900]
┌───────────────────────────┐            ┌──────────────────────┬────────────────────────┐
│ ← File   Fiche 2/4        │            │ ← File   Fiche 2/4    │                        │
│ ┌───────────────────────┐ │            │ ┌──────────────────┐ │ Identification         │
│ │ photo (pincer/zoom)   │ │            │ │                  │ │  Espèce  ASI           │
│ │ [replier ▲]           │ │            │ │  photo pleine    │ │  → Acacia simplex ✓    │
│ └───────────────────────┘ │            │ │  hauteur, zoom   │ │ ▌N° lot  26 15 04  ⚠ ① │
│ ② 2 champs à vérifier     │            │ │  au survol du    │ │ ▌ lu « 261S04 »        │
│ ▌N° de lot  [26 15 04] ⚠  │ ①          │ │  champ actif     │ │  Date    21/11/2026 ✓  │
│ ▌ lu : « 261S04 »          │            │ │                  │ │ Collecte               │
│ ▌ Masse triée [1 250] g ⚠ │            │ └──────────────────┘ │ ▌Masse triée 1 250 g ⚠ │
│ ▌ lu : « 1,25 » + kg coché│            │                      │ ▌ lu « 1,25 kg »=1 250 │
│ ▸ 9 champs sûrs (déplier) │ ③          │                      │ ▸ 7 champs sûrs        │
│ ┌ étiquette (se remplit) ┐│            │                      │ ┌ étiquette ─────────┐ │
│ │ ASI · 261504          ││            │                      │ │ ASI · 261504       │ │
│ └───────────────────────┘│            │                      │ └────────────────────┘ │
│ [Rejeter] [Valider et     │            │                      │ [Rejeter] [Valider et  │
│            ajouter]       │            │                      │  ajouter au stock]     │
└───────────────────────────┘            └──────────────────────┴────────────────────────┘
```

Hiérarchie : ① les champs à vérifier, dépliés, avec la transcription brute ; ② leur compteur ; ③ les champs sûrs, repliés mais accessibles. Toucher un champ cadre la photo sur la zone correspondante (gabarit CANVA1).

### Écran : Stock, fiche d'un lot

```
[téléphone]
┌───────────────────────────┐
│ [🔍 lot, espèce, site…  ] │ ①
│ ┌ étiquette kraft ──────┐ │ ② l'étiquette du lot en tête de fiche
│ │ ASI · 253604          │ │
│ │ Acacia simplex        │ │
│ │ Voh · 04/09/2025      │ │
│ └───────────────────────┘ │
│ Stock restant  1 128 g  ③ │ (ou « Stock inconnu ⓘ »)
│ ≈ 77 800 graines          │
│ Sorties (2) · Qualité ·   │
│ Fiche d'origine (photo)   │
│ [Enregistrer une sortie]  │
└───────────────────────────┘
```

## 6. Carte de navigation

```
Shell : en-tête (nom + compteur de lots + état de la base) ─ onglets (Réception, Sorties, Stock, Plus)
Réception ─┬─ file des fiches ─── Validation d'une fiche ─── (toast) Lot ajouté → Fiche du lot
           └─ Saisie manuelle (même formulaire, sans photo)
Sorties ───── Nouvelle sortie (lot, date, poids g, destination, remarque) ─ historique récent
Stock ─────── Recherche ─── Fiche du lot ─┬─ Enregistrer une sortie (préremplie)
                                          └─ Photo de la fiche d'origine
Plus ──────┬─ Télécharger le classeur Excel
           ├─ État de l'app (capacités, version de la base, 3 versions gardées)
           └─ Secours : restaurer depuis un Excel exporté (discret, confirmation en deux temps)
```

| Fonctionnalité | Emplacement | Écran |
|---|---|---|
| PLAT-01 état des capacités | En-tête (pastille), détail dans Plus | Plus › État de l'app |
| PLAT-02/03 base rangée et amorçage | Invisible ; statut dans l'en-tête | Shell |
| PLAT-05 restauration | Plus › Secours | Plus |
| RECEP-01 à 06 | Réception | File, Validation |
| RECEP-07 saisie manuelle | Réception (« Saisir à la main ») + bascule automatique | Validation sans photo |
| SORT-01/02 | Sorties, et depuis la fiche du lot | Nouvelle sortie |
| STOCK-01/02 | Stock | Recherche, Fiche du lot |
| EXPORT-01 | Plus (et rappel après chaque série d'ajouts) | Plus |

## 7. États non-nominaux

| Écran | Vide | Premier usage | Chargement | Erreur | Aucun résultat | Partiel |
|---|---|---|---|---|---|---|
| Shell | — | « Votre base est prête : 2 801 lots » (une fois) | « Ouverture de votre base… » (squelette) | Base introuvable ou empreinte fausse : « Reprise de la version précédente » ou « Réparer » | — | Une capacité absente : la pastille de l'en-tête la nomme, la fonction est désactivée avec sa raison |
| Réception | Bouton photo + étiquette fantôme | Idem + astuce « cadrez la fiche entière » | Squelette des champs par fiche | Lecture impossible ou quota atteint : « Claude ne peut plus lire pour l'instant. Saisir à la main ? » (aucun réessai automatique) | — | Fiche lue mais schéma invalide : bascule en saisie manuelle, photo conservée |
| Validation | — | Bulle unique : « Les champs en ocre sont à vérifier » | « Enregistrement… » (bouton occupé, aucun affichage optimiste) | Doublon, cellule refusée, lignes épuisées : message précis et action proposée | — | — |
| Sorties | « Aucune sortie enregistrée », bouton « Nouvelle sortie » | — | — | Stock insuffisant (bloquant) ≠ stock inconnu (avertissement : « masse d'origine connue, stock non suivi ») | Lot introuvable : « Aucun lot 26xxxx. Vérifier le numéro ? » | — |
| Stock | — (jamais vide) | — | Squelette de liste | — | « Aucun lot pour "agathis 2019" », avec un bouton « Effacer les filtres » | Photo d'origine manquante : « Pas de photo pour ce lot (saisi avant l'app) » |
| Plus › Export | — | — | « Préparation du fichier… » | Téléchargement refusé par le navigateur : réessayer | — | — |

## 8. Surface publique et intérieur applicatif

Il n'y a pas de surface publique : l'app est privée, avec une utilisatrice. Le guide d'installation (LIVR-03) est un document à part.

## 9. L'élément signature

- **Quoi :** **l'étiquette de lot**. Une carte kraft aux angles presque vifs, avec une encoche de perforation à gauche. Elle porte le code espèce et le numéro de lot en grande chasse fixe (`ASI · 26 15 04`), le nom latin en italique serif, puis le site, la date et la masse.
  - Pendant la validation, elle **se remplit au fil des corrections**.
  - À l'enregistrement, elle reçoit un **tampon** « AJOUTÉ » vert SIRAS, une seule animation de 400 ms, désactivée si `prefers-reduced-motion`.
- **Où :** un seul objet, réutilisé à trois endroits qui racontent la même histoire : fantôme dans la réception vide, en construction dans la validation, en tête de la fiche du lot.
- **Pourquoi elle vient du sujet :** c'est exactement l'objet que SIRAS colle sur ses sachets. La fiche CANVA1 contient déjà un bloc « Étiquettes pépinière / vente » avec `Lot __ __ __`. L'app montre la fiche devenir étiquette.

## 10. Fondation technique

- **Composants :** React et CSS maison, avec des variables CSS. Ni shadcn ni Tailwind.
  - Le socle ARTHEMIS ne prévoit pas Tailwind.
  - L'app compte 5 écrans et une dizaine de composants : bouton, champ, ligne de file, ligne de lot, étiquette, pastille d'état, toast, feuille.
  - Aucun CDN possible.
  - Une bibliothèque coûterait plus qu'elle ne rapporte.
- **Icônes :** `lucide-react`, importées une par une et embarquées dans le build, trait de 1,75 px.
- **Thème :** `system` par défaut (suit claude.ai et le téléphone), forçable dans Plus.
  - Le choix est mémorisé dans `localStorage`, une préférence propre à l'appareil.
  - L'attribut `data-theme` est posé avant le premier rendu par un script en tête, pour éviter le flash.
- **Modifications par rapport aux défauts :**
  - pas de bleu ;
  - pas de rayons de 12 px et plus ;
  - pas d'ombres en sombre ;
  - focus = anneau de 2 px en `--accent` avec un décalage de 2 px.

---

## 11. Passe B : auto-critique

**« Si on me donnait un brief similaire pour un autre SaaS, produirais-je à peu près ce plan ? »**

| Section | Générique ? | Ce que j'ai changé, et pourquoi |
|---|---|---|
| Tokens | ☐ oui ☑ non | v0.1 en latérite rejetée par Tanguy : l'app doit porter **l'identité SIRAS**. Les verts ne sont pas « génériques nature » : ce sont les valeurs exactes du logo (#12622F, #7AB51D) et le rouge du filet sert l'erreur. Le kraft de l'étiquette reste la seule surface chaude |
| Composition | ☐ oui ☑ non | Pas de tableau de bord d'accueil : l'écran d'accueil est la file de réception, puisque c'est le travail. Les champs sûrs sont repliés pour ne montrer que le douteux |
| Signature | ☐ oui ☑ non | L'étiquette vient de la fiche CANVA1 elle-même |
| Activation | ☐ oui ☑ non | Zéro étape avant l'écran utile grâce à l'amorçage ; l'étiquette fantôme montre le résultat avant même la première photo |

**Checklist `heuristiques-web.md` : points faibles restants, assumés :**
- **Fitts sur téléphone :** « Valider et ajouter » est en bas, à droite, pleine largeur sur mobile. « Rejeter » reste à côté : risque d'appui involontaire. Parade : le rejet demande une confirmation, la validation non (elle est réversible tant qu'aucun Excel n'a été exporté ? **Non, elle ne l'est pas** : l'écriture est immédiate). D'où un toast « Lot ajouté · Annuler » pendant 8 s qui vide la ligne si besoin. **Point à trancher en implémentation** : l'annulation demande une écriture inverse (vider les cellules), qui n'est pas prévue par les exigences. À défaut, une confirmation n'apparaît que si des champs ont été corrigés.
- **Charge cognitive :** jusqu'à 14 champs. Ils sont groupés comme sur la fiche (Identification, Collecte, Qualité), et repliés quand ils sont sûrs.
- **Fatigue d'alerte :** le lot et les masses sont plafonnés à « à vérifier » jusqu'au calibrage. Sur les premières fiches, au moins 3 champs seront toujours dépliés. C'est assumé et temporaire.
- **Le zoom photo** au toucher d'un champ dépend du gabarit : sur une photo de travers, le cadrage sera approximatif. Le geste de pincement reste toujours disponible.

**Principe de Chanel : ce que j'ai retiré avant de sortir :**
- une texture de papier en fond ;
- une illustration botanique dans l'état vide ;
- un graphique de stock sur l'accueil (c'est la phase 2) ;
- un second accent vert.

**Signes d'interface générique présents :**
- une barre d'onglets en bas : c'est le standard mobile et l'utilisatrice doit s'y retrouver sans apprendre ;
- des cartes à bordure : neutralisées par la sobriété, seule l'étiquette se distingue.

---

## 12. Maquette

- **Produite ?** ☑ oui, en **HTML statique** plutôt que Figma.
  - L'app est elle-même une page web, en tokens CSS.
  - La maquette HTML rend les vrais tokens, les vraies polices système et les deux thèmes, et elle se vérifie par capture dans le navigateur intégré.
  - Figma n'apporterait qu'une conversion de plus.
- **Fichier :** `docs/design/maquette.html`.
- **Écrans maquettés (v0.2, PC d'abord, 1280 px) :** Réception premier usage ; file de réception avec quota atteint ; validation d'une fiche ; Stock (table + fiche du lot, stock inconnu) ; lot ajouté en thème sombre ; validation sur téléphone en complément. Rendu vérifié par capture à 1400 px.
- **Écarts entre la maquette et ce plan :** aucun connu. Le plan fait foi.

---

## 13. Journal des choix rejetés

| Date | Ce qui a été tenté | Pourquoi rejeté | Par qui |
|---|---|---|---|
| 03/12/2026 | Palette verte « écologie » (accent #3A7D44) | Générique ; le vert est réservé au sens « ok » | Hermès (Passe B) |
| 03/12/2026 | Accent latérite #A8461F | Contraste de 4,35 sur kraft en clair (sous AA) ; assombri à #9C3F1B (4,93) | Script de contraste |
| 03/12/2026 | Accueil en tableau de bord (stock, graphiques) | Hors cycle (phase 2), et détourne du travail principal | Hermès |
| 03/12/2026 | Redressement de la photo par 4 coins | Reporté (conseil) : une tâche de plus pour l'utilisatrice | Conseil cycle 1 |
| 03/12/2026 | Maquette Figma | Remplacée par une maquette HTML à tokens réels | Hermès |
| 04/12/2026 | Palette latérite (accent #9C3F1B) | Ne porte pas l'identité SIRAS ; remplacée par les verts du logo | Tanguy |
| 04/12/2026 | Conception téléphone d'abord (panneau étroit) | L'utilisatrice travaille principalement sur PC ; PC d'abord, téléphone en complément | Tanguy |

---

## 14. Historique de validation

| Date | Version | Validé par | Portée |
|---|---|---|---|
| | 0.1 | — (corrigé) | Plan complet |
| 04/12/2026 | 0.2 | Tanguy | Plan complet + maquette |
