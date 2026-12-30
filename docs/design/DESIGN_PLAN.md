# Plan de design : SIRAS Seed

> Contrat de design. Validé le : 04/12/2026 par Tanguy · Mode : CRÉATION · Version : 0.2 (charte verte SIRAS, PC d'abord : retours de Tanguy du 04/12/2026)
> Cycle 2 : delta v0.3 en mode ÉVOLUTION, section 15, **validé le 14/12/2026 par Tanguy** (graphiques gardés pour le cycle de visualisation). Les sections 1 à 14 restent le contrat ; la section 15 les complète sans les contredire.
> Cycle 3 : delta v0.4 en mode ÉVOLUTION, section 16, **validé par Tanguy le 30/12/2026**.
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
| 14/12/2026 | 0.3 | Tanguy | Delta cycle 2 (section 15) + maquette `maquette-cycle2.html` ; graphiques reportés au cycle de visualisation |
| 30/12/2026 | 0.4 | Tanguy | Delta cycle 3 (section 16) + maquette `maquette-cycle3.html` |

---

## 15. Delta cycle 2 : la vie du lot (v0.3, mode ÉVOLUTION)

> Portée : phases 6 et 7 du milestone v1.1 (APP-02 à APP-08, MVT-01, MVT-03, GERM-02, UX-01 à UX-03). Règle directrice :
> **cohérence avant nouveauté**. Aucun nouveau token de couleur, aucune nouvelle police, aucun nouvel élément signature.

### 15.1 Ancrage : ce qui change dans le métier

Au cycle 1, un lot était une ligne avec un stock. Au cycle 2, un lot **a une vie** : il arrive brut, il est **trié**, il
**sort** par des mouvements de types différents, on le **teste**, et un jour il est **épuisé ou clôturé**. Le format v2 du
classeur porte cette vie (masse brute et masse triée, statut, mouvements typés, historique des tests). L'app doit la
montrer d'un coup d'œil et en offrir les gestes au bon endroit.

Le job de l'écran principal ne change pas : la Réception reste l'écran d'arrivée. Le nouveau centre de gravité est la
**fiche du lot**, qui devient le lieu des gestes de vie (trier, sortir, tester, clôturer).

### 15.2 Le statut : un mot, une icône, une couleur existante

Sept statuts, avec les mots exacts du classeur v2 (l'utilisatrice les lira aussi dans Excel) :

| Statut | Origine | Couleur (token existant) | Icône (Lucide) | Cohérence avec Excel |
|---|---|---|---|---|
| Disponible | calculé | `--ok` | `circle-check` | fond vert dans Excel |
| À trier | calculé | `--a-verifier` | `filter` | fond jaune dans Excel |
| Masse inconnue | calculé | `--erreur` | `circle-help` | fond rose dans Excel |
| Épuisé | calculé | `--texte-doux` | `circle-minus` | fond gris |
| Épuisé (historique), Éliminé, Fusionné, Introuvable | clôture saisie | `--texte-doux` | `archive` | fond gris |

- **Pastille de statut** (composant nouveau, le seul) : texte 13 px graisse 600 dans la couleur du token, icône 14 px,
  bordure 1 px `currentColor`, rayon 999 px, fond transparent. Contraste AA déjà vérifié pour ces tokens sur `--carte`
  et `--surface` dans les deux thèmes. Jamais la couleur seule : le mot est toujours écrit.
- **Tampon de statut sur l'étiquette** : la mécanique du tampon « AJOUTÉ » (section 9) est réutilisée, **statique**, pour
  les états qui demandent l'attention ou qui ferment le lot : `À TRIER`, `MASSE INCONNUE`, `ÉPUISÉ`, `ÉLIMINÉ`,
  `FUSIONNÉ`, `INTROUVABLE`. **Pas de tampon pour Disponible** : c'est l'état normal, il ne mérite pas d'encre.
  L'étiquette reste l'unique élément signature ; elle gagne seulement ce que porte un vrai sachet : un tampon.

### 15.3 Parcours : la première ouverture en format 2

| Étape | Ce que voit l'utilisatrice | Ce qu'on lui demande |
|---|---|---|
| 0 | Statut de la base : « Votre base est au format 2 : 2 801 lots » (une fois) | Rien |
| 1 | Sous le statut, deux liens d'action : « 22 lots à trier » et « 439 lots à masse inconnue » | Rien, ou cliquer pour filtrer le Stock |
| 2 | Le Stock filtré sur « À trier » ; la fiche du premier lot montre « Enregistrer le tri » en action principale | Saisir la masse triée |

- **Le « aha » du cycle 2 :** taper une masse triée et voir le tampon `À TRIER` quitter l'étiquette, le statut passer à
  « Disponible » et le stock apparaître, en un seul geste.

### 15.4 Écrans touchés et emplacement de chaque nouveauté

| Nouveauté | Exigence | Emplacement | Écran |
|---|---|---|---|
| Statut visible | APP-07 | Pastille en fin de ligne dans la liste du Stock ; tampon sur l'étiquette de la fiche | Stock |
| Filtre par statut | APP-07 | Puce « Statut : tous ▾ » à côté de la recherche (remplace la puce « Stock : disponible » de la maquette v0.2) | Stock |
| Masses brute et triée | APP-08 | Bloc Stock de la fiche : restant trié en grand, masse brute et masse triée en ligne secondaire | Fiche du lot |
| Mouvements typés | APP-08, MVT-01 | Bloc « Mouvements » (remplace « Sorties ») : type, date, masse signée, « brut » si porte sur brut | Fiche du lot |
| Historique des tests | APP-08, GERM-02 | Bloc « Tests » (remplace « Qualité ») : dernier test en tête, puis l'historique | Fiche du lot |
| Enregistrer le tri | APP-03 | Action principale de la fiche quand le statut est « À trier » ou « Masse inconnue » | Fiche du lot, panneau de geste |
| Clôturer, annuler une clôture | APP-04 | Menu « Autres actions » de la fiche ; « Annuler la clôture » remplace le menu sur un lot clôturé | Fiche du lot, panneau de geste |
| Saisir un test | APP-05 | Menu « Autres actions » de la fiche, et bouton « Saisir un test » dans le bloc Tests | Fiche du lot, panneau de geste |
| Mouvement typé | APP-06, MVT-01, MVT-03 | Écran Sorties : le formulaire devient « Nouveau mouvement » avec un champ Type en premier | Sorties |
| Sortie de brut | APP-06 | Case « Sortie de brut (exception) » qui n'apparaît que si le lot choisi est « À trier » | Sorties |
| Fusion | APP-04, MVT-01 | Clôture « Fusionné » avec le lot de destination : l'app écrit elle-même les deux mouvements (sortie et entrée) | Fiche du lot |
| Réception enrichie | APP-02 | Validation : groupe Collecte avec Commune et Site séparés, Nombre de sacs, Lieu de stockage ; nouveau groupe Masses | Validation |

- **Nom dans le rail :** « Sorties » reste « Sorties » (le mot de l'utilisatrice ; presque tous ses mouvements sont des
  sorties). Le formulaire s'intitule « Nouveau mouvement », l'historique « Derniers mouvements ».
- **Pas de nouvel écran.** Tout tient dans les quatre écrans existants (Réception, Validation, Sorties, Stock).

### 15.5 Le panneau de geste (fiche du lot)

Les gestes de vie (tri, test, clôture) ne naviguent pas ailleurs : ils s'ouvrent **dans la fiche du lot**, à la place du
bloc d'actions, sous l'étiquette, un seul à la fois. Titre du geste, deux à quatre champs, « Annuler » et le bouton
d'action qui dit ce qu'il fait. C'est la « feuille » de la section 3 (élévation 2), appliquée au panneau du Stock.

Action principale de la fiche selon le statut (une seule, bouton `primaire`) :

| Statut | Action principale | Menu « Autres actions » |
|---|---|---|
| À trier | Enregistrer le tri | Saisir un test · Sortie de brut… · Clôturer le lot… |
| Masse inconnue | Enregistrer la masse triée | Saisir un test · Clôturer le lot… |
| Disponible | Enregistrer une sortie (ouvre Sorties prérempli, comme au cycle 1) | Saisir un test · Corriger la masse (ajustement) · Clôturer le lot… |
| Épuisé | aucune (texte « Lot épuisé le … ») | Saisir un test · Corriger la masse (ajustement) · Clôturer le lot… |
| Clôturé | aucune | Annuler la clôture… |

Champs de chaque geste :

- **Enregistrer le tri :** Masse triée (g), obligatoire, et Date de tri (aujourd'hui par défaut). L'étiquette montre en
  direct le tampon qui va tomber. Après écriture : le tampon disparaît (animation de 400 ms au plus, aucune si
  `prefers-reduced-motion`), la pastille passe à « Disponible ».
- **Saisir un test :** Type (Comptage ou Germination), Date, puis Graines par gramme (comptage) ou Taux de germination en %
  (germination).
- **Clôturer le lot :** Clôture (Éliminé, Fusionné, Introuvable), puis Motif (liste, pour Éliminé) ou Fusionné dans (champ
  Lot, même composant que dans Sorties, pour Fusionné). Si le lot a encore du stock, une ligne le dit : « 342 g restants
  partiront avec la clôture » (élimination) ou « 342 g seront ajoutés au lot ABC-26 15 04 » (fusion).
- **Annuler la clôture :** confirmation en deux temps (même motif que le Secours du cycle 1) ; la colonne « Clôture
  annulée » reçoit la date, rien n'est effacé.
- **Corriger la masse :** c'est un mouvement « Ajustement d'inventaire » prérempli (sens en plus ou en moins, motif
  obligatoire). Le texte d'aide dit pourquoi : « La masse triée enregistrée ne se modifie pas ; un ajustement garde la trace
  de la correction. »

### 15.6 Wireframes

```
Stock, fiche d'un lot À trier, geste « Enregistrer le tri » ouvert   [bureau ≥ 1100]
┌────┬────────────────────────────────────────────┬──────────────────────────────┐
│rail│ Stock                            2 801 lots│ ┌ étiquette kraft ───────────┐│ ①
│    │ [🔍 recherche…  ] [Statut : À trier ▾] ③   │ │ EXA · 26 49 02   ┌───────┐ ││
│    │ ┌────────────────────────────────────────┐ │ │ Exemplum montanum│À TRIER│ ││
│    │ │EXA-26 49 02  Exemplum…  Site A  ◐ À trier│ │ │ Commune Nord · Site A    ││
│    │ │EXB-26 48 01  Genus alt… Site B  ◐ À trier│ │ └───────────────────────────┘│
│    │ └────────────────────────────────────────┘ │ Masse brute   4 200 g         │
│    │                                             │ Masse triée   —  ② À trier    │
│    │                                             │ ┌ Enregistrer le tri ───────┐ │ ②
│    │                                             │ │ Masse triée (g) [ 1 850 ] │ │
│    │                                             │ │ Date de tri  [14/12/2026] │ │
│    │                                             │ │   [Annuler] [Enregistrer  │ │
│    │                                             │ │              le tri]      │ │
│    │                                             │ └───────────────────────────┘ │
│    │                                             │ Tests (0) · Mouvements (0)    │
└────┴────────────────────────────────────────────┴──────────────────────────────┘
```

Hiérarchie : ① l'étiquette et son tampon (ce que le lot est) ; ② le geste attendu ; ③ le filtre qui a mené ici.

```
Fiche d'un lot Disponible (panneau du Stock)                 [téléphone : même ordre, une colonne]
┌ étiquette kraft (sans tampon) ┐
│ EXA · 25 36 04  Exemplum …     │
└────────────────────────────────┘
Stock restant (trié)   1 128 g      ← gros chiffre, mono
Masse brute 3 900 g · masse triée 1 470 g · ≈ 77 800 graines
[Enregistrer une sortie]  [Autres actions ▾]
Mouvements (3)
  ↗ Sortie chantier   12/11/2026   − 250 g   Chantier X
  ⇄ Ajustement         15/10/2026   −  92 g   reprise historique
  ↗ Semis pépinière    03/03/2026   −   0,5 g
Tests (2)                                   [Saisir un test]
  Germination  10/04/2026  72 %   ← dernier, en tête
  Comptage     13/03/2026  69 graines/g
Contrôles · Fiche d'origine
```

```
Sorties : Nouveau mouvement                                  [bureau, largeur max 1200]
┌ Nouveau mouvement ───────────────────────────────────────────┐
│ Lot [EXA-26 49 02 ▾]  ◐ À trier · masse brute 4 200 g        │ ①
│ Type [Sortie chantier ▾]                                      │ ②
│ ☐ Sortie de brut (exception) : ce lot n'est pas encore trié   │ ③ (n'apparaît que pour un lot À trier)
│ Date [14/12/2026]   Masse (g) [ 500 ]   Destination [ … ▾ ]   │
│ Remarque [                                   ]                │
│                                  [Enregistrer le mouvement]   │
└───────────────────────────────────────────────────────────────┘
```

Règles du formulaire :
- **Type** en premier (Sortie chantier par défaut) ; il commande les autres champs : Destination pour Sortie chantier,
  Semis pépinière et Vente ; Sens (en moins ou en plus) et Motif pour Ajustement d'inventaire ; Motif pour Élimination.
  Fusion n'est pas proposée ici : elle naît de la clôture « Fusionné » dans la fiche du lot.
- **Lot choisi** : sa pastille de statut et son restant s'affichent sous le champ (DR1-M2 du backlog 999.1 est ainsi traité).
- **Refus** (pas de bouton désactivé muet) : un lot Épuisé ou clôturé affiche « Ce lot est clôturé (Éliminé) : aucune
  sortie possible » ; un lot À trier sans la case cochée affiche « Ce lot n'est pas encore trié : enregistrez le tri, ou
  cochez Sortie de brut ».

```
Validation d'une fiche : groupes après le cycle 2                    [bureau ≥ 900, colonne des champs]
Identification   Espèce · N° de lot · Date de réception             (inchangé)
Collecte         Commune [ ▾ ]  Site [ ▾ ]  Collecteur  Client         (Commune et Site séparés)
                 Nombre de sacs [ 2 ]  Lieu de stockage [ ▾ ]          (nouveaux)
Masses           Masse brute (g) [ 4 200 ]                             (nouveau groupe)
                 Masse triée (g) [       ]  « Laissez vide si le lot n'est pas encore trié : il sera À trier. »
Qualité          Comptage, germination : « deviendront le premier test du lot »
Étiquette        se remplit ; tampon À TRIER visible tant que la masse triée est vide
```

### 15.7 États non-nominaux (nouveautés)

| Élément | Vide | Chargement | Erreur | Aucun résultat | Partiel |
|---|---|---|---|---|---|
| Filtre de statut du Stock | — | squelette de liste | — | « Aucun lot À trier » avec « Effacer le filtre » | — |
| Bloc Mouvements | « Aucun mouvement » | — | — | — | Mouvement sans lot rattaché (sortie ambiguë de l'historique) : « Mouvement historique non rattaché » avec l'icône ⚠ |
| Bloc Tests | « Aucun test » + « Saisir un test » | — | — | — | — |
| Panneau de geste | — | bouton occupé « Enregistrement… », aucun affichage optimiste | Cellule déjà remplie : « Ce lot a déjà une masse triée : corrigez-la par un ajustement » ; lot de fusion introuvable : « Aucun lot ABC-26 15 04 » ; base en lecture seule : le geste est désactivé avec sa raison | — | — |
| Formulaire de mouvement | — | idem | Refus par statut (voir 15.6) ; masse supérieure au restant : bloquant, avec le restant affiché | Lot introuvable (comme au cycle 1) | — |
| Première ouverture en format 2 | — | — | Base encore au format 1 : « Cette base est à l'ancien format : demandez à Tanguy la base format 2 » (aucune écriture possible) | — | — |

### 15.8 Points de rupture

- **≥ 1100 px :** le panneau de la fiche passe de 380 à **440 px** (blocs Mouvements et Tests) ; la liste garde le reste.
  La liste garde quatre colonnes : Lot, Espèce (avec le site en dessous, en `--texte-doux`), Stock restant et Statut. La date
  de réception passe dans la fiche, et le numéro de lot ne se coupe jamais. Constat de la maquette à 1 280 px : avec cinq
  colonnes, le numéro de lot et le site passaient sur deux lignes.
- **640 à 1100 px :** la fiche passe sous la liste (règle du cycle 1), le panneau de geste prend toute la largeur.
- **< 640 px :** une colonne ; dans la liste du Stock, la pastille de statut remplace la colonne site ; dans les blocs
  Mouvements et Tests, chaque ligne passe sur deux niveaux (type et masse, puis date et destination).

### 15.9 Vocabulaire (mêmes mots partout)

Enregistrer le tri · Enregistrer la masse triée · Saisir un test · Clôturer le lot · Annuler la clôture · Corriger la masse ·
Enregistrer une sortie · Enregistrer le mouvement · Sortie de brut · Nouveau mouvement · Derniers mouvements · Autres actions.
Les statuts, types de mouvement, clôtures et motifs reprennent **exactement** les libellés des listes du classeur v2.

Ajoutés à la phase 10 : Choisir une clôture · Choisir un motif · Voir moins. Fiche du lot, bloc « Renseignements » : Client ·
Second client · Collecteur · Nombre de sacs · Lieu de stockage · Date de tri · Ancien numéro · Clôture · Motif · Date de clôture ·
Fusionné dans · Clôture annulée le · Remarques. Nom accessible du lien de fusion : « Ouvrir le lot … ». Avertissement : « Un autre
test du même type porte cette date : à date égale, les calculs gardent le premier saisi. »

### 15.10 Passe B : auto-critique du delta

**« Si on me donnait un brief similaire pour un autre outil de stock, produirais-je à peu près ce delta ? »**

| Section | Générique ? | Ce que j'ai changé, et pourquoi |
|---|---|---|
| Statuts | ☐ oui ☑ non | Première idée : sept couleurs nouvelles calquées sur Excel. Rejetée : trois tokens existants suffisent (ok, à vérifier, erreur) plus le doux, et le mot fait le reste. Le tampon sur l'étiquette vient du sachet réel, pas d'une bibliothèque de badges |
| Gestes | ☐ oui ☑ non | Première idée : une page « Actions » ou des modales. Rejetée : la fiche du lot est déjà là où l'utilisatrice regarde le lot ; le geste s'y ouvre, l'étiquette réagit en direct |
| Formulaire de mouvement | ☑ en partie | Un champ Type qui commande les autres est un motif classique. Assumé : c'est le motif le plus clair pour sept types dont trois seulement sont fréquents. Ce qui le rend propre au sujet : le refus parlant par statut et la case de sortie de brut qui n'apparaît que lorsqu'elle a un sens |

**Checklist `heuristiques-web.md` : points faibles restants, assumés :**
- **Densité de la fiche :** jusqu'à sept blocs (étiquette, stock, actions, mouvements, tests, contrôles, fiche d'origine).
  Parade : Mouvements et Tests montrent les trois dernières lignes puis « Voir tout (n) » ; Contrôles et Fiche d'origine
  restent repliés quand ils n'ont rien à signaler.
- **Couleur « erreur » pour Masse inconnue :** 439 lots en rouge peuvent fatiguer. Assumé pour la cohérence avec Excel et
  parce que ce sont de vraies données manquantes ; la pastille reste petite et le mot est neutre.
- **Fusion :** un geste qui écrit deux mouvements et une clôture d'un coup. Parade : un récapitulatif avant le bouton (« 342 g
  seront ajoutés au lot … ») et un seul bouton qui dit les deux.
- **Clavier :** le menu « Autres actions » est un vrai menu (flèches, Échap) ; le panneau de geste prend le focus sur son
  premier champ et le rend au bouton d'origine à la fermeture.

**Principe de Chanel : ce que j'ai retiré avant de sortir :**
- une barre de progression « vie du lot » (reçu → trié → sorti) sur l'étiquette : joli, mais redit le statut ;
- un graphique des tests de germination dans le temps (relève de la visualisation, re-briefée plus tard) ;
- une couleur propre à chaque type de mouvement : une icône suffit.

### 15.11 Maquette

- **Fichier :** `docs/design/maquette-cycle2.html`, mêmes tokens que la maquette v0.2, données fictives.
- **Écrans :**
  1. Stock filtré « À trier » et fiche avec le geste « Enregistrer le tri » ouvert (PC, clair) ;
  2. fiche d'un lot Disponible avec mouvements typés, tests et le menu « Autres actions » (PC, sombre) ;
  3. Sorties, « Nouveau mouvement » sur un lot À trier, avec la case de sortie de brut et le refus parlant (PC, clair) ;
  4. validation d'une fiche, groupes Collecte et Masses (PC, clair, colonne des champs seule).

### 15.12 Journal des choix rejetés (cycle 2)

| Date | Ce qui a été tenté | Pourquoi rejeté | Par qui |
|---|---|---|---|
| 14/12/2026 | Sept couleurs de statut copiées d'Excel | Nouveaux tokens inutiles ; trois tokens sémantiques et le mot suffisent | Hermès (Passe B) |
| 14/12/2026 | Tampon « DISPONIBLE » sur l'étiquette | L'état normal n'a pas besoin d'encre ; le tampon garde sa force pour ce qui demande l'attention | Hermès |
| 14/12/2026 | Modales pour le tri, le test et la clôture | Coupent le lot de son contexte ; panneau de geste dans la fiche | Hermès |
| 14/12/2026 | Renommer « Sorties » en « Mouvements » dans le rail | Le mot de l'utilisatrice est « sorties » ; seul le formulaire parle de mouvement | Hermès |
| 14/12/2026 | Fusion proposée dans le formulaire de mouvement | Une fusion est une clôture, pas une sortie : elle naît de la fiche du lot | Hermès |

---

## 16. Delta cycle 3 : voir le stock (v0.4, mode ÉVOLUTION)

> Portée : phases 8 à 10 du milestone v1.2 (TDB-01 à 04, ALR-01 à 03, ESP-01 à 03, FIN-01 à 03, UX-01 à 03).
> Architecture : `.arthemis/reports/llm-council-3.md`. Aucun nouveau token, aucune nouvelle police, aucune dépendance,
> aucun nouvel élément signature.

### 16.1 Ancrage : ce qui change dans le métier

Jusqu'ici l'app répond à « où en est **ce lot** ? ». Ce cycle répond à « où en est **mon stock** ? », en quatre questions :
qu'est-ce que j'ai, qu'est-ce qui va manquer, qu'est-ce qui vieillit, qu'est-ce que je ne sais pas encore.

- **Job de l'écran :** décider du prochain geste (récolter, tester, trier, sortir). Tout ce qui s'y lit s'ouvre.
- **La Réception reste l'écran d'arrivée.** La section 1 tient toujours : le travail principal est la fiche papier.

### 16.2 Le motif : un sachet par lot

Le stock d'une espèce se dessine en **petits sachets, un par lot**, rangés par dizaines comme sur une étagère :

| Dessin | Sens | Pourquoi |
|---|---|---|
| Sachet plein | Disponible | trié, utilisable |
| Sachet à moitié plein | À trier | là, mais pas encore compté dans les grammes |
| Sachet vide (contour) | Masse inconnue | on sait qu'il existe, pas ce qu'il contient |

- **Une seule teinte, `--ok`.** L'état passe par la forme. Mesuré : l'ocre « À trier » et le rouge « Masse inconnue » ne
  sont séparés que de 2,2 en vision deutéranope (8 requis) ; côte à côte dans une barre, ils seraient confondus.
- **Un nombre de lots, jamais des grammes.** Les graines n'ont pas la même taille ; les grammes s'écrivent en chiffres.
- **Mesures :** sachet de 6 × 10 px, rayon 1 px, contour de 1,2 px, écart de 2 px, 4 px de plus toutes les dizaines,
  30 par ligne au plus, puis à la ligne. Les espèces vont de 1 à 157 lots, avec 2 en médiane : le motif tient partout sans tronquer.
- **Ordre fixe :** disponibles, à trier, masse inconnue. Lots épuisés et clôturés absents.
- Ce n'est pas une seconde signature : le sachet est l'objet qui porte l'étiquette (section 9), et le kraft reste réservé à l'étiquette.

### 16.3 Parcours : le premier jour

À la livraison, aucune espèce n'a de seuil ni de durée. Deux questions sur quatre n'ont donc pas de réponse, et l'écran le dit.

| Étape | Ce que voit l'utilisatrice | Ce qu'on lui demande |
|---|---|---|
| 0 | Le stock par espèce, l'âge des lots et ce qui reste à compter ou tester : tout de suite utiles | Rien |
| 1 | « Pas encore d'alerte possible », la raison, et un bouton : « Renseigner *espèce qui a le plus de lots* » | Ouvrir la fiche |
| 2 | La fiche espèce, modification ouverte, le curseur dans « Seuil minimal » | Saisir ce qu'elle sait, laisser le reste vide |
| 3 | « Attributs enregistrés » et « Espèce suivante à renseigner » | Continuer ou s'arrêter |

- **Le « aha » du cycle 3 :** saisir un seuil et voir l'espèce passer aussitôt dans « Sous le seuil ».

### 16.4 Emplacement de chaque nouveauté

| Nouveauté | Exigence | Emplacement |
|---|---|---|
| Tableau de bord | TDB-01 | Rail, après Stock (icône `chart-column`) ; cinquième onglet « Tableau » sur téléphone ; adresse `#tableau` |
| Stock par espèce | TDB-02 | Grande carte de gauche |
| Sous le seuil | ALR-01 | Carte de droite, première |
| Ce qui vieillit | TDB-03 | Carte de droite, deuxième |
| À compléter | ALR-02, ALR-03 | Carte de droite, troisième, ton neutre |
| Alertes | ALR-01, TDB-03 | Bandeau en tête : deux nombres, chacun mène à sa carte |
| Fiche espèce | ESP-01 | Page à part, adresse `#espece/l<ligne>`, « Tableau de bord » reste actif dans le rail |
| Modifier les attributs | ESP-02, ESP-03 | Panneau de geste (15.5) à la place de la liste des attributs |
| Filtres venus d'un visuel | TDB-01 | Stock : puces effaçables sous la recherche |
| Lien vers l'espèce | ESP-01 | Fiche du lot, sous l'étiquette : « Voir l'espèce » |
| Champs enregistrés | FIN-01 | Fiche du lot : bloc « Renseignements » après Tests, champs remplis seulement |

### 16.5 Tableau de bord

```
[bureau 1280]
┌────┬───────────────────────────────────────────────────────────────┐
│rail│ ▌Alertes  ⚠ 3 espèces sous leur seuil  ⚠ 2 lots à la durée…  │ ①
│    │ ┌ Stock par espèce ──────────────────┐ ┌ Sous le seuil ─────┐ │
│    │ │ [Trouver une espèce…]              │ │ Folium  118/500 g  │ │ ③
│    │ │ ▮ Disponible ◧ À trier ▯ Inconnue  │ │ ▓▓▓░░░░░░░░░░░░░   │ │
│    │ │ Exemplum   ▮▮▮▮▮▮▮▮▮▮ ▮▮▮▯  18 420 g│ │                    │ │
│    │ │ 14 lots · ≈ 212 000 plants…        │ ├ Ce qui vieillit ───┤ │
│    │ │ Genus      ▮▮▮◧▯             6 150 g│ │ ▁▁▂▃▅▇▅  par année │ │
│    │ │ [Afficher plus]                    │ ├ À compléter ───────┤ │
│    │ │ 60 espèces sans lot disponible     │ │ 382 jamais comptés │ │
│    │ │ 25 lots hors liste                 │ │ 467 jamais testés  │ │
└────┴─┴────────────────────────────────────┴─┴────────────────────┴─┘
                    ②
```

Hiérarchie : ① le bandeau, seul élément à porter `--a-verifier` en liseré ; ② la planche de sachets ; ③ les trois cartes.

- **Bandeau.** Avec des seuils ou des durées : les nombres, ou « Aucune alerte » si tout va bien. Sans aucun des deux :
  l'invitation de 16.3, en liseré neutre. S'il ne manque que l'un des deux, l'alerte absente dit pourquoi.
- **Stock par espèce.** Tri par nombre de lots décroissant, dix lignes puis « Afficher plus ».
  - Le **nom** ouvre la fiche espèce ; la **planche** ouvre le Stock filtré sur l'espèce, lots encore en stock. Deux cibles de 44 px, jamais superposées.
  - Grammes triés à droite ; « + 2 100 g brut » dessous, jamais additionné.
  - Sous la ligne : « 23 lots · ≈ 9 700 plants, estimation haute, calculée sur 21 lots sur 21, test le plus ancien : mars 2023 »
    (l'ancienneté vient du conseil d'approche, ajoutée le 30/12 à la planification de la phase 8), ou « Plants non calculables :
    aucun lot à la fois compté et testé ».
  - « Trouver une espèce » cherche dans les 591 espèces, même sans lot.
  - En pied : les espèces sans lot disponible, repliées, et les lots dont l'espèce n'est pas dans la liste (sans fiche).
- **Sous le seuil.** Barre pleine = seuil atteint. Les espèces dessous, de la plus loin du seuil à la plus proche, y compris
  à 0 g ; la ligne ouvre la fiche espèce. « Seuil à vérifier après le tri » si l'espèce a des lots à trier ou de masse inconnue.
- **Ce qui vieillit.** Toujours l'histogramme par année de réception ; une colonne ouvre le Stock sur cette année. Quand des
  durées existent, au-dessus : les lots du plus dépassé au moins dépassé, « 38 / 36 mois », dix lignes puis « Afficher plus ».
- **À compléter.** Comptés, testés et fiches espèce renseignées, en barres « 317 sur 699 ». Dessous, les liens vers le Stock :
  jamais comptés, jamais testés, testés il y a plus de 12 mois, test sans date. **Pas d'icône d'alerte** : presque tous les lots y sont.

### 16.6 Fiche espèce

- **Tête :** nom en italique serif, code en chasse fixe. Pas d'étiquette kraft : elle appartient au lot.
- **Colonne gauche (440 px) :** les sept attributs, seuil et durée d'abord car ils débloquent les alertes, puis famille, port,
  endémisme, milieu, type de graine. Bouton « Modifier les attributs ».
- **Colonne droite :** stock (grand chiffre, planche, plants, barre du seuil), puis dix lots et « Voir les n lots dans le Stock ».
- **Modification, un seul enregistrement pour toute la fiche :**
  - un champ changé affiche « Avant : 500 g » ;
  - un champ déjà rempli a un bouton **« Vider »** ; ensuite « Sera vidé. Avant : 24 mois » et le bouton devient « Rétablir » ;
  - effacer le texte à la main ne vide pas : « Pour effacer cette valeur, utilisez Vider » ;
  - les champs texte proposent les valeurs déjà saisies ailleurs, pour éviter deux orthographes ;
  - un récapitulatif liste chaque changement, avant et après, au-dessus de « Enregistrer les attributs » ;
  - sans changement, le bouton répond « Aucun changement à enregistrer » et n'écrit rien.
- **Focus :** premier champ à l'ouverture, message de succès après l'enregistrement, bouton d'origine à l'annulation.

### 16.7 Stock filtré

- Puces « Espèce : *Silva specimen* ✕ », « Jamais testés ✕ », à côté du choix de statut ; « Effacer les filtres » dès deux filtres.
- **« Encore en stock »** est une puce à part entière : la planche et la fiche espèce l'ajoutent à l'espèce, sinon le Stock
  montrerait aussi les lots épuisés et clôturés, et le nombre ne serait plus celui du visuel.
- Le compte dit « 2 lots sur 2 801 ». C'est le même nombre que sur le visuel cliqué.
- Arriver par un visuel efface la recherche tapée avant. Le bouton Précédent du navigateur ramène au tableau de bord.

### 16.8 États non-nominaux

| Élément | Vide ou premier usage | Chargement | Erreur | Aucun résultat | Partiel |
|---|---|---|---|---|---|
| Tableau de bord | Invitation de 16.3 | Squelette des quatre cartes | Même message et « Réessayer » que le Stock ; base au format 1 : message de 15.7 | — | Une carte en échec n'emporte pas les autres |
| Stock par espèce | « Aucun lot en stock » | — | — | « Aucune espèce pour "agathis" » + « Effacer la recherche » | Masse inconnue : sachet vide, « — » à la place des grammes si rien n'est connu |
| Sous le seuil | « Aucune espèce n'a encore de seuil minimal » | — | — | « Toutes les espèces suivies sont au-dessus de leur seuil » | « Seuil à vérifier après le tri » |
| Ce qui vieillit | Histogramme et invitation à renseigner les durées | — | — | « Aucun lot n'a dépassé sa durée » | Colonne « sans date » |
| À compléter | — | — | — | « Tous les lots sont comptés et testés » | « Test sans date » |
| Fiche espèce | Attribut « non renseigné » en `--texte-doux`, jamais 0 ni un blanc | Squelette | Espèce disparue après relecture : « Relisez la base » | « Aucun lot de cette espèce » | « Valeur illisible dans le classeur : … », corrigeable |
| Enregistrement | — | « Enregistrement… », rien d'optimiste | Valeur changée ailleurs : « Cette valeur a changé depuis l'ouverture : vérifiez-la, puis enregistrez de nouveau » ; lecture seule : bouton désactivé avec sa raison | — | — |

### 16.9 Points de rupture et accessibilité

- **≥ 1100 px :** carte du stock et colonne de 372 px. **< 1100 px :** une colonne, dans l'ordre bandeau, stock, seuil, âge, à
  compléter. **< 640 px :** la planche passe sous le nom ; cinq onglets de 75 px.
- **Planche :** un bouton nommé « Voir les 23 lots de Silva specimen : 21 disponibles, 2 à trier ». Le SVG est décoratif.
- **Histogramme :** chaque colonne est un bouton de toute la hauteur, nommé « 2023 : 125 lots », avec son nombre écrit
  au-dessus. Largeur d'environ 28 px : sous les 44 px visés, au-dessus des 24 px du minimum AA. Assumé.
- Aucune information au survol seul. Aucune animation.

### 16.10 Finitions tranchées (FIN-02, mineurs DR2)

| Sujet | Décision |
|---|---|
| Afficher davantage (M15) | « Afficher plus » partout ; « Voir tout (n) » et « Voir moins » pour les replis de la fiche du lot |
| Confirmations (M2, M16) | « Confirmer l'annulation » et « Revenir » partout |
| Test (M3, M17) | « Saisir un test » ouvre, « Enregistrer le test » enregistre ; le bouton du bloc Tests se cache quand le panneau est ouvert |
| Listes (M18) | « Choisir une clôture », « Choisir un motif » |
| Fiche du lot (M1, M4, M5, M6) | « Masse triée » avec majuscule ; pas de graines sur un lot épuisé ; le geste s'ouvre juste sous l'étiquette, dont la masse suit la saisie |
| Nombres (M7) | Séparateur de milliers partout |
| Entrée (M8) | Valide les panneaux de geste et la fiche espèce ; jamais la validation d'une fiche papier |
| Focus, doublons (M9, M10) | Après « Compris », le focus va au titre de l'écran ; un seul « Voir la fiche du lot » |
| Base au format 1 (M13, M14) | Le message n'apparaît qu'une fois ; l'en-tête dit « Base à l'ancien format » |
| Hors design (M11, M12) | M11 est une donnée, pas un affichage. M12 est une règle métier : à trancher à la planification de la phase 10 |

### 16.11 Vocabulaire (complète 15.9)

Tableau de bord · Stock par espèce · Sous le seuil · Ce qui vieillit · À compléter · Alertes · Fiche espèce · Voir l'espèce ·
Modifier les attributs · Enregistrer les attributs · Vider · Rétablir · Espèce suivante à renseigner · non renseigné ·
masse inconnue · Encore en stock · estimation haute · Afficher plus · Voir tout (n) · Confirmer l'annulation · Revenir · Enregistrer le test ·
Clôturer et fusionner.

Ajoutés à la phase 10 : « Renseigner » (bandeau des alertes, suivi du nom de l'espèce) · Base à l'ancien format (pastille
d'en-tête) · Aide : « Voir l'état du stock » et « Renseigner une espèce ».

### 16.12 Passe B : auto-critique du delta

| Section | Générique ? | Ce que j'ai changé, et pourquoi |
|---|---|---|
| Composition | ☑ en partie | Première idée : une rangée de quatre gros chiffres, puis des graphiques. Rejetée : c'est le tableau de bord de n'importe quel SaaS, et « 699 lots » n'appelle aucun geste. Reste une grille de cartes : assumé, une carte par question |
| Stock par espèce | ☐ oui ☑ non | Première idée : barres empilées en trois couleurs. Rejetée par la mesure de contraste. Un sachet par lot vient du sujet et montre l'inconnu comme un sachet vide |
| Alertes | ☐ oui ☑ non | Le bandeau ne répète pas les listes : il compte et renvoie. Ce qui touche presque tous les lots n'est pas une alerte |

**Points faibles assumés :**
- **Densité :** quatre cartes sur un écran. Seul le bandeau porte une couleur d'attention tant qu'aucun seuil n'est franchi.
- **Hauteur inégale :** la planche de 157 sachets prend six lignes. C'est l'information.
- **97 espèces à renseigner** une par une : « Espèce suivante à renseigner » enchaîne, la saisie en masse reste hors périmètre.
- **Seuil en grammes :** peut-être moins parlant qu'un nombre de plants (ESP-04, reporté).

**Principe de Chanel, retiré avant de sortir :** la courbe des entrées et sorties dans le temps (aucune des quatre questions) ;
un choix de tri du stock par espèce ; une couleur par état ; les alertes en pastille dans le rail.

### 16.13 Maquette

`docs/design/maquette-cycle3.html`, données fictives : tableau de bord du premier jour (PC, clair) et avec alertes (PC,
sombre) ; fiche espèce en modification ; Stock filtré ; tableau de bord sur téléphone. Vérifiée par capture : aucun débordement.

### 16.14 Journal des choix rejetés (cycle 3)

| Date | Ce qui a été tenté | Pourquoi rejeté | Par qui |
|---|---|---|---|
| 28/12/2026 | Barres empilées aux couleurs de statut | Ocre et rouge confondus en vision deutéranope (2,2 pour 8 requis) | Validateur de palette |
| 28/12/2026 | Barres segmentées comptés/testés du conseil | Quatre segments à décoder ; deux barres et des liens disent la même chose | Hermès |
| 28/12/2026 | Listes « À compléter » regroupées par espèce (conseil) | Le Stock filtré donne déjà la liste ; la carte aurait doublé de hauteur | Hermès |
| 28/12/2026 | Fiche espèce en panneau du tableau de bord | Ouverte aussi depuis un lot ou une alerte : il lui faut une adresse | Hermès |
| 28/12/2026 | Tableau de bord en écran d'arrivée | Détourne du travail principal (section 1) | Hermès |
