import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { capacitesStore } from '../../store/capacitesStore';
import { NOMS_CAPACITES } from '../../plateforme/types';
import type { StatutCapacite } from '../../plateforme/types';
import { LIBELLES, LIBELLES_STATUT, MESSAGES_MANQUE } from './libellesCapacites';

function IconeStatut({ statut }: { statut: StatutCapacite }) {
  if (statut === 'disponible') {
    return <CheckCircle2 size={20} strokeWidth={1.75} aria-hidden="true" />;
  }
  if (statut === 'indisponible') {
    return <AlertTriangle size={20} strokeWidth={1.75} aria-hidden="true" />;
  }
  return <XCircle size={20} strokeWidth={1.75} aria-hidden="true" />;
}

function classeStatut(statut: StatutCapacite): string {
  if (statut === 'disponible') return 'statut-disponible';
  return statut === 'indisponible' ? 'statut-indisponible' : 'statut-manque';
}

export function EtatApp() {
  const plateforme = capacitesStore((s) => s.plateforme);
  if (!plateforme) return <p className="doux">Ouverture de votre base…</p>;
  const limites = plateforme.limitesSample;
  return (
    <section aria-labelledby="titre-etat">
      <h3 id="titre-etat">État de l&apos;app</h3>
      {plateforme.mode === 'factice' ? (
        <p className="bandeau" role="status">
          Mode développement : adaptateur factice (aucune donnée réelle)
        </p>
      ) : (
        <p className="doux" style={{ marginTop: 'var(--esp-2)' }}>
          Mode : claude.ai
        </p>
      )}
      <div className="etat-liste">
        {NOMS_CAPACITES.map((nom) => {
          const { statut, detail } = plateforme.capacites[nom];
          return (
            <article className="carte etat-ligne" key={nom} data-capacite={nom}>
              <div className={`etat-statut ${classeStatut(statut)}`}>
                <IconeStatut statut={statut} />
              </div>
              <div className="etat-ligne-corps">
                <p className="etat-libelle">{LIBELLES[nom]}</p>
                <p className={`etat-statut ${classeStatut(statut)}`}>{LIBELLES_STATUT[statut]}</p>
                {statut !== 'disponible' && <p>{MESSAGES_MANQUE[nom]}</p>}
                {statut !== 'disponible' && detail && <p className="doux">({detail})</p>}
                {nom === 'sample' && limites?.imagesMax != null && (
                  <p className="doux donnees">Images par lecture : {limites.imagesMax}</p>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
