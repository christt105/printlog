import { describe, expect, it } from 'vitest';
import { findAutoLink } from '../server/scanner/findAutoLink.ts';
import type { LinkCandidate } from '../server/scanner/LinkCandidate.ts';
import { normalizeName } from '../server/scanner/normalizeName.ts';
import { stripLegacyPrefix, stripSlicerSuffix } from '../server/scanner/stripSlicerSuffix.ts';

const candidate = (modelId: number, name: string, fileStems: string[], preferred = true): LinkCandidate => ({ modelId, name, fileStems, preferred });

describe('findAutoLink', () => {
  it('strips the OrcaSlicer material and duration suffix only', () => {
    expect(stripSlicerSuffix('openGrid_4x4_PLA_1h27m')).toBe('openGrid_4x4');
    expect(stripSlicerSuffix('soporte-ventilador-30_PLA_29m54s')).toBe('soporte-ventilador-30');
    expect(stripSlicerSuffix('retraction_tower_PLA_2_5-3_5-0_1')).toBe('retraction_tower_PLA_2_5-3_5-0_1');
  });

  it('normalizes case, accents and separators', () => {
    expect(normalizeName('Portal_Guy España.v2')).toBe('portalguyespanav2');
  });

  it('prefers an exact file name match over a prefix and a longer prefix over a shorter one', () => {
    const candidates = [candidate(1, 'Caja', ['caja']), candidate(2, 'Caja grande', ['caja-grande']), candidate(3, 'Tapa', ['caja-grande-v2'])];
    expect(findAutoLink({ path: 'x/caja-grande-v2_PLA_1h.gcode', objects: [] }, candidates)).toEqual({ modelId: 3, reason: 'file:caja-grande-v2' });
    expect(findAutoLink({ path: 'x/caja-grande-v3.gcode', objects: [] }, candidates)!.modelId).toBe(2);
  });

  it('does not prefix match very short names', () => {
    expect(findAutoLink({ path: 'x/abcdef.gcode', objects: [] }, [candidate(1, 'abc', ['abc'])])).toBeNull();
  });

  it('needs at least two shared words to link by folder name', () => {
    const candidates = [candidate(1, 'Soporte de ventilador 30 mm - placa de pruebas', [])];
    expect(findAutoLink({ path: 'Impresiones/2026-11-01 Pruebas/a.gcode', objects: [] }, candidates)).toBeNull();
    expect(findAutoLink({ path: 'Impresiones/2026-11-01 Soporte ventilador/a.gcode', objects: [] }, candidates)!.modelId).toBe(1);
    expect(findAutoLink({ path: 'Impresiones/a.gcode', objects: [] }, [candidate(2, 'Impresiones', [])])).toBeNull();
  });

  it('uses the first object that matches and ignores calibration object extensions', () => {
    const candidates = [candidate(1, 'Torre', ['temperature_tower'], false), candidate(2, 'B', ['b'])];
    expect(findAutoLink({ path: 'x/y.gcode', objects: ['nada.stl', 'temperature_tower.drc', 'b.stl'] }, candidates)).toEqual({
      modelId: 1,
      reason: 'object:temperature_tower.drc',
    });
  });

  it('strips the legacy A_ prefix and links by it only as a fallback', () => {
    expect(stripLegacyPrefix('A_CorasonPaLore')).toBe('CorasonPaLore');
    expect(stripLegacyPrefix('Anet_base')).toBe('Anet_base');
    const candidates = [candidate(1, 'CorasonPaLore', ['CorasonPaLore']), candidate(2, 'A_Frame', ['A_Frame'])];
    expect(findAutoLink({ path: 'x/A_CorasonPaLore.gcode', objects: [] }, candidates)).toEqual({ modelId: 1, reason: 'file:CorasonPaLore' });
    expect(findAutoLink({ path: 'x/A_Frame.gcode', objects: [] }, candidates)!.modelId).toBe(2);
  });
});
