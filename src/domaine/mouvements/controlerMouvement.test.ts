import { describe, expect, it } from 'vitest';
import { classeurV2, listesV2, lotV2, mouvementV2 } from '../../../tests/fabriques/classeurV2';
import { calculerVue } from '../stock/vueLots';
import { remarqueAnnulation } from './annulation';
import { controlerMouvement, MESSAGES_MOUVEMENT, type SaisieMouvement } from './controlerMouvement';

const AUJOURDHUI = 46000;
const saisie = (extra: Partial<SaisieMouvement> = {}): SaisieMouvement => ({
  lot: 'EXA-250002',
  type: 'sortie chantier',
  dateSerie: 45990,
  masseTexte: '250',
  destination: 'Chantier X',
  destinationHorsListeConfirmee: false,
  sens: 'en moins',
  motif: '',
  brut: false,
  remarque: '',
  ...extra,
});
const ctx = (lots = [lotV2(2, { masseTrieeG: 300 })], mouvements = [mouvementV2(2)]) => ({
  vue: calculerVue(classeurV2(lots, mouvements)),
  listes: listesV2(),
  aujourdhui: AUJOURDHUI,
});
const messages = (r: ReturnType<typeof controlerMouvement>) => r.problemes.map((p) => p.message);
const atrier = (extra = {}) => lotV2(2, { masseTrieeG: null, masseBruteG: 1000, ...extra });

