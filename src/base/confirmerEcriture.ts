// Queue commune des écritures dans la base (mouvements et gestes) : enregistrement par le dépôt,
// base modifiée, verrou, accusé perdu et relecture finale. Un seul chemin pour les garanties du
// cycle 1 : aucune copie de la logique d'accusé perdu.
// Pas de journal : la reprise relit la base. L'appelant bloque la saisie sur une issue
// 'incertaine' tant que la base n'a pas été relue (un second clic créerait un doublon).
import type { ValeurCellule } from '../domaine/modele/types';
import type { MouvementV2 } from '../domaine/modele/typesV2';
import { MESSAGE_VERROU } from './enregistrerFiche';
import { ErreurDepot, MESSAGES_DEPOT } from './erreurs';
import type { BaseChargee, Depot } from './types';

export type CodeRefusConfirmation =
  | 'base_modifiee'
  | 'verrou_occupe'
  | 'lecture_seule'
  | 'capacite_absente'
  | 'integrite'
  | 'injoignable';

export type IssueConfirmation =
  | {
      type: 'enregistree';
      // null : l'écriture est faite mais la relecture a échoué, la base est à relire (D-03).
      base: BaseChargee | null;
      retrouveeApresCoupure: boolean;
    }
  | { type: 'refusee'; code: CodeRefusConfirmation; message: string; baseRelue?: BaseChargee }
  | { type: 'incertaine' };

const texteDe = (v: ValeurCellule | undefined): string | null =>
  v !== undefined && v.type === 'texte' ? v.valeur : null;

/** Le mouvement relu à la ligne prévue porte-t-il exactement ce qui a été écrit ? */
export function mouvementConforme(
  m: MouvementV2 | undefined,
  valeurs: Readonly<Record<string, ValeurCellule>>,
): boolean {
  if (m === undefined) return false;
  const date = valeurs['Date'];
  const masse = valeurs['Masse (g)'];
  if (date?.type !== 'date' || masse?.type !== 'nombre') return false;
  return (
    m.identifiant === texteDe(valeurs['Identifiant']) &&
    m.date === date.serie &&
    m.typeMouvement === texteDe(valeurs['Type de mouvement']) &&
    m.porteSur === texteDe(valeurs['Porte sur']) &&
    m.masseG !== null &&
    Math.abs(m.masseG - masse.valeur) < 1e-9 &&
    (m.destination ?? null) === texteDe(valeurs['Destination / Chantier']) &&
    (m.remarques ?? null) === texteDe(valeurs['Remarques'])
  );
}

export interface OptionsConfirmation {
  depot: Depot;
  base: BaseChargee;
  messages: { baseChangee: string; nonEnregistre: string };
  /** La base relue après un accusé perdu porte-t-elle exactement ce qui a été écrit ? */
  ecritureRetrouvee: (relu: BaseChargee) => boolean;
}

export async function confirmerEcriture(
  octets: Uint8Array,
  o: OptionsConfirmation,
): Promise<IssueConfirmation> {
  const { depot, base, messages } = o;
  const refus = (
    code: CodeRefusConfirmation,
    message: string,
    extra: { baseRelue?: BaseChargee } = {},
  ): IssueConfirmation => ({ type: 'refusee', code, message, ...extra });

  try {
    await depot.enregistrer(octets, { seqCharge: base.seq, origine: 'ecriture' });
  } catch (e) {
    const code = e instanceof ErreurDepot ? e.code : 'issue_inconnue';
    if (code === 'base_modifiee') {
      try {
        const baseRelue = await depot.charger();
        // D-02 (04.2) : une relecture non confirmée n'est jamais jointe comme base à jour.
        if (baseRelue.repli || !baseRelue.confirmee) {
          return refus('base_modifiee', messages.baseChangee);
        }
        return refus('base_modifiee', messages.baseChangee, { baseRelue });
      } catch {
        return refus('base_modifiee', messages.baseChangee);
      }
    }
    if (code === 'verrou_occupe') return refus('verrou_occupe', MESSAGE_VERROU);
    if (code === 'lecture_seule') return refus('lecture_seule', MESSAGES_DEPOT.lecture_seule);
    if (code === 'capacite_absente') {
      return refus('capacite_absente', MESSAGES_DEPOT.capacite_absente);
    }
    if (code === 'verification') return refus('integrite', MESSAGES_DEPOT.verification);
    // Échec avant set : rien n'est écrit. Seule l'issue inconnue oblige à relire (D-06).
    if (code !== 'issue_inconnue') return refus('injoignable', messages.nonEnregistre);
    // Accusé perdu : la base est relue pour savoir si l'écriture a eu lieu.
    let relu: BaseChargee;
    try {
      relu = await depot.charger();
    } catch {
      return { type: 'incertaine' };
    }
    // Une base en repli ou non confirmée n'est jamais la base à jour : l'issue reste incertaine.
    if (relu.repli || !relu.confirmee) return { type: 'incertaine' };
    if (relu.seq > base.seq && o.ecritureRetrouvee(relu)) {
      return { type: 'enregistree', base: relu, retrouveeApresCoupure: true };
    }
    return refus('injoignable', messages.nonEnregistre, { baseRelue: relu });
  }

  let nouvelle: BaseChargee | null;
  try {
    const relue = await depot.charger();
    nouvelle = relue.repli || !relue.confirmee ? null : relue;
  } catch {
    nouvelle = null;
  }
  return { type: 'enregistree', base: nouvelle, retrouveeApresCoupure: false };
}
