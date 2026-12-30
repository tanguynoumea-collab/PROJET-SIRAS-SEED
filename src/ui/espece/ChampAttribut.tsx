// Un champ de la fiche espèce (D-15) : saisie, « Avant : », « Vider » ou « Rétablir ». Aucune règle
// ici : les erreurs et les changements viennent du contrôle du domaine.
import { AlertTriangle } from 'lucide-react';
import { libelleAttribut, texteIllisible } from '../../domaine/especes/affichage';
import type { CleAttribut } from '../../domaine/especes/attributs';
import { estFormule, type AttributEspece } from '../../domaine/especes/modification';
import type { ChampSaisi, Changement } from '../../domaine/especes/saisieEspece';
import { MESSAGE_CASE_FORMULE } from '../../domaine/xlsx/modifierEspece';

/** Les nombres gardent un champ texte : un champ `number` perdrait la virgule et le texte refusé. */
const CLAVIERS: Partial<Record<CleAttribut, 'decimal' | 'numeric'>> = {
  seuilMinimal: 'decimal',
  dureeConservation: 'numeric',
};

interface Props {
  cle: CleAttribut;
  origine: AttributEspece;
  champ: ChampSaisi;
  changement: Changement | undefined;
  erreur: string | undefined;
  /** Valeurs déjà saisies ailleurs, pour les champs texte. */
  propositions: readonly string[];
  desactive: boolean;
  onChanger: (texte: string) => void;
  onVider: () => void;
  onRetablir: () => void;
}

export function ChampAttribut({
  cle,
  origine,
  champ,
  changement,
  erreur,
  propositions,
  desactive,
  onChanger,
  onVider,
  onRetablir,
}: Props) {
  const id = `espece-${cle}`;
  const formule = estFormule(origine);
  const clavier = CLAVIERS[cle];
  // « Sera vidé » se fonde sur le changement : une case relue déjà vide garde `vider` sans rien vider.
  const sera = champ.vider && changement !== undefined;
  const illisible = !formule && !champ.vider && origine.etat === 'illisible';
  const nom = libelleAttribut(cle, 'court');
  const decritPar = [
    erreur !== undefined ? `${id}-erreur` : null,
    formule ? `${id}-formule` : null,
    illisible ? `${id}-illisible` : null,
    changement !== undefined ? `${id}-avant` : null,
  ]
    .filter((x) => x !== null)
    .join(' ');

  return (
    <div className="geste-champ">
      <label htmlFor={id}>{libelleAttribut(cle)}</label>
      <div className="espece-saisie">
        <input
          id={id}
          type="text"
          inputMode={clavier}
          list={clavier === undefined ? `${id}-liste` : undefined}
          autoComplete="off"
          value={champ.vider || formule ? '' : champ.texte}
          disabled={desactive || formule}
          aria-invalid={erreur !== undefined ? true : undefined}
          aria-describedby={decritPar === '' ? undefined : decritPar}
          onChange={(e) => onChanger(e.target.value)}
        />
        {/* Un seul bouton qui change de texte : le focus reste dessus. */}
        {!formule && (sera || (!champ.vider && origine.etat !== 'non_renseigne')) ? (
          <button
            type="button"
            className="btn-secondaire"
            disabled={desactive}
            aria-label={`${sera ? 'Rétablir' : 'Vider'} ${nom}`}
            onClick={sera ? onRetablir : onVider}
          >
            {sera ? 'Rétablir' : 'Vider'}
          </button>
        ) : null}
      </div>
      {clavier === undefined ? (
        <datalist id={`${id}-liste`}>
          {propositions.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
      ) : null}
      {formule ? (
        <p id={`${id}-formule`} className="doux">
          {MESSAGE_CASE_FORMULE}
        </p>
      ) : null}
      {illisible && origine.etat === 'illisible' ? (
        <p id={`${id}-illisible`} className="doux">
          Valeur illisible dans le classeur : {texteIllisible(origine.texte)}
        </p>
      ) : null}
      {erreur !== undefined ? (
        <p id={`${id}-erreur`} className="geste-erreur">
          <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>{erreur}</span>
        </p>
      ) : null}
      {changement !== undefined ? (
        <p id={`${id}-avant`} className="espece-avant">
          {sera ? 'Sera vidé. ' : ''}Avant : {changement.avant}
        </p>
      ) : null}
    </div>
  );
}
