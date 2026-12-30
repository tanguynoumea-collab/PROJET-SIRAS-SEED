// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { construireFicheEspece } from '../../domaine/especes/ficheEspece';
import type { AttributsEspece, LotV2 } from '../../domaine/modele/typesV2';
import { CLOTURES } from '../../domaine/stock/valeursV2';
import { calculerVue } from '../../domaine/stock/vueLots';
import { MESSAGE_CASE_FORMULE } from '../../domaine/xlsx/modifierEspece';
import { baseStore } from '../../store/baseStore';
import { useUiStore } from '../../store/uiStore';
import { classeurV2, etatPretV2, listesV2, lotV2 } from '../../../tests/fabriques/baseDeTestV2';
import { attributsV2 } from '../../../tests/fabriques/classeurV2';
import { Shell } from '../shell/Shell';
import { AttributsVue } from './AttributsVue';
import { EcranEspece } from './EcranEspece';
import { LotsEspeceVue } from './LotsEspeceVue';
import { StockEspeceVue } from './StockEspeceVue';

afterEach(() => {
  cleanup();
  baseStore.setState({ etat: { statut: 'chargement' } });
  useUiStore.getState().aller('reception');
});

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

describe('EcranEspece (D-13)', () => {
  const etat = (attributs: AttributsEspece[] = [especeFictive()]) =>
    etatPretV2(classeurV2(lots(2), [], [], listesV2(), attributs));
  const ABSENTE = "Cette espèce n'apparaît pas dans la base affichée. Relisez la base.";

  function ouvrir(ligne = 2) {
    useUiStore.getState().ouvrirEspece(ligne);
    return render(<EcranEspece />);
  }

  it('tête : nom au niveau 3, code, retour au tableau de bord', () => {
    baseStore.setState({ etat: etat() });
    ouvrir();
    expect(screen.getByRole('heading', { level: 3, name: ESPECE })).toBeTruthy();
    expect(screen.getByText('EXA').classList.contains('donnees')).toBe(true);
    expect(screen.getAllByRole('heading', { level: 4 }).map(texte)).toEqual([
      'Attributs',
      'Stock',
      'Lots en stock',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Retour au tableau de bord' }));
    expect(location.hash).toBe('#tableau');
  });

  it('une ligne de lot ouvre sa fiche', () => {
    baseStore.setState({ etat: etat() });
    ouvrir();
    fireEvent.click(within(screen.getByRole('list')).getAllByRole('button')[0]!);
    expect(useUiStore.getState().ecran).toBe('stock');
    expect(useUiStore.getState().ligneLot).not.toBeNull();
  });

  it('« Voir les n lots » ouvre le Stock sur l’espèce, lots encore en stock', () => {
    baseStore.setState({
      etat: etatPretV2(classeurV2(lots(12), [], [], listesV2(), [especeFictive()])),
    });
    ouvrir();
    fireEvent.click(screen.getByRole('button', { name: 'Voir les 12 lots dans le Stock' }));
    expect(useUiStore.getState().filtre).toEqual({ espece: ESPECE, enStock: true });
    expect(location.hash).toBe('#stock');
  });

  it('chargement : squelette occupé', () => {
    const { container } = ouvrir();
    expect(container.querySelector('[aria-busy="true"]')).toBeTruthy();
  });

  it('erreur : la base est indisponible', () => {
    baseStore.setState({
      etat: { statut: 'erreur', code: 'injoignable', message: 'Base injoignable.' },
    });
    ouvrir();
    expect(screen.getByRole('alert').textContent).toContain('Base injoignable.');
  });

  it('ligne inconnue : relire la base, et revenir', () => {
    baseStore.setState({ etat: etat() });
    ouvrir(99);
    expect(screen.getByText(ABSENTE)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Relire la base' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Retour au tableau de bord' })).toBeTruthy();
  });

  it('espèce disparue après relecture', () => {
    baseStore.setState({ etat: etat() });
    ouvrir();
    const relue = etat([attributsV2(3, 'Alia fictiva')]);
    if (relue.statut !== 'pret') throw new Error('état prêt attendu');
    act(() => {
      expect(baseStore.getState().remplacer({ ...relue.base, seq: 2 })).toBe(true);
    });
    expect(screen.getByText(ABSENTE)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Relire la base' })).toBeTruthy();
  });

  it('Précédent ramène au tableau de bord', async () => {
    baseStore.setState({ etat: etat() });
    useUiStore.getState().aller('tableau');
    render(<Shell />);
    act(() => useUiStore.getState().ouvrirEspece(2));
    expect(screen.getByRole('heading', { level: 3, name: ESPECE })).toBeTruthy();
    act(() => history.back());
    await waitFor(() => expect(useUiStore.getState().ecran).toBe('tableau'));
    expect(screen.getByRole('heading', { level: 2, name: 'Tableau de bord' })).toBeTruthy();
  });

  it('depuis un lot, Précédent ramène au lot', async () => {
    baseStore.setState({ etat: etat() });
    useUiStore.getState().ouvrirLot(2);
    render(<Shell />);
    act(() => useUiStore.getState().ouvrirEspece(2));
    act(() => history.back());
    await waitFor(() => expect(useUiStore.getState().ecran).toBe('stock'));
    expect(useUiStore.getState().ligneLot).toBe(2);
  });
});
