import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { splitFrontmatter } from '../server/import/frontmatter.ts';
import { parseModelNote } from '../server/import/parseModelNote.ts';
import { parsePrintNote } from '../server/import/parsePrintNote.ts';
import { libraryFolder, stripWikilinks } from '../server/import/noteText.ts';

function fixture(name: string): string {
  return readFileSync(new URL(`./fixtures/notes/${name}`, import.meta.url), 'utf8');
}

function print(name: string) {
  return parsePrintNote(name, fixture(name));
}

describe('splitFrontmatter', () => {
  it('splits data and body', () => {
    const { data, body } = splitFrontmatter('---\na: 1\nb:\n  - x\n---\n# T\ntext');
    expect(data).toEqual({ a: 1, b: ['x'] });
    expect(body).toBe('# T\ntext');
  });

  it('returns empty data without frontmatter', () => {
    expect(splitFrontmatter('# T\n')).toEqual({ data: {}, body: '# T\n' });
  });
});

describe('noteText', () => {
  it('strips wikilinks', () => {
    expect(stripWikilinks('a [[x/y|Z]] b [[p/q#h]] c [[r]]')).toBe('a Z b q c r');
  });

  it('decodes library folders', () => {
    expect(libraryFolder('http://h/files/Disco/30-39_Creativo/31_3D_Modeling_Printing/a/b%20c')).toBe('a/b c');
    expect(libraryFolder('http://h/other/x')).toBeNull();
    expect(libraryFolder(null)).toBeNull();
  });
});

describe('parsePrintNote', () => {
  it('parses the Mercusys note', () => {
    const p = print('2026-11-27 Soporte Mercusys MS105G.md');
    expect(p.title).toBe('2026-11-27 Soporte Mercusys MS105G');
    expect(p.date).toBe('2026-11-27');
    expect(p.modelNoteName).toBe('Mercusys MS105G - soporte Underware');
    expect(p.gcodeNames).toEqual(['MercusysSoporte.gcode']);
    expect(p.folder).toBe('31.04_Impresiones/2026-11-27 Soporte Mercusys MS105G');
    expect(p.photos).toEqual(['2026-11-27 18-48 capa superior.jpg', '2026-11-27 21-03 terminada.jpg']);
    expect(p.cover).toBeNull();
    expect(p.defects).toEqual(['overextrusion']);
    expect(p.otherTags).toEqual([]);
    expect(p.result).toBeNull();
    expect(p.rating).toBeNull();
    expect(p.grams).toBe(23.88);
    expect(p.nozzleTemp).toBe(200);
    expect(p.bedTemp).toBe(60);
    expect(p.layerHeight).toBe(0.2);
    expect(p.estimatedText).toBe('2h 9m (estimado)');
    expect(p.filamentText).toContain('PLA blanco');
    expect(p.isCalibration).toBe(false);
    expect(p.related).toContain('Calibrar e-steps y PID - borakq');
    expect(p.notes.startsWith('Placa y tres conectores')).toBe(true);
    expect(p.notes).toContain('## Diagnóstico');
    expect(p.notes).not.toContain('# 2026-11-27');
    expect(p.notes).not.toContain('La próxima vez');
    expect(p.notes).not.toContain('[[');
    expect(p.conclusion.startsWith('- [ ] Calibrar e-steps (Calibrar e-steps y PID - borakq).')).toBe(true);
    expect(p.conclusion).not.toContain('[[');
    expect(p.conclusion.split('\n')).toHaveLength(5);
  });

  it('parses the openGrid note', () => {
    const p = print('2026-12-09 openGrid 4x4 Lite.md');
    expect(p.gcodeNames).toEqual(['openGrid_4x4_PLA_1h27m.gcode']);
    expect(p.cover).toBe('2026-12-09 terminada.jpg');
    expect(p.photos).toHaveLength(4);
    expect(p.defects).toEqual(['first_layer']);
    expect(p.otherTags).toEqual(['opengrid']);
    expect(p.grams).toBe(10.53);
    expect(p.notes).toContain('soporte Mercusys');
    expect(p.related).toContain('2026-11-27 Soporte Mercusys MS105G');
  });

  it('parses the calibration note', () => {
    const p = print('2026-11-14 Test primera capa.md');
    expect(p.isCalibration).toBe(true);
    expect(p.otherTags).toEqual(['calibracion']);
    expect(p.defects).toEqual([]);
    expect(p.gcodeNames).toEqual([]);
    expect(p.folder).toBeNull();
    expect(p.grams).toBeNull();
    expect(p.nozzleTemp).toBeNull();
    expect(p.photos).toEqual([]);
    expect(p.estimatedText).toBe('8m');
    expect(p.conclusion).toBe('- Añadir una falda (skirt) de 1 o 2 vueltas para cebar la boquilla antes de la pieza.');
  });

  it('maps results and ratings', () => {
    const make = (extra: string) => parsePrintNote('x.md', `---\n${extra}\n---\n# x\n`);
    expect(make('resultado: Bien').result).toBe('ok');
    expect(make('resultado: a medias').result).toBe('partial');
    expect(make('resultado: fallida').result).toBe('failed');
    expect(make('resultado: raro').result).toBeNull();
    expect(make('calidad: 4').rating).toBe(4);
    expect(make('calidad: 7').rating).toBeNull();
  });
});

describe('parseModelNote', () => {
  it('parses a model with url and license', () => {
    const m = parseModelNote('Underware - rejilla openGrid y soporte del switch.md', fixture('Underware - rejilla openGrid y soporte del switch.md'));
    expect(m.name).toBe('Underware - rejilla openGrid y soporte del switch');
    expect(m.sourceUrl).toBe('https://makerworld.com/es/models/783010-underware-2-0-infinite-cable-management');
    expect(m.author).toBe('BlackjackDuck y Hands on Katie');
    expect(m.license).toBe('CC BY-NC-SA');
    expect(m.status).toBe('Idea');
    expect(m.tags).toEqual(['organizacion', 'cables']);
    expect(m.folder).toBe('31.02_Print_Ready/Underware - rejilla openGrid y soporte del switch');
    expect(m.coverUrl).toBeNull();
    expect(m.notes).toContain('Guía general en Underware.');
    expect(m.notes).not.toContain('Impresiones');
    expect(m.notes).not.toContain('![[');
    expect(m.notes).toContain('Guardar los STL');
  });

  it('keeps an http cover and drops the base embed', () => {
    const m = parseModelNote('Sony.md', fixture('Sony WH-CH720N - funda de auriculares.md'));
    expect(m.coverUrl?.startsWith('https://media.printables.com/')).toBe(true);
    expect(m.sourceUrl).toContain('printables.com');
  });

  it('handles empty fields', () => {
    const m = parseModelNote('Mercusys.md', fixture('Mercusys MS105G - soporte Underware.md'));
    expect(m.sourceUrl).toBeNull();
    expect(m.license).toBeNull();
    expect(m.status).toBe('Impreso');
    expect(m.folder).toBe('31.02_Print_Ready/Mercusys+MS105G+mount_stls');
  });
});
