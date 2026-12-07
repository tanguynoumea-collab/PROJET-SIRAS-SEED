import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { dateUtcVersSerie } from '../dates/serie';
import { COLONNES_SAISIE_STOCK, ENTETES_STOCK } from '../modele/colonnes';
import type { Listes } from '../modele/types';
import { controlerFiche } from './controlerFiche';
import { CHAMPS_SAISIE, type ContexteControle, type SaisieFiche } from './types';

const listes: Listes = {
  especes: [
    { nomLatin: 'Fictivia exempla', code: 'FEX' },
    { nomLatin: 'Imaginaria fausta', code: 'FIF' },
  ],
  sites: ['Village (Lieu-dit)', 'Autre bourg'],
  clients: ['Client fictif', 'Client fictif bis'],
  collecteurs: ['Interne', 'Externe'],
  lieuxStockage: [],
  destinations: [],
};
const contexte = (extra: Partial<ContexteControle> = {}): ContexteControle => ({
  listes,
  numerosBase: [],
  numerosFile: [],
  aujourdhui: new Date(Date.UTC(2026, 11, 7)),
  ...extra,
});
const fiche = (textes: SaisieFiche['textes'], extra: Partial<SaisieFiche> = {}): SaisieFiche => ({
  textes,
  origineNumero: 'lu',
  horsListe: [],
  ...extra,
});
const OK = {
  numeroLot: '264903',
  espece: 'FEX',
  dateReception: '02/12/26',
  commune: 'Village',
  site: 'Lieu-dit',
  client: 'Client fictif',
  collecteur: 'Interne',
  masseBrute: '1,25',
  masseBruteUnite: 'kg',
  masseTriee: '900',
  masseTrieeUnite: 'g',
} as const;
const codes = (r: ReturnType<typeof controlerFiche>) => r.problemes.map((p) => p.code);

