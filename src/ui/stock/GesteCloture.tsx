// Corps du geste « Clôturer le lot » : clôture, motif (éliminé) ou lot de destination (fusionné),
// date. Le récapitulatif de la masse est affiché par le panneau, juste avant le bouton.
import { CLOTURES_SAISIES } from '../../domaine/gestes/controlerCloture';
import type { ClotureSaisie } from '../../domaine/gestes/types';
import type { FamilleStatut } from '../../domaine/stock/vueLots';
import { useEtatBase } from '../../store/baseStore';
import { ChampLot } from '../sorties/ChampLot';
import { ariaChamp, ChampDate, duChamp, MessagesChamp } from './champsGeste';
import type { PropsCorpsGeste } from './champsGeste';

export const TEXTE_FUSION_RESERVEE = "La fusion n'est proposée que pour un lot Disponible.";

export function GesteCloture(props: PropsCorpsGeste & { famille: FamilleStatut | null }) {
  const { formulaire, modifier, desactive, problemes, famille } = props;
  const etat = useEtatBase();
  const listes = etat.statut === 'pret' ? etat.base.classeurV2?.listes : undefined;
  const motifs = listes?.motifs ?? [];
  const fusionPossible = famille === 'disponible';
  const clotures = CLOTURES_SAISIES.filter(
    (c) => (listes?.clotures ?? []).includes(c) && (c !== 'Fusionné' || fusionPossible),
  );
  const cloture = duChamp(problemes, 'cloture');
  const motif = duChamp(problemes, 'motif');
  const destination = duChamp(problemes, 'destination');
  const erreurDestination = destination.some((p) => p.gravite === 'erreur');
  const idsDestination = [
    ...new Set(
      destination.map(
        (p) => `geste-destination-${p.gravite === 'erreur' ? 'erreur' : 'avertissement'}`,
      ),
    ),
  ];

  return (
    <>
      <div className="geste-champ">
        <label htmlFor="geste-cloture">Clôture</label>
        <select
          id="geste-cloture"
          value={formulaire.cloture}
          disabled={desactive}
          {...ariaChamp(cloture, 'cloture')}
          onChange={(e) => modifier({ cloture: e.target.value as ClotureSaisie | '' })}
        >
          <option value="">Choisir…</option>
          {clotures.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <MessagesChamp liste={cloture} champ="cloture" />
        {famille !== null && !fusionPossible ? (
          <p className="doux">{TEXTE_FUSION_RESERVEE}</p>
        ) : null}
      </div>
      {formulaire.cloture === 'Éliminé' ? (
        <div className="geste-champ">
          <label htmlFor="geste-motif">Motif</label>
          <select
            id="geste-motif"
            value={formulaire.motif}
            disabled={desactive}
            {...ariaChamp(motif, 'motif')}
            onChange={(e) => modifier({ motif: e.target.value })}
          >
            <option value="">Choisir…</option>
            {motifs.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <MessagesChamp liste={motif} champ="motif" />
        </div>
      ) : null}
      {formulaire.cloture === 'Fusionné' ? (
        <div className="geste-champ">
          <ChampLot
            id="geste-destination"
            libelle="Fusionné dans"
            valeur={formulaire.destination}
            desactive={desactive}
            invalide={erreurDestination}
            decritPar={idsDestination.length > 0 ? idsDestination.join(' ') : undefined}
            onChange={(identifiant) => modifier({ destination: identifiant })}
          />
          <MessagesChamp liste={destination} champ="destination" />
        </div>
      ) : null}
      <ChampDate libelle="Date de clôture" {...props} />
    </>
  );
}
