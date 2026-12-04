import { createRoot } from 'react-dom/client';

// Page minimale : le shell arrive au plan 01-06.
const racine = document.getElementById('racine');
if (racine) {
  createRoot(racine).render(<p>SIRAS Graines</p>);
}
