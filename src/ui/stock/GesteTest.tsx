// Corps du geste « Saisir un test » : type, date, puis la valeur qui dépend du type.
import { ariaChamp, ChampDate, duChamp, MessagesChamp } from './champsGeste';
import type { PropsCorpsGeste } from './champsGeste';

export function GesteTest(props: PropsCorpsGeste) {
  const { formulaire, modifier, desactive, problemes } = props;
  const type = duChamp(problemes, 'type');
  const valeur = duChamp(problemes, 'valeur');
  const comptage = formulaire.typeTest === 'comptage';
  return (
    <>
      <div className="geste-champ">
        <label htmlFor="geste-type">Type</label>
        <select
          id="geste-type"
          value={formulaire.typeTest}
          disabled={desactive}
          {...ariaChamp(type, 'type')}
          onChange={(e) =>
            modifier({
              typeTest: e.target.value as 'comptage' | 'germination' | '',
              valeurTexte: '',
            })
          }
        >
          <option value="comptage">Comptage</option>
          <option value="germination">Germination</option>
        </select>
        <MessagesChamp liste={type} champ="type" />
      </div>
      <ChampDate libelle="Date" {...props} />
      {formulaire.typeTest !== '' ? (
        <div className="geste-champ">
          <label htmlFor="geste-valeur">
            {comptage ? 'Graines par gramme' : 'Taux de germination (%)'}
          </label>
          <input
            id="geste-valeur"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={formulaire.valeurTexte}
            disabled={desactive}
            {...ariaChamp(valeur, 'valeur')}
            onChange={(e) => modifier({ valeurTexte: e.target.value })}
          />
          <MessagesChamp liste={valeur} champ="valeur" />
        </div>
      ) : null}
    </>
  );
}
