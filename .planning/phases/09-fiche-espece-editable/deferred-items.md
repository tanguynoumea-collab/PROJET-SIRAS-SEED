# Points reportés, phase 9

- **Accusé perdu puis écriture recouverte, gestes et mouvements** (relevé par 09-07) : `confirmerEcriture` annonce « non enregistré » si
  l'écriture a eu lieu puis a été recouverte par un autre onglet avant la relecture. Corrigé pour les espèces dans `enregistrerEspece`.
  Pour les lots, une écriture ajoute des lignes ou remplit des cases vides, donc rien ne la recouvre en usage normal ; seul cas théorique :
  une clôture annulée dans un autre onglet pendant la coupure. Déduit du code, non reproduit. Gravité faible, à trier avec les audits.
- **Contour de focus des lignes de l'écran Stock** (relevé par 09-09) : coupé par la liste, corrigé sur la fiche seulement. À reprendre en
  phase 10 avec les finitions.