describe('controlerMouvement', () => {
  it("sortie chantier sur un lot Disponible : prête, rattachée à l'identifiant exact", () => {
    const r = controlerMouvement(
      saisie({ lot: 'exa-250002' }),
      ctx([lotV2(2, { masseTrieeG: 300 })], []),
    );
    expect(r.pret).toBe(true);
    expect(r.valeurs['Identifiant']).toEqual({ type: 'texte', valeur: 'EXA-250002' });
    expect(r.valeurs['Porte sur']).toEqual({ type: 'texte', valeur: 'trié' });
    expect(r.valeurs['Masse (g)']).toEqual({ type: 'nombre', valeur: 250 });
    expect(r.valeurs['Type de mouvement']).toEqual({ type: 'texte', valeur: 'sortie chantier' });
    expect(r.valeurs['Destination / Chantier']).toEqual({ type: 'texte', valeur: 'Chantier X' });
    expect(Object.keys(r.valeurs)).not.toContain('Numéro de lot v1');
  });

  it('masse au-delà du restant : stock insuffisant', () => {
    const r = controlerMouvement(
      saisie({ masseTexte: '400' }),
      ctx([lotV2(2, { masseTrieeG: 300 })], []),
    );
    expect(r.pret).toBe(false);
    expect(messages(r)).toContain('Stock insuffisant : il reste 300 g.');
  });

  it('lot À trier : refus sans brut, accepté avec brut dans le plafond', () => {
    const c = ctx([atrier()], []);
    expect(messages(controlerMouvement(saisie(), c))).toContain(
      "Ce lot n'est pas encore trié : enregistrez le tri, ou cochez Sortie de brut",
    );
    const ok = controlerMouvement(saisie({ brut: true, masseTexte: '1000' }), c);
    expect(ok.pret).toBe(true);
    expect(ok.brutPossible).toBe(true);
    expect(ok.valeurs['Porte sur']).toEqual({ type: 'texte', valeur: 'brut' });
    const trop = controlerMouvement(saisie({ brut: true, masseTexte: '1001' }), c);
    expect(messages(trop)).toContain(MESSAGES_MOUVEMENT.brutInsuffisant(1000));
  });

  it('le brut déjà sorti réduit le plafond', () => {
    const c = ctx(
      [atrier()],
      [mouvementV2(2, { identifiant: 'EXA-250002', porteSur: 'brut', masseG: 700 })],
    );
    expect(messages(controlerMouvement(saisie({ brut: true, masseTexte: '400' }), c))).toContain(
      MESSAGES_MOUVEMENT.brutInsuffisant(300),
    );
  });

  it('brut coché sur un lot Disponible : refusé', () => {
    const r = controlerMouvement(saisie({ brut: true }), ctx([lotV2(2, { masseTrieeG: 300 })], []));
    expect(messages(r)).toContain("La sortie de brut n'est possible que pour un lot À trier.");
    expect(r.brutPossible).toBe(false);
  });

  it('lot clôturé, épuisé ou sans masse : refus parlants', () => {
    const elimine = ctx([lotV2(2, { cloture: 'Éliminé' })], []);
    expect(messages(controlerMouvement(saisie(), elimine))).toContain(
      'Ce lot est clôturé (Éliminé) : aucune sortie possible',
    );
    const ajust = saisie({ type: "ajustement d'inventaire", motif: 'Pesée' });
    expect(messages(controlerMouvement(ajust, elimine))).toContain(
      'Ce lot est clôturé (Éliminé) : aucune sortie possible',
    );
    const epuise = ctx([lotV2(2, { masseTrieeG: 0 })], []);
    expect(messages(controlerMouvement(saisie(), epuise))).toContain(
      'Ce lot est épuisé : aucune sortie possible',
    );
    const inconnu = ctx([lotV2(2, { masseTrieeG: null, masseBruteG: null })], []);
    expect(messages(controlerMouvement(saisie(), inconnu))).toContain(
      "Ce lot n'a aucune masse enregistrée : aucune sortie possible",
    );
  });

  it('ajustement : en moins, en plus sur un lot épuisé, motif obligatoire, refus À trier', () => {
    const base = { type: "ajustement d'inventaire" as const, destination: '' };
    const moins = controlerMouvement(
      saisie({ ...base, masseTexte: '50', motif: 'Pesée' }),
      ctx([lotV2(2, { masseTrieeG: 300 })], []),
    );
    expect(moins.pret).toBe(true);
    expect(moins.valeurs['Masse (g)']).toEqual({ type: 'nombre', valeur: 50 });
    expect(moins.valeurs['Remarques']).toEqual({ type: 'texte', valeur: 'Pesée' });
    expect(moins.valeurs['Destination / Chantier']).toBeUndefined();

    const plus = controlerMouvement(
      saisie({ ...base, masseTexte: '92', sens: 'en plus', motif: 'Pesée', remarque: 'bac 2' }),
      ctx([lotV2(2, { masseTrieeG: 0 })], []),
    );
    expect(plus.pret).toBe(true);
    expect(plus.valeurs['Masse (g)']).toEqual({ type: 'nombre', valeur: -92 });
    expect(plus.valeurs['Remarques']).toEqual({ type: 'texte', valeur: 'Pesée — bac 2' });

    const sansMotif = controlerMouvement(
      saisie({ ...base }),
      ctx([lotV2(2, { masseTrieeG: 300 })], []),
    );
    expect(messages(sansMotif)).toContain("Indiquez le motif de l'ajustement.");

    const aTrier = controlerMouvement(saisie({ ...base, motif: 'Pesée' }), ctx([atrier()], []));
    expect(aTrier.pret).toBe(false);
  });

  it('élimination : motif obligatoire dans la liste, remarque après le motif', () => {
    const c = ctx([lotV2(2, { masseTrieeG: 300 })], []);
    const base = { type: 'élimination' as const, destination: '', masseTexte: '300' };
    expect(messages(controlerMouvement(saisie(base), c))).toContain(
      "Choisissez le motif de l'élimination.",
    );
    const ok = controlerMouvement(
      saisie({ ...base, motif: 'Graines parasitées', remarque: 'bac 2' }),
      c,
    );
    expect(ok.pret).toBe(true);
    expect(ok.valeurs['Remarques']).toEqual({
      type: 'texte',
      valeur: 'Graines parasitées — bac 2',
    });
  });

  it('identifiant porté par deux lots ou inconnu', () => {
    const doublon = ctx(
      [lotV2(2, { identifiant: 'EXA-1' }), lotV2(3, { identifiant: 'exa-1' })],
      [],
    );
    expect(messages(controlerMouvement(saisie({ lot: 'EXA-1' }), doublon))).toContain(
      'Cet identifiant est porté par plusieurs lots : le mouvement ne peut pas être rattaché.',
    );
    expect(messages(controlerMouvement(saisie({ lot: 'ZZZ-9' }), ctx()))).toContain(
      'Aucun lot ZZZ-9. Vérifier le numéro ?',
    );
    expect(messages(controlerMouvement(saisie({ lot: ' ' }), ctx()))).toContain('Indiquez le lot.');
  });

  it('dates et destinations', () => {
    const c = ctx([lotV2(2, { masseTrieeG: 300 })], []);
    expect(messages(controlerMouvement(saisie({ dateSerie: AUJOURDHUI + 1 }), c))).toContain(
      'La date est dans le futur.',
    );
    expect(messages(controlerMouvement(saisie({ dateSerie: null }), c))).toContain(
      'Indiquez la date du mouvement.',
    );
    const avant = controlerMouvement(saisie({ dateSerie: 45000 }), c);
    expect(messages(avant)).toContain('Cette date est avant la réception du lot.');
    const hors = controlerMouvement(saisie({ destination: 'Autre site' }), c);
    expect(hors.pret).toBe(false);
    const confirme = controlerMouvement(
      saisie({ destination: 'Autre site', destinationHorsListeConfirmee: true }),
      c,
    );
    expect(confirme.pret).toBe(true);
    expect(confirme.destinationRetenue).toBe('Autre site');
    expect(messages(controlerMouvement(saisie({ destination: '' }), c))).toContain(
      'Indiquez la destination.',
    );
    expect(messages(controlerMouvement(saisie({ masseTexte: 'abc' }), c))).toContain(
      'Indiquez une masse en grammes supérieure à 0.',
    );
  });
});

