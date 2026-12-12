import { posix } from 'node:path';
import { MODEL_EXTENSIONS } from '../../shared/modelFormats.ts';
import type { AutoLink } from './AutoLink.ts';
import { fileStem } from './fileStem.ts';
import type { LinkCandidate } from './LinkCandidate.ts';
import type { LinkTarget } from './LinkTarget.ts';
import { nameTokens, normalizeName } from './normalizeName.ts';
import { stripLegacyPrefix, stripSlicerSuffix } from './stripSlicerSuffix.ts';

const MIN_PREFIX_LENGTH = 4;
const MIN_FOLDER_SCORE = 0.6;

function objectStem(object: string): string {
  const match = /^(.*)\.([a-z0-9]{1,6})$/i.exec(object);
  return match && (MODEL_EXTENSIONS.has(match[2]!.toLowerCase()) || match[2]!.toLowerCase() === 'drc') ? match[1]! : object;
}

function best<T extends { candidate: LinkCandidate }>(matches: T[], compare: (a: T, b: T) => number = () => 0): T | null {
  const sorted = [...matches].sort(
    (a, b) =>
      compare(a, b) || Number(b.candidate.preferred) - Number(a.candidate.preferred) || a.candidate.modelId - b.candidate.modelId,
  );
  return sorted[0] ?? null;
}

function byObject(target: LinkTarget, candidates: LinkCandidate[]): AutoLink | null {
  const stems = candidates.map((c) => ({ candidate: c, stems: new Set(c.fileStems.map(normalizeName)) }));
  for (const object of target.objects) {
    const wanted = normalizeName(objectStem(object));
    if (!wanted) continue;
    const hit = best(stems.filter((s) => s.stems.has(wanted)));
    if (hit) return { modelId: hit.candidate.modelId, reason: `object:${object}` };
  }
  return null;
}

function byFileName(target: LinkTarget, candidates: LinkCandidate[]): AutoLink | null {
  const stem = stripSlicerSuffix(fileStem(target.path));
  const legacy = stripLegacyPrefix(stem);
  return matchFileName(stem, candidates) ?? (legacy !== stem ? matchFileName(legacy, candidates) : null);
}

function matchFileName(stem: string, candidates: LinkCandidate[]): AutoLink | null {
  const wanted = normalizeName(stem);
  if (!wanted) return null;
  const matches = candidates.flatMap((candidate) => {
    let exact = false;
    let length = 0;
    for (const name of [...candidate.fileStems, candidate.name].map(normalizeName)) {
      if (name === wanted) {
        exact = true;
        length = Math.max(length, name.length);
      } else if (name.length >= MIN_PREFIX_LENGTH && wanted.startsWith(name)) {
        length = Math.max(length, name.length);
      }
    }
    return length > 0 ? [{ candidate, exact, length }] : [];
  });
  const hit = best(matches, (a, b) => Number(b.exact) - Number(a.exact) || b.length - a.length);
  return hit ? { modelId: hit.candidate.modelId, reason: `file:${stem}` } : null;
}

function byFolder(target: LinkTarget, candidates: LinkCandidate[]): AutoLink | null {
  const parent = posix.dirname(target.path);
  if (parent === '.' || !parent.includes('/')) return null;
  const folder = posix.basename(parent).replace(/^\d{4}-\d{2}-\d{2}\s+/, '');
  const wanted = new Set(nameTokens(folder));
  if (!wanted.size) return null;
  const matches = candidates.flatMap((candidate) => {
    if (normalizeName(candidate.name) === normalizeName(folder)) return [{ candidate, score: 1 }];
    const tokens = new Set(nameTokens(candidate.name));
    const shared = [...tokens].filter((t) => wanted.has(t)).length;
    const smaller = Math.min(tokens.size, wanted.size);
    const score = smaller ? shared / smaller : 0;
    return shared >= 2 && score >= MIN_FOLDER_SCORE ? [{ candidate, score }] : [];
  });
  const hit = best(matches, (a, b) => b.score - a.score);
  return hit ? { modelId: hit.candidate.modelId, reason: `folder:${posix.basename(parent)}` } : null;
}

/**
 * Picks the model a slice belongs to: first by object name against model file stems, then by the G-code file name
 * against file stems and model names, then by the name of the G-code's folder against model names.
 */
export function findAutoLink(target: LinkTarget, candidates: LinkCandidate[]): AutoLink | null {
  return byObject(target, candidates) ?? byFileName(target, candidates) ?? byFolder(target, candidates);
}
