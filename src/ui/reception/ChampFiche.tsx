// Un champ de la fiche à valider : état sûr / à vérifier / en erreur, transcription brute,
// problèmes, candidats de liste, « Garder mon texte » et unité des masses.
import { AlertTriangle, CircleAlert } from 'lucide-react';
import type { ChampSaisie, Probleme } from '../../domaine/controles/types';
import type { IndiceChamp } from '../../domaine/fiche-papier/versSaisie';
import './validation.css';

const MAX_CANDIDATS = 5;

interface Props {
  champ: ChampSaisie;
  libelle: string;
  valeur: string;
  indice?: IndiceChamp;
  problemes: readonly Probleme[];
  horsListe: boolean;
  multiligne?: boolean;
  /** Mention sous le libellé, par exemple « non enregistré dans l'Excel ». */
  note?: string;
  /** Vrai après une tentative de validation : les erreurs deviennent des alertes. */
  alerte?: boolean;
  /** Fiche verrouillée (enregistrement en cours ou à vérifier) : plus rien ne se modifie. */
  desactive?: boolean;
  unite?: { valeur: string | undefined; onChange(u: 'kg' | 'g'): void };
  onChange(v: string): void;
  onGarderTexte?(): void;
  onCadrer(champ: ChampSaisie): void;
}

export function ChampFiche(props: Props) {
  const { champ, libelle, valeur, indice, problemes, horsListe, multiligne, unite } = props;
  const desactive = props.desactive === true;
  const erreurs = problemes.filter((p) => p.gravite === 'erreur');
  const avertissements = problemes.filter((p) => p.gravite === 'avertissement');
  const douteux =
    indice?.confiance === 'a_verifier' ||
    indice?.confiance === 'illisible' ||
    problemes.some((p) => p.gravite !== 'info');
  const etat = erreurs.length > 0 ? 'erreur' : douteux ? 'verifier' : 'sur';
  const id = `champ-${champ}`;
  const brut = indice?.brut ?? null;
  const candidats = [...new Set(problemes.flatMap((p) => p.candidats ?? []))].slice(
    0,
    MAX_CANDIDATS,
  );
  const aCandidats = problemes.some((p) => p.candidats !== undefined);
  const actions = problemes.flatMap((p) => (p.action !== undefined ? [p.action] : []));
  const Champ = multiligne === true ? 'textarea' : 'input';

  return (
    <div className={`champ-fiche champ-${etat}`} data-champ={champ}>
      <div className="champ-ligne">
        <label htmlFor={id} className="champ-libelle">
          {libelle}
        </label>
        {etat !== 'sur' ? (
          <AlertTriangle aria-hidden="true" size={16} className="champ-icone" />
        ) : null}
        {horsListe ? <span className="champ-hors-liste">hors liste</span> : null}
      </div>
      {props.note !== undefined ? <p className="champ-note">{props.note}</p> : null}
      <div className="champ-saisie">
        <Champ
          id={id}
          className="champ-entree donnees"
          value={valeur}
          disabled={desactive}
          aria-invalid={etat === 'erreur' ? true : undefined}
          onChange={(e) => props.onChange(e.target.value)}
          onFocus={() => props.onCadrer(champ)}
        />
        {unite !== undefined ? (
          <select
            className="champ-unite"
            aria-label={`Unité de ${libelle}`}
            value={unite.valeur ?? ''}
            disabled={desactive}
            onChange={(e) => {
              const v = e.target.value;
              if (v === 'kg' || v === 'g') unite.onChange(v);
            }}
          >
            <option value="" disabled>
              kg ou g ?
            </option>
            <option value="kg">kg</option>
            <option value="g">g</option>
          </select>
        ) : null}
      </div>
      {brut !== null && etat !== 'sur' ? (
        <p className="champ-brut donnees">lu : « {brut} »</p>
      ) : null}
      {[...erreurs, ...avertissements].map((p) => (
        <p
          key={p.code + p.message}
          className={p.gravite === 'erreur' ? 'champ-message-erreur' : 'champ-message-avert'}
          role={props.alerte === true && p.gravite === 'erreur' ? 'alert' : undefined}
        >
          <CircleAlert aria-hidden="true" size={14} /> {p.message}
        </p>
      ))}
      {aCandidats ? (
        <div className="champ-candidats">
          {candidats.map((c) => (
            <button
              key={c}
              type="button"
              className="btn-secondaire"
              disabled={desactive}
              onClick={() => props.onChange(c)}
            >
              {c}
            </button>
          ))}
          {props.onGarderTexte !== undefined && !horsListe ? (
            <button
              type="button"
              className="btn-secondaire champ-garder"
              disabled={desactive}
              onClick={props.onGarderTexte}
            >
              Garder mon texte
            </button>
          ) : null}
        </div>
      ) : null}
      {actions.map((a) => (
        <button
          key={a.libelle}
          type="button"
          className="btn-secondaire"
          disabled={desactive}
          onClick={() => props.onChange(a.valeur)}
        >
          {a.libelle}
        </button>
      ))}
    </div>
  );
}
