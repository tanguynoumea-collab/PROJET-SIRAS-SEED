import { describe, expect, it } from 'vitest';
import { aFullCalcOnLoad, poserFullCalc } from './fullCalc';

const base = (calc: string) => `<workbook><sheets><sheet name="a"/></sheets>${calc}</workbook>`;

describe('poserFullCalc', () => {
  it("ajoute l'attribut à une calcPr sans lui", () => {
    expect(poserFullCalc(base('<calcPr calcId="1"/>'))).toContain(
      '<calcPr fullCalcOnLoad="1" calcId="1"/>',
    );
  });
  it('remplace fullCalcOnLoad="0"', () => {
    const r = poserFullCalc(base('<calcPr fullCalcOnLoad="0"/>'));
    expect(r).toContain('fullCalcOnLoad="1"');
    expect(r).not.toContain('"0"');
  });
  it('insère calcPr absente', () => {
    expect(aFullCalcOnLoad(poserFullCalc(base('')))).toBe(true);
  });
  it('est idempotent', () => {
    const une = poserFullCalc(base('<calcPr calcId="1"/>'));
    expect(poserFullCalc(une)).toBe(une);
  });
  it('aFullCalcOnLoad : seulement 1 et true', () => {
    expect(aFullCalcOnLoad(base('<calcPr fullCalcOnLoad="1"/>'))).toBe(true);
    expect(aFullCalcOnLoad(base('<calcPr fullCalcOnLoad="true"/>'))).toBe(true);
    expect(aFullCalcOnLoad(base('<calcPr fullCalcOnLoad="0"/>'))).toBe(false);
    expect(aFullCalcOnLoad(base('<calcPr/>'))).toBe(false);
    expect(aFullCalcOnLoad(base(''))).toBe(false);
  });
});
