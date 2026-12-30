import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useEtatBase } from '../../store/baseStore';
import { useNombreManquantes } from '../../store/capacitesStore';
import { useEcran } from '../../store/uiStore';
import { EmplacementAVenir, TITRES } from './EmplacementAVenir';
import { BandeauRefus } from './BandeauRefus';
import { CompteurLots, EtatBase } from './EtatBase';
import { FrontiereErreur } from './FrontiereErreur';
import { Rail } from './Rail';
import { ID_TITRE_ECRAN } from './titreEcran';
import { useDefilement } from '../navigation/defilement';
import { MemoireEcrans } from '../navigation/memoireEcrans';
import { Diagnostic } from '../diagnostic/Diagnostic';
import { PageReglages } from '../reglages/PageReglages';
import { EcranExport } from '../export/EcranExport';
import { EcranStock } from '../stock/EcranStock';
import { EcranAide } from '../aide/EcranAide';
import { EcranReception } from '../reception/EcranReception';
import { EcranSorties } from '../sorties/EcranSorties';
import { EcranTableau } from '../tableau/EcranTableau';
import { EcranEspece } from '../espece/EcranEspece';

function Pastille() {
  const manquantes = useNombreManquantes();
  const etat = useEtatBase();
  // Base refusée : l'en-tête ne dit pas que tout va bien (D-13).
  if (manquantes === 0 && etat.statut === 'erreur' && etat.code === 'format_ancien') {
    return (
      <a className="pastille pastille-attention" href="#reglages">
        <AlertTriangle size={18} strokeWidth={1.75} aria-hidden="true" />
        Base à l'ancien format
      </a>
    );
  }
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
  useDefilement();
  const ecran = useEcran();
  return (
    <div className="shell">
      <Rail />
      <div className="contenu">
        <header className="entete">
          <h1 className="entete-titre">SIRAS Seed</h1>
          <CompteurLots />
          <Pastille />
        </header>
        <main className="zone">
          <EtatBase />
          <BandeauRefus />
          <h2 id={ID_TITRE_ECRAN} tabIndex={-1} style={{ marginBottom: 'var(--esp-4)' }}>
            {TITRES[ecran]}
          </h2>
          {/* Au-dessus de la frontière : sa clé change avec l’écran. */}
          <MemoireEcrans>
            <FrontiereErreur key={ecran}>
              {ecran === 'reglages' ? (
                <PageReglages />
              ) : ecran === 'stock' ? (
                <EcranStock />
              ) : ecran === 'tableau' ? (
                <EcranTableau />
              ) : ecran === 'espece' ? (
                <EcranEspece />
              ) : ecran === 'export' ? (
                <EcranExport />
              ) : ecran === 'reception' ? (
                <EcranReception />
              ) : ecran === 'sorties' ? (
                <EcranSorties />
              ) : ecran === 'diagnostic' ? (
                <Diagnostic />
              ) : ecran === 'aide' ? (
                <EcranAide />
              ) : (
                <EmplacementAVenir ecran={ecran} />
              )}
            </FrontiereErreur>
          </MemoireEcrans>
        </main>
      </div>
    </div>
  );
}
