// Corps du geste « Enregistrer le tri » et « Enregistrer la masse triée » : masse puis date.
import { ariaChamp, ChampDate, duChamp, MessagesChamp } from './champsGeste';
import type { PropsCorpsGeste } from './champsGeste';

export function GesteTri(props: PropsCorpsGeste) {
  const { formulaire, modifier, desactive, problemes } = props;
  const masse = duChamp(problemes, 'masse');
  return (
    <>
      <div className="geste-champ">
        <label htmlFor="geste-masse">Masse triée (g)</label>
        <input
          id="geste-masse"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={formulaire.masseTexte}
          disabled={desactive}
          {...ariaChamp(masse, 'masse')}
          onChange={(e) => modifier({ masseTexte: e.target.value })}
        />
        <MessagesChamp liste={masse} champ="masse" />
      </div>
      <ChampDate libelle="Date de tri" {...props} />
    </>
  );
}
