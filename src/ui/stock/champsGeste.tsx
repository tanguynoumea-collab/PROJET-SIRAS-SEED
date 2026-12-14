// Briques communes des formulaires de geste : messages liés aux champs et champ Date.
import { AlertTriangle, Info } from 'lucide-react';
import type { ChampGeste, ProblemeGeste } from '../../domaine/gestes/types';
import type { FormulaireGeste } from '../../store/gesteStore';

/** Ce que reçoit le corps de chaque geste. */
export interface PropsCorpsGeste {
  formulaire: FormulaireGeste;
  modifier: (champs: Partial<FormulaireGeste>) => void;
  desactive: boolean;
  /** Problèmes visibles du contrôle, répartis par champ. */
  problemes: readonly ProblemeGeste[];
}

export const idProbleme = (champ: ChampGeste, p: ProblemeGeste): string =>
  `geste-${champ}-${p.gravite === 'erreur' ? 'erreur' : 'avertissement'}`;

/** Problèmes d'un champ. */
export const duChamp = (liste: readonly ProblemeGeste[], champ: ChampGeste): ProblemeGeste[] =>
  liste.filter((p) => p.champ === champ);

/** Attributs d'accessibilité d'un champ : invalide s'il y a une erreur, relié à ses messages. */
export function ariaChamp(
  liste: readonly ProblemeGeste[],
  champ: ChampGeste,
): { 'aria-invalid': true | undefined; 'aria-describedby': string | undefined } {
  const ids = [
    ...new Set(
      [
        ...liste.filter((p) => p.gravite === 'erreur'),
        ...liste.filter((p) => p.gravite !== 'erreur'),
      ].map((p) => idProbleme(champ, p)),
    ),
  ];
  return {
    'aria-invalid': liste.some((p) => p.gravite === 'erreur') ? true : undefined,
    'aria-describedby': ids.length > 0 ? ids.join(' ') : undefined,
  };
}

/** Messages d'un champ, regroupés par gravité (un seul élément par id). */
export function MessagesChamp({
  liste,
  champ,
}: {
  liste: readonly ProblemeGeste[];
  champ: ChampGeste;
}) {
  const groupes = new Map<string, { gravite: ProblemeGeste['gravite']; message: string }>();
  for (const p of liste) {
    const id = idProbleme(champ, p);
    const existant = groupes.get(id);
    if (existant) existant.message += ` ${p.message}`;
    else groupes.set(id, { gravite: p.gravite, message: p.message });
  }
  return (
    <>
      {[...groupes.entries()].map(([id, g]) =>
        g.gravite === 'erreur' ? (
          <p key={id} id={id} className="geste-erreur">
            <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{g.message}</span>
          </p>
        ) : (
          <p key={id} id={id} className="geste-avertissement">
            <Info size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{g.message}</span>
          </p>
        ),
      )}
    </>
  );
}

/** Champ Date du geste (le libellé change selon le geste). */
export function ChampDate({
  libelle,
  formulaire,
  modifier,
  desactive,
  problemes,
}: PropsCorpsGeste & { libelle: string }) {
  const liste = duChamp(problemes, 'date');
  return (
    <div className="geste-champ">
      <label htmlFor="geste-date">{libelle}</label>
      <input
        id="geste-date"
        type="date"
        value={formulaire.dateIso}
        disabled={desactive}
        {...ariaChamp(liste, 'date')}
        onChange={(e) => modifier({ dateIso: e.target.value })}
      />
      <MessagesChamp liste={liste} champ="date" />
    </div>
  );
}
