// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ColonneAnnee, LotAge, Vieillissement } from '../../domaine/stock/syntheseTypes';
import { CeQuiVieillitCarte } from './CeQuiVieillitCarte';

afterEach(cleanup);

const colonne = (annee: number | null, nombre: number): ColonneAnnee => ({
  annee,
  visuel: { filtre: { enStock: true, critere: { type: 'annee', annee } }, nombre },
});

const depasse: LotAge = {
  ligne: 7,
  code: 'FOR',
  numeroGroupe: '19 32 02',
  espece: 'Folium rubrum',
  ageMois: 38,
  dureeMois: 36,
  rapport: 38 / 36,
};

const sansDuree = (n: number): Vieillissement['especesSansDuree'] =>
  Array.from({ length: n }, (_, i) => ({
    cle: `planta ${i + 1}`,
    ligne: i + 2,
    espece: `Planta ${i + 1}`,
    lots: 1,
    illisible: false,
  }));

function afficher(extra: Partial<Vieillissement> = {}) {
  const depasses = extra.depasses ?? [];
  const valeur: Vieillissement = {
    histogramme: [colonne(2023, 125), colonne(2024, 0), colonne(null, 6)],
    especesSuivies: 0,
    especesSansDuree: [],
    visuelDepasses: {
      filtre: { enStock: true, critere: { type: 'duree_depassee' } },
      nombre: depasses.length,
    },
    rapports: new Map(),
    illisibles: [],
    ...extra,
    depasses,
  };
  const onOuvrirStock = vi.fn();
  const onOuvrirLot = vi.fn();
  const onOuvrirEspece = vi.fn();
  const rendu = render(
    <CeQuiVieillitCarte
      valeur={valeur}
      onOuvrirStock={onOuvrirStock}
      onOuvrirLot={onOuvrirLot}
      onOuvrirEspece={onOuvrirEspece}
    />,
  );
  return { ...rendu, valeur, onOuvrirStock, onOuvrirLot, onOuvrirEspece };
}

const nonRenseignees = (n: number) =>
  `Durée de conservation non renseignée pour ${n} ${n > 1 ? 'espèces' : 'espèce'} en stock`;

const INVITE =
  'Pour savoir lesquels sont trop vieux, il faut la durée de conservation des espèces.';