describe('controlerFiche', () => {
  it('une fiche complète est prête, avec des valeurs typées', () => {
    const r = controlerFiche(fiche({ ...OK }), contexte());
    expect(r.problemes).toEqual([]);
    expect(r.pret).toBe(true);
    expect(r.valeurs[ENTETES_STOCK.numeroLot]).toEqual({ type: 'texte', valeur: '264903' });
    expect(r.valeurs[ENTETES_STOCK.espece]).toEqual({ type: 'texte', valeur: 'Fictivia exempla' });
    expect(r.valeurs[ENTETES_STOCK.dateReception]).toEqual({
      type: 'date',
      serie: dateUtcVersSerie(new Date(Date.UTC(2026, 11, 2))),
    });
    expect(r.valeurs[ENTETES_STOCK.lieuCollecte]).toEqual({
      type: 'texte',
      valeur: 'Village (Lieu-dit)',
    });
    expect(r.valeurs[ENTETES_STOCK.masseBrute]).toEqual({ type: 'nombre', valeur: 1250 });
    expect(r.valeurs[ENTETES_STOCK.masseTriee]).toEqual({ type: 'nombre', valeur: 900 });
  });

  it('ne produit jamais de valeur pour les colonnes à formule, ni sacs ni stockage', () => {
    const r = controlerFiche(
      fiche({ ...OK, nombreSacs: '3', lieuStockage: 'Chambre froide' }),
      contexte(),
    );
    const cles = Object.keys(r.valeurs);
    for (const interdit of [
      ENTETES_STOCK.codeEspece,
      ENTETES_STOCK.identifiant,
      ENTETES_STOCK.masseRestante,
      ENTETES_STOCK.grainesDisponibles,
      ENTETES_STOCK.pepiniereVentes,
    ]) {
      expect(cles).not.toContain(interdit);
    }
    expect(JSON.stringify(r.valeurs)).not.toContain('Chambre froide');
  });

  it('propriété : les clés restent dans les colonnes de saisie', () => {
    const autorises = new Set<string>([
      ENTETES_STOCK.numeroLot,
      ENTETES_STOCK.espece,
      ENTETES_STOCK.dateReception,
      ENTETES_STOCK.lieuCollecte,
      ENTETES_STOCK.client,
      ENTETES_STOCK.collecteur,
      ENTETES_STOCK.masseBrute,
      ENTETES_STOCK.masseTriee,
      ENTETES_STOCK.dateComptage,
      ENTETES_STOCK.grainesParGramme,
      ENTETES_STOCK.dateGermination,
      ENTETES_STOCK.tauxGermination,
      ENTETES_STOCK.remarques,
    ]);
    expect(autorises.size).toBe(COLONNES_SAISIE_STOCK.length);
    const morceau = fc.oneof(
      fc.constant(''),
      fc.constantFrom('FEX', '02/12/26', '1,25', '85 %', 'kg', 'g', '264903', 'Client fictif'),
      fc.string({ maxLength: 12 }),
    );
    fc.assert(
      fc.property(
        fc.record(
          Object.fromEntries(CHAMPS_SAISIE.map((c) => [c, morceau])) as Record<
            string,
            typeof morceau
          >,
        ),
        fc.constantFrom('lu', 'propose', 'saisi') as fc.Arbitrary<SaisieFiche['origineNumero']>,
        (textes, origineNumero) => {
          const r = controlerFiche(
            { textes, origineNumero, horsListe: ['espece', 'client'] },
            contexte(),
          );
          for (const k of Object.keys(r.valeurs)) expect(autorises.has(k)).toBe(true);
        },
      ),
    );
  });

  it('espèce hors liste : bloque, puis garde le texte avec avertissement', () => {
    const sans = controlerFiche(fiche({ ...OK, espece: 'Zzzzzz zzzzzz' }), contexte());
    expect(codes(sans)).toContain('hors_liste_a_confirmer');
    expect(sans.pret).toBe(false);
    const avec = controlerFiche(
      fiche({ ...OK, espece: 'Zzzzzz zzzzzz' }, { horsListe: ['espece'] }),
      contexte(),
    );
    expect(codes(avec)).toEqual(['hors_liste']);
    expect(avec.valeurs[ENTETES_STOCK.espece]).toEqual({ type: 'texte', valeur: 'Zzzzzz zzzzzz' });
    expect(avec.pret).toBe(true);
  });

  it('espèce proche : candidats à choisir', () => {
    const r = controlerFiche(fiche({ ...OK, espece: 'fictivia exempl' }), contexte());
    const p = r.problemes.find((x) => x.code === 'choisir_dans_liste');
    expect(p?.candidats).toContain('Fictivia exempla');
    expect(r.pret).toBe(false);
  });

  it('espèce à une lettre près (terminaison) : jamais remplacée sans rien dire', () => {
    const l: Listes = {
      ...listes,
      especes: [
        { nomLatin: 'Fictivia pseudoexemplus', code: 'FPS' },
        { nomLatin: 'Fictivia pseudoexemplar', code: 'FPR' },
      ],
    };
    const r = controlerFiche(
      fiche({ ...OK, espece: 'Fictivia pseudoexemplum' }),
      contexte({ listes: l }),
    );
    expect(r.valeurs[ENTETES_STOCK.espece]).toBeUndefined();
    const p = r.problemes.find((x) => x.code === 'choisir_dans_liste');
    expect(p?.candidats?.[0]).toBe('Fictivia pseudoexemplus');
    expect(p?.action?.valeur).toBe('Fictivia pseudoexemplus');
    expect(r.pret).toBe(false);
  });

  it('bloque : espèce ou date absente, unité manquante, triée > brute, doublon', () => {
    expect(controlerFiche(fiche({ ...OK, espece: '' }), contexte()).pret).toBe(false);
    expect(controlerFiche(fiche({ ...OK, dateReception: '' }), contexte()).pret).toBe(false);
    expect(
      codes(controlerFiche(fiche({ ...OK, masseBruteUnite: undefined }), contexte())),
    ).toContain('unite_manquante');
    expect(codes(controlerFiche(fiche({ ...OK, masseTriee: '2000' }), contexte()))).toContain(
      'triee_superieure_brute',
    );
    const d = controlerFiche(fiche({ ...OK }), contexte({ numerosBase: ['264903'] }));
    expect(codes(d)).toEqual(['doublon']);
    expect(d.pret).toBe(false);
  });

  it('numéro absent : proposé, jamais ré-écrit comme nombre', () => {
    const r = controlerFiche(
      fiche({ ...OK, numeroLot: '' }, { origineNumero: 'propose' }),
      contexte({ numerosFile: ['264901'] }),
    );
    expect(r.numeroLot).toBe('264902');
    expect(r.valeurs[ENTETES_STOCK.numeroLot]).toEqual({ type: 'texte', valeur: '264902' });
    const z = controlerFiche(fiche({ ...OK, numeroLot: '000102' }), contexte());
    expect(z.valeurs[ENTETES_STOCK.numeroLot]).toEqual({ type: 'texte', valeur: '000102' });
  });

  it('taux de germination en fraction', () => {
    const t = (v: string) => controlerFiche(fiche({ ...OK, tauxGermination: v }), contexte());
    expect(t('85 %').valeurs[ENTETES_STOCK.tauxGermination]).toEqual({
      type: 'nombre',
      valeur: 0.85,
    });
    expect(t('85').valeurs[ENTETES_STOCK.tauxGermination]).toEqual({
      type: 'nombre',
      valeur: 0.85,
    });
    const a = t('0,8');
    expect(a.valeurs[ENTETES_STOCK.tauxGermination]).toEqual({ type: 'nombre', valeur: 0.8 });
    expect(codes(a)).toEqual(['a_verifier']);
    expect(codes(t('120 %'))).toEqual(['taux_invalide']);
  });

  it('dates de suivi et graines par gramme', () => {
    const r = controlerFiche(
      fiche({
        ...OK,
        dateComptage: '01/12/26',
        grainesParGramme: '12,5',
        dateGermination: '03/12/26',
      }),
      contexte(),
    );
    expect(r.valeurs[ENTETES_STOCK.grainesParGramme]).toEqual({ type: 'nombre', valeur: 12.5 });
    expect(codes(r)).toEqual(['avant_reception']);
  });

  it('remarques conservées telles quelles', () => {
    const remarque = 'Récolte « sèche » & <fine>\nsuite à vérifier';
    const r = controlerFiche(fiche({ ...OK, remarques: remarque }), contexte());
    expect(r.valeurs[ENTETES_STOCK.remarques]).toEqual({ type: 'texte', valeur: remarque });
  });

  it('champs vides omis', () => {
    const r = controlerFiche(fiche({ espece: 'FEX', dateReception: '02/12/26' }), contexte());
    expect(Object.keys(r.valeurs).sort()).toEqual(
      [ENTETES_STOCK.dateReception, ENTETES_STOCK.espece, ENTETES_STOCK.numeroLot].sort(),
    );
  });
});
