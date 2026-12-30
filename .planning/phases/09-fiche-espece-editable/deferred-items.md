# Points reportés, phase 9

- **Accusé perdu puis écriture recouverte, gestes et mouvements** (relevé par 09-07) : `confirmerEcriture` annonce « non enregistré » si
  l'écriture a eu lieu puis a été recouverte par un autre onglet avant la relecture. Corrigé pour les espèces dans `enregistrerEspece`.
  Pour les lots, une écriture ajoute des lignes ou remplit des cases vides, donc rien ne la recouvre en usage normal ; seul cas théorique :
  une clôture annulée dans un autre onglet pendant la coupure. Déduit du code, non reproduit. Gravité faible, à trier avec les audits.
- **Contour de focus des lignes de l'écran Stock** (relevé par 09-09) : coupé par la liste, corrigé sur la fiche seulement. À reprendre en
  phase 10 avec les finitions.
- **Défilement entre les écrans** (vu à l'écran après 09-12) : seule la fiche espèce s'ouvre en tête. Le Stock ouvert depuis le bas du
  tableau de bord s'ouvre au milieu de sa liste (mesuré : 5 217 px à 375 px de large). Après une fiche espèce, Précédent rend 1 576 px au
  lieu de 5 217 : le navigateur replace la page avant son affichage, et la liste des espèces sans durée s'est repliée. À traiter en un seul
  endroit en phase 10, avant publication : arriver en tête, revenir à la même hauteur avec les listes dans l'état laissé. Sur ordinateur,
  ouvrir un lot à côté de la liste ne doit pas la faire défiler ; vérifier aussi la fiche du lot ouverte sur téléphone.
- **Fiche espèce après réordonnancement dans Excel** (vérification, M1) : l'adresse ne porte que la ligne. Si un classeur restauré a placé une
  autre espèce à cette ligne, sa fiche s'affiche, sous son vrai nom, sans avertissement. Aucune écriture fausse possible. À trier avec les audits.
- **Infos de la vérification** : I1, après avoir vidé la seule espèce en stock sans fiche, l'écran dit que toutes ont une fiche ; I2,
  « Renseigner » remplace une saisie en cours sur la même espèce ; I3, l'état `tentative` d'`especeStore` n'est lu nulle part. À trier avec les audits.
