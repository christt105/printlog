import { splitFrontmatter } from './frontmatter.ts';
import type { ImportedModel } from './types/ImportedModel.ts';
import { asString, asStringList, cutSection, dropTitle, libraryFolder, stripWikilinks } from './noteText.ts';

/** Parses one model note of the old Obsidian diary. `fileName` is the note's file name with or without `.md`. */
export function parseModelNote(fileName: string, source: string): ImportedModel {
  const { data, body } = splitFrontmatter(source);
  const cover = asString(data.cover);
  const { without } = cutSection(dropTitle(body), /^impresiones$/i);
  return {
    name: fileName.replace(/\.md$/i, ''),
    sourceUrl: asString(data.url),
    author: asString(data.autor),
    license: asString(data.licencia),
    status: asString(data.estado),
    tags: asStringList(data.tags),
    folder: libraryFolder(data.carpeta),
    coverUrl: cover !== null && /^https?:\/\//i.test(cover) ? cover : null,
    notes: stripWikilinks(without).trim(),
  };
}
