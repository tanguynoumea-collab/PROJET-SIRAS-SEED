// Photo d'origine d'un lot : un seul document `photos/<segmentLot>` (écrit en phase 3).
import { segmentLot } from '../domaine/base/segmentLot';
import type { Plateforme } from '../plateforme/types';

// null = aucun document (photo absente) ; un rejet = panne de lecture (photo indisponible).
export async function lirePhotoLot(
  db: NonNullable<Plateforme['db']> | null,
  numeroLot: string,
): Promise<{ assetId: string } | null> {
  if (db === null) return null;
  const snap = await db.doc('photos/' + segmentLot(numeroLot)).get();
  if (!snap.exists) return null;
  const donnees = snap.data() as { assetId?: unknown } | undefined;
  const id = donnees?.assetId;
  return typeof id === 'string' && id.length > 0 ? { assetId: id } : null;
}
