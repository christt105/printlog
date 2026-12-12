import type { PrintResult } from '../../shared/types/PrintResult.ts';
import type { DefectId } from '../../shared/types/DefectId.ts';
import { splitFrontmatter } from './frontmatter.ts';
import { SPANISH_DEFECT_TAGS } from './spanishDefects.ts';
import type { ImportedPrint } from './types/ImportedPrint.ts';
import { asNumber, asString, asStringList, cutSection, dropTitle, libraryFolder, stripWikilinks, wikilinkName } from './noteText.ts';

const RESULT_WORDS: Record<string, PrintResult> = {
  bien: 'ok',
  ok: 'ok',
  regular: 'partial',
  'a medias': 'partial',
  mal: 'failed',
  fallida: 'failed',
};

function parseResult(value: unknown): PrintResult | null {
  const text = asString(value);
  if (text === null) return null;
  return RESULT_WORDS[text.toLowerCase()] ?? null;
}

function parseRating(value: unknown): number | null {
  const n = asNumber(value);
  return n !== null && Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
}

function gcodeNames(body: string): string[] {
  const names: string[] = [];
  for (const match of body.matchAll(/`([^`\n]+\.gcode)`/gi)) {
    const name = (match[1] ?? '').trim();
    if (name !== '' && !names.includes(name)) names.push(name);
  }
  return names;
}

/** Parses one print note of the old Obsidian diary. `fileName` is the note's file name with or without `.md`. */
export function parsePrintNote(fileName: string, source: string): ImportedPrint {
  const { data, body } = splitFrontmatter(source);
  const defects: DefectId[] = [];
  const otherTags: string[] = [];
  for (const tag of asStringList(data.tags)) {
    const defect = SPANISH_DEFECT_TAGS[tag.toLowerCase()];
    if (defect === undefined) otherTags.push(tag);
    else if (!defects.includes(defect)) defects.push(defect);
  }
  const { without, section } = cutSection(dropTitle(body), /^la próxima vez$/i);
  return {
    title: fileName.replace(/\.md$/i, ''),
    date: asString(data.fecha),
    modelNoteName: wikilinkName(data.modelo),
    gcodeNames: gcodeNames(body),
    folder: libraryFolder(data.carpeta),
    photos: asStringList(data.fotos),
    cover: asString(data.cover),
    defects,
    otherTags,
    result: parseResult(data.resultado),
    rating: parseRating(data.calidad),
    grams: asNumber(data.gramos),
    nozzleTemp: asNumber(data.boquilla),
    bedTemp: asNumber(data.cama),
    layerHeight: asNumber(data.altura_capa),
    filamentText: asString(data.filamento),
    estimatedText: asString(data.tiempo),
    notes: stripWikilinks(without).trim(),
    conclusion: section === null ? '' : stripWikilinks(section).trim(),
    related: asStringList(data.related).map((item) => wikilinkName(item)).filter((name): name is string => name !== null),
    isCalibration: otherTags.some((tag) => tag.toLowerCase() === 'calibracion'),
  };
}
