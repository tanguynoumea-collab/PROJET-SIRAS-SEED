declare const __SPIKE_VERSION__: number;

const racine = document.getElementById('app');
if (racine) {
  if (!('claude' in window) || !window.claude) {
    racine.textContent = 'Ouvrez cette page dans Claude';
  } else {
    const titre = document.createElement('h1');
    titre.textContent = `Spike SIRAS — version ${__SPIKE_VERSION__}`;
    racine.appendChild(titre);
  }
}
