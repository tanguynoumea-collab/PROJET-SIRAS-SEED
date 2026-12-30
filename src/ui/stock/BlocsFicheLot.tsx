// Blocs de la fiche d'un lot (DESIGN_PLAN §15.4, §15.6) : Mouvements et Tests (trois lignes puis
// « Voir tout »), puis Renseignements (§16.4).
import { Fragment, useState } from 'react';
import type { RefObject } from 'react';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight } from 'lucide-react';
import type {
  LigneMouvementFiche,
  LigneTestFiche,
  Renseignement,
} from '../../domaine/fiche/ficheLot';

const VISIBLES = 3;

function Repliable<T>({
  lignes,
  rendu,
  cle,
}: {
  lignes: readonly T[];
  rendu: (l: T) => React.ReactNode;
  cle: (l: T) => number;
}) {
  const [tout, setTout] = useState(false);
  const montrees = tout ? lignes : lignes.slice(0, VISIBLES);
  return (
    <>
      <ul className="fiche-lignes">
        {montrees.map((l) => (
          <li key={cle(l)}>{rendu(l)}</li>
        ))}
      </ul>
      {lignes.length > VISIBLES ? (
        <button type="button" className="btn btn-discret" onClick={() => setTout(!tout)}>
          {tout ? 'Voir moins' : `Voir tout (${lignes.length})`}
        </button>
      ) : null}
    </>
  );
}

function IconeMouvement({ m }: { m: LigneMouvementFiche }) {
  const props = { size: 16, strokeWidth: 1.75, 'aria-hidden': true } as const;
  if (m.typeLibelle.startsWith('Ajustement')) return <ArrowLeftRight {...props} />;
  return m.entree ? <ArrowDownLeft {...props} /> : <ArrowUpRight {...props} />;
}

export function BlocMouvements({ lignes }: { lignes: readonly LigneMouvementFiche[] }) {
  return (
    <section className="fiche-bloc" aria-labelledby="fiche-mouvements">
      <h3 id="fiche-mouvements">Mouvements ({lignes.length})</h3>
      {lignes.length === 0 ? (
        <p className="doux">Aucun mouvement</p>
      ) : (
        <Repliable
          lignes={lignes}
          cle={(m) => m.ligne}
          rendu={(m) => (
            <div className="fiche-ligne">
              <span className="fiche-ligne-type">
                <IconeMouvement m={m} />
                {`${m.typeLibelle}${m.detail ? ' · ' + m.detail : ''}`}
              </span>
              <span className="donnees doux fiche-ligne-date">{m.date ?? ''}</span>
              <span className="donnees fiche-ligne-valeur">
                {m.masseTexte}
                {m.brut ? <span className="doux"> brut</span> : null}
              </span>
            </div>
          )}
        />
      )}
    </section>
  );
}

export function BlocTests({
  lignes,
  onSaisirTest,
  boutonRef,
  raisonTest = null,
}: {
  lignes: readonly LigneTestFiche[];
  /** Absent (lot clôturé) : aucun bouton de saisie. */
  onSaisirTest?: () => void;
  boutonRef?: RefObject<HTMLButtonElement | null>;
  /** Pourquoi la saisie d'un test attend (10.1 D-04) ; `null` : elle peut s'ouvrir. */
  raisonTest?: string | null;
}) {
  return (
    <section className="fiche-bloc" aria-labelledby="fiche-tests">
      <h3 id="fiche-tests">Tests ({lignes.length})</h3>
      {onSaisirTest !== undefined ? (
        <>
          <p>
            <button
              type="button"
              ref={boutonRef}
              className="btn btn-secondaire"
              disabled={raisonTest !== null}
              aria-describedby={raisonTest !== null ? 'fiche-raison-test' : undefined}
              onClick={onSaisirTest}
            >
              Saisir un test
            </button>
          </p>
          {raisonTest !== null ? (
            <p id="fiche-raison-test" className="doux">
              {raisonTest}
            </p>
          ) : null}
        </>
      ) : null}
      {lignes.length === 0 ? (
        <p className="doux">Aucun test</p>
      ) : (
        <Repliable
          lignes={lignes}
          cle={(t) => t.ligne}
          rendu={(t) => (
            <div className="fiche-ligne">
              <span className="fiche-ligne-type">
                {`${t.typeLibelle}${t.dernier ? ' · dernier' : ''}`}
              </span>
              <span className="donnees doux fiche-ligne-date">{t.date ?? ''}</span>
              <span className="donnees fiche-ligne-valeur">{t.valeurTexte}</span>
            </div>
          )}
        />
      )}
    </section>
  );
}

/** Ce qui est enregistré sur le lot (D-01) ; rien à montrer, pas de bloc. */
export function BlocRenseignements({
  lignes,
  onOuvrirLot,
}: {
  lignes: readonly Renseignement[];
  onOuvrirLot: (ligne: number) => void;
}) {
  if (lignes.length === 0) return null;
  return (
    <section className="fiche-bloc" aria-labelledby="fiche-renseignements">
      <h3 id="fiche-renseignements">Renseignements</h3>
      <dl className="fiche-qualite">
        {lignes.map(({ libelle, valeur, ligneLot }) => (
          <Fragment key={libelle}>
            <dt>{libelle}</dt>
            <dd>
              {ligneLot === undefined ? (
                valeur
              ) : (
                <button
                  type="button"
                  className="lien-carte"
                  aria-label={`Ouvrir le lot ${valeur}`}
                  onClick={() => onOuvrirLot(ligneLot)}
                >
                  {valeur}
                </button>
              )}
            </dd>
          </Fragment>
        ))}
      </dl>
    </section>
  );
}
