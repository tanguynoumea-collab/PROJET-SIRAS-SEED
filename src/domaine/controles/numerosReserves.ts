// Numéros réservés par la file de réception (07.2 D-01, 07.3 D-03) : une fiche à valider ou en
// enregistrement réserve son numéro saisi, nettoyé comme par le contrôle, et le numéro retenu par son
// journal, sans doublon.
import { nettoyerNumeroLot } from './numeroLotFiche';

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
    const saisi = nettoyerNumeroLot(f.saisie.textes.numeroLot);
    if (saisi !== '') reserves.push(saisi);
    if (f.journal !== null && f.journal.numeroRetenu !== saisi)
      reserves.push(f.journal.numeroRetenu);
  }
  return reserves;
}
