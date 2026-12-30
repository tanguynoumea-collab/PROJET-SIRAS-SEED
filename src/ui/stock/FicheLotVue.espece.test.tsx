// @vitest-environment jsdom
// D-19 : de la fiche d'un lot à la fiche de son espèce. La fiche est montée seule, sans le Shell.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { baseStore } from '../../store/baseStore';
import { sortiesStore } from '../../store/sortiesStore';
import { useUiStore } from '../../store/uiStore';
import { lirePhotoLot } from '../../base/photos';
import { classeurV2, etatPretV2, listesV2, lotV2 } from '../../../tests/fabriques/baseDeTestV2';
import { FicheLotVue } from './FicheLotVue';

vi.mock('../../base/photos');

const uiInitial = useUiStore.getState();
const ouvrirEspece = vi.fn();

beforeEach(() => {
  vi.mocked(lirePhotoLot).mockResolvedValue(null);
  baseStore.setState({ db: {} as never });
  sortiesStore.setState({ permission: () => ({ permis: true, raison: null }) } as never);
  useUiStore.setState({ ouvrirEspece });
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  useUiStore.setState(uiInitial, true);
  baseStore.setState({ etat: { statut: 'chargement' }, depot: null, db: null, baseARelire: false });
});

// TabEspeces : « Alia fictiva » en ligne 2, « Exemplum montanum » en ligne 3.
function monter(espece: string) {
  const listes = listesV2({
    especes: [
      { code: 'ALI', espece: 'Alia fictiva' },
      { code: 'EXA', espece: 'Exemplum montanum' },
    ],
  });
  const lot = lotV2(2, { espece });
  baseStore.setState({ etat: etatPretV2(classeurV2([lot], [], [], listes)) });
  return render(<FicheLotVue ligne={2} />);
}

const bouton = () => screen.queryByRole('button', { name: "Voir l'espèce" });

describe("FicheLotVue : « Voir l'espèce »", () => {
  it("suit l'étiquette et ouvre la ligne de l'espèce dans TabEspeces", () => {
    const { container } = monter('Exemplum montanum');
    const lien = screen.getByRole('button', { name: "Voir l'espèce" });
    expect(container.querySelector('.etiquette')?.nextElementSibling).toBe(lien);
    fireEvent.click(lien);
    expect(ouvrirEspece).toHaveBeenCalledTimes(1);
    expect(ouvrirEspece).toHaveBeenCalledWith(3);
  });

  it('retrouve le nom malgré la casse et les espaces', () => {
    monter('  EXEMPLUM   Montanum ');
    fireEvent.click(screen.getByRole('button', { name: "Voir l'espèce" }));
    expect(ouvrirEspece).toHaveBeenCalledWith(3);
  });

  it.each([
    ['hors de la liste', 'Ignota fictiva'],
    ['non renseignée', ''],
  ])('est absent pour une espèce %s', (_cas, espece) => {
    monter(espece);
    expect(screen.getByRole('button', { name: 'Autres actions' })).toBeTruthy();
    expect(bouton()).toBeNull();
  });
});
