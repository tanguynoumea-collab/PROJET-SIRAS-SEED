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
  mouvements: number;
}

function compte(n: number, mot: string): string {
  return `${new Intl.NumberFormat('fr-FR').format(n)} ${mot}${n > 1 ? 's' : ''}`;
}

export function compterEspeces(n: number): string {
  const s = n > 1 ? 's' : '';
  return `${new Intl.NumberFormat('fr-FR').format(n)} espèce${s} renseignée${s}`;
}

/** Ce que perdrait la restauration d'une base ayant `version` espèces renseignées (D-05). */
export function phrasePerteEspeces(version: number, actuelle: number): string | null {
  const perdues = actuelle - version;
  if (perdues <= 0) return null;
  const suite = perdues > 1 ? 'seront perdues' : 'sera perdue';
  return `Attention : ${compterEspeces(perdues)} ${suite}.`;
}

/** Ce que changerait un retour à `version` par rapport à la base `actuelle`. */
export function phraseEcart(version: Effectifs, actuelle: Effectifs): string {
  const dLots = version.lots - actuelle.lots;
  const dMouvements = version.mouvements - actuelle.mouvements;
  if (dLots === 0 && dMouvements === 0) {
    return `Cette version a le même nombre de lots et de mouvements que votre base actuelle.`;
  }
  const morceaux: { signe: 1 | -1; texte: string }[] = [];
  if (dLots !== 0) {
    morceaux.push({ signe: dLots > 0 ? 1 : -1, texte: compte(Math.abs(dLots), 'lot') });
  }
  if (dMouvements !== 0) {
    morceaux.push({
      signe: dMouvements > 0 ? 1 : -1,
      texte: compte(Math.abs(dMouvements), 'mouvement'),
    });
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
