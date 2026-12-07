# Synthèse de la recherche projet

**Projet :** SIRAS Seed (Claude App de gestion du stock de semences)
**Recherché le :** 2026-12-03
**Confiance globale :** MOYENNE-HAUTE

| Source | Niveau | Ce qu'elle couvre |
|---|---|---|
| Contrat de la plateforme (`.d.ts` 0.2.100) | HAUTE | Capacités de l'artifact |
| Mesures sur le vrai classeur | HAUTE | Écriture xlsx |
| Lecture manuscrite, quota Pro | Non mesurés | À mesurer |

## Résumé exécutif

SIRAS gère un **stock de production** (entrées, sorties, reste disponible), alimenté par des fiches papier manuscrites. Ce n'est pas une banque de conservation.

**Le produit :**
- une Claude App, avec une seule utilisatrice, l'utilisatrice, propriétaire de l'artifact ;
- la base est le classeur Excel existant ;
- la valeur centrale est : fiche photographiée → lot juste dans Excel, sans ressaisie.

Cette valeur repose sur deux maillons durs :
- **la lecture fiable du manuscrit** : la plateforme réduit chaque image à environ 1,2 Mpx, il faut donc envoyer des bandeaux recadrés plutôt que la page entière ;
- **l'écriture chirurgicale** dans le XML du `.xlsx`.

**L'approche :**
- un domaine pur, testé hors plateforme ;
- un port par capacité (`sample`, `assets`, `db`, `downloads`), avec un adaptateur factice qui reproduit les limites réelles.

**Le stockage du classeur :**
- il est rangé dans `assets` en base64, dans un `text/plain`, parce que le type `.xlsx` est refusé ;
- l'identifiant de la version courante vit dans `db`, qui devient **obligatoire** puisque les assets sont immuables.

**L'écriture :** JSZip plus remplacement de chaînes ciblé. SheetJS et ExcelJS ont été mesurés sur le vrai classeur : ils perdent les tableaux, les validations x14 et les mises en forme. Ils sont éliminés.

## Faits arrêtés par l'orchestrateur

1. `assets.d.ts` confirme que le `.xlsx` est refusé. Le classeur est donc rangé en base64 dans un asset `text/plain` (UTF-8), et le pointeur courant vit dans un document `db`.
2. **La publication en plusieurs fichiers est possible depuis Claude Code.** L'outil Artifact publie une page `.html` plus jusqu'à 255 fichiers. `vite-plugin-singlefile` n'est qu'un plan B. L'utilisatrice réinstalle depuis GitHub avec Claude Code, et devient ainsi propriétaire.
3. **Amorçage sans import par l'utilisatrice.**
   - La base préparée est livrée dans le build.
   - Au premier lancement, s'il n'existe pas encore de pointeur `db`, l'app téléverse cette base livrée (le seed) et crée le pointeur.
   - Une mise à jour se republie sur la même URL d'artifact : la base survit.
4. **Un test de publication réel (spike) passe avant tout écran.**

## Constats clés

### Stack (STACK.md)

Versions vérifiées le 2026-12-03.

- **Socle :** Vite 8.4.1, `@vitejs/plugin-react` 6.3.1, React 19.3.1, Zustand 5.1.0, Vitest 5.1.2, zod 4.6.7.
- **TypeScript 6.0.3, et non 7 :** `typescript-eslint` exige une version inférieure à 6.1.
- **Node 24.15+ ou 22.22+ :** le poste est en 24.14.1, il faut le mettre à jour.
- **Classeur :**
  - `jszip` 3.10.2 pour l'écriture, seule voie retenue ;
  - SheetJS CE 0.20.3 (tarball officiel, pas `xlsx@0.18.5` du registre npm) en **lecture seule**.
- **Écriture :**
  - chaînes ciblées dans le XML, `inlineStr` ;
  - dates en numéro de série calculées en UTC ;
  - `fullCalcOnLoad="1"` forcé ;
  - refus d'écrire dans une cellule non vide ;
  - jamais d'écriture dans les colonnes à formule (A, C, K, Q, R).
