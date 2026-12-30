// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enregistrerEspece, type IssueEspece } from '../../base/enregistrerEspece';
import { MESSAGES_DEPOT } from '../../base/erreurs';
import type { BaseChargee, Depot } from '../../base/types';
import type { AttributsEspece } from '../../domaine/modele/typesV2';
import { MESSAGE_CASE_FORMULE } from '../../domaine/xlsx/modifierEspece';
import type { Plateforme } from '../../plateforme/types';
import { baseStore, MESSAGE_ECRITURE_EN_COURS } from '../../store/baseStore';
import { especeStore } from '../../store/especeStore';
import { classeurV2, etatPretV2, listesV2 } from '../../../tests/fabriques/baseDeTestV2';
import { attributsV2 } from '../../../tests/fabriques/classeurV2';
import { PanneauEspece } from './PanneauEspece';

vi.mock('../../base/enregistrerEspece', () => ({ enregistrerEspece: vi.fn() }));

const capacite = (nom: string) => ({ nom, statut: 'disponible' });
const plateforme = {
  capacites: {
    sample: capacite('sample'),
    assets: capacite('assets'),
    db: capacite('db'),
    downloads: capacite('downloads'),
  },
  limitesSample: null,
} as unknown as Plateforme;

// Espèces et valeurs inventées.
const espece = (extra: Partial<AttributsEspece> = {}): AttributsEspece =>
  attributsV2(2, 'Exemplum montanum', {
    code: 'EXA',
    seuilMinimal: { etat: 'renseigne', valeur: 500 },
    dureeConservation: { etat: 'renseigne', valeur: 24 },
    ...extra,
  });

beforeEach(() => {
  baseStore.setState({ depot: {} as Depot, ecritureEnCours: null, baseARelire: false });
  especeStore.getState().demarrer({ plateforme });
});
afterEach(() => {
  cleanup();
  especeStore.setState(especeStore.getInitialState(), true);
  baseStore.setState({ etat: { statut: 'chargement' }, depot: null, ecritureEnCours: null });
  vi.mocked(enregistrerEspece).mockReset();
});

function afficher(attributs: AttributsEspece = espece()) {
  const voisine = attributsV2(3, 'Alia fictiva', {
    famille: { etat: 'renseigne', valeur: 'Testaceae' },
  });
  baseStore.setState({
    etat: etatPretV2(classeurV2([], [], [], listesV2(), [attributs, voisine])),
  });
  especeStore.getState().ouvrir(2);
  const onFerme = vi.fn();
  return { ...render(<PanneauEspece onFerme={onFerme} />), onFerme };
}

const champ = (nom: string) => screen.getByLabelText<HTMLInputElement>(nom);
const saisir = (nom: string, valeur: string) =>
  fireEvent.change(champ(nom), { target: { value: valeur } });
const enregistrer = () => screen.getByRole<HTMLButtonElement>('button', { name: /^Enregist/ });
/** Les milliers sont séparés par une espace fine insécable. */
const texte = (e: Element | null) => (e?.textContent ?? '').replace(/\s+/g, ' ');
const decrit = (e: Element) =>
  (e.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => texte(document.getElementById(id)))
    .join(' ');

