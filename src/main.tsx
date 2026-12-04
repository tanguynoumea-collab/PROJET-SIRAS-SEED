import { createRoot } from 'react-dom/client';
import './ui/theme/tokens.css';
import './ui/theme/base.css';
import { resoudrePlateforme } from './plateforme/resoudrePlateforme';
import { capacitesStore } from './store/capacitesStore';
import { Application } from './ui/Application';

// Une seule résolution, avant le premier rendu ; le résultat est figé dans le store.
const plateforme = await resoudrePlateforme();
capacitesStore.getState().definir(plateforme);

const racine = document.getElementById('racine');
if (racine) {
  createRoot(racine).render(<Application />);
}
