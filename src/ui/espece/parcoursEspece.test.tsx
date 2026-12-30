// @vitest-environment jsdom
// Le parcours entier dans le Shell, jusqu'au classeur et retour (D-13, D-18, D-19, D-25) : dépôt
// factice et vraie écriture du classeur, aucun double de l'enregistrement.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ORDRE_ATTRIBUTS } from '../../domaine/especes/affichage';
import type { Plateforme } from '../../plateforme/types';
import { baseStore } from '../../store/baseStore';
import { especeStore, MESSAGE_A_VERIFIER } from '../../store/especeStore';
import { useUiStore } from '../../store/uiStore';
import { creerBancEspece, type BancEspece } from '../../../tests/fabriques/bancEspece';
import { avecEspeces } from '../../../tests/fixtures/attributsV2';
import { miniV2Signee } from '../../../tests/fixtures/baseV2';
import { baseSyntheseV2 } from '../../../tests/fixtures/baseSyntheseV2';
import { formaterGrammes } from '../formats';
import { Shell } from '../shell/Shell';

const ALPHA = 'Genre-test alpha';
const SILVA = 'Silva specimen';
/** Les écritures d'un classeur entier sont lentes (D-26). */
const ATTENTE = { timeout: 20_000 };
const DUREE_TEST = 90_000;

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

let premierJour: Uint8Array;
let renseignee: Uint8Array;

beforeAll(async () => {
  // Le Blob de jsdom n'a ni `text` ni `arrayBuffer` : le dépôt ne pourrait rien relire.
  vi.stubGlobal('Blob', (await import('node:buffer')).Blob);
  premierJour = await miniV2Signee(await baseSyntheseV2({ sansAttributs: true }));
  renseignee = await miniV2Signee(await baseSyntheseV2());
}, DUREE_TEST);
afterAll(() => {
  vi.unstubAllGlobals();
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  // Le jour de la base fictive (AUJOURDHUI_SYNTHESE).
  vi.setSystemTime(new Date(2026, 11, 4, 9));
  baseStore.setState({ ecritureEnCours: null, baseARelire: false });
  especeStore.getState().demarrer({ plateforme });
});
afterEach(() => {
  cleanup();
  especeStore.setState(especeStore.getInitialState(), true);
  baseStore.setState({ etat: { statut: 'chargement' }, depot: null, ecritureEnCours: null });
  useUiStore.getState().changerFiltre({});
  useUiStore.getState().aller('reception');
  location.hash = '';
  vi.useRealTimers();
});

async function ouvrirTableau(octets: Uint8Array): Promise<BancEspece> {
  const b = await creerBancEspece({ octets });
  baseStore.setState({ depot: b.depot });
  baseStore.getState().remplacer(b.base);
  useUiStore.getState().aller('tableau');
  render(<Shell />);
  return b;
}

const bouton = (nom: string | RegExp) =>
  screen.getByRole<HTMLButtonElement>('button', { name: nom });
const champ = (nom: string) => screen.getByLabelText<HTMLInputElement>(nom);
const panneau = () => screen.queryByRole('form', { name: 'Modifier les attributs' });
const titreFiche = () => screen.getByRole('heading', { level: 3 }).textContent;
const carte = (titre: string) =>
  within(screen.getByRole('heading', { name: titre }).closest('section')!);
const valeurAffichee = (libelle: string) =>
  screen.getByText(libelle, { selector: 'dt' }).nextElementSibling?.textContent;
const lignesDeLot = () => Array.from(document.querySelectorAll<HTMLElement>('.lot-ligne'));

async function precedent(ecran: string): Promise<void> {
  history.back();
  await waitFor(() => expect(useUiStore.getState().ecran).toBe(ecran));
}

async function enregistrer(): Promise<void> {
  fireEvent.click(bouton('Enregistrer les attributs'));
  await waitFor(() => expect(panneau()).toBeNull(), ATTENTE);
  expect(screen.getByText('Attributs enregistrés')).toBeTruthy();
}

const especeDe = async (b: BancEspece, nom: string) =>
  (await b.depot.charger()).classeurV2.attributsEspeces.find((a) => a.espece === nom)!;