describe('PanneauEspece', () => {
  it('titre, sept champs dans l’ordre de la fiche, focus sur le seuil', () => {
    const { container } = afficher();
    expect(screen.getByRole('heading', { name: 'Modifier les attributs' })).toBeTruthy();
    expect([...container.querySelectorAll('label')].map(texte)).toEqual([
      'Seuil minimal (g)',
      'Durée de conservation (mois)',
      'Famille',
      'Port',
      'Endémisme',
      'Milieu',
      'Type de graine',
    ]);
    expect(document.activeElement).toBe(champ('Seuil minimal (g)'));
    expect(champ('Seuil minimal (g)').inputMode).toBe('decimal');
    expect(champ('Durée de conservation (mois)').inputMode).toBe('numeric');
    for (const i of container.querySelectorAll('input')) expect(i.type).toBe('text');
  });

  it('« Avant : » sur un champ rempli changé et sur un champ vide rempli', () => {
    afficher();
    saisir('Seuil minimal (g)', '600');
    expect(decrit(champ('Seuil minimal (g)'))).toBe('Avant : 500 g');
    saisir('Port', 'Arbuste');
    expect(decrit(champ('Port'))).toBe('Avant : non renseigné');
  });

  it('Vider puis Rétablir, le focus reste sur le bouton', () => {
    afficher();
    expect(screen.queryByRole('button', { name: 'Vider Port' })).toBeNull();
    const bouton = screen.getByRole('button', { name: 'Vider Durée de conservation' });
    expect(bouton.textContent).toBe('Vider');
    bouton.focus();
    fireEvent.click(bouton);
    expect(champ('Durée de conservation (mois)').value).toBe('');
    expect(screen.getByText('Sera vidé. Avant : 24 mois')).toBeTruthy();
    expect(bouton.getAttribute('aria-label')).toBe('Rétablir Durée de conservation');
    expect(bouton.textContent).toBe('Rétablir');
    expect(document.activeElement).toBe(bouton);
    fireEvent.click(bouton);
    expect(champ('Durée de conservation (mois)').value).toBe('24');
    expect(screen.queryByText(/Sera vidé/)).toBeNull();
    expect(document.activeElement).toBe(bouton);
  });

  it('texte effacé à la main : refusé sous le champ', () => {
    afficher();
    saisir('Seuil minimal (g)', '');
    const seuil = champ('Seuil minimal (g)');
    expect(seuil.getAttribute('aria-invalid')).toBe('true');
    expect(decrit(seuil)).toBe('Pour effacer cette valeur, utilisez Vider');
  });

  it('illisible : dit, vide et modifiable ; formule : désactivée et sans « Vider »', () => {
    afficher(
      espece({
        famille: { etat: 'illisible', texte: '#VALUE!' },
        port: { etat: 'illisible', texte: 'Arbre', formule: true },
      }),
    );
    const famille = champ('Famille');
    expect(famille.value).toBe('');
    expect(famille.disabled).toBe(false);
    expect(decrit(famille)).toBe('Valeur illisible dans le classeur : erreur de calcul Excel');
    expect(screen.getByRole('button', { name: 'Vider Famille' })).toBeTruthy();
    expect(champ('Port').disabled).toBe(true);
    expect(decrit(champ('Port'))).toBe(MESSAGE_CASE_FORMULE);
    expect(screen.queryByRole('button', { name: 'Vider Port' })).toBeNull();
  });

  it('propositions sur les champs texte, aucune sur les nombres', () => {
    const { container } = afficher();
    const liste = champ('Famille').list;
    expect([...(liste?.querySelectorAll('option') ?? [])].map((o) => o.value)).toEqual([
      'Testaceae',
    ]);
    expect(champ('Seuil minimal (g)').hasAttribute('list')).toBe(false);
    expect(container.querySelectorAll('datalist')).toHaveLength(5);
  });

  it('récapitulatif : le nombre puis une ligne par changement', () => {
    const { container } = afficher();
    expect(container.querySelector('.espece-recap')).toBeNull();
    saisir('Seuil minimal (g)', '1000');
    fireEvent.click(screen.getByRole('button', { name: 'Vider Durée de conservation' }));
    const recap = container.querySelector('.espece-recap')!;
    expect(texte(recap.querySelector('strong'))).toBe('2 changements');
    expect([...recap.querySelectorAll('li')].map(texte)).toEqual([
      'Seuil minimal : 500 g → 1 000 g',
      'Durée de conservation : 24 mois → non renseigné',
    ]);
  });

  it('sans changement : message, aucun envoi', () => {
    afficher();
    fireEvent.click(enregistrer());
    expect(screen.getByRole('status').textContent).toBe('Aucun changement à enregistrer');
    expect(enregistrerEspece).not.toHaveBeenCalled();
  });

  it('saisie refusée : aucun envoi, focus sur le champ en erreur', () => {
    afficher();
    saisir('Durée de conservation (mois)', 'deux');
    fireEvent.click(enregistrer());
    expect(enregistrerEspece).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(champ('Durée de conservation (mois)'));
  });

  it('Entrée valide (soumission du formulaire) ; en cours, tout est désactivé', async () => {
    let finir: (i: IssueEspece) => void = () => undefined;
    vi.mocked(enregistrerEspece).mockImplementation(
      () => new Promise<IssueEspece>((ok) => (finir = ok)),
    );
    const { container, onFerme } = afficher();
    saisir('Seuil minimal (g)', '600');
    expect(enregistrer().type).toBe('submit');
    await act(async () => {
      fireEvent.submit(container.querySelector('form')!);
    });
    expect(enregistrerEspece).toHaveBeenCalledTimes(1);
    expect(enregistrer().textContent).toBe('Enregistrement…');
    expect(enregistrer().getAttribute('aria-busy')).toBe('true');
    expect(container.querySelector('form')?.getAttribute('aria-busy')).toBe('true');
    for (const e of container.querySelectorAll<HTMLInputElement>('input, button')) {
      expect(e.disabled).toBe(true);
    }
    fireEvent.keyDown(container.querySelector('form')!, { key: 'Escape' });
    expect(onFerme).not.toHaveBeenCalled();
    await act(async () => finir({ type: 'refusee', code: 'injoignable', message: 'Refus test.' }));
    expect(screen.getByRole('alert').textContent).toBe('Refus test.');
    expect(document.activeElement).toBe(screen.getByRole('alert'));
    expect(champ('Seuil minimal (g)').value).toBe('600');
  });

  it.each(['Échap', 'Annuler'])('%s ferme', (geste) => {
    const { container, onFerme } = afficher();
    if (geste === 'Échap') fireEvent.keyDown(champ('Famille'), { key: 'Escape' });
    else fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(onFerme).toHaveBeenCalledTimes(1);
    expect(especeStore.getState().edition).toBeNull();
    expect(container.querySelector('form')).toBeNull();
  });

  it('incertain : message, « Relire la base », enregistrement désactivé', async () => {
    vi.mocked(enregistrerEspece).mockResolvedValue({ type: 'incertaine', message: 'Coupure.' });
    afficher();
    saisir('Seuil minimal (g)', '600');
    await act(async () => {
      fireEvent.click(enregistrer());
    });
    expect(screen.getByRole('alert').textContent).toContain('Coupure.');
    expect(screen.getByRole('button', { name: 'Relire la base' })).toBeTruthy();
    expect(enregistrer().disabled).toBe(true);
    expect(decrit(enregistrer())).toBe('Relisez la base avant de continuer.');
  });

  it('incertain : champs désactivés, relecture annoncée, échec dit et bouton toujours là', async () => {
    vi.mocked(enregistrerEspece).mockResolvedValue({ type: 'incertaine', message: 'Coupure.' });
    let echouer!: (e: Error) => void;
    const charger = () => new Promise<BaseChargee>((_, rejeter) => (echouer = rejeter));
    baseStore.setState({ depot: { charger } as unknown as Depot });
    const { container } = afficher();
    saisir('Seuil minimal (g)', '600');
    await act(async () => {
      fireEvent.click(enregistrer());
    });
    for (const i of container.querySelectorAll('input')) expect(i.disabled).toBe(true);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Annuler' }).disabled).toBe(false);
    const relire = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Relire la base' });
    await act(async () => {
      fireEvent.click(relire());
    });
    const encours = screen.getByText('Relecture de votre base…');
    expect(encours.getAttribute('role')).toBe('status');
    // Une zone `status` dans une zone `alert` serait annoncée deux fois.
    expect(encours.closest('[role="alert"]')).toBeNull();
    await act(async () => echouer(new Error('réseau')));
    expect(screen.getAllByRole('alert').map((a) => a.textContent)).toEqual([
      'Coupure.',
      MESSAGES_DEPOT.injoignable,
    ]);
    expect(relire().disabled).toBe(false);
  });

  it('retour sur la fiche avec un refus : le focus va au message, pas au champ', () => {
    afficher();
    cleanup();
    especeStore.setState({ dernierResultat: { type: 'refus', message: 'Refus test.', ligne: 2 } });
    render(<PanneauEspece onFerme={vi.fn()} />);
    expect(document.activeElement).toBe(screen.getByRole('alert'));
  });

  it('refus reçu pendant la frappe : le focus reste dans le champ, le message est annoncé', async () => {
    const { container } = afficher();
    saisir('Port', 'Arbuste');
    champ('Port').focus();
    act(() => baseStore.setState({ ecritureEnCours: 'sortie' }));
    await act(async () => {
      fireEvent.submit(container.querySelector('form')!);
    });
    expect(screen.getByRole('alert').textContent).toBe(MESSAGE_ECRITURE_EN_COURS);
    expect(document.activeElement).toBe(champ('Port'));
  });
});
