import { describe, expect, it } from 'vitest';
import { listesV2 } from '../../../tests/fabriques/classeurV2';
import { dateUtcVersSerie } from '../dates/serie';
import {
  controlerReception,
  SOURCE_FICHE_RECEPTION,
  type ContexteReception,
} from './controlerReception';
import type { SaisieFiche } from './types';

const contexte = (extra: Partial<ContexteReception> = {}): ContexteReception => ({
  listes: listesV2({ lieuxStockage: ['Local 1', 'Local 2'] }),
  lots: [],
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
  numeroLot: '264902',
  espece: 'Exemplum montanum',
  dateReception: '02/12/26',
  commune: 'Commune Nord',
  site: 'Site A',
  client: 'Client fictif',
  collecteur: 'Équipe fictive',
  masseBrute: '4,2',
  masseBruteUnite: 'kg',
  nombreSacs: '2',
  lieuStockage: 'Local 1',
  dateComptage: '03/12/26',
  grainesParGramme: '69',
  dateGermination: '05/12/26',
  tauxGermination: '72 %',
} as const;
const codes = (r: ReturnType<typeof controlerReception>) => r.problemes.map((p) => p.code);

describe('controlerReception', () => {
  it('fiche complète : ligne de Stock et deux tests', () => {
    const r = controlerReception(fiche({ ...OK }), contexte());
    expect(r.problemes).toEqual([]);
    expect(r.pret).toBe(true);
    expect(r.identifiant).toBe('EXA-264902');
    const s = r.valeurs.stock;
    expect(s['Identifiant']).toEqual({ type: 'texte', valeur: 'EXA-264902' });
    expect(s['Masse brute (g)']).toEqual({ type: 'nombre', valeur: 4200 });
    expect(s['Nombre de sacs']).toEqual({ type: 'nombre', valeur: 2 });
    expect(s['Lieu de stockage']).toEqual({ type: 'texte', valeur: 'Local 1' });
    expect(s['Commune']).toEqual({ type: 'texte', valeur: 'Commune Nord' });
    expect(s['Site']).toEqual({ type: 'texte', valeur: 'Site A' });
    expect(Object.keys(s)).not.toContain('Masse triée (g)');
    expect(Object.keys(s)).not.toContain('Date de tri');
    expect(r.valeurs.tests).toHaveLength(2);
    const [c, g] = r.valeurs.tests;
    expect(c!['Type']).toEqual({ type: 'texte', valeur: 'comptage' });
    expect(c!['Graines par gramme']).toEqual({ type: 'nombre', valeur: 69 });
    expect(c!['Source']).toEqual({ type: 'texte', valeur: SOURCE_FICHE_RECEPTION });
    expect(c!['Date']).toEqual({
      type: 'date',
      serie: dateUtcVersSerie(new Date(Date.UTC(2026, 11, 3))),
    });
    expect(g!['Type']).toEqual({ type: 'texte', valeur: 'germination' });
    expect(g!['Taux de germination']).toEqual({ type: 'nombre', valeur: 0.72 });
  });

  it('masse triée à 0 : erreur bloquante, sans avertissement stock_inconnu', () => {
    const r = controlerReception(
      fiche({ ...OK, masseTriee: '0', masseTrieeUnite: 'g' }),
      contexte(),
    );
    expect(codes(r)).toContain('masse_triee_zero');
    expect(codes(r)).not.toContain('stock_inconnu');
    expect(r.pret).toBe(false);
    expect(Object.keys(r.valeurs.stock)).not.toContain('Masse triée (g)');
  });

  it('masse brute vide : avertissement, la fiche reste prête', () => {
    const r = controlerReception(fiche({ ...OK, masseBrute: '' }), contexte());
    expect(codes(r)).toEqual(['masse_brute_absente']);
    expect(r.pret).toBe(true);
  });

  it('commune et site rapprochés séparément, « lieu » vaut pour les deux', () => {
    const hors = fiche({ ...OK, commune: 'Zzzz', site: 'Yyyy' });
    const sans = controlerReception(hors, contexte());
    expect(
      sans.problemes.filter((p) => p.code === 'hors_liste_a_confirmer').map((p) => p.champ),
    ).toEqual(['commune', 'site']);
    const avec = controlerReception({ ...hors, horsListe: ['lieu'] }, contexte());
    expect(avec.pret).toBe(true);
    expect(avec.valeurs.stock['Commune']).toEqual({ type: 'texte', valeur: 'Zzzz' });
    expect(avec.valeurs.stock['Site']).toEqual({ type: 'texte', valeur: 'Yyyy' });
    const seul = controlerReception({ ...hors, horsListe: ['commune'] }, contexte());
    expect(seul.problemes.some((p) => p.champ === 'site' && p.gravite === 'erreur')).toBe(true);
  });

  it('nombre de sacs invalide', () => {
    expect(codes(controlerReception(fiche({ ...OK, nombreSacs: '2,5' }), contexte()))).toContain(
      'nombre_sacs_invalide',
    );
    expect(codes(controlerReception(fiche({ ...OK, nombreSacs: '0' }), contexte()))).toContain(
      'nombre_sacs_invalide',
    );
  });

  it('identifiant déjà présent à la casse près', () => {
    const r = controlerReception(
      fiche({ ...OK }),
      contexte({ lots: [{ identifiant: 'exa-264902', numeroLot: '264902' }] }),
    );
    expect(codes(r)).toContain('identifiant_existant');
    expect(r.pret).toBe(false);
    expect(r.identifiant).toBeNull();
  });

  it('espèce sans code : avertissement et préfixe INCONNU', () => {
    const r = controlerReception(
      fiche({ ...OK }),
      contexte({ listes: listesV2({ especes: [{ code: null, espece: 'Exemplum montanum' }] }) }),
    );
    expect(codes(r)).toContain('code_espece_absent');
    expect(r.identifiant).toBe('INCONNU-264902');
    expect(r.pret).toBe(true);
  });

  it('une date sans résultat ne crée pas de test', () => {
    const r = controlerReception(
      fiche({ ...OK, grainesParGramme: '', dateGermination: '', tauxGermination: '' }),
      contexte(),
    );
    expect(codes(r)).toContain('test_sans_resultat');
    expect(r.valeurs.tests).toHaveLength(0);
  });

  it('erreurs reprises de la fiche v1 : date, espèce, taux, graines par gramme', () => {
    expect(codes(controlerReception(fiche({ ...OK, dateReception: '' }), contexte()))).toContain(
      'date_reception_absente',
    );
    expect(codes(controlerReception(fiche({ ...OK, espece: '' }), contexte()))).toContain(
      'espece_absente',
    );
    expect(
      codes(controlerReception(fiche({ ...OK, tauxGermination: '150' }), contexte())),
    ).toContain('taux_invalide');
    expect(
      codes(controlerReception(fiche({ ...OK, grainesParGramme: 'abc' }), contexte())),
    ).toContain('graines_par_gramme_invalide');
  });

  it('numéro proposé quand le numéro est absent', () => {
    const r = controlerReception(
      fiche({ ...OK, numeroLot: '' }, { origineNumero: 'propose' }),
      contexte(),
    );
    expect(r.numeroPropose).not.toBeNull();
  });
});