describe('controlerMouvement : valeurs nettoyées dès le contrôle (07.1 D-02)', () => {
  const c = () => ctx([lotV2(2, { masseTrieeG: 300 })], []);

  it('remarque collée depuis Word : U+000B retiré', () => {
    const r = controlerMouvement(saisie({ remarque: 'collé\u000bdepuis Word' }), c());
    expect(r.valeurs['Remarques']).toEqual({ type: 'texte', valeur: 'collédepuis Word' });
  });

  it('remarque réduite à U+000B : aucune cellule Remarques', () => {
    const r = controlerMouvement(saisie({ remarque: '\u000b' }), c());
    expect(r.pret).toBe(true);
    expect(r.valeurs['Remarques']).toBeUndefined();
  });

  it('motif nettoyé dans les remarques de l’ajustement', () => {
    const r = controlerMouvement(
      saisie({ type: "ajustement d'inventaire", destination: '', motif: 'casse\u000b' }),
      c(),
    );
    expect(r.valeurs['Remarques']).toEqual({ type: 'texte', valeur: 'casse' });
  });

  it('destination hors liste confirmée : nettoyée', () => {
    const r = controlerMouvement(
      saisie({ destination: 'Chantier\u000bNord', destinationHorsListeConfirmee: true }),
      c(),
    );
    expect(r.valeurs['Destination / Chantier']).toEqual({ type: 'texte', valeur: 'ChantierNord' });
  });
});

describe('controlerMouvement : mouvement en double (07.1 D-03)', () => {
  const existant = (extra = {}) =>
    mouvementV2(5, {
      identifiant: 'EXA-250002',
      date: 45990,
      masseG: 100,
      destination: 'Chantier X',
      ...extra,
    });
  const controle = (s: Partial<SaisieMouvement>, mouvements = [existant()]) =>
    controlerMouvement(
      saisie({ masseTexte: '100', ...s }),
      ctx([lotV2(2, { masseTrieeG: 300 })], mouvements),
    );

  it('mouvement identique : avertissement, pas prêt tant que non confirmé', () => {
    const r = controle({});
    expect(r.doublon).toBe(true);
    expect(r.pret).toBe(false);
    expect(r.problemes).toContainEqual({
      code: 'mouvement_en_double',
      champ: 'type',
      gravite: 'avertissement',
      message: MESSAGES_MOUVEMENT.enDouble,
    });
    expect(r.valeurs).toEqual({});
  });

  it('confirmé : avertissement conservé, prêt, valeurs construites', () => {
    const r = controle({ doublonConfirme: true });
    expect(r.problemes.some((p) => p.code === 'mouvement_en_double')).toBe(true);
    expect(r.pret).toBe(true);
    expect(r.valeurs['Masse (g)']).toEqual({ type: 'nombre', valeur: 100 });
  });

  it.each([
    ['masse', { masseTexte: '101' }],
    ['date', { dateSerie: 45991 }],
    ['type', { type: 'vente' as const }],
    ['destination', { destination: 'Autre chantier' }],
  ])('%s différente : pas de doublon', (_n, extra) => {
    const r = controle(extra);
    expect(r.doublon).toBe(false);
    expect(r.problemes.some((p) => p.code === 'mouvement_en_double')).toBe(false);
  });

  it('mouvement existant annulé ou ligne d’annulation : pas de doublon', () => {
    const annulation = mouvementV2(6, {
      identifiant: 'EXA-250002',
      date: 45995,
      masseG: -100,
      destination: 'Chantier X',
      remarques: remarqueAnnulation(45990),
    });
    const r = controle({}, [existant(), annulation]);
    expect(r.doublon).toBe(false);
  });

  it('ajustement en plus identique à un ajustement existant de masse négative : doublon', () => {
    const ajust = mouvementV2(5, {
      identifiant: 'EXA-250002',
      date: 45990,
      typeMouvement: "ajustement d'inventaire",
      masseG: -92,
      destination: null,
    });
    const r = controle(
      { type: "ajustement d'inventaire", sens: 'en plus', masseTexte: '92', motif: 'recompte' },
      [ajust],
    );
    expect(r.doublon).toBe(true);
  });
});
