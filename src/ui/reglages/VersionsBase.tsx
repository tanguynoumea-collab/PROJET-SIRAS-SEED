// Version de la base en cours et versions précédentes gardées.
import { useEtatBase } from '../../store/baseStore';
import { ligneVersion } from '../base/formaterVersion';

export function VersionsBase() {
  const etat = useEtatBase();
  return (
    <section aria-labelledby="titre-base">
      <h3 id="titre-base">Votre base</h3>
      {etat.statut !== 'pret' ? (
        <p className="doux">Votre base n&apos;est pas encore ouverte.</p>
      ) : (
        <>
          <p>Version en cours : {ligneVersion(etat.base.version)}</p>
          <p>Versions gardées : {etat.base.precedentes.length + 1}</p>
          {etat.base.precedentes.length > 0 && (
            <ul className="doux">
              {etat.base.precedentes.map((v) => (
                <li key={v.assetId}>Version {ligneVersion(v)}</li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