describe('parcours de la fiche espèce, jusqu’au classeur', () => {
  it(
    'premier jour : renseigner un seuil, le voir sous le seuil, passer à la suivante',
    async () => {
      const b = await ouvrirTableau(premierJour);
      fireEvent.click(bouton(`Renseigner ${ALPHA}`));
      expect(location.hash).toMatch(/^#espece\/l[0-9]+$/);
      const adresseAlpha = location.hash;
      expect(titreFiche()).toBe(ALPHA);
      expect(document.activeElement).toBe(champ('Seuil minimal (g)'));

      fireEvent.change(champ('Seuil minimal (g)'), { target: { value: '100 000' } });
      await enregistrer();
      expect(valeurAffichee('Seuil minimal')).toBe(formaterGrammes(100_000));

      await precedent('tableau');
      const ligne = carte('Sous le seuil').getByRole('button', {
        name: new RegExp(`^Ouvrir la fiche de ${ALPHA} :`),
      });
      expect(bouton(/1 espèce sous son seuil/)).toBeTruthy();
      expect((await especeDe(b, ALPHA)).seuilMinimal).toEqual({
        etat: 'renseigne',
        valeur: 100_000,
      });

      // Le message de succès reste sur la fiche : l'enchaînement s'y propose encore.
      fireEvent.click(ligne);
      fireEvent.click(bouton('Espèce suivante à renseigner'));
      expect(location.hash).not.toBe(adresseAlpha);
      expect(titreFiche()).not.toBe(ALPHA);
      expect(panneau()).toBeTruthy();
      expect(lignesDeLot().length).toBeGreaterThan(0);
      const suivante = especeStore.getState().edition!.origine;
      expect(ORDRE_ATTRIBUTS.map((cle) => suivante[cle].etat)).toEqual(
        ORDRE_ATTRIBUTS.map(() => 'non_renseigne'),
      );
    },
    DUREE_TEST,
  );

  it(
    'corriger puis vider, relu dans la base ; espèce renommée ailleurs : rien n’est écrit',
    async () => {
      const b = await ouvrirTableau(renseignee);
      const depart = b.base.classeurV2;
      fireEvent.click(bouton(`Ouvrir la fiche de ${ALPHA}`));

      fireEvent.click(bouton('Modifier les attributs'));
      fireEvent.change(champ('Seuil minimal (g)'), { target: { value: '250,5' } });
      const recap = document.querySelector('.espece-recap')!;
      expect(recap.textContent).toContain(`${formaterGrammes(5000)} → ${formaterGrammes(250.5)}`);
      await enregistrer();
      expect((await especeDe(b, ALPHA)).seuilMinimal).toEqual({
        etat: 'renseigne',
        valeur: 250.5,
      });
      expect(valeurAffichee('Seuil minimal')).toBe(formaterGrammes(250.5));

      fireEvent.click(bouton('Modifier les attributs'));
      fireEvent.click(bouton('Vider Seuil minimal'));
      await enregistrer();
      expect((await especeDe(b, ALPHA)).seuilMinimal).toEqual({ etat: 'non_renseigne' });
      expect(valeurAffichee('Seuil minimal')).toBe('non renseigné');

      const fin = (await b.depot.charger()).classeurV2;
      expect(fin.lots).toEqual(depart.lots);
      expect(fin.mouvements).toEqual(depart.mouvements);
      expect(fin.tests).toEqual(depart.tests);
      const autres = (c: typeof fin) => c.attributsEspeces.filter((a) => a.espece !== ALPHA);
      expect(autres(fin)).toEqual(autres(depart));

      // Un autre onglet renomme l'espèce pendant que le panneau est ouvert.
      fireEvent.click(bouton('Modifier les attributs'));
      fireEvent.change(champ('Seuil minimal (g)'), { target: { value: '75' } });
      b.etat.temps += 10_000;
      const autre = await b.depotAutreOnglet();
      const lue = await autre.charger();
      await autre.enregistrer(
        await avecEspeces(lue.octets, [{ code: 'ZZZ', espece: 'Nova fictiva' }]),
        { seqCharge: lue.seq, origine: 'ecriture' },
      );
      b.etat.temps += 10_000;

      fireEvent.click(bouton('Enregistrer les attributs'));
      // Dans le bandeau, avec le nom refusé : la fiche porte déjà l'autre espèce.
      const refus = `La modification de ${ALPHA} n'a pas été enregistrée. ${MESSAGE_A_VERIFIER}`;
      const alerte = await screen.findByText(refus, {}, ATTENTE);
      expect(alerte.closest('[role="alert"]')).toBeTruthy();
      expect(panneau()).toBeNull();
      expect(titreFiche()).toBe('Nova fictiva');
      const apres = await b.depot.charger();
      expect(apres.seq).toBe(lue.seq + 1);
      expect(apres.classeurV2.attributsEspeces.map((a) => a.seuilMinimal)).toEqual([
        { etat: 'non_renseigne' },
      ]);
    },
    DUREE_TEST,
  );

  it(
    'tableau, espèce, lot, espèce : Précédent refait le chemin ; les espèces sans durée s’ouvrent',
    async () => {
      await ouvrirTableau(renseignee);
      fireEvent.click(bouton(`Ouvrir la fiche de ${ALPHA}`));
      const adresseEspece = location.hash;
      fireEvent.click(lignesDeLot()[0]!);
      await waitFor(() => expect(useUiStore.getState().ecran).toBe('stock'));
      const adresseLot = location.hash;
      expect(adresseLot).toMatch(/^#stock\/l[0-9]+$/);
      fireEvent.click(bouton("Voir l'espèce"));
      expect(location.hash).toBe(adresseEspece);
      expect(titreFiche()).toBe(ALPHA);

      await precedent('stock');
      expect(location.hash).toBe(adresseLot);
      expect(bouton("Voir l'espèce")).toBeTruthy();
      await precedent('espece');
      expect(titreFiche()).toBe(ALPHA);
      await precedent('tableau');

      const depliant = bouton(/^Durée de conservation non renseignée pour 1 espèce en stock$/);
      fireEvent.click(depliant);
      fireEvent.click(bouton(`Ouvrir la fiche de ${SILVA} : durée de conservation illisible`));
      expect(titreFiche()).toBe(SILVA);
      await precedent('tableau');
      expect(screen.getByRole('heading', { level: 2, name: 'Tableau de bord' })).toBeTruthy();
    },
    DUREE_TEST,
  );
});
