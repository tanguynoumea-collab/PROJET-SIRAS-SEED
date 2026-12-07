import './aide.css';
import { SECTIONS_AIDE } from './contenuAide';

export function EcranAide() {
  return (
    <>
      <p className="doux">
        Chaque geste en quelques étapes. Le guide d'installation est dans le dépôt (GUIDE.md).
      </p>
      {SECTIONS_AIDE.map(({ id, titre, liste, lignes, note }) => {
        const items = lignes.map((l) => <li key={l}>{l}</li>);
        return (
          <section key={id} className="carte aide-section" aria-labelledby={`aide-${id}`}>
            <h3 id={`aide-${id}`}>{titre}</h3>
            {liste === 'numerotee' ? (
              <ol className="aide-liste">{items}</ol>
            ) : (
              <ul className="aide-liste">{items}</ul>
            )}
            {note !== undefined ? <p className="doux">{note}</p> : null}
          </section>
        );
      })}
    </>
  );
}
