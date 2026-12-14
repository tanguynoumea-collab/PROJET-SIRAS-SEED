// Mise en forme partagée des versions de la base (Réglages, bandeaux).
import type { Origine, VersionBase } from '../../base/types';

const ORIGINES: Record<Origine, string> = {
  amorcage: 'installation',
  ecriture: 'enregistrement',
  restauration: 'restauration',
};

const FORMAT = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function quand(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'date inconnue';
  const p = Object.fromEntries(FORMAT.formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year} à ${p.hour}:${p.minute}`;
}

export function ligneVersion(v: VersionBase): string {
  return `n° ${v.seq}, enregistrée le ${quand(v.enregistreLe)} (${ORIGINES[v.origine]})`;
}

interface Effectifs {
  lots: number;
  sorties: number;
}

function compte(n: number, mot: string): string {
  return `${new Intl.NumberFormat('fr-FR').format(n)} ${mot}${n > 1 ? 's' : ''}`;
}

/** Ce que changerait un retour à `version` par rapport à la base `actuelle`. */
export function phraseEcart(
  version: Effectifs,
  actuelle: Effectifs,
  mot: 'sortie' | 'mouvement' = 'sortie',
): string {
  const dLots = version.lots - actuelle.lots;
  const dSorties = version.sorties - actuelle.sorties;
  if (dLots === 0 && dSorties === 0) {
    return `Cette version a le même nombre de lots et de ${mot}s que votre base actuelle.`;
  }
  const morceaux: { signe: 1 | -1; texte: string }[] = [];
  if (dLots !== 0) {
    morceaux.push({ signe: dLots > 0 ? 1 : -1, texte: compte(Math.abs(dLots), 'lot') });
  }
  if (dSorties !== 0) {
    morceaux.push({ signe: dSorties > 0 ? 1 : -1, texte: compte(Math.abs(dSorties), mot) });
  }
  const groupes: string[] = [];
  for (const verbe of [
    { signe: -1 as const, mot: 'retirera' },
    { signe: 1 as const, mot: 'ajoutera' },
  ]) {
    const textes = morceaux.filter((m) => m.signe === verbe.signe).map((m) => m.texte);
    if (textes.length > 0) groupes.push(`${verbe.mot} ${textes.join(' et ')}`);
  }
  return `Revenir à cette version ${groupes.join(' et ')}.`;
}
