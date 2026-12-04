// Version de la base en cours et versions précédentes gardées.
import type { Origine, VersionBase } from '../../base/types';
import { useEtatBase } from '../../store/baseStore';

const ORIGINES: Record<Origine, string> = {
  amorcage: 'installation',
  ecriture: 'enregistrement',
  restauration: 'restauration',
};

const FORMAT = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

function quand(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'date inconnue';
  const p = Object.fromEntries(FORMAT.formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year} à ${p.hour}:${p.minute}`;
}

function ligne(v: VersionBase): string {
  return `n° ${v.seq}, enregistrée le ${quand(v.enregistreLe)} (${ORIGINES[v.origine]})`;
}

export function VersionsBase() {
  const etat = useEtatBase();
  return (
    <section aria-labelledby="titre-base">
      <h3 id="titre-base">Votre base</h3>
      {etat.statut !== 'pret' ? (
        <p className="doux">Votre base n&apos;est pas encore ouverte.</p>
      ) : (
        <>
          <p>Version en cours : {ligne(etat.base.version)}</p>
          <p>Versions gardées : {etat.base.precedentes.length + 1}</p>
          {etat.base.precedentes.length > 0 && (
            <ul className="doux">
              {etat.base.precedentes.map((v) => (
                <li key={v.assetId}>Version {ligne(v)}</li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
