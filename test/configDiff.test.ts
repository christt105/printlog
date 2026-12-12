import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { diffConfigs } from '../shared/configDiff/diffConfigs.ts';
import { groupOf } from '../shared/configDiff/groups.ts';
import { labelOf } from '../shared/configDiff/labels.ts';
import { normalizeValue } from '../shared/configDiff/normalize.ts';

const load = (name: string): Record<string, string> =>
  JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'));

describe('normalizeValue', () => {
  it('trims and unquotes', () => {
    expect(normalizeValue('  "Generic PLA"  ')).toBe('Generic PLA');
  });

  it('collapses per-extruder lists', () => {
    expect(normalizeValue('210,210')).toBe(normalizeValue('210'));
    expect(normalizeValue('#26A69A;#26A69A')).toBe('#26A69A');
    expect(normalizeValue('210,215')).not.toBe(normalizeValue('210'));
  });

  it('normalizes numbers and percentages', () => {
    expect(normalizeValue('0.20')).toBe(normalizeValue('0.2'));
    expect(normalizeValue('20.0%')).toBe('20%');
    expect(normalizeValue('0.40,0.4')).toBe('0.4');
  });

  it('leaves free text and gcode alone', () => {
    expect(normalizeValue('G1 Z0.2, F600')).toBe('G1 Z0.2, F600');
  });
});

describe('diffConfigs', () => {
  it('ignores equivalent spellings and thumbnails', () => {
    const diff = diffConfigs(
      { nozzle_temperature: '210,210', layer_height: '0.20', sparse_infill_density: '15%', thumbnails: '48x48/PNG' },
      { nozzle_temperature: '210', layer_height: '0.2', sparse_infill_density: '15.0%', thumbnails: '300x300/PNG' },
    );
    expect(diff.changed).toEqual([]);
    expect(diff.sameCount).toBe(3);
  });

  it('separates profile keys and keys present on one side', () => {
    const diff = diffConfigs(
      { print_settings_id: 'A', wall_loops: '2', only_a_key: '1' },
      { print_settings_id: 'B', wall_loops: '3', only_b_key: '2' },
    );
    expect(diff.profiles.map((c) => c.key)).toEqual(['print_settings_id']);
    expect(diff.changed).toEqual([{ key: 'wall_loops', label: 'Número de paredes', group: 'Paredes', a: '2', b: '3', long: false }]);
    expect(diff.onlyA.map((e) => [e.key, e.label])).toEqual([['only_a_key', 'only a key']]);
    expect(diff.onlyB.map((e) => e.key)).toEqual(['only_b_key']);
  });

  it('flags long gcode values', () => {
    const diff = diffConfigs({ machine_end_gcode: 'M104 S0\\nM84' }, { machine_end_gcode: 'M104 S0\\nM84\\nG28' });
    expect(diff.changed[0].long).toBe(true);
    expect(diff.changed[0].group).toBe('G-code personalizado');
  });

  it('groups and labels common keys', () => {
    expect(groupOf('retraction_length')).toBe('Retracción');
    expect(groupOf('outer_wall_speed')).toBe('Velocidad');
    expect(groupOf('fan_max_speed')).toBe('Refrigeración');
    expect(groupOf('hot_plate_temp')).toBe('Temperatura');
    expect(groupOf('sparse_infill_density')).toBe('Relleno');
    expect(groupOf('support_type')).toBe('Soportes');
    expect(groupOf('brim_width')).toBe('Adhesión');
    expect(groupOf('filament_flow_ratio')).toBe('Filamento');
    expect(groupOf('layer_height')).toBe('Calidad / capas');
    expect(groupOf('something_unknown')).toBe('Otros');
    expect(labelOf('retraction_speed')).toBe('Velocidad de retracción');
    expect(labelOf('some_unknown_key')).toBe('some unknown key');
  });

  it('finds the real differences between two fan-mount slices', () => {
    const diff = diffConfigs(load('config-29m54s.json'), load('config-34m40s.json'));
    const changed = Object.fromEntries(diff.changed.map((c) => [c.key, [c.a, c.b]]));
    expect(changed).toEqual({
      deretraction_speed: ['30', '40'],
      filament_max_volumetric_speed: ['12', '8'],
      gap_infill_speed: ['250', '60'],
      initial_layer_infill_speed: ['105', '30'],
      initial_layer_speed: ['50', '25'],
      inner_wall_speed: ['300', '60'],
      internal_solid_infill_speed: ['250', '60'],
      outer_wall_speed: ['200', '40'],
      retraction_length: ['0.4', '4'],
      retraction_speed: ['30', '40'],
      sparse_infill_speed: ['270', '80'],
      top_surface_speed: ['200', '40'],
      travel_speed: ['500', '150'],
    });
    expect(diff.profiles.map((c) => c.key)).toEqual(['different_settings_to_system']);
    expect(diff.onlyA).toEqual([]);
    expect(diff.onlyB).toEqual([]);
    expect(diff.changed.find((c) => c.key === 'retraction_length')).toMatchObject({ group: 'Retracción', label: 'Longitud de retracción' });
    expect(diff.sameCount).toBeGreaterThan(600);
  });
});
