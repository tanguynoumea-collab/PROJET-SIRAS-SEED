// Numéros réservés par la file de réception (07.2 D-01) : une fiche à valider ou en enregistrement
// réserve son numéro saisi, sinon le numéro retenu par son journal.
export interface FichePourNumeros {
  id: string;
  statut: string;
  saisie: { textes: { numeroLot?: string } };
  journal: { numeroRetenu: string } | null;
}

export function numerosReserves(fiches: readonly FichePourNumeros[], idCourant: string): string[] {
  const reserves: string[] = [];
  for (const f of fiches) {
    if (f.id === idCourant) continue;
    if (f.statut !== 'a_valider' && f.statut !== 'enregistrement') continue;
    const saisi = (f.saisie.textes.numeroLot ?? '').trim();
    if (saisi !== '') reserves.push(saisi);
    else if (f.journal !== null) reserves.push(f.journal.numeroRetenu);
  }
  return reserves;
}
