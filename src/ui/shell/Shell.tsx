import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useNombreManquantes } from '../../store/capacitesStore';
import { useEcran } from '../../store/uiStore';
import { EmplacementAVenir, TITRES } from './EmplacementAVenir';
import { Rail } from './Rail';
import { Diagnostic } from '../diagnostic/Diagnostic';
import { EtatApp } from '../reglages/EtatApp';

function Pastille() {
  const manquantes = useNombreManquantes();
  if (manquantes === 0) {
    return (
      <a className="pastille pastille-ok" href="#reglages">
        <CheckCircle2 size={18} strokeWidth={1.75} aria-hidden="true" />
        Tout est disponible
      </a>
    );
  }
  return (
    <a className="pastille pastille-attention" href="#reglages">
      <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
      {manquantes} {manquantes > 1 ? 'capacités manquantes' : 'capacité manquante'}
    </a>
  );
}

export function Shell() {
  const ecran = useEcran();
  return (
    <div className="shell">
      <Rail />
      <div className="contenu">
        <header className="entete">
          <h1 className="entete-titre">SIRAS Graines</h1>
          <Pastille />
        </header>
        <main className="zone">
          <h2 style={{ marginBottom: 'var(--esp-4)' }}>{TITRES[ecran]}</h2>
          {ecran === 'reglages' ? (
            <EtatApp />
          ) : ecran === 'diagnostic' ? (
            <Diagnostic />
          ) : (
            <EmplacementAVenir ecran={ecran} />
          )}
        </main>
      </div>
    </div>
  );
}
