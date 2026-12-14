// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

afterEach(cleanup);
import { PastilleStatut } from './PastilleStatut';

describe('PastilleStatut', () => {
  it.each([
    ['Disponible', 'pastille-disponible'],
    ['À trier', 'pastille-a_trier'],
    ['Masse inconnue', 'pastille-masse_inconnue'],
    ['Épuisé', 'pastille-epuise'],
    ['Éliminé', 'pastille-cloture'],
  ])('%s : le mot et la classe %s', (statut, classe) => {
    render(<PastilleStatut statut={statut} />);
    const pastille = screen.getByText(statut);
    expect(pastille.className).toContain(classe);
    expect(pastille.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('le libellé remplace le mot', () => {
    render(<PastilleStatut statut="À trier" libelle="pas encore trié" />);
    expect(screen.getByText('pas encore trié').className).toContain('pastille-a_trier');
  });
});
