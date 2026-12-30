import { createRoot } from 'react-dom/client';
import './ui/theme/tokens.css';
import './ui/theme/base.css';
import { creerLecteurAnnexe } from './base/annexe';
import { creerDepot } from './base/depot';
import { creerDepotReception } from './base/reception';
import { creerMoteurCanvas } from './plateforme/image/canvasMoteur';
import { resoudrePlateforme } from './plateforme/resoudrePlateforme';
import { baseStore } from './store/baseStore';
import { capacitesStore } from './store/capacitesStore';
import { receptionStore } from './store/receptionStore';
import { gesteStore } from './store/gesteStore';
import { especeStore } from './store/especeStore';
import { sortiesStore } from './store/sortiesStore';
import { Application } from './ui/Application';
import { FrontiereErreur } from './ui/shell/FrontiereErreur';

// Une seule résolution, avant le premier rendu ; le résultat est figé dans le store.
const plateforme = await resoudrePlateforme();
capacitesStore.getState().definir(plateforme);

const racine = document.getElementById('racine');
if (racine) {
  createRoot(racine).render(
    <FrontiereErreur>
      <Application />
    </FrontiereErreur>,
  );
}

// La base s'ouvre après le premier rendu : le squelette « Ouverture de votre base… » s'affiche pendant ce temps.
if (plateforme.mode !== 'hors-claude') {
  const depot = creerDepot({
    db: plateforme.db,
    assets: plateforme.assets,
    lireAssetTexte: plateforme.lireAssetTexte,
    lireAnnexe: creerLecteurAnnexe(fetch.bind(globalThis), document.baseURI),
    horloge: () => new Date(),
    idOnglet: crypto.randomUUID(),
  });
  // La file de réception démarre une seule fois, quand la base est prête : relecture depuis db,
  // reprise des fiches « enregistrement », ménage. Aucun appel à sample.
  const reception = plateforme.db
    ? creerDepotReception({
        db: plateforme.db,
        assets: plateforme.assets,
        horloge: () => new Date(),
      })
    : null;
  let receptionDemarree = false;
  baseStore.subscribe((s) => {
    if (receptionDemarree || s.etat.statut !== 'pret') return;
    receptionDemarree = true;
    void receptionStore.getState().demarrer({
      plateforme,
      reception,
      moteur: creerMoteurCanvas(),
      horloge: () => new Date(),
    });
  });
  // L'écran Sorties reçoit ses dépendances : simple injection, aucune lecture db ni appel réseau.
  sortiesStore.getState().demarrer({ plateforme, horloge: () => new Date() });
  gesteStore.getState().demarrer({ plateforme, horloge: () => new Date() });
  especeStore.getState().demarrer({ plateforme });
  void baseStore.getState().demarrer(depot, plateforme.db);
}
