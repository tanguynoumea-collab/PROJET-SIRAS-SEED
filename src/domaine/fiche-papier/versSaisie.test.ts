import { describe, expect, it } from 'vitest';
import { analyserDateFiche } from '../controles/datesFiche';
import { controlerNumeroLot } from '../controles/numeroLotFiche';
import { CHAMPS_SAISIE } from '../controles/types';
import { CHAMPS_TOUJOURS_A_VERIFIER, saisieDepuisLecture, ZONE_DU_CHAMP } from './versSaisie';

describe('CHAMPS_TOUJOURS_A_VERIFIER (D-09)', () => {
  it('liste exactement les masses, le numéro de lot et les champs libres', () => {
    expect([...CHAMPS_TOUJOURS_A_VERIFIER]).toEqual([
      'numeroLot',
      'masseBrute',
      'masseTriee',
      'nombreSacs',
      'grainesParGramme',
      'remarques',
      'lieuStockage',
    ]);
  });
});

const ch = (
  brut: string | null,
  valeur: string | null,
  confiance: 'sur' | 'a_verifier' | 'illisible' = 'sur',
) => ({ brut, valeur, confiance });

describe('saisieDepuisLecture', () => {
  it('numéro illisible : proposé ; lisible : lu', () => {
    const a = saisieDepuisLecture({ numero_lot: ch(null, null, 'illisible') });
    expect(a.saisie.textes.numeroLot).toBeUndefined();
    expect(a.saisie.origineNumero).toBe('propose');
    const b = saisieDepuisLecture({ numero_lot: ch('261201', '261201') });
    expect(b.saisie.textes.numeroLot).toBe('261201');
    expect(b.saisie.origineNumero).toBe('lu');
  });
  it('« 26 » imprimé sans chiffre écrit : proposé, sans indice', () => {
    for (const lot of [
      ch('26 __ __', '26', 'a_verifier'),
      ch('26', '26'),
      ch('26 _ _ _ _', null),
    ]) {
      const r = saisieDepuisLecture({ numero_lot: lot });
      expect(r.saisie.origineNumero).toBe('propose');
      expect(r.saisie.textes.numeroLot).toBeUndefined();
      expect(r.indices.numeroLot).toBeUndefined();
    }
  });
  it('4 chiffres écrits après le « 26 » imprimé : numéro complet lu', () => {
    const a = saisieDepuisLecture({ numero_lot: ch('26 49 03', '264903') });
    expect(a.saisie.textes.numeroLot).toBe('264903');
    expect(a.saisie.origineNumero).toBe('lu');
    expect(a.indices.numeroLot?.confiance).toBe('sur');
    const b = saisieDepuisLecture({
      numero_lot: ch('4903', '4903'),
      date_reception: ch('10/12/26', '10/12/2026'),
    });
    expect(b.saisie.textes.numeroLot).toBe('264903');
    expect(b.saisie.origineNumero).toBe('lu');
    const c = saisieDepuisLecture({ numero_lot: ch('26 49 03', null) });
    expect(c.saisie.textes.numeroLot).toBe('264903');
  });
  it('préfixe imprimé quelconque (27) sans chiffre écrit : proposé, sans indice', () => {
    for (const lot of [
      ch('27 __ __', '27', 'a_verifier'),
      ch('27 _ _ _ _', null),
      ch('27', '27'),
    ]) {
      const r = saisieDepuisLecture({ numero_lot: lot });
      expect(r.saisie.origineNumero).toBe('propose');
      expect(r.saisie.textes.numeroLot).toBeUndefined();
      expect(r.indices.numeroLot).toBeUndefined();
    }
  });
  it('4 chiffres complétés par l’année ISO de la date de réception (D-15)', () => {
    const cas: ReadonlyArray<readonly [string, string, string]> = [
      ['4903', '06/01/2027', '274903'], // 2027-W01 : préfixe 27, semaine 49 incohérente (contrôle à part)
      ['4903', '10/12/2026', '264903'],
      ['5301', '28/12/2026', '265301'], // lundi 28/12/2026 = 2026-W53
      ['5301', '01/01/2027', '265301'], // vendredi 01/01/2027 = encore 2026-W53
      ['0101', '04/01/2027', '270101'], // lundi 04/01/2027 = 2027-W01
    ];
    for (const [ecrit, date, attendu] of cas) {
      const r = saisieDepuisLecture({
        numero_lot: ch(ecrit, ecrit),
        date_reception: ch(date, date),
      });
      expect(r.saisie.textes.numeroLot, `${ecrit} reçu le ${date}`).toBe(attendu);
      expect(r.indices.numeroLot?.confiance).toBe('sur');
    }
  });
  it('« 4903 » reçu le 06/01/2027 : préfixe 27, semaine signalée par le contrôle de cohérence', () => {
    const r = saisieDepuisLecture({
      numero_lot: ch('4903', '4903'),
      date_reception: ch('06/01/2027', '06/01/2027'),
    });
    const controle = controlerNumeroLot({
      texte: r.saisie.textes.numeroLot,
      origine: r.saisie.origineNumero,
      dateReception: analyserDateFiche('06/01/2027').serie,
      numerosBase: [],
      numerosFile: [],
    });
    expect(controle.numero).toBe('274903');
    expect(controle.problemes.map((p) => p.code)).toEqual(['semaine_differente']);
  });
  it('la date de réception prime sur le préfixe imprimé lu', () => {
    const r = saisieDepuisLecture({
      numero_lot: ch('26 01 03', '0103'),
      date_reception: ch('06/01/2027', '06/01/2027'),
    });
    expect(r.saisie.textes.numeroLot).toBe('270103');
  });
  it('sans date lisible : préfixe imprimé lu, sinon 4 chiffres à vérifier', () => {
    const a = saisieDepuisLecture({ numero_lot: ch('27 01 03', '0103') });
    expect(a.saisie.textes.numeroLot).toBe('270103');
    const b = saisieDepuisLecture({ numero_lot: ch('4903', '4903') });
    expect(b.saisie.textes.numeroLot).toBe('4903');
    expect(b.saisie.origineNumero).toBe('lu');
    expect(b.indices.numeroLot?.confiance).toBe('a_verifier');
    // Dates contradictoires : pas d'année retenue.
    const c = saisieDepuisLecture({
      numero_lot: ch('4903', '4903'),
      date_reception: ch('06/01/2027', '10/12/2026'),
    });
    expect(c.saisie.textes.numeroLot).toBe('4903');
    expect(c.indices.numeroLot?.confiance).toBe('a_verifier');
  });
  it('valeur et brut du numéro en désaccord : à vérifier', () => {
    const r = saisieDepuisLecture({ numero_lot: ch('26 49 03', '264908') });
    expect(r.saisie.textes.numeroLot).toBe('264908');
    expect(r.indices.numeroLot?.confiance).toBe('a_verifier');
  });
  it('masse confirmée par la relecture du brut', () => {
    const r = saisieDepuisLecture({
      masse_triee: ch('1,25', '1.25'),
      masse_triee_unite: ch('kg', 'kg'),
    });
    expect(r.saisie.textes).toMatchObject({ masseTriee: '1,25', masseTrieeUnite: 'kg' });
    expect(r.indices.masseTriee?.confiance).toBe('sur');
  });
  it('masse divergente : à vérifier', () => {
    const r = saisieDepuisLecture({
      masse_triee: ch('1,25', '1250'),
      masse_triee_unite: ch('kg', 'kg'),
    });
    expect(r.saisie.textes.masseTriee).toBe('1,25');
    expect(r.indices.masseTriee?.confiance).toBe('a_verifier');
  });
  it('date confirmée', () => {
    const r = saisieDepuisLecture({ date_reception: ch('21/11/26', '21/11/2026') });
    expect(r.saisie.textes.dateReception).toBe('21/11/2026');
    expect(r.indices.dateReception?.confiance).toBe('sur');
  });
  it('date divergente : brut et à vérifier', () => {
    const r = saisieDepuisLecture({ date_reception: ch('21/11/26', '12/11/2026') });
    expect(r.saisie.textes.dateReception).toBe('21/11/26');
    expect(r.indices.dateReception?.confiance).toBe('a_verifier');
  });
  it('champ illisible : vide avec indice', () => {
    const r = saisieDepuisLecture({ espece: ch('x?', null, 'illisible') });
    expect(r.saisie.textes.espece).toBeUndefined();
    expect(r.indices.espece).toEqual({ confiance: 'illisible', brut: 'x?' });
  });
  it('comptage et germination', () => {
    const r = saisieDepuisLecture({
      resultat_comptage: ch('120', '120'),
      resultat_germination: ch('85', '85'),
    });
    expect(r.saisie.textes).toMatchObject({ grainesParGramme: '120', tauxGermination: '85' });
  });
  it('ZONE_DU_CHAMP couvre les 18 champs', () => {
    expect(Object.keys(ZONE_DU_CHAMP).sort()).toEqual([...CHAMPS_SAISIE].sort());
    expect(CHAMPS_SAISIE).toHaveLength(18);
  });
});

