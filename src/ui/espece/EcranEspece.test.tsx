// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { construireFicheEspece } from '../../domaine/especes/ficheEspece';
import type { AttributsEspece, LotV2 } from '../../domaine/modele/typesV2';
import { CLOTURES } from '../../domaine/stock/valeursV2';
import { calculerVue } from '../../domaine/stock/vueLots';
import { MESSAGE_CASE_FORMULE } from '../../domaine/xlsx/modifierEspece';
import { attributsV2, classeurV2, listesV2, lotV2 } from '../../../tests/fabriques/classeurV2';
import { AttributsVue } from './AttributsVue';
import { LotsEspeceVue } from './LotsEspeceVue';
import { StockEspeceVue } from './StockEspeceVue';

afterEach(cleanup);

// Espèce et quantités inventées.
const ESPECE = 'Exemplum montanum';

const especeFictive = (extra: Partial<AttributsEspece> = {}): AttributsEspece =>
  attributsV2(2, ESPECE, { code: 'EXA', ...extra });

const seuil = (valeur: number): Partial<AttributsEspece> => ({
  seuilMinimal: { etat: 'renseigne', valeur },
});

const lots = (n: number, extra: Partial<LotV2> = {}, depart = 2): LotV2[] =>
  Array.from({ length: n }, (_, i) => lotV2(depart + i, extra));

function fiche(lotsBase: LotV2[], attributs: AttributsEspece = especeFictive()) {
  const vue = calculerVue(classeurV2(lotsBase, [], [], listesV2(), [attributs]));
  const f = construireFicheEspece(vue, [attributs], 2);
  if (f === null) throw new Error('fiche attendue');
  return f;
}

/** Les milliers sont séparés par une espace fine insécable. */
const texte = (e: Element | null) => (e?.textContent ?? '').replace(/\s+/g, ' ');

describe('AttributsVue (D-15, D-22)', () => {
  it('les sept attributs, seuil et durée d’abord', () => {
    const { container } = render(<AttributsVue attributs={especeFictive()} />);
    expect([...container.querySelectorAll('dt')].map(texte)).toEqual([
      'Seuil minimal',
      'Durée de conservation',
      'Famille',
      'Port',
      'Endémisme',
      'Milieu',
      'Type de graine',
    ]);
  });

  it('vide : « non renseigné », en texte doux', () => {
    render(<AttributsVue attributs={especeFictive()} />);
    const vides = screen.getAllByText('non renseigné');
    expect(vides).toHaveLength(7);
    expect(vides[0]?.classList.contains('doux')).toBe(true);
  });

  it('renseigné avec son unité, illisible, erreur Excel et formule', () => {
    const { container } = render(
      <AttributsVue
        attributs={especeFictive({
          ...seuil(1000),
          dureeConservation: { etat: 'illisible', texte: 'deux ans' },
          famille: { etat: 'illisible', texte: '#VALUE!' },
          port: { etat: 'illisible', texte: 'Arbre', formule: true },
        })}
      />,
    );
    const valeurs = [...container.querySelectorAll('dd')].map(texte);
    expect(valeurs.slice(0, 4)).toEqual([
      '1 000 g',
      'Valeur illisible dans le classeur : deux ans',
      'Valeur illisible dans le classeur : erreur de calcul Excel',
      MESSAGE_CASE_FORMULE,
    ]);
  });
});

describe('StockEspeceVue', () => {
  const afficher = (f: ReturnType<typeof fiche>) =>
    render(<StockEspeceVue stock={f.stock} seuil={f.seuil} />);

  it('grand chiffre trié, brut à part, planche dessinée et non cliquable', () => {
    const { container } = afficher(
      fiche([...lots(21), ...lots(2, { masseTrieeG: null, masseBruteG: 190 }, 30)]),
    );
    expect(texte(container.querySelector('.fiche-grand'))).toBe('10 500 g');
    expect(screen.getByText('+ 380 g brut à trier')).toBeTruthy();
    expect(texte(container)).toContain('23 lots');
    expect(container.querySelector('svg.planche-sachets')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    expect(texte(container)).toContain('Plants non calculables');
  });

  it('aucun lot disponible : « — », jamais 0', () => {
    const { container } = afficher(fiche(lots(1, { masseTrieeG: null })));
    expect(texte(container.querySelector('.fiche-grand'))).toBe('—');
  });

  it('seuil valide : la jauge et sa phrase ; sous le seuil avec un lot à trier : à vérifier', () => {
    const base = [...lots(1, { masseTrieeG: 940 }), ...lots(1, { masseTrieeG: null }, 9)];
    const { container } = afficher(fiche(base, especeFictive(seuil(2000))));
    expect(texte(container)).toContain('940 g pour un seuil de 2 000 g');
    expect(container.querySelector('svg.jauge .jauge-attention')).toBeTruthy();
    expect(screen.getByText('Seuil à vérifier après le tri')).toBeTruthy();
  });

  it('au-dessus du seuil : jauge neutre, rien à vérifier', () => {
    const base = [...lots(1, { masseTrieeG: 940 }), ...lots(1, { masseTrieeG: null }, 9)];
    const { container } = afficher(fiche(base, especeFictive(seuil(500))));
    expect(texte(container)).toContain('940 g pour un seuil de 500 g');
    expect(container.querySelector('svg.jauge .jauge-neutre')).toBeTruthy();
    expect(screen.queryByText('Seuil à vérifier après le tri')).toBeNull();
  });

  it('sans seuil : pas de jauge ; sans lot : ni planche ni plants', () => {
    const { container } = afficher(fiche([]));
    expect(container.querySelector('svg')).toBeNull();
    expect(texte(container)).not.toContain('Plants');
  });
});

describe('LotsEspeceVue (D-16)', () => {
  function afficher(f: ReturnType<typeof fiche>) {
    const onOuvrirLot = vi.fn();
    const onVoirStock = vi.fn();
    render(
      <LotsEspeceVue
        lots={f.lots}
        lotsTous={f.lotsTous}
        onOuvrirLot={onOuvrirLot}
        onVoirStock={onVoirStock}
      />,
    );
    return { onOuvrirLot, onVoirStock };
  }

  it('25 lots en stock : dix lignes, puis le Stock ; une ligne ouvre le lot', () => {
    const f = fiche(lots(25));
    const { onOuvrirLot, onVoirStock } = afficher(f);
    const lignes = within(screen.getByRole('list')).getAllByRole('button');
    expect(lignes).toHaveLength(10);
    fireEvent.click(lignes[0]!);
    expect(onOuvrirLot).toHaveBeenCalledWith(f.lots[0]!.ligne);
    fireEvent.click(screen.getByRole('button', { name: 'Voir les 25 lots dans le Stock' }));
    expect(onVoirStock).toHaveBeenCalledTimes(1);
  });

  it('dix lots au plus : tout est là, sans lien vers le Stock', () => {
    afficher(fiche(lots(10)));
    expect(screen.queryByRole('button', { name: /dans le Stock/ })).toBeNull();
  });

  it('aucun lot du tout', () => {
    afficher(fiche([]));
    expect(screen.getByText('Aucun lot de cette espèce')).toBeTruthy();
  });

  it('que des lots clôturés', () => {
    afficher(fiche(lots(2, { cloture: CLOTURES[0] })));
    expect(screen.getByText('Plus aucun lot en stock')).toBeTruthy();
  });
});
