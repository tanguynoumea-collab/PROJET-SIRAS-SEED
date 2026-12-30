// @vitest-environment jsdom
// Du tableau de bord au fichier téléchargé, dans le Shell (TEST-201) : dépôt factice, vraie écriture
// du classeur, vraie préparation de l'export. Seul l'enregistrement du fichier est remplacé.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { validerExportSiras } from '../../domaine/base/signature';
import type { Plateforme } from '../../plateforme/types';
import { baseStore } from '../../store/baseStore';
import { capacitesStore } from '../../store/capacitesStore';
import { especeStore } from '../../store/especeStore';
import { useUiStore } from '../../store/uiStore';
import { creerBancEspece } from '../../../tests/fabriques/bancEspece';
import { Shell } from '../shell/Shell';

const ALPHA = 'Genre-test alpha';
/** Les écritures d'un classeur entier sont lentes. */
const ATTENTE = { timeout: 20_000 };
const DUREE_TEST = 90_000;

const save = vi.fn<(fichier: { filename: string; data: Blob }) => Promise<{ status: string }>>(
  async () => ({ status: 'saved' }),
);
const capacite = (nom: string) => ({ nom, statut: 'disponible' });
const plateforme = {
  capacites: {
    sample: capacite('sample'),
    assets: capacite('assets'),
    db: capacite('db'),
    downloads: capacite('downloads'),
  },
  limitesSample: null,
  downloads: { save },
} as unknown as Plateforme;

beforeAll(async () => {
  // Le Blob de jsdom n'a ni `text` ni `arrayBuffer` : ni le dépôt ni le test ne pourraient relire.
  vi.stubGlobal('Blob', (await import('node:buffer')).Blob);
});
afterAll(() => {
  vi.unstubAllGlobals();
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  // Le jour de la base fictive (AUJOURDHUI_SYNTHESE).
  vi.setSystemTime(new Date(2026, 11, 4, 9));
  save.mockClear();
  baseStore.setState({ ecritureEnCours: null, baseARelire: false });
  capacitesStore.setState({ etat: 'pret', plateforme });
  especeStore.getState().demarrer({ plateforme });
});
afterEach(() => {
  cleanup();
  especeStore.setState(especeStore.getInitialState(), true);
  capacitesStore.setState({ etat: 'chargement', plateforme: null });
  baseStore.setState({ etat: { statut: 'chargement' }, depot: null, ecritureEnCours: null });
  useUiStore.getState().aller('reception');
  location.hash = '';
  vi.useRealTimers();
});

const bouton = (nom: string | RegExp) =>
  screen.getByRole<HTMLButtonElement>('button', { name: nom });

describe('parcours jusqu’au fichier exporté', () => {
  it(
    'tableau de bord, espèce, nouveau seuil, export : le fichier reçu est valide et le porte',
    async () => {
      const b = await creerBancEspece();
      const seuilDe = (especes: typeof b.base.classeurV2.attributsEspeces) =>
        especes.find((a) => a.espece === ALPHA)!.seuilMinimal;
      expect(seuilDe(b.base.classeurV2.attributsEspeces)).toEqual({
        etat: 'renseigne',
        valeur: 5000,
      });
      baseStore.setState({ depot: b.depot });
      baseStore.getState().remplacer(b.base);
      useUiStore.getState().aller('tableau');
      render(<Shell />);

      fireEvent.click(bouton(`Ouvrir la fiche de ${ALPHA}`));
      fireEvent.click(bouton('Modifier les attributs'));
      fireEvent.change(screen.getByLabelText('Seuil minimal (g)'), { target: { value: '250,5' } });
      fireEvent.click(bouton('Enregistrer les attributs'));
      await screen.findByText('Attributs enregistrés', {}, ATTENTE);

      fireEvent.click(bouton("Exporter l'Excel"));
      const telecharger = await screen.findByRole<HTMLButtonElement>(
        'button',
        { name: 'Télécharger le classeur Excel' },
        ATTENTE,
      );
      await waitFor(() => expect(telecharger.disabled).toBe(false), ATTENTE);
      fireEvent.click(telecharger);

      expect(save).toHaveBeenCalledTimes(1);
      const { filename, data } = save.mock.calls[0]![0];
      expect(filename).toMatch(/\.xlsx$/);
      const recu = await validerExportSiras(new Uint8Array(await data.arrayBuffer()));
      if (!recu.ok) throw new Error(`Export refusé : ${JSON.stringify(recu)}`);
      expect(seuilDe(recu.classeurV2.attributsEspeces)).toEqual({
        etat: 'renseigne',
        valeur: 250.5,
      });
    },
    DUREE_TEST,
  );
});
