// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LigneSeuil, SousLeSeuil } from '../../domaine/stock/syntheseTypes';
import { SousLeSeuilCarte } from './SousLeSeuilCarte';

afterEach(cleanup);

const folium: LigneSeuil = {
  cle: 'folium rubrum',
  ligne: 2,
  espece: 'Folium rubrum',
  trieG: 118,
  seuilG: 500,
  rapport: 118 / 500,
  aVerifier: false,
  visuel: { filtre: { espece: 'Folium rubrum', enStock: true }, nombre: 2 },
};
const herba: LigneSeuil = {
  cle: 'herba absens',
  ligne: 3,
  espece: 'Herba absens',
  trieG: 0,
  seuilG: 200,
  rapport: 0,
  aVerifier: false,
  visuel: null,
};

function afficher(extra: Partial<SousLeSeuil> = {}) {
  const onOuvrirEspece = vi.fn();
  const rendu = render(
    <SousLeSeuilCarte
      valeur={{ suivies: 14, sous: [], illisibles: [], ...extra }}
      onOuvrirEspece={onOuvrirEspece}
    />,
  );
  return { ...rendu, onOuvrirEspece };
}

describe('SousLeSeuilCarte', () => {
  it("premier jour : dit pourquoi il n'y a pas de réponse, sans bouton", () => {
    afficher({ suivies: 0 });
    expect(screen.getByText("Aucune espèce n'a encore de seuil minimal")).toBeTruthy();
    expect(screen.getByText(/Dès qu'un seuil est renseigné/)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByText(/espèces suivies$/)).toBeNull();
  });

  it('tout va bien', () => {
    afficher();
    expect(
      screen.getByText('Toutes les espèces suivies sont au-dessus de leur seuil'),
    ).toBeTruthy();
    expect(screen.getByText('0 sur 14 espèces suivies')).toBeTruthy();
  });

  it('une ligne ouvre la fiche de l’espèce', () => {
    const { onOuvrirEspece, container } = afficher({ sous: [folium] });
    expect(screen.getByText('118 / 500 g')).toBeTruthy();
    expect(screen.getByText('1 sur 14 espèces suivies')).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Ouvrir la fiche de Folium rubrum : 118 g pour un seuil de 500 g',
      }),
    );
    expect(onOuvrirEspece).toHaveBeenCalledExactlyOnceWith(folium.ligne);
    const largeur = container.querySelector('.jauge-attention')!.getAttribute('width')!;
    expect(parseFloat(largeur)).toBeCloseTo(23.6);
  });

  it('à 0 g et sans lot en stock : toute la ligne ouvre la fiche', () => {
    const { onOuvrirEspece } = afficher({ sous: [herba] });
    expect(screen.getByText('0 / 200 g')).toBeTruthy();
    const ligne = screen.getByRole('button', {
      name: 'Ouvrir la fiche de Herba absens : 0 g pour un seuil de 200 g',
    });
    expect(ligne.textContent).toContain('Aucun lot en stock');
    fireEvent.click(ligne);
    expect(onOuvrirEspece).toHaveBeenCalledExactlyOnceWith(herba.ligne);
  });

  it("garde l'ordre reçu et signale un seuil à vérifier", () => {
    afficher({ sous: [{ ...folium, aVerifier: true }, herba] });
    const lignes = screen.getAllByRole('listitem').map((l) => l.textContent);
    expect(lignes[0]).toContain('Folium rubrum');
    expect(lignes[0]).toContain('Seuil à vérifier après le tri');
    expect(lignes[1]).toContain('Herba absens');
    expect(lignes[1]).not.toContain('Seuil à vérifier');
  });

  it('seuils illisibles : trois noms au plus', () => {
    afficher({ illisibles: ['Silva specimen'] });
    expect(screen.getByText('Seuil illisible dans le classeur : Silva specimen')).toBeTruthy();
    cleanup();
    afficher({ illisibles: ['A', 'B', 'C', 'D', 'E', 'F', 'G'] });
    expect(screen.getByText('Seuil illisible dans le classeur : A, B, C et 4 autres')).toBeTruthy();
  });
});

describe('SousLeSeuilCarte : aucun seuil lisible (D-21)', () => {
  it('ne dit pas « aucune espèce » quand les seuils sont illisibles', () => {
    afficher({ suivies: 0, illisibles: ['Silva specimen'] });
    expect(screen.getByText('Aucun seuil minimal lisible')).toBeTruthy();
    expect(screen.getByText('Seuil illisible dans le classeur : Silva specimen')).toBeTruthy();
    expect(screen.queryByText("Aucune espèce n'a encore de seuil minimal")).toBeNull();
  });
});
