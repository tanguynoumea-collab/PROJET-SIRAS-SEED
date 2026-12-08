// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Probleme } from '../../domaine/controles/types';
import { ChampFiche } from './ChampFiche';
import { PhotoZoom } from './PhotoZoom';

afterEach(cleanup);

const base = {
  champ: 'numeroLot' as const,
  libelle: 'N° de lot',
  valeur: '261504',
  problemes: [] as Probleme[],
  horsListe: false,
  onChange: () => {},
  onCadrer: () => {},
};

describe('ChampFiche', () => {
  it('à vérifier : ocre, transcription brute, label associé', () => {
    const { container } = render(
      <ChampFiche {...base} indice={{ confiance: 'a_verifier', brut: '261S04' }} />,
    );
    expect(container.querySelector('.champ-verifier')).not.toBeNull();
    expect(screen.getByText('lu : « 261S04 »')).toBeTruthy();
    expect(screen.getByLabelText('N° de lot')).toBeTruthy();
  });

  it('champ sûr : ni ocre ni transcription', () => {
    const { container } = render(<ChampFiche {...base} indice={{ confiance: 'sur', brut: 'x' }} />);
    expect(container.querySelector('.champ-sur')).not.toBeNull();
    expect(screen.queryByText(/lu :/)).toBeNull();
  });

  it('erreur : message avec icône, role alert seulement après tentative de validation', () => {
    const p: Probleme[] = [
      { champ: 'numeroLot', gravite: 'erreur', code: 'x', message: 'Format invalide' },
    ];
    const { container, rerender } = render(<ChampFiche {...base} problemes={p} />);
    expect(container.querySelector('.champ-erreur')).not.toBeNull();
    expect(screen.getByText(/Format invalide/)).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    rerender(<ChampFiche {...base} problemes={p} alerte />);
    expect(screen.getByRole('alert')).toBeTruthy();
  });

  it('candidats (5 au plus), choix et « Garder mon texte »', () => {
    const onChange = vi.fn();
    const onGarder = vi.fn();
    const p: Probleme[] = [
      {
        champ: 'espece',
        gravite: 'avertissement',
        code: 'c',
        message: 'Choisissez',
        candidats: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
      },
    ];
    render(
      <ChampFiche
        {...base}
        champ="espece"
        problemes={p}
        onChange={onChange}
        onGarderTexte={onGarder}
      />,
    );
    expect(screen.queryByRole('button', { name: 'F' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'B' }));
    expect(onChange).toHaveBeenCalledWith('B');
    fireEvent.click(screen.getByRole('button', { name: 'Garder mon texte' }));
    expect(onGarder).toHaveBeenCalled();
  });

  it('hors liste signalé ; action appliquée ; focus cadre le champ', () => {
    const onChange = vi.fn();
    const onCadrer = vi.fn();
    const p: Probleme[] = [
      {
        champ: 'numeroLot',
        gravite: 'avertissement',
        code: 'a',
        message: 'Doublon',
        action: { libelle: 'Utiliser 264904', valeur: '264904' },
      },
    ];
    render(
      <ChampFiche {...base} horsListe problemes={p} onChange={onChange} onCadrer={onCadrer} />,
    );
    expect(screen.getByText('hors liste')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Utiliser 264904' }));
    expect(onChange).toHaveBeenCalledWith('264904');
    fireEvent.focus(screen.getByLabelText('N° de lot'));
    expect(onCadrer).toHaveBeenCalledWith('numeroLot');
  });

  it('masse : sélecteur kg / g', () => {
    const onChange = vi.fn();
    render(
      <ChampFiche
        {...base}
        champ="masseBrute"
        libelle="Masse brute"
        unite={{ valeur: undefined, onChange }}
      />,
    );
    fireEvent.change(screen.getByLabelText('Unité de Masse brute'), { target: { value: 'kg' } });
    expect(onChange).toHaveBeenCalledWith('kg');
  });
});

describe('PhotoZoom', () => {
  it('cadre une zone : transformation qui agrandit', () => {
    render(<PhotoZoom src="/_blob/a" alt="Fiche" cadre={{ x0: 0.5, y0: 0.1, x1: 0.9, y1: 0.2 }} />);
    const style = screen.getByAltText('Fiche').getAttribute('style') ?? '';
    const m = /scale\(([0-9.]+)\)/.exec(style);
    expect(Number(m?.[1])).toBeGreaterThan(1);
    expect(style).toContain('translate(');
  });

  it('boutons de zoom et retour à toute la fiche', () => {
    render(<PhotoZoom src="/_blob/a" alt="Fiche" cadre={null} />);
    const echelle = () =>
      Number(
        /scale\(([0-9.]+)\)/.exec(screen.getByAltText('Fiche').getAttribute('style') ?? '')?.[1],
      );
    expect(echelle()).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: 'Zoom +' }));
    expect(echelle()).toBeGreaterThan(1);
    fireEvent.click(screen.getByRole('button', { name: 'Toute la fiche' }));
    expect(echelle()).toBe(1);
  });

  it('molette avec Ctrl agrandit', () => {
    const { container } = render(<PhotoZoom src="/_blob/a" alt="Fiche" cadre={null} />);
    fireEvent.wheel(container.querySelector('.photo-zoom-cadre') as Element, {
      deltaY: -100,
      ctrlKey: true,
    });
    expect(
      Number(
        /scale\(([0-9.]+)\)/.exec(screen.getByAltText('Fiche').getAttribute('style') ?? '')?.[1],
      ),
    ).toBeGreaterThan(1);
  });

  it('photo absente ou en erreur : « Photo indisponible »', () => {
    const { rerender } = render(<PhotoZoom src={null} alt="Fiche" cadre={null} />);
    expect(screen.getByText('Photo indisponible')).toBeTruthy();
    rerender(<PhotoZoom src="/_blob/a" alt="Fiche" cadre={null} />);
    fireEvent.error(screen.getByAltText('Fiche'));
    expect(screen.getByText('Photo indisponible')).toBeTruthy();
  });
});

describe('ChampFiche verrouillé', () => {
  it('desactive : saisie, unité, candidats et « Garder mon texte » sont désactivés', () => {
    const p: Probleme[] = [
      {
        champ: 'numeroLot',
        gravite: 'avertissement',
        code: 'liste',
        message: 'Hors liste',
        candidats: ['A', 'B'],
      },
    ];
    render(
      <ChampFiche
        {...base}
        problemes={p}
        desactive
        unite={{ valeur: 'g', onChange: () => {} }}
        onGarderTexte={() => {}}
      />,
    );
    expect((screen.getByLabelText('N° de lot') as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByLabelText('Unité de N° de lot') as HTMLSelectElement).disabled).toBe(true);
    for (const b of screen.getAllByRole('button'))
      expect((b as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getAllByRole('button').length).toBeGreaterThanOrEqual(3);
  });

  it('sans desactive : tout reste actif', () => {
    render(<ChampFiche {...base} unite={{ valeur: 'g', onChange: () => {} }} />);
    expect((screen.getByLabelText('N° de lot') as HTMLInputElement).disabled).toBe(false);
  });
});
