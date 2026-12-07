import { describe, expect, it } from 'vitest';
import type { Classeur, Lot, Sortie } from '../modele/types';
import { indexerLots } from '../recherche/indexer';
import { controlerSortie, type SaisieSortie } from './controlerSortie';

const AUJOURDHUI = 46363;

function lot(ligne: number, numeroLot: string, extra: Partial<Lot> = {}): Lot {
  return {
    ligne,
    numeroLot,
    espece: null,
    dateReception: null,
    lieuCollecte: null,
    client: null,
    collecteur: null,
    masseBruteG: null,
    masseTrieeG: 75,
    dateComptage: null,
    grainesParGramme: null,
    dateGermination: null,
    tauxGermination: null,
    remarques: null,
    ...extra,
  };
}

const sortie: Sortie = {
  ligne: 2,
  numeroLot: '252401',
  dateSortie: 46000,
  poidsFourniG: 5,
  destination: null,
  remarques: null,
};

const classeur: Classeur = {
  listes: {
    especes: [],
    sites: [],
    clients: [],
    collecteurs: [],
    lieuxStockage: [],
    destinations: ['Chantier 1', 'Pépinière'],
  },
  lots: [
    lot(2, '252401', { dateReception: 46000 }),
    lot(3, '250101'),
    lot(4, '250101'),
    lot(5, '260001', { masseTrieeG: null }),
    lot(6, '260002', {
      masseTrieeG: 0,
      remarques: "Masse triée d'origine : 120 g",
    }),
    lot(7, '260003', { masseTrieeG: 0, remarques: 'Éliminé' }),
  ],
  sorties: [sortie],
  schemas: {} as Classeur['schemas'],
  premiereLigneLibre: { stock: null, sorties: null },
};
const ctx = { classeur, index: indexerLots(classeur), aujourdhui: AUJOURDHUI };

const saisie = (extra: Partial<SaisieSortie> = {}): SaisieSortie => ({
  numeroLot: '252401',
  dateSerie: AUJOURDHUI,
  poidsTexte: '12,5',
  destination: 'pépiniere',
  destinationHorsListeConfirmee: false,
  remarque: '',
  ...extra,
});

const codes = (r: ReturnType<typeof controlerSortie>): string[] => r.problemes.map((p) => p.code);

describe('controlerSortie', () => {
  it('sortie valide', () => {
    const r = controlerSortie(saisie(), ctx);
    expect(r.pret).toBe(true);
    expect(r.problemes).toEqual([]);
    expect(r.valeurs['Destination / Chantier']).toEqual({ type: 'texte', valeur: 'Pépinière' });
    expect(r.valeurs['Numéro de lot']).toEqual({ type: 'texte', valeur: '252401' });
    expect(r.valeurs['Remarques']).toBeUndefined();
  });
  it('stock insuffisant puis égalité permise', () => {
    const r = controlerSortie(saisie({ poidsTexte: '80' }), ctx);
    expect(r.pret).toBe(false);
    expect(r.valeurs).toEqual({});
    expect(r.problemes.find((p) => p.code === 'stock_insuffisant')?.message).toBe(
      'Stock insuffisant : il reste 70 g.',
    );
    expect(controlerSortie(saisie({ poidsTexte: '70' }), ctx).pret).toBe(true);
  });
  it('numéro en double : aucun contrôle de stock', () => {
    const r = controlerSortie(saisie({ numeroLot: '250101' }), ctx);
    expect(codes(r)).toEqual(['lot_en_double']);
    expect(r.problemes[0]?.message).toBe(
      'Ce numéro est porté par plusieurs lots : la sortie ne peut pas être rattachée.',
    );
  });
  it('lot introuvable ou vide', () => {
    const a = controlerSortie(saisie({ numeroLot: '999999' }), ctx);
    expect(a.problemes[0]?.message).toBe('Aucun lot 999999. Vérifier le numéro ?');
    const b = controlerSortie(saisie({ numeroLot: '' }), ctx);
    expect(b.problemes[0]).toMatchObject({ code: 'lot_vide', message: 'Indiquez le lot.' });
  });
  it('stock inconnu : avertissement', () => {
    const a = controlerSortie(saisie({ numeroLot: '260001' }), ctx);
    expect(a.pret).toBe(true);
    expect(a.problemes[0]?.code).toBe('stock_inconnu');
    expect(a.problemes[0]?.message.startsWith('Stock inconnu')).toBe(true);
    const b = controlerSortie(saisie({ numeroLot: '260002' }), ctx);
    expect(b.pret).toBe(true);
    expect(b.problemes[0]?.message).toBe(
      "Stock inconnu : masse d'origine connue, stock non suivi (environ 120 g à l'origine).",
    );
  });
  it('lot épuisé bloqué', () => {
    const r = controlerSortie(saisie({ numeroLot: '260003' }), ctx);
    expect(r.pret).toBe(false);
    expect(r.problemes[0]).toMatchObject({
      code: 'stock_epuise',
      message: 'Stock insuffisant : ce lot est marqué épuisé (« Éliminé »).',
    });
  });
  it('poids invalide', () => {
    for (const t of ['0', '1e3', '']) {
      const r = controlerSortie(saisie({ poidsTexte: t }), ctx);
      expect(r.problemes[0]).toMatchObject({
        code: 'poids_invalide',
        message: 'Indiquez un poids en grammes supérieur à 0.',
      });
    }
  });
  it('dates', () => {
    expect(codes(controlerSortie(saisie({ dateSerie: null }), ctx))).toContain('date_absente');
    const f = controlerSortie(saisie({ dateSerie: AUJOURDHUI + 1 }), ctx);
    expect(f.problemes.find((p) => p.code === 'date_future')?.message).toBe(
      'La date est dans le futur.',
    );
    const a = controlerSortie(saisie({ dateSerie: 42000, numeroLot: '250101' }), ctx);
    expect(codes(a)).toContain('date_ancienne');
    const r = controlerSortie(saisie({ dateSerie: 45999 }), ctx);
    expect(r.pret).toBe(true);
    expect(r.problemes[0]).toMatchObject({
      code: 'date_avant_reception',
      message: 'Cette date est avant la réception du lot.',
    });
  });
  it('destination', () => {
    const v = controlerSortie(saisie({ destination: '' }), ctx);
    expect(v.problemes[0]).toMatchObject({
      code: 'destination_vide',
      message: 'Indiquez la destination.',
    });
    const h = controlerSortie(saisie({ destination: 'Chantier 9' }), ctx);
    expect(h.pret).toBe(false);
    expect(h.problemes[0]?.code).toBe('destination_hors_liste');
    expect(h.problemes[0]?.message).toBe('Choisissez une destination dans la liste.');
    expect(h.candidatsDestination).toContain('Chantier 1');
    const c = controlerSortie(
      saisie({ destination: 'Chantier 9', destinationHorsListeConfirmee: true }),
      ctx,
    );
    expect(c.pret).toBe(true);
    expect(codes(c)).toEqual(['destination_hors_liste_confirmee']);
    expect(c.valeurs['Destination / Chantier']).toEqual({ type: 'texte', valeur: 'Chantier 9' });
  });
  it('remarque d’espaces : pas de clé', () => {
    const r = controlerSortie(saisie({ remarque: '  ' }), ctx);
    expect(r.valeurs['Remarques']).toBeUndefined();
  });
});