/** Lecture factice complète : 18 champs présents, lisibles et cohérents (valeurs fictives). */
const lectureComplete = () => ({
  numero_lot: ch('26 49 03', '264903'),
  espece: ch('Espèce test', 'Espèce test'),
  date_reception: ch('10/12/26', '10/12/2026'),
  commune: ch('Commune test', 'Commune test'),
  site: ch('Site test', 'Site test'),
  client: ch('Client test', 'Client test'),
  collecteur: ch('Collecteur test', 'Collecteur test'),
  masse_brute: ch('2,5', '2.5'),
  masse_brute_unite: ch('kg', 'kg'),
  masse_triee: ch('1,25', '1.25'),
  masse_triee_unite: ch('kg', 'kg'),
  nombre_sacs: ch('3', '3'),
  remarques: ch('Note test', 'Note test'),
  date_comptage: ch('11/12/26', '11/12/2026'),
  resultat_comptage: ch('120', '120'),
  date_germination: ch('12/12/26', '12/12/2026'),
  resultat_germination: ch('85', '85'),
  lieu_stockage: ch('Étagère test', 'Étagère test'),
});

describe('saisieDepuisLecture : champ absent (04.3 D-05, DS-04)', () => {
  it('réponse vide : les 18 champs reçoivent un indice illisible sans brut, rien n’est saisi', () => {
    const r = saisieDepuisLecture({});
    for (const champ of CHAMPS_SAISIE) {
      expect(r.indices[champ], champ).toEqual({ confiance: 'illisible', brut: null });
    }
    expect(r.saisie.textes).toEqual({});
    expect(r.saisie.origineNumero).toBe('propose');
  });
  it('sans client ni collecteur : ces deux champs sont illisibles et vides, les autres inchangés', () => {
    const sans: Record<string, unknown> = lectureComplete();
    delete sans.client;
    delete sans.collecteur;
    const r = saisieDepuisLecture(sans);
    const ref = saisieDepuisLecture(lectureComplete());
    expect(r.indices.client).toEqual({ confiance: 'illisible', brut: null });
    expect(r.indices.collecteur).toEqual({ confiance: 'illisible', brut: null });
    expect(r.saisie.textes.client).toBeUndefined();
    expect(r.saisie.textes.collecteur).toBeUndefined();
    for (const champ of CHAMPS_SAISIE) {
      if (champ === 'client' || champ === 'collecteur') continue;
      expect(r.indices[champ], champ).toEqual(ref.indices[champ]);
    }
  });
  it('lecture complète : aucun indice illisible, indices identiques à ceux d’avant la correction', () => {
    const r = saisieDepuisLecture(lectureComplete());
    expect(r.indices).toEqual({
      numeroLot: { confiance: 'sur', brut: '26 49 03' },
      espece: { confiance: 'sur', brut: 'Espèce test' },
      dateReception: { confiance: 'sur', brut: '10/12/26' },
      commune: { confiance: 'sur', brut: 'Commune test' },
      site: { confiance: 'sur', brut: 'Site test' },
      client: { confiance: 'sur', brut: 'Client test' },
      collecteur: { confiance: 'sur', brut: 'Collecteur test' },
      masseBrute: { confiance: 'sur', brut: '2,5' },
      masseBruteUnite: { confiance: 'sur', brut: 'kg' },
      masseTriee: { confiance: 'sur', brut: '1,25' },
      masseTrieeUnite: { confiance: 'sur', brut: 'kg' },
      nombreSacs: { confiance: 'sur', brut: '3' },
      remarques: { confiance: 'sur', brut: 'Note test' },
      dateComptage: { confiance: 'sur', brut: '11/12/26' },
      grainesParGramme: { confiance: 'sur', brut: '120' },
      dateGermination: { confiance: 'sur', brut: '12/12/26' },
      tauxGermination: { confiance: 'sur', brut: '85' },
      lieuStockage: { confiance: 'sur', brut: 'Étagère test' },
    });
  });
  it('champ présent mais illisible : indice illisible avec son brut, comme avant', () => {
    const r = saisieDepuisLecture({ ...lectureComplete(), site: ch('s?', null, 'illisible') });
    expect(r.indices.site).toEqual({ confiance: 'illisible', brut: 's?' });
  });
  it('numero_lot absent : indice illisible sur le numéro, numéro proposé', () => {
    const sans: Record<string, unknown> = lectureComplete();
    delete sans.numero_lot;
    const r = saisieDepuisLecture(sans);
    expect(r.indices.numeroLot).toEqual({ confiance: 'illisible', brut: null });
    expect(r.saisie.origineNumero).toBe('propose');
    expect(r.saisie.textes.numeroLot).toBeUndefined();
  });
});
