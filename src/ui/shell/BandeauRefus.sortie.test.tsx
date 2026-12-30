// @vitest-environment jsdom
// Une sortie refusée ne change jamais de lot (10.1.1, DS3-01) : Shell entier, vrais stores, vraie
// écriture du classeur. Seul le premier dépôt échoue.
import { Blob as BlobNode } from 'node:buffer';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { miniV2Signee } from '../../../tests/fixtures/baseV2';
import { creerDepot } from '../../base/depot';
import { ErreurDepot, MESSAGES_DEPOT } from '../../base/erreurs';
import type { AnnexeLue, Depot } from '../../base/types';
import type { LotCalcule } from '../../domaine/stock/vueLots';
import { creerClaudeFactice } from '../../plateforme/factice/creerClaudeFactice';
import type { Plateforme } from '../../plateforme/types';
import { baseStore } from '../../store/baseStore';
import { gesteStore } from '../../store/gesteStore';
import { MESSAGE_ATTENDRE_ECRITURE, MESSAGE_REFUS_EN_ATTENTE } from '../../store/messages';
import { sortiesStore } from '../../store/sortiesStore';
import { useUiStore } from '../../store/uiStore';
import { Shell } from './Shell';

const MAINTENANT = new Date(2026, 11, 7, 9, 0);
/** La vraie écriture prend du temps quand toute la suite tourne. */
const DELAI = { timeout: 15_000 };
const disponible = (nom: string) => ({ nom, statut: 'disponible' });
const plateforme = {
  mode: 'factice',
  capacites: {
    sample: disponible('sample'),
    assets: disponible('assets'),
    db: disponible('db'),
    downloads: disponible('downloads'),
  },
  limitesSample: null,
} as unknown as Plateforme;

let mini: Uint8Array;
let depot: Depot;
let a: LotCalcule;
let b: LotCalcule;
let echouer: () => void;

const vue = () => {
  const e = baseStore.getState().etat;
  if (e.statut !== 'pret') throw new Error('base prête attendue');
  return e.vue;
};
const ui = () => useUiStore.getState();
const bouton = (nom: string) => screen.queryByRole<HTMLButtonElement>('button', { name: nom });
const champ = (id: string) => document.getElementById(id) as HTMLInputElement;
const saisir = (id: string, value: string) => fireEvent.change(champ(id), { target: { value } });
const bandeaux = () => [...document.querySelectorAll('.bandeaux-refus .bandeau-base-texte')];
const phrase = () => `Le mouvement sur le lot ${a.lot.identifiant} n'a pas été enregistré.`;
const mouvementsDe = (lot: LotCalcule) =>
  vue().mouvements.filter((m) => m.mouvement.identifiant === lot.lot.identifiant).length;

beforeAll(async () => {
  // Celui de jsdom ne sait pas rendre son texte : le dépôt ne pourrait pas relire ce qu'il écrit.
  vi.stubGlobal('Blob', BlobNode);
  mini = await miniV2Signee();
});

beforeEach(async () => {
  const claude = creerClaudeFactice({ maintenant: () => MAINTENANT.getTime() });
  depot = creerDepot({
    db: (await claude.use('db'))!,
    assets: (await claude.use('assets'))!,
    lireAssetTexte: (id) => claude.lireTexte(id),
    lireAnnexe: async (): Promise<AnnexeLue> => 'absente',
    horloge: () => MAINTENANT,
    idOnglet: 'onglet-A',
    attendre: async () => undefined,
  });
  await depot.enregistrer(mini, { seqCharge: null, origine: 'amorcage' });
  baseStore.setState({ depot, ecritureEnCours: null, baseARelire: false });
  baseStore.getState().remplacer(await depot.charger());
  gesteStore.getState().demarrer({ plateforme, horloge: () => MAINTENANT });
  sortiesStore.getState().demarrer({ plateforme, horloge: () => MAINTENANT });
  const libres = [...vue().parLigne.values()].filter(
    (l) => l.famille === 'disponible' && (l.restantG ?? 0) >= 40,
  );
  if (libres.length < 2) throw new Error('deux lots disponibles attendus');
  [a, b] = libres as [LotCalcule, LotCalcule];
  vi.spyOn(depot, 'enregistrer').mockImplementationOnce(
    () =>
      new Promise((_, rejeter) => {
        echouer = () => rejeter(new ErreurDepot('injoignable', MESSAGES_DEPOT.injoignable));
      }),
  );
});
afterEach(() => {
  cleanup();
  sortiesStore.setState(sortiesStore.getInitialState(), true);
  gesteStore.setState(gesteStore.getInitialState(), true);
  baseStore.setState({ etat: { statut: 'chargement' }, depot: null, ecritureEnCours: null });
  ui().aller('reception');
});

