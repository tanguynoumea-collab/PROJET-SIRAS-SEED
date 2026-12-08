# Points d'audit : SIRAS Seed

Les 5 points que l'audit d'ensemble (développeur senior, lecture seule) examine à chaque fin de cycle.
Retenus avec Tanguy le 2026-12-08. Le dossier `donnees/` n'est jamais lu ni cité.

1. **Base et écritures.** Pointeur, numéro de version (`seq`), file d'écriture du dépôt, verrou d'onglet, repli sur une version précédente, versions gardées et retour à une version. Question : une saisie validée (fiche ou sortie) peut-elle être perdue ou écrite deux fois ?
2. **Classeur Excel.** Écriture chirurgicale dans le XML (JSZip), formules, mises en forme et validations intactes, `fullCalcOnLoad`, lignes préformatées restantes, export. Question : le classeur exporté s'ouvre-t-il juste dans Excel, et que se passe-t-il quand les lignes s'épuisent ?
3. **Lecture des fiches par Claude.** Appel `sample`, validation des réponses, contrôles métier, champs toujours à vérifier, coût sur le quota Pro, saisie manuelle de secours. Question : une lecture fausse ou absente peut-elle entrer dans la base sans que l'utilisatrice la voie ?
4. **Reprenabilité.** Stores, dépôt, domaine et écrans : découpage, logique dupliquée, fichiers trop longs, nommage. Question : un développeur qui débarque comprend-il où vit chaque règle en une demi-journée ?
5. **Livraison et confidentialité.** Dépôt public sans données ni nom de la cliente, `publication/`, procédure d'installation et de mise à jour par Claude (`INSTALLATION.md`). Question : une mise à jour peut-elle exposer ou écraser la base de l'utilisatrice ?
