// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { LigneMouvementFiche, LigneTestFiche } from '../../domaine/fiche/ficheLot';
import { BlocMouvements, BlocRenseignements, BlocTests } from './BlocsFicheLot';

afterEach(cleanup);

const mvt = (ligne: number, extra: Partial<LigneMouvementFiche> = {}): LigneMouvementFiche => ({
  ligne,
  typeLibelle: 'Sortie chantier',
  date: '01/02/2026',
  masseTexte: '− 250 g',
  entree: false,
  brut: false,
  detail: null,
  ...extra,
});

describe('BlocMouvements', () => {
  it('cinq lignes : trois visibles, puis tout, puis moins', () => {
    render(<BlocMouvements lignes={[1, 2, 3, 4, 5].map((i) => mvt(i))} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: 'Voir tout (5)' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    fireEvent.click(screen.getByRole('button', { name: 'Voir moins' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
  });

  it('masses, mention brut et ajustement', () => {
    render(
      <BlocMouvements
        lignes={[
          mvt(1),
          mvt(2, { typeLibelle: 'Retour', masseTexte: '+ 92 g', entree: true }),
          mvt(3, { typeLibelle: "Ajustement d'inventaire", brut: true, detail: 'recompte' }),
        ]}
      />,
    );
    expect(screen.getAllByText('− 250 g').length).toBeGreaterThan(0);
    expect(screen.getByText('+ 92 g')).toBeTruthy();
    expect(screen.getByText('brut')).toBeTruthy();
    expect(screen.getByText(/recompte/)).toBeTruthy();
  });

  it('vide : « Aucun mouvement »', () => {
    render(<BlocMouvements lignes={[]} />);
    expect(screen.getByText('Aucun mouvement')).toBeTruthy();
  });
});

describe('BlocTests', () => {
  const t = (ligne: number, extra: Partial<LigneTestFiche>): LigneTestFiche => ({
    ligne,
    typeLibelle: 'Comptage',
    date: '01/03/2026',
    valeurTexte: '69 gr/g',
    dernier: false,
    ...extra,
  });

  it('dernier test marqué, valeurs affichées', () => {
    render(
      <BlocTests
        lignes={[
          t(1, { typeLibelle: 'Germination', valeurTexte: '72 %', dernier: true }),
          t(2, { dernier: true }),
        ]}
      />,
    );
    expect(screen.getByText('Germination · dernier')).toBeTruthy();
    expect(screen.getByText('72 %')).toBeTruthy();
    expect(screen.getByText('69 gr/g')).toBeTruthy();
  });

  it('vide : « Aucun test » sans bouton de saisie quand la saisie est absente', () => {
    render(<BlocTests lignes={[]} />);
    expect(screen.getByText('Aucun test')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  // Changement de règle D-10 (14/12/2026) : le bloc Tests offre « Saisir un test », même vide.
  it('« Saisir un test » présent, y compris à vide, et il appelle la fiche', () => {
    const saisir = vi.fn();
    render(<BlocTests lignes={[]} onSaisirTest={saisir} />);
    expect(screen.getByText('Aucun test')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Saisir un test' }));
    expect(saisir).toHaveBeenCalledTimes(1);
  });
});

describe('BlocTests : saisie qui attend (10.1 D-04)', () => {
  const RAISON = 'Une écriture est en cours.';

  it('« Saisir un test » désactivé, raison écrite et reliée', () => {
    const saisir = vi.fn();
    render(<BlocTests lignes={[]} onSaisirTest={saisir} raisonTest={RAISON} />);
    const bouton = screen.getByRole<HTMLButtonElement>('button', { name: 'Saisir un test' });
    expect(bouton.disabled).toBe(true);
    expect(screen.getByText(RAISON).id).toBe(bouton.getAttribute('aria-describedby'));
    fireEvent.click(bouton);
    expect(saisir).not.toHaveBeenCalled();
  });

  it('sans bouton de saisie, pas de raison', () => {
    render(<BlocTests lignes={[]} raisonTest={RAISON} />);
    expect(screen.queryByText(RAISON)).toBeNull();
  });
});

describe('BlocRenseignements (D-01, D-03)', () => {
  it('titre de niveau 3, termes et valeurs dans l’ordre du modèle', () => {
    const { container } = render(
      <BlocRenseignements
        lignes={[
          { libelle: 'Client', valeur: 'Client fictif' },
          { libelle: 'Nombre de sacs', valeur: '0' },
          { libelle: 'Remarques', valeur: 'ligne une\nligne deux' },
        ]}
        onOuvrirLot={vi.fn()}
      />,
    );
    expect(screen.getByRole('heading', { level: 3, name: 'Renseignements' })).toBeTruthy();
    expect(screen.getAllByRole('term').map((e) => e.textContent)).toEqual([
      'Client',
      'Nombre de sacs',
      'Remarques',
    ]);
    expect([...container.querySelectorAll('dd')].map((e) => e.textContent)).toEqual([
      'Client fictif',
      '0',
      'ligne une\nligne deux',
    ]);
  });

  it('aucune ligne : ni titre ni bloc', () => {
    const { container } = render(<BlocRenseignements lignes={[]} onOuvrirLot={vi.fn()} />);
    expect(container.firstChild).toBeNull();
  });

  it('avec une ligne de lot : un bouton qui l’ouvre ; sans : texte simple', () => {
    const ouvrir = vi.fn();
    const { unmount } = render(
      <BlocRenseignements
        lignes={[{ libelle: 'Fusionné dans', valeur: 'EXA-250003', ligneLot: 3 }]}
        onOuvrirLot={ouvrir}
      />,
    );
    const bouton = screen.getByRole('button', { name: 'Ouvrir le lot EXA-250003' });
    expect(bouton.textContent).toBe('EXA-250003');
    fireEvent.click(bouton);
    expect(ouvrir).toHaveBeenCalledWith(3);
    unmount();
    render(
      <BlocRenseignements
        lignes={[{ libelle: 'Fusionné dans', valeur: 'EXA-250003' }]}
        onOuvrirLot={ouvrir}
      />,
    );
    expect(screen.getByText('EXA-250003')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