describe('CeQuiVieillitCarte', () => {
  it('histogramme : une colonne par année, nommée, qui ouvre le Stock', () => {
    const { onOuvrirStock, valeur, container } = afficher();
    const bouton = screen.getByRole('button', { name: '2023 : 125 lots' });
    expect(bouton.textContent).toBe("125'23");
    fireEvent.click(bouton);
    expect(onOuvrirStock).toHaveBeenCalledWith(valeur.histogramme[0]!.visuel.filtre);
    const sansDate = screen.getByRole('button', { name: 'Sans date de réception : 6 lots' });
    expect(sansDate.textContent).toBe('6sans date');
    // Année vide : la colonne reste, sans bouton.
    expect(screen.getByText("'24")).toBeTruthy();
    expect(screen.getAllByRole('button')).toHaveLength(2);
    const hauteurs = [...container.querySelectorAll('.histo rect')].map((r) =>
      r.getAttribute('height'),
    );
    expect(hauteurs).toEqual(['100%', '0%', '4.8%']);
  });

  it('un seul lot au singulier, et une barre reste visible', () => {
    const { container } = afficher({ histogramme: [colonne(2019, 1), colonne(2020, 200)] });
    expect(screen.getByRole('button', { name: '2019 : 1 lot' })).toBeTruthy();
    expect(container.querySelector('.histo rect')?.getAttribute('height')).toBe('2%');
  });

  it('premier jour : histogramme, raison, puis la liste des espèces sous l’invitation', () => {
    afficher({ especesSansDuree: sansDuree(43) });
    const invite = screen.getByText(INVITE);
    const repli = screen.getByRole('button', { name: nonRenseignees(43) });
    expect(invite.compareDocumentPosition(repli) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText('Âge des lots encore en stock, par année de réception')).toBeTruthy();
    expect(screen.queryByText("Aucun lot n'a dépassé sa durée")).toBeNull();
  });

  it('avec durées, rien de dépassé', () => {
    afficher({ especesSuivies: 3 });
    expect(screen.getByText("Aucun lot n'a dépassé sa durée")).toBeTruthy();
    expect(screen.queryByText(INVITE)).toBeNull();
    expect(screen.getByRole('button', { name: '2023 : 125 lots' })).toBeTruthy();
  });

  it('lot dépassé : la ligne ouvre la fiche, le lien ouvre le Stock', () => {
    const { onOuvrirLot, onOuvrirStock, valeur } = afficher({
      especesSuivies: 3,
      depasses: [depasse],
      visuelDepasses: {
        filtre: { enStock: true, critere: { type: 'duree_depassee' } },
        nombre: 9,
      },
    });
    expect(screen.getByText('38 / 36 mois')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /FOR · 19 32 02/ }));
    expect(onOuvrirLot).toHaveBeenCalledWith(7);
    fireEvent.click(screen.getByRole('button', { name: 'Voir les 9 lots' }));
    expect(onOuvrirStock).toHaveBeenCalledWith(valeur.visuelDepasses.filtre);
  });

  it('durées manquantes et illisibles', () => {
    afficher({
      especesSuivies: 3,
      especesSansDuree: sansDuree(43),
      illisibles: ['Silva specimen'],
    });
    expect(screen.getByRole('button', { name: nonRenseignees(43) })).toBeTruthy();
    expect(screen.getByText('Leurs lots ne sont pas classés.')).toBeTruthy();
    expect(screen.getByText('Durée illisible dans le classeur : Silva specimen')).toBeTruthy();
  });

  it('aucun lot en stock', () => {
    afficher({ histogramme: [], especesSuivies: 3 });
    expect(screen.getByText('Aucun lot en stock')).toBeTruthy();
    expect(screen.queryByText("Aucun lot n'a dépassé sa durée")).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('CeQuiVieillitCarte : illisible et durée atteinte (D-21, D-29)', () => {
  it('aucune durée lisible : le dit à la place de l’invitation', () => {
    afficher({ illisibles: ['Silva specimen'] });
    expect(screen.getByText('Aucune durée de conservation lisible')).toBeTruthy();
    expect(screen.queryByText(INVITE)).toBeNull();
    expect(screen.getByText('Durée illisible dans le classeur : Silva specimen')).toBeTruthy();
  });

  it.each([
    [36, '36 mois dépassés depuis moins d’un mois'],
    [1, '1 mois dépassé depuis moins d’un mois'],
  ])('durée %i mois tout juste atteinte : jamais deux nombres égaux', (mois, texte) => {
    const { container } = afficher({
      especesSuivies: 1,
      depasses: [{ ...depasse, ageMois: mois, dureeMois: mois, rapport: 1 }],
    });
    expect(screen.getByText(texte.replace('’', "'"))).toBeTruthy();
    expect(container.textContent).not.toContain(`${mois} / ${mois}`);
  });
});

describe('CeQuiVieillitCarte : les espèces sans durée, une par une (D-28)', () => {
  const lignes = () => screen.queryAllByRole('button', { name: /^Ouvrir la fiche de Planta/ });
  const deplier = (n: number) => {
    const repli = screen.getByRole('button', { name: nonRenseignees(n) });
    fireEvent.click(repli);
    return repli;
  };

  it('repliée par défaut, puis dix lignes et « Afficher plus »', () => {
    afficher({ especesSuivies: 3, especesSansDuree: sansDuree(43) });
    const repli = screen.getByRole('button', { name: nonRenseignees(43) });
    expect(repli.getAttribute('aria-expanded')).toBe('false');
    expect(lignes()).toHaveLength(0);
    deplier(43);
    expect(repli.getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById(repli.getAttribute('aria-controls') ?? '')).not.toBeNull();
    expect(lignes()).toHaveLength(10);
    fireEvent.click(screen.getByRole('button', { name: 'Afficher plus' }));
    expect(lignes().length).toBeGreaterThan(10);
  });

  it('chaque ligne : nom, nombre de lots, « non renseigné », et ouvre la fiche', () => {
    const especes = sansDuree(2).map((e, i) => ({ ...e, lots: i + 1 }));
    const { onOuvrirEspece } = afficher({ especesSansDuree: especes });
    deplier(2);
    expect(lignes().map((l) => l.textContent)).toEqual([
      'Planta 11 lotnon renseigné',
      'Planta 22 lotsnon renseigné',
    ]);
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Ouvrir la fiche de Planta 2 : durée de conservation non renseignée',
      }),
    );
    expect(onOuvrirEspece).toHaveBeenCalledExactlyOnceWith(3);
  });

  it('durée illisible : la ligne dit « illisible »', () => {
    afficher({ especesSansDuree: sansDuree(1).map((e) => ({ ...e, illisible: true })) });
    deplier(1);
    const ligne = screen.getByRole('button', {
      name: 'Ouvrir la fiche de Planta 1 : durée de conservation illisible',
    });
    expect(ligne.textContent).toContain('illisible');
    expect(ligne.textContent).not.toContain('non renseigné');
  });

  it('une seule espèce : singulier ; aucune : ni bouton ni phrase', () => {
    afficher({ especesSansDuree: sansDuree(1) });
    expect(screen.getByRole('button', { name: nonRenseignees(1) })).toBeTruthy();
    expect(screen.getByText('Ses lots ne sont pas classés.')).toBeTruthy();
    cleanup();
    const { container } = afficher({ especesSuivies: 3 });
    expect(container.textContent).not.toContain('non renseignée');
    expect(container.textContent).not.toContain('pas classés');
    expect(container.querySelector('[aria-expanded]')).toBeNull();
  });
});
