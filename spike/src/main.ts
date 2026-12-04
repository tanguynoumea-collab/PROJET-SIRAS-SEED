import { installerZoneJson } from './resultats';
import { s1, s2, s3, s3b, s3c, s4a, s4b, s5, s6, s7, s8 } from './tests';

const racine = document.getElementById('app');
if (racine) {
  if (!('claude' in window) || !window.claude) {
    racine.textContent = 'Ouvrez cette page dans Claude';
  } else {
    void demarrer(racine);
  }
}

function bouton(parent: HTMLElement, libelle: string, action: () => Promise<void>): void {
  const b = document.createElement('button');
  b.textContent = libelle;
  b.addEventListener('click', () => {
    b.disabled = true;
    // les gestes utilisateur (photo, téléchargement) doivent partir du clic : pas d'attente avant
    void action().finally(() => (b.disabled = false));
  });
  parent.appendChild(b);
}

async function demarrer(racine: HTMLElement): Promise<void> {
  const titre = document.createElement('h1');
  titre.textContent = `Spike SIRAS — version ${__SPIKE_VERSION__}`;
  racine.appendChild(titre);

  const actions = document.createElement('div');
  racine.appendChild(actions);
  bouton(actions, 'Lancer S1 à S4', async () => {
    await s1();
    await s2();
    await s3();
    await s3b();
    await s3c();
    await s4b();
  });
  bouton(actions, 'S6 : télécharger', s6);
  bouton(actions, 'S7 page entière', () => s7('page'));
  bouton(actions, 'S7 bandeaux', () => s7('bandeaux'));
  bouton(actions, "S8 : je suis sur l'app mobile", s8);
  installerZoneJson(racine);

  await s4a();
  if (__SPIKE_VERSION__ === 2) await s5();
}
