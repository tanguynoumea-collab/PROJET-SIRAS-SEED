import { describe, expect, it } from 'vitest';
import { classeurV1Synthetique } from '../../../tests/migration/fabrique';
import { tableV2 } from '../modele/colonnesV2';
import { construireListes, decouperLieu, scinderClient } from './listes';

const AUCUNE = new Map<string, { commune: string; site: string | null }>();

describe('decouperLieu', () => {
  it('commune et site entre parenthèses', () => {
    expect(decouperLieu('Commune Test 1 (Site Test A)', AUCUNE)).toEqual({
      commune: 'Commune Test 1',
      site: 'Site Test A',
      regle: 'parentheses',
    });
  });
  it('commune seule', () => {
    expect(decouperLieu('Commune Test 2', AUCUNE)).toEqual({
      commune: 'Commune Test 2',
      site: null,
      regle: 'commune_seule',
    });
  });
  it("la décision l'emporte", () => {
    const d = new Map([['Commune Test 1 (Site Test A)', { commune: 'Autre', site: null }]]);
    expect(decouperLieu('Commune Test 1 (Site Test A)', d)).toEqual({
      commune: 'Autre',
      site: null,
      regle: 'decision',
    });
  });
  it('vide', () => {
    expect(decouperLieu(null, AUCUNE).regle).toBe('vide');
    expect(decouperLieu('   ', AUCUNE)).toEqual({ commune: null, site: null, regle: 'vide' });
  });
});

describe('scinderClient', () => {
  it('scinde au premier séparateur', () => {
    expect(scinderClient('Client Test X/Programme Test Y')).toEqual({
      client: 'Client Test X',
      second: 'Programme Test Y',
    });
  });
  it('sans séparateur', () => {
    expect(scinderClient('Client Test X')).toEqual({ client: 'Client Test X', second: null });
  });
  it('partie vide : pas de scission', () => {
    expect(scinderClient('/Programme').second).toBeNull();
    expect(scinderClient('/Programme').client).toBe('/Programme');
  });
});

describe('construireListes', () => {
  const classeur = classeurV1Synthetique();
  const lieux = [
    { commune: 'Commune Test 1', site: 'Site Test A' },
    { commune: 'commune test 3', site: null },
    { commune: 'Commune Test 2', site: null },
  ];
  const lots = [{ Client: 'Client Test X' }, { Client: 'Client Nouveau' }, { Client: null }];
  const listes = construireListes(classeur, lieux, lots);

  it('espèces dans l’ordre, attributs vides', () => {
    const t = listes.TabEspeces!;
    expect(t.colonnes['Code']).toEqual(['GTA', 'GTB', null]);
    expect(t.colonnes['Espèce']![0]).toBe('Genre-test alpha');
    expect(t.colonnes['Famille']).toEqual([null, null, null]);
  });
  it('communes et sites dédoublonnés sans casse', () => {
    expect(listes.TabCommunes!.colonnes['Commune']).toEqual([
      'Commune Test 1',
      'Commune Test 2',
      'commune test 3',
    ]);
    expect(listes.TabSites!.lignes).toBe(1);
    expect(listes.TabSites!.colonnes['Site']).toEqual(['Site Test A']);
  });
  it('listes fixes = valeursFixes de la spécification', () => {
    expect(listes.TabClotures!.colonnes['Clôture']).toEqual([
      ...tableV2('TabClotures').valeursFixes!,
    ]);
  });
  it('liste vide : 0 ligne, 1 préformatée', () => {
    const vide = construireListes(
      { ...classeur, listes: { ...classeur.listes, lieuxStockage: [] } },
      [],
      [],
    );
    expect(vide.TabLieuxStockage!.lignes).toBe(0);
    expect(vide.TabLieuxStockage!.preformatees).toBe(1);
  });
  it('clients : liste v1 puis valeurs des lots absentes', () => {
    expect(listes.TabClients!.colonnes['Client']).toEqual(['Client Test X', 'Client Nouveau']);
  });
});
