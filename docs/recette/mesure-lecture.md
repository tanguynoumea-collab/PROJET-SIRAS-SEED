# Mesure de la lecture des fiches (07.1 D-12, IA-102)

Protocole joué par Tanguy. Aucune photo et aucune valeur réelle n'entre dans le dépôt.

## 1. Objet

Mesurer le taux de champs justes de la lecture des fiches par Claude, champ par champ, pour décider quels champs peuvent être repliés comme « sûrs » à l'écran de validation.

## 2. Matériel

- 10 à 20 fiches réelles, photographiées avec le téléphone de l'utilisatrice.
- L'artifact de test sur claude.ai, qui a la capacité `sample`. La lecture ne se simule pas en local.
- Les photos ne sont jamais commitées.

## 3. Saisie de référence

Tanguy saisit à la main chaque fiche dans un fichier `paires.json` rangé sous `donnees/recette/` (ignoré par git). Forme :

```json
{ "paires": [ { "lue": { "espece": "…" }, "reference": { "espece": "…" } } ] }
```

Les clés sont les noms de `CHAMPS_SAISIE` : numeroLot, espece, dateReception, commune, site, client, collecteur, masseBrute, masseBruteUnite, masseTriee, masseTrieeUnite, nombreSacs, remarques, dateComptage, grainesParGramme, dateGermination, tauxGermination, lieuStockage. Un champ absent de `reference` n'est pas compté ; un champ présent dans `reference` et absent de `lue` compte faux.

## 4. Lecture

Pour chaque fiche, copier dans `lue` les valeurs affichées par l'écran de validation, avant toute correction.

## 5. Calcul

```
npx tsx scripts/recette/comparer-lectures.ts "donnees/recette/paires.json"
```

La commande affiche, pour chaque champ compté, les justes sur le total et le taux, puis le taux global et la liste des champs sous le seuil. La comparaison ignore la casse et les espaces multiples, et traite `1,5` comme `1.5` et `0120` comme `120`. Code de sortie : 0 si aucun champ n'est sous le seuil, 1 sinon, 2 si le fichier est introuvable ou invalide.

## 6. Seuil d'alerte

Le seuil est de 95 % par champ. Un champ sous le seuil reste dans `CHAMPS_TOUJOURS_A_VERIFIER`. Un champ au-dessus du seuil sur au moins 15 fiches peut en sortir, sur décision de Tanguy.

## 7. Confidentialité

Aucune photo ni valeur réelle dans le dépôt. `donnees/` est ignoré par git. Les résultats chiffrés se notent dans `07.1-HUMAN-UAT.md` sans citer de valeur de fiche.