/** 40 g pour le lot A, écriture en attente. */
async function ecrireA() {
  render(<Shell />);
  act(() => ui().ouvrirSortie(a.ligne));
  saisir('sortie-masse', '40');
  const destinations = (() => {
    const e = baseStore.getState().etat;
    return e.statut === 'pret' ? e.base.classeurV2.listes.destinations : [];
  })();
  saisir('sortie-destination', destinations[0]!);
  fireEvent.click(bouton('Enregistrer le mouvement')!);
  await waitFor(() => expect(depot.enregistrer).toHaveBeenCalled(), DELAI);
}
const refuser = () =>
  act(async () => {
    echouer();
    await vi.waitFor(() => expect(sortiesStore.getState().dernierResultat).not.toBeNull());
  });

describe('une sortie refusée ne change jamais de lot', () => {
  it('pendant l’écriture, ouvrir une sortie du lot B ne touche pas à la saisie de A', async () => {
    await ecrireA();
    act(() => ui().ouvrirSortie(b.ligne));
    await refuser();
    expect(champ('sortie-lot').value).toBe(a.lot.identifiant);
    expect(champ('sortie-masse').value).toBe('40');

    const avant = [mouvementsDe(a), mouvementsDe(b)] as const;
    fireEvent.click(bouton('Enregistrer le mouvement')!);
    await waitFor(
      () => expect(sortiesStore.getState().dernierResultat?.type).toBe('succes'),
      DELAI,
    );
    expect([mouvementsDe(a), mouvementsDe(b)]).toEqual([avant[0] + 1, avant[1]]);
  });

  it('refusée depuis le tableau de bord : le bandeau nomme le lot, la fiche de B la protège', async () => {
    await ecrireA();
    act(() => ui().aller('tableau'));
    expect(bandeaux()).toHaveLength(0);
    await refuser();
    expect(bandeaux().map((x) => x.textContent)).toEqual([expect.stringContaining(phrase())]);

    act(() => ui().ouvrirLot(b.ligne));
    expect(bandeaux()).toHaveLength(1);
    expect(bouton('Enregistrer une sortie')?.disabled).toBe(true);
    expect(screen.getByText(MESSAGE_REFUS_EN_ATTENTE)).toBeTruthy();

    // Même par l'adresse : la saisie de A reste celle de A.
    act(() => ui().ouvrirSortie(b.ligne));
    expect(champ('sortie-lot').value).toBe(a.lot.identifiant);
    expect(bandeaux()).toHaveLength(0);
  });

  it('« Revenir au mouvement » retrouve la saisie et le message', async () => {
    await ecrireA();
    act(() => ui().aller('tableau'));
    await refuser();
    fireEvent.click(bouton('Revenir au mouvement')!);
    expect(champ('sortie-lot').value).toBe(a.lot.identifiant);
    expect(champ('sortie-masse').value).toBe('40');
    expect(document.querySelector('.sortie-erreur[role="alert"]')).toBeTruthy();
    expect(bandeaux()).toHaveLength(0);
  });

  it('« Abandonner la saisie » du bandeau : B s’ouvre ensuite avec une masse vide', async () => {
    await ecrireA();
    act(() => ui().aller('tableau'));
    await refuser();
    fireEvent.click(bouton('Abandonner la saisie')!);
    expect(bandeaux()).toHaveLength(0);
    expect(document.activeElement?.id).toBe('titre-ecran');

    act(() => ui().ouvrirLot(b.ligne));
    fireEvent.click(bouton('Enregistrer une sortie')!);
    expect(champ('sortie-lot').value).toBe(b.lot.identifiant);
    expect(champ('sortie-masse').value).toBe('');
  });

  it('« Abandonner la saisie » est aussi à côté du message, focus sur le lot', async () => {
    await ecrireA();
    await refuser();
    fireEvent.click(bouton('Abandonner la saisie')!);
    expect(champ('sortie-lot').value).toBe('');
    expect(champ('sortie-masse').value).toBe('');
    expect(sortiesStore.getState().dernierResultat).toBeNull();
    expect(document.activeElement?.id).toBe('sortie-lot');
  });

  it('lot changé à la main après le refus : le bandeau ne nomme plus l’ancien', async () => {
    await ecrireA();
    await refuser();
    saisir('sortie-lot', b.lot.identifiant);
    act(() => ui().aller('tableau'));
    const texte = bandeaux().map((x) => x.textContent ?? '');
    expect(texte).toEqual([expect.stringContaining("Votre mouvement n'a pas été enregistré.")]);
    expect(texte[0]).not.toContain(a.lot.identifiant);
    fireEvent.click(bouton('Revenir au mouvement')!);
    expect(champ('sortie-lot').value).toBe(b.lot.identifiant);
  });

  it('aucune annulation tant que la sortie refusée attend : son refus serait effacé (DS3-07)', async () => {
    await ecrireA();
    await refuser();
    fireEvent.click(bouton('Enregistrer le mouvement')!);
    await waitFor(
      () => expect(sortiesStore.getState().dernierResultat?.type).toBe('succes'),
      DELAI,
    );
    // Le mouvement de A est écrit et annulable ; une seconde sortie est refusée.
    const annuler = () => screen.getAllByRole<HTMLButtonElement>('button', { name: 'Annuler' });
    expect(annuler()[0]!.disabled).toBe(false);
    const refus = { type: 'refus' as const, message: 'Réessayez.', lot: a.lot.identifiant };
    act(() => sortiesStore.setState({ dernierResultat: refus }));
    for (const b of annuler()) {
      expect(b.disabled).toBe(true);
      const raison = document.getElementById(b.getAttribute('aria-describedby')!);
      expect(raison?.textContent).toBe(MESSAGE_REFUS_EN_ATTENTE);
    }
    const premier = vue().mouvements.at(-1)!.mouvement;
    await act(async () => {
      expect(await sortiesStore.getState().annuler(premier)).toBeNull();
    });
    expect(sortiesStore.getState().dernierResultat).toEqual(refus);

    fireEvent.click(bouton('Abandonner la saisie')!);
    expect(annuler()[0]!.disabled).toBe(false);
    expect(screen.queryByText(MESSAGE_REFUS_EN_ATTENTE)).toBeNull();
  });

  it('pendant l’écriture : champs figés, et la fiche de B dit d’attendre', async () => {
    await ecrireA();
    for (const id of [
      'sortie-lot',
      'sortie-type',
      'sortie-date',
      'sortie-masse',
      'sortie-remarque',
    ])
      expect(champ(id).disabled, id).toBe(true);
    act(() => ui().ouvrirLot(b.ligne));
    expect(bouton('Enregistrer une sortie')?.disabled).toBe(true);
    expect(screen.getAllByText(MESSAGE_ATTENDRE_ECRITURE).length).toBeGreaterThan(0);
    await refuser();
  });
});
