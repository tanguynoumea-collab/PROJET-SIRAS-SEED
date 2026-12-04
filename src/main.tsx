import { createRoot } from 'react-dom/client';
import './ui/theme/tokens.css';
import './ui/theme/base.css';
import { creerLecteurAnnexe } from './base/annexe';
import { creerDepot } from './base/depot';
import { resoudrePlateforme } from './plateforme/resoudrePlateforme';
import { baseStore } from './store/baseStore';
import { capacitesStore } from './store/capacitesStore';
import { Application } from './ui/Application';

// Une seule résolution, avant le premier rendu ; le résultat est figé dans le store.
const plateforme = await resoudrePlateforme();
capacitesStore.getState().definir(plateforme);

const racine = document.getElementById('racine');
if (racine) {
  createRoot(racine).render(<Application />);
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
  void baseStore.getState().demarrer(depot, plateforme.db);
}
