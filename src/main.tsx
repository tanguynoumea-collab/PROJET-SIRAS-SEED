import { createRoot } from 'react-dom/client';
import './ui/theme/tokens.css';
import './ui/theme/base.css';
import { Shell } from './ui/shell/Shell';

// Le branchement de la plateforme arrive à la tâche suivante.
const racine = document.getElementById('racine');
if (racine) {
  createRoot(racine).render(<Shell />);
}