- **Écartés :** exceljs, SheetJS en écriture, browser-image-compression, tout CDN (la page n'a pas de réseau).

### Fonctionnalités (FEATURES.md)

**Indispensables :**
- Lecture champ par champ : transcription brute, valeur interprétée, confiance en 3 classes (sûr, à vérifier, illisible), motif.
- Écran de validation avec la photo à côté des champs, et un statut par fiche qui survit à la fermeture de l'app.
- Contrôles déterministes, faits dans le code et non par l'IA.
- Écriture avec relecture de vérification.
- Sorties avec contrôle du stock disponible.
- Recherche et fiche de lot.
- Téléchargement du classeur.
- Statut « stock inconnu », plutôt qu'un faux zéro.

**Différenciants :**
- dictionnaire d'alias appris à partir des corrections ;
- calibrage de la lecture sur les vraies fiches ;
- phase 2 : questions en français (les chiffres sont calculés dans le code), plants possibles, alertes.

**Anti-fonctionnalités :**
- auto-enregistrement, ou seuil d'auto-acceptation ;
- remplir un champ illisible par déduction ;
- réécriture complète du classeur ;
- création automatique d'espèces, de sites ou de clients ;
- multi-utilisateur ;
- fonctions de banque de conservation.

### Architecture (ARCHITECTURE.md)

**Les couches :**
- interface React sans logique ;
- stores Zustand qui orchestrent sans calculer ;
- services : `persistenceClasseur`, `lectureFiche`, `export`, `amorcage` ;
- **domaine pur** : `xlsx`, `controles`, `lot`, `stock`, `fiche`, `modele` ;
- un port par capacité, choisi une seule fois au démarrage. Une capacité absente (`null`) ne veut jamais dire « permis ».

**Séquence d'écriture :**
1. bail ;
2. relecture du pointeur ;
3. écriture ;
4. contrôle d'intégrité ;
5. relecture ;
6. upload du nouveau classeur ;
7. mise à jour du pointeur ;
8. ménage (on garde 3 versions) ;
9. rechargement.

L'upload passe avant le pointeur, et la suppression des anciennes versions en dernier.

**Phase 2 :** les questions à Claude passent par des `tools` en lecture seule. Le classeur fait environ 400 Kio de texte, il ne tient pas dans la limite de 256 Kio d'un appel.

### Pièges critiques (PITFALLS.md)

1. **Le xlsx est refusé par `assets`, et un identifiant perdu = un classeur perdu.** Parades : base64 plus pointeur ; ordre upload → pointeur → suppression ; 3 versions gardées ; à prouver par le spike.
2. **Corruption silencieuse du XML.** Parades : test « parties non touchées identiques octet pour octet » ; recette dans le vrai Excel. Il ne reste que **193 lignes libres** dans `TabStock` : livrer la base avec plus de 1 000 lignes préformatées, et refuser proprement quand elles sont épuisées.
3. **Image réduite à 1,2 Mpx.** Parades : recadrage par bandeaux ; gabarit recalé sur les vraies fiches.
4. **Hallucination et confusions de chiffres** (1/7, 0/6, virgule, kg/g). Parades :
   - `null` imposé quand c'est illisible, réponse validée par zod ;
   - conversion en grammes faite dans le code ;
   - affichage explicite (« 1,25 kg = 1 250 g ») ;
   - validation humaine obligatoire.
5. **Numéro de lot.** La formule mélange année civile et semaine ISO, et le rang `COUNTIF+1` crée des doublons. Parades : année ISO et rang = max + 1, à faire valider par l'utilisatrice ; tests sur les dates charnières ; aucun lot existant renuméroté.
6. **Autres :**
   - valeurs en cache des formules périmées : l'app recalcule elle-même ;
   - quota Pro : file séquentielle avec arrêt et reprise, et un mode de saisie manuelle ;
   - listes déroulantes x14 bornées à la ligne 622 de l'onglet Listes ;
   - le développement local masque les limites réelles.

## Implications pour la roadmap

**Ordre suggéré :**
1. spike de publication réel ;
2. socle et noyau xlsx ;
3. préparation de la base et règles métier ;
4. ports, persistance et amorçage ;
5. réception par photo ;
6. sorties, consultation et export ;
7. publication, réinstallation et recette ;
8. phase 2 : questions en français, tableau de bord, alertes.

Avec le découpage grossier choisi, ces étapes se regroupent.

**Drapeaux de recherche :**
- spike : mesure empirique ;
- réception : vraies fiches, quota ;
- phase 2 : `tools`, seuils par espèce.

## Lacunes

- Le contournement base64 et les quotas réels d'`assets` ne sont pas testés : ils seront validés par le spike.
- Les vraies fiches sont absentes : la lecture est construite sur CANVA1 et l'adaptateur factice, puis calée.
- Le coût d'une fiche en quota Pro reste à mesurer.
- Question 9 (masse triée à 0) : en attendant, statut « stock inconnu ».
- Règle du numéro de lot : à faire valider par l'utilisatrice.
- Questions 12 et 13, et seuils de vieillissement par espèce : à poser, pas à inventer.
- **Écran de reprise par import, en secours de sinistre :** à trancher avec Tanguy, car il contredit « l'utilisatrice n'importe rien ».
- Extension du tableau au-delà de la ligne 2994 : outil à part.
- Mettre Node à jour en 24.15 ou plus.

---
*Recherche terminée : 2026-12-03. Prêt pour la roadmap : oui.*
