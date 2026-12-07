# Pièges du domaine

**Domaine :** lecture IA de fiches manuscrites, écriture chirurgicale dans un .xlsx depuis le navigateur, Claude App (artifact claude.ai) pour une utilisatrice non développeuse
**Recherché le :** 2026-12-03
**Confiance globale :** MOYENNE à HAUTE. Les points sur la capacité `sample`, `assets`, `db` et `downloads` viennent des .d.ts officiels (v0.2.100) : HAUTE. Les points xlsx sont vérifiés sur le classeur réel : HAUTE. Les points sur l'écriture manuscrite et les quotas Pro viennent de l'expérience générale : MOYENNE (à mesurer sur de vraies fiches).

Légende : **Phase** renvoie à la roadmap à venir (P-LECTURE, P-XLSX, P-LOT, P-STOCKAGE, P-PUBLICATION, P-DONNEES). Les noms sont indicatifs, à recaler sur la roadmap finale.

---

## Pièges critiques (réécriture ou perte de données)

### Piège 1 : le .xlsx n'est pas un type accepté par `assets`
**Ce qui se passe :** `assets.upload` accepte un ensemble fermé : png, jpeg, gif, webp, svg, mp4, webm, pdf, polices, text/csv, text/markdown, application/json, text/plain, text/css, text/javascript. Le `.xlsx` n'y est pas. `upload` rejette `unsupported_type`, et le .d.ts dit : « l'ensemble est fermé, enveloppez les données dans un conteneur supporté ». Or tout le plan repose sur « la base Excel rangée dans l'app ».
**Pourquoi :** `downloads` accepte xlsx (sortie), mais `assets` (stockage) non. Asymétrie facile à manquer.
**Conséquences :** le parcours central (ouvrir l'app, retrouver la base) est irréalisable tel qu'écrit, découvert tard, à la première publication.
**Prévention :**
- Stocker le classeur dans un conteneur supporté : base64 dans un `text/plain` ou `application/json` (le classeur fait 733 Ko, donc environ 1 Mo en base64, très en dessous des 20 Mio). Passer `options.type` explicitement.
- Ne PAS le mettre dans `db` : un document est limité à 256 KiB sérialisé.
- Isoler cet encodage/décodage dans un module pur testé (aller-retour octet pour octet, comparaison de hash).
- Le classeur d'origine, embarqué dans le dépôt GitHub (build), sert de graine de secours.
**Détection :** premier `upload` réel en publication = `unsupported_type`. À prouver par un spike publié AVANT de bâtir le reste.
**Phase :** P-STOCKAGE, en tout premier (spike de faisabilité publié).

### Piège 2 : assets immuables, l'id perdu = classeur perdu
**Ce qui se passe :** un asset a un id opaque non modifiable. Chaque sauvegarde crée un nouvel asset. Le `list()` ne donne ni nom ni sens : « l'index est le document `db` ». Si l'id courant n'est pas dans `db`, il est perdu au rechargement. Le .d.ts demande de déclarer `db` avec `assets`.
**Conséquences :** après un rechargement, l'utilisatrice retrouve l'ancien classeur ou aucun. Les saisies faites depuis sont invisibles. Entre l'`upload` du nouveau et la mise à jour du pointeur `db`, un plantage laisse un asset orphelin.
**Prévention :**
- Déclarer `capabilities: {assets: {}, db: {}}`. `db` n'est donc plus « éventuel » : il est obligatoire.
- Ordre d'écriture : `upload` nouveau → écrire le pointeur `db` → seulement ensuite `delete` de l'ancien. Jamais l'inverse.
- Garder les N dernières versions (journal des versions dans `db` : id, date, taille, hash, auteur de l'action) et ne purger que celles que plus aucune ligne ne référence. Le .d.ts déconseille la suppression spéculative ou en masse.
- Surveiller `quota_or_state` (quota octets et nombre de fichiers) : chaque photo de fiche + chaque version du classeur consomme le quota. Afficher le compteur `list().usage`.
- Un « Télécharger le classeur » visible en permanence = sauvegarde de l'utilisatrice. Rappeler une sauvegarde après chaque session de saisie.
**Détection :** classeur « revenu en arrière » après rechargement ; `quota_or_state` à l'upload.
**Phase :** P-STOCKAGE.

### Piège 3 : artifact publié depuis un autre compte, capacités refusées
**Ce qui se passe :** `assets` n'est accordé qu'aux personnes qui peuvent ÉDITER l'artifact (Editor ou Owner), et un éditeur invité de l'extérieur de l'organisation « peut se voir refuser un asset ». Les `use()` renvoient `null` sur une vue qui ne peut pas. Les modèles : « si la page vient de hors de l'organisation du viewer, seul un modèle publié répond ». `sample` consomme l'usage Claude du VIEWER, pas du publieur. `db` : seuls le propriétaire et les invités en écriture écrivent.
**Conséquences :** si Tanguy publie depuis son compte et partage à l'utilisatrice, elle est viewer ou éditeur externe : pas de stockage, pas d'écriture `db`, parcours cassé, sans erreur claire.
**Prévention :**
- Décision déjà prise (réinstallation par l'utilisatrice depuis GitHub sur son compte, elle est propriétaire) : la tenir comme règle, pas comme option. Tester le parcours complet sur un compte propriétaire distinct de celui de dev AVANT livraison.
- Chaque `claude.use(x)` qui renvoie `null` ou rejette `not_granted` affiche un message en français qui dit quoi faire, jamais un écran vide. Pas d'état « permissif » par défaut (déjà acté dans CLAUDE.md).
- Ne pas déclarer `upload: "interact"` (inutile, une seule utilisatrice).
- Écrire un guide de réinstallation à étapes courtes, avec capture d'écran de la boîte « autoriser Claude » et de celle des images.
**Détection :** `use("assets")` = `null`, ou `not_granted` au premier `sample`.
**Phase :** P-PUBLICATION (test sur deuxième compte), P-STOCKAGE (messages d'absence).

### Piège 4 : les images sont réduites à environ 1,2 mégapixel avant lecture
**Ce qui se passe :** le .d.ts indique que la plateforme réduit chaque image à environ 1,2 Mpx, applique l'orientation et retire les métadonnées. Une photo de téléphone de 12 Mpx d'une feuille A4 manuscrite devient ~1 200 x 1 000 px : un chiffre de 3 mm sur la fiche fait quelques pixels. C'est la cause la plus probable de confusions 1/7, 0/6, 3/8, 5/6.
**Pourquoi :** l'upload réussit, donc rien n'alerte ; le gain de résolution du téléphone est perdu à l'entrée.
**Conséquences :** erreurs de lecture systématiques sur les petits champs, y compris avec une bonne photo.
**Prévention :**
- Découper la fiche en zones (en-tête, code espèce, date, masses, cases) côté navigateur avec `canvas` d'après un gabarit de la fiche CANVA1, et envoyer chaque zone en image séparée (ou un petit lot de zones) : chaque zone garde alors sa résolution utile. Vérifier `limits().images.maxCount` et `maxInputBytes` à l'exécution.
- Joindre aussi la page entière pour le contexte, mais lire les champs numériques depuis les zones.
- Détecter une photo inutilisable AVANT l'appel (netteté, cadrage, luminosité) et demander de la reprendre : cela économise du quota.
- Recaler le gabarit de découpage sur les VRAIES fiches (non disponibles à ce jour).
**Détection :** taux d'erreur élevé sur les chiffres malgré de bonnes photos ; zones lues à l'identique sur page entière ou découpée = comparer.
**Phase :** P-LECTURE.

### Piège 5 : réécriture du XML qui casse le classeur sans erreur visible
**Ce qui se passe (vérifié sur le classeur réel) :** 5 onglets, 2 tableaux, 631 blocs de mise en forme conditionnelle dans Stock, 3 validations classiques + 4 validations `x14` dans `<extLst>` (listes pointant `Listes!$A$2:$A$622`, etc.), commentaires VML, `calcChain.xml` (400 Ko), `sharedStrings` de 6 132 chaînes uniques, `calcPr calcId="191029"` seul. Les erreurs typiques :
- **sharedStrings :** ajouter une chaîne sans mettre à jour `count` et `uniqueCount`, ou réutiliser un mauvais index. Alternative plus sûre : `t="inlineStr"` (aucun changement de `sharedStrings.xml`), puis `fullCalcOnLoad`. Choisir une seule voie et la tester. Échapper `&`, `<`, `>` ; garder `xml:space="preserve"` si espaces de tête ou de queue.
- **Cellules du tableau :** les cellules de saisie existent déjà (lignes préformatées jusqu'à 2994 avec `s=` de style). Les REMPLIR sans changer leur attribut `s`, ne pas recréer `<c>` sans style (sinon format, bordures et validation perdus visuellement).
- **Ordre des cellules et des lignes :** les `<c>` d'une ligne doivent rester en ordre de colonne, les `<row>` en ordre croissant, sinon Excel signale « contenu illisible ».
- **Attribut `t`/`<v>` :** une cellule texte précédemment `t="str"` avec `<v/>` doit devenir `t="inlineStr"` ou `t="s"`. Un nombre ne doit pas garder `t="s"`.
- **Tableaux structurés :** la `ref` de `table1.xml` est `A1:R2994` et couvre déjà les lignes vides ; aucune modification tant que la ligne d'écriture est ≤ 2994. Au-delà (2 801 lots saisis, 193 lignes libres ≈ quelques années), il faut étendre la `ref` ET le `autoFilter ref` ET `<dimension>` ET les `sqref` des validations/MFC, ou refuser l'écriture avec un message clair. Idem `TabSorties` (A1:G3025, 181 sorties). Le tableau contient aussi un `sortState` (tri par couleur de cellule) à ne pas toucher.
- **Colonne calculée :** `Nb graines disponibles` (col. Q) a un `calculatedColumnFormula` avec un nom de colonne contenant un saut de ligne (`Masse triée restante\n (g)`, `_x000a_`). Ne jamais réécrire cette formule à la main, ne pas normaliser les espaces ou sauts de ligne.
- **Extension x14 :** les listes déroulantes de D, F, G, H sont dans `<extLst>` avec des plages `Listes!$A$2:$A$622`, plus étendues que les 591 espèces réelles. Un XML parsé puis resérialisé (DOMParser/XMLSerializer) peut perdre ou réordonner les espaces de noms `x14`, `xm`, `xr`, `mc:Ignorable`. Prévention : modification textuelle ciblée (remplacement de sous-chaîne sur la ligne voulue), pas de parse/serialize du feuillet entier (4 Mo).
- **calcChain :** ne référence que des cellules à formule. On n'ajoute pas de formule, donc inutile de le toucher ; mais si une cellule de formule est modifiée ou supprimée, `calcChain` devient incohérent et Excel « répare ». Prévention : ne jamais écrire dans les colonnes à formule (A, C, K, Q, R de Stock ; F de Sorties). En cas de doute, supprimer `calcChain.xml`, sa relation dans `workbook.xml.rels` et son `Override` dans `[Content_Types].xml` est légitime (Excel le recrée), mais cela se fait en bloc, jamais à moitié.
- **JSZip :** régénérer avec `[Content_Types].xml` en premier, compression DEFLATE, sans changer les noms de fichiers ni perdre `printerSettings*.bin`, VML et commentaires (les copier octet pour octet). Ne pas recompresser ce qui n'a pas changé n'est pas nécessaire, mais ne rien omettre.
**Conséquences :** boîte « Nous avons trouvé un problème... Voulez-vous récupérer ? », validations ou formats disparus, tableau décalé. L'utilisatrice ne sait pas le diagnostiquer.
**Prévention :**
- Suite de tests « écrire puis comparer » sur le classeur réel : après écriture, tous les fichiers du zip hors `sheet4.xml`/`sheet5.xml`/`sharedStrings.xml` sont identiques octet pour octet ; dans `sheet4.xml`, seule la ligne cible diffère (diff de texte).
- Relecture par `openpyxl` et `zipfile` dans les tests (réaliste pour valider la bonne forme) ET ouverture dans Excel réel lors de la recette humaine. Seul Excel valide « ouvre sans réparation ».
- Contrôle de garde avant sauvegarde : le classeur écrit est rechargé par le même lecteur, le lot est relu, le nombre de lots a bien augmenté de 1.
**Détection :** Excel propose une réparation ; MFC ou listes absentes ; diff du zip montrant d'autres fichiers modifiés.
**Phase :** P-XLSX (cœur du produit).

### Piège 6 : valeurs recalculées non affichées, caches périmés
**Ce qui se passe (vérifié) :** `calcPr` ne contient que `calcId`. Les formules ont une valeur en cache (`<v>`). Les lignes vides préformatées ont des caches parfois faux : `Q2803` en `t="e"` avec `#VALUE!`, `K2803` en `t="str"` vide. Après écriture de `J` (masse triée), `K` (reste) et `Q` (graines dispo) gardent leur ancien cache. Sans `fullCalcOnLoad="1"`, Excel de bureau recalcule généralement à l'ouverture quand `calcId` est plus ancien, mais pas de façon garantie, et les visionneuses (aperçu, Excel en ligne, mobile, LibreOffice, Python) affichent le cache.
**Conséquences :** stock restant faux à l'écran juste après saisie ; `#VALUE!` affiché sur le lot que l'on vient d'ajouter dans un aperçu.
**Prévention :**
- Forcer `<calcPr calcId="191029" fullCalcOnLoad="1"/>` à chaque écriture (déjà acté).
- Calculer aussi, dans l'app, les valeurs dérivées (reste, graines dispo) depuis les données : l'app ne doit PAS dépendre du cache du fichier pour son propre affichage (modules purs). Le classeur sert de stockage, l'app recalcule.
- Optionnel : réécrire proprement le cache de la ligne touchée (`t` retiré, `<v>` calculé) pour que les aperçus soient justes, sans toucher à `<f>`.
- Avertir que `fullCalcOnLoad` fait demander « enregistrer les modifications ? » à la fermeture d'Excel : comportement normal, à expliquer à l'utilisatrice.
**Détection :** valeurs affichées différentes entre Excel et l'app ; `#VALUE!` dans les aperçus.
**Phase :** P-XLSX.

### Piège 7 : numéro de lot AASSII, année civile contre semaine ISO, doublons
**Ce qui se passe (vérifié) :** la formule de l'onglet « Assistant N° de lot » est `TEXT(date,"YY") & TEXT(WEEKNUM(date,21),"00") & TEXT(COUNTIF(Stock!B:B, préfixe&"*")+1,"00")`. `WEEKNUM(...,21)` est la semaine ISO, mais `"YY"` est l'année civile. Autour du 1er janvier : le 1er janvier 2027 est en semaine ISO 53 de 2026 et donne `2753` au lieu de `2653` ; le 29-31 décembre peut tomber en semaine 01 de l'année suivante et donne `2601` au lieu de `2701`. C'est probablement l'origine des 30 lots « année différente de la date ». Défauts supplémentaires :
- le rang `COUNTIF+1` produit des doublons dès qu'un lot a été supprimé ou renuméroté (21 doublons mesurés) ;
- au-delà de 99 lots par semaine, `II` passe à 3 chiffres et casse le format ;
- le numéro est stocké en texte (shared string) : l'écrire en nombre fait perdre un zéro de tête (années 2000 à 2009, « 0x »).
**Prévention :**
- Décider AVEC l'utilisatrice la règle (année ISO de la semaine, ou année civile avec semaine « année civile ») avant de coder, et la consigner dans `QUESTIONS_UTILISATRICE.md`. Recommandation : année ISO (`getISOWeekYear` équivalent) pour que AA et SS soient cohérents. Tests unitaires obligatoires sur les dates charnières : 2026-12-28 à 2027-01-04, 2020-12-31/2021-01-01 (2020 a 53 semaines), 2024-12-30 (S01 de 2025).
- Rang = maximum existant pour le préfixe + 1 (pas un comptage), en lisant les lots existants ET ceux du lot de fiches en cours de validation (deux fiches du même lot de saisie ne doivent pas obtenir le même rang).
- Vérifier le doublon exact sur `Numéro de lot` ET sur l'identifiant complet (code espèce + lot), et refuser l'écriture si doublon. Le numéro écrit en texte.
- Ne jamais renuméroter un lot existant : les 26 hors format et 30 incohérents sont signalés, pas corrigés automatiquement.
- Lot déjà numéroté sur la fiche papier : le lire, le contrôler, ne pas le régénérer sans demander.
**Détection :** tests de dates charnières rouges ; `AA` différent de l'année de la date de réception.
**Phase :** P-LOT (module pur, avant l'écriture).

### Piège 8 : hallucination sur champ illisible et sur-confiance du modèle
**Ce qui se passe :** devant un champ barré, taché ou vide, un LLM propose souvent une valeur plausible (code espèce connu, date proche, masse typique) plutôt que « illisible ». La « confiance » qu'il déclare est mal calibrée : élevée même pour des valeurs fausses. Le .d.ts précise que chaque appel est sans mémoire et sans prompt système contrôlable ; tout doit être dans l'`input`.
**Conséquences :** un lot faux enregistré proprement, donc plus dangereux qu'un lot manquant. Les erreurs plausibles passent la validation de forme (un code de 3 lettres valide mais faux).
**Prévention :**
- Le prompt impose explicitement la valeur `null` + raison pour tout champ illisible ou absent (« n'invente jamais »), et demande la transcription littérale (ce qui est écrit) avant l'interprétation (ce que cela veut dire), deux champs distincts.
- Sortie JSON strictement typée (`sample.json`), validée côté app avec un schéma (Zod ou équivalent) : valeur hors schéma = champ rejeté, jamais « corrigé ».
- Ne pas faire confiance à la confiance déclarée : la confiance finale de l'app combine (a) la confiance du modèle, (b) les contrôles métier (code ∈ liste, date plausible, masse triée ≤ brute, site/client ∈ listes), (c) un accord entre deux lectures indépendantes pour les champs critiques (voir ci-dessous).
- Double lecture sur les champs à fort enjeu (masses, date, code) : deux appels indépendants (`cache: false` pour le second, avec une formulation différente ou l'image d'une autre zone) ; tout désaccord = champ marqué « à vérifier » en rouge. Coût : quota (piège 10), à réserver aux champs critiques.
- Aucun champ n'est écrit tant qu'il n'a pas été vu par l'utilisatrice ; les champs en doute sont mis en évidence et la validation est bloquée tant qu'ils ne sont pas confirmés (pas de « tout valider » automatique en un clic quand il y a des doutes).
- Écran de validation : photo (zone zoomable) à côté de chaque champ, c'est le garde-fou principal.
- Corpus d'évaluation : constituer dès les premières vraies fiches un jeu de référence (fiche + saisie correcte) et mesurer l'exactitude par champ. Accepter un seuil, sinon durcir le prompt.
**Détection :** champs « pleins » sur des fiches volontairement incomplètes ; accord parfait suspect sur des zones floues.
**Phase :** P-LECTURE, puis P-VALIDATION.

### Piège 9 : confusions de chiffres manuscrits et unités (1/7, 0/6, virgule, kg/g)
**Ce qui se passe :** les paires les plus confondues en écriture manuscrite : 1/7, 0/6, 4/9, 3/8, 5/6, 2/Z. Pour les masses, la virgule décimale française peut être lue comme un point, un 1 ou ne pas être vue : `1,25` devient `125` ou `1.25`. Les cases à cocher « kg » et « g » (ou unité écrite) mal lues donnent un facteur 1000. Une masse de 0,5 kg lue 500 sans conversion ou 0,5 g est cohérente en forme, donc passe.
**Conséquences :** stocks gonflés ou écrasés d'un facteur 10 ou 1000 ; décisions de sortie fausses ; l'erreur est invisible car la valeur « a l'air » raisonnable.
**Prévention :**
- Lire séparément : valeur transcrite brute (chaîne telle qu'écrite, ex. « 1,25 »), unité cochée, et valeur numérique interprétée. L'app convertit en grammes dans `src/domaine/`, jamais le modèle. Format de masse stocké en g toujours (déjà acté).
- Parser les nombres avec règles explicites : virgule ou point décimal acceptés, séparateurs de milliers refusés ou signalés, pas de `parseFloat` nu.
- Contrôles de vraisemblance : masse brute ≥ masse triée ; ordre de grandeur par espèce (distribution des masses historiques du classeur : une valeur à plus de 10x la médiane de l'espèce est signalée) ; unité absente ou doublement cochée = blocage ; unité implicite jamais devinée en silence.
- Affichage dans l'écran de validation : « 1,25 kg = 1 250 g » en toutes lettres, avec l'unité en gros, pour que l'œil attrape le facteur 1000.
- Dates : lire jour/mois/année avec année à 2 chiffres ; JJ/MM supposé (France / Nouvelle-Calédonie), jamais MM/JJ ; date future ou antérieure à 2016 signalée ; date lue 0/6 contre 6/0 : vérifier par la cohérence avec le numéro de lot s'il est écrit sur la fiche.
- Code espèce à 3 lettres : jamais accepté s'il n'est pas dans `Listes` ; en cas d'inconnu, proposer les codes voisins (distance d'édition), ne pas en choisir un.
**Détection :** corrélation systématique des erreurs avec certains chiffres dans le corpus d'évaluation ; masses hors plage.
**Phase :** P-LECTURE (extraction) et P-CONTROLES (contrôles de vraisemblance).

---

## Pièges modérés

### Piège 10 : quota Pro consommé vite, limites de débit
**Ce qui se passe :** chaque appel `sample` dépense l'usage de l'utilisatrice (abonnement Pro, fenêtres d'usage glissantes). Avec images, une lecture double de dix fiches avec zones multiples peut épuiser la fenêtre. Plusieurs appels simultanés limités (« un couple à la fois, quelques-uns en attente, un déluge rejette `rate_limited` »). Le cache replay 5 minutes (même entrée) ; `rate_limited` avec `reason: "usage_limit"` peut interrompre une réponse en cours.
**Prévention :**
- Jamais d'appel dans une boucle ou un minuteur : une file séquentielle, déclenchée par un clic « Lire les fiches », avec un compteur visible (« fiche 3 sur 8 »), un bouton Arrêter (`signal`), un nombre maximum de fiches par lot.
- Une lecture avec reprise : les fiches déjà lues sont conservées (`db` ou état persistant) ; en cas de `rate_limited`, l'app s'arrête, dit « Votre limite d'usage Claude est atteinte, réessayez plus tard, rien n'est perdu » et propose de reprendre. Ne jamais réessayer automatiquement.
- Choisir le palier de modèle par tâche (`quick` pour le gabarit de zone et le contrôle de netteté ; `default` pour la transcription ; `complex` seulement en repli sur champ douteux). Mesurer le coût réel d'une fiche sur le compte Pro et l'écrire dans le guide.
- Prévoir un mode « saisie manuelle » complet : l'app reste utilisable sans lecture IA (le parcours ne dépend pas d'`sample`).
- La phase 2 (questions sur les données) consomme aussi ce quota : un classeur de 2 801 lots ne doit pas être envoyé en entier (limite 256 KiB d'entrée, `prompt_too_large`) ; filtrer côté app puis envoyer un extrait.
**Détection :** `rate_limited`, `prompt_too_large`, `upstream_error` ; temps de réponse de plusieurs dizaines de secondes avec images (prévoir « Lecture en cours... »).
**Phase :** P-LECTURE.

### Piège 11 : dates en série 1900
**Ce qui se passe :** les dates sont des nombres (vérifié : `E2` = 44299, `B2` de Sorties = 46091), avec le style de date en `s=`. Écrire une date en texte (`t="s"`) la rend non filtrable et casse les formules et la validation `date` (2000-2099). Le calendrier 1900 d'Excel compte un 29 février 1900 inexistant : valable pour les dates après mars 1900 seulement (sans risque ici) ; mais un décalage de fuseau lors de la conversion `Date` → série (`getTime()` en heure locale NC UTC+11 contre UTC) peut donner un jour de décalage.
**Prévention :** conversion en série par calcul sur composantes année/mois/jour en UTC (`Date.UTC(y,m,d)/86400000 + 25569`), nombre entier sans partie horaire ; test aller-retour avec des dates connues du classeur ; ne jamais changer l'attribut de style `s`.
**Phase :** P-XLSX.

### Piège 12 : validations et listes qui refusent la valeur écrite
**Ce qui se passe :** `Espèce` (D) porte une validation `list` (`Listes!$A$2:$A$622`) et le code espèce (A) est calculé à partir de D par `INDEX/MATCH`. L'app écrit D, pas A. Une chaîne qui diffère d'un espace, d'une casse ou d'un tiret (« ASI - Nom » contre « ASI – Nom ») donne `A` vide, donc l'identifiant complet vide, sans erreur. De même F (lieu), G (client), H (collecteur). 15 clients, mais certains combinés (« clients combinés » déjà mesurés).
**Prévention :** l'app choisit la valeur dans les listes lues du classeur (exact, sans retaper la chaîne) ; la fiche ne fournit que la clé de rapprochement. Après écriture, relire `A` par calcul de l'app (même `INDEX/MATCH` reproduit) et refuser si vide. Les valeurs hors liste vont dans Remarques ou sont refusées, jamais écrites.
**Phase :** P-CONTROLES, P-XLSX.

### Piège 13 : la formule de sortie de Sorties, 2 031 lots à masse triée 0
**Ce qui se passe :** `Sorties!F` compare le cumul des sorties à `Stock!J` (masse triée). Les 2 031 lots à masse triée = 0 (masse d'origine dans les Remarques) affichent « Dépassement de la masse triée disponible » pour toute sortie. Le contrôle de stock disponible de l'app, s'il se base sur J, bloque ou affiche un faux stock négatif.
**Prévention :** attendre la réponse à la question 9 ; l'app signale « masse triée inconnue » (ni 0 ni bloquant silencieux) ; le contrôle de sortie distingue « stock inconnu » de « stock insuffisant » et demande confirmation explicite. Ne pas « corriger » les masses à 0 par extraction automatique des Remarques sans validation.
**Phase :** P-DONNEES (préparation de la base), P-SORTIES.

### Piège 14 : mettre à jour le classeur et perdre une saisie (états concurrents)
**Ce qui se passe :** deux onglets de l'app ouverts, ou deux écritures successives rapides : chacune lit le classeur, ajoute une ligne, ré-uploade. La seconde écrase la première (assets immuables, dernier pointeur gagne). `db` n'a qu'une écriture à la fois par document.
**Prévention :** une file d'écriture unique ; une seule opération de sauvegarde à la fois ; recharger le classeur courant depuis le pointeur juste avant chaque écriture ; verrou simple dans `db` (horodatage, instance) ; détecter qu'une autre instance est ouverte et avertir ; sauvegarder par lot de fiches validées plutôt qu'une écriture par champ.
**Phase :** P-STOCKAGE.

### Piège 15 : photos des fiches, conservation et lien avec le lot
**Ce qui se passe :** « photo de la fiche d'origine » est demandée dans la consultation. Les photos prennent du quota d'assets (limite d'octets et de nombre de fichiers) et leurs ids vivent dans `db`. Photos de téléphone de plusieurs Mo : quota atteint vite.
**Prévention :** redimensionner et recompresser côté navigateur (JPEG raisonnable, ~1600 px de grand côté) avant `upload` ; conserver l'original localement dans le navigateur seulement pour la lecture ; id d'asset stocké dans `db` avec le numéro de lot ; message clair sur `quota_or_state`.
**Phase :** P-STOCKAGE, P-LECTURE.

---

## Pièges mineurs

### Piège 16 : nom de téléchargement et allowlist
`downloads.save` autorise `xlsx`, avec confirmation du viewer (sauf petit fichier sur clic). Appeler `save` depuis le gestionnaire du clic. Gérer `declined` sans réessai. Nom de fichier daté (`Stock_graines_AAAA-MM-JJ.xlsx`), en ASCII sûr (accents tolérés mais ≤ 512 caractères).

### Piège 17 : développement local qui masque les limites réelles
L'adaptateur factice rend tout disponible et instantané : les rejets de plateforme (`not_granted`, `quota_or_state`, `rate_limited`, images à 1,2 Mpx) ne sont jamais vus avant publication. Prévention : l'adaptateur factice peut simuler chaque code d'erreur et une résolution réduite ; une recette publiée obligatoire avant chaque jalon.

### Piège 18 : encodage et caractères du classeur
Noms avec accents, `N°` dans le nom d'onglet (« Assistant N° de lot »), noms de colonnes avec saut de ligne. JSON écrit sans BOM, UTF-8 partout, comparaison de chaînes normalisée (NFC) pour le rapprochement, mais écriture dans le XML sans normalisation.

### Piège 19 : fiche plusieurs lots ou plusieurs pages
Une photo = une fiche est l'hypothèse. Prévoir le cas d'une fiche à deux lots, d'une fiche recto/verso, d'une photo contenant deux fiches : détecter (nombre de zones remplies) et demander à l'utilisatrice plutôt que deviner.

---

## Alertes par phase

| Sujet de la phase | Piège probable | Mitigation |
|-------------------|---------------|------------|
| Spike stockage publié | `.xlsx` refusé par `assets` (1), `use()` `null` (3) | Spike : upload base64 `text/plain`, pointeur `db`, rechargement, sur un compte propriétaire |
| Lecture des fiches | Résolution 1,2 Mpx (4), hallucination (8), chiffres et unités (9), quota (10) | Découpage par zones, JSON validé, double lecture sur champs critiques, file avec arrêt et reprise |
| Écriture xlsx | Corruption silencieuse (5), caches périmés (6), dates (11), listes (12) | Diff octet par octet des fichiers inchangés, édition textuelle ciblée, `fullCalcOnLoad`, recette dans Excel réel |
| Numéro de lot | ISO contre civil, doublons, rang (7) | Règle validée par l'utilisatrice, rang = max + 1, tests de dates charnières |
| Sorties et stock | Masse triée à 0 (13) | Statut « stock inconnu », décision sur la question 9 |
| Persistance | Perte de version, écrasement (2, 14) | Journal des versions, ordre upload → pointeur → suppression, file d'écriture unique |
| Publication / réinstallation | Compte propriétaire (3), absence silencieuse (17) | Test sur second compte, messages d'absence en français, guide à étapes courtes |
| Phase 2 questions et tableau de bord | Taille d'entrée 256 KiB, quota (10) | Filtrer côté app, envoyer des extraits, calculs faits en code et non par le modèle |

## Besoins de recherche approfondie (drapeaux)

- **Spike stockage (P-STOCKAGE) : à valider avant tout.** Le contournement base64 en `text/plain` est déduit du .d.ts, pas testé (MOYENNE). Vérifier aussi les quotas d'octets et de fichiers réels (`list().usage.maxBytes`, `maxFiles`), non indiqués dans le .d.ts.
- **Lecture (P-LECTURE) : attend les vraies fiches** : gabarit de découpage, calibrage des seuils de confiance, taux d'erreur réel par champ.
- **Quota Pro réel** : coût en usage d'une fiche (images + double lecture) à mesurer sur le compte de l'utilisatrice ; les plafonds Pro ne sont pas publiés de façon fixe (BASSE).
- **Écriture xlsx** : prévoir la procédure d'extension de tableau au-delà de la ligne 2994 (rare mais irréversible si mal faite) et un cas de test sur copie du classeur réel.

## Sources

- Capacités publiées, v0.2.100 (HAUTE) : `sample.d.ts` (images réduites à ~1,2 Mpx, 256 KiB d'entrée, codes `rate_limited`, `not_granted`, `image_rejected`, cache 5 min), `assets.d.ts` (ensemble de types fermé sans xlsx, 20 Mio, droits Editor/Owner, éditeurs externes pouvant être refusés, `quota_or_state`), `db.d.ts` (document ≤ 256 KiB, `quota_exceeded`), `downloads.d.ts` (xlsx autorisé, confirmation). Chemin : `C:\Users\Tanguy\AppData\Local\Temp\claude\bundled-skills\2.1.331\fe5af367db5c7c7fdfae722390ae18af\artifact-capabilities\0.2.100\`.
- Inspection directe du classeur `donnees/source/Stock_graines_15 oct 2026.xlsx` avec `zipfile` et expressions régulières (HAUTE) : `calcPr` sans `fullCalcOnLoad`, `table1.xml` (`A1:R2994`, `sortState`, colonne calculée à nom multi-ligne), `x14:dataValidations` (4 listes), 631 blocs de MFC, `calcChain.xml`, `sharedStrings` (count 17922, unique 6132), caches `#VALUE!` des lignes vides, formule du numéro de lot (`TEXT(...,"YY")` avec `WEEKNUM(...,21)`).
- Connaissances générales sur OOXML et sur la lecture manuscrite par modèles de vision (MOYENNE, à confirmer sur les vraies fiches). Context7 indisponible pendant cette recherche (délai de connexion dépassé).
