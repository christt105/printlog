import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import type { TimelineItem } from '../../shared/types/TimelineItem.ts';
import type { EventStore } from './EventStore.ts';
import { escapeLike } from './escapeLike.ts';
import { archivedSql } from './archivedSql.ts';
import type { ModelStore } from './ModelStore.ts';
import type { PrintStore } from './PrintStore.ts';
import type { SliceStore } from './SliceStore.ts';
import type { TimelineQuery } from './TimelineQuery.ts';

/** Builds the diary: prints and slices merged by date, newest first. */
export class TimelineStore {
  private readonly db: DatabaseSync;
  private readonly slices: SliceStore;
  private readonly models: ModelStore;
  private readonly prints: PrintStore;
  private readonly events: EventStore;
  private readonly archiveDirs: string[];

  constructor(db: DatabaseSync, slices: SliceStore, models: ModelStore, prints: PrintStore, events: EventStore, archiveDirs: string[] = []) {
    this.db = db;
    this.slices = slices;
    this.models = models;
    this.prints = prints;
    this.events = events;
    this.archiveDirs = archiveDirs;
  }

  private printIds(query: TimelineQuery): { id: number; date: string }[] {
    const where: string[] = [];
    const params: SQLInputValue[] = [];
    if (query.result === 'pending') where.push('p.result IS NULL');
    else if (query.result) {
      where.push('p.result = ?');
      params.push(query.result);
    }
    if (query.modelId !== null) {
      where.push('COALESCE(p.model_id, s.model_id) = ?');
      params.push(query.modelId);
    }
    if (query.seriesId !== null) {
      where.push('p.series_id = ?');
      params.push(query.seriesId);
    }
    if (query.calibration) where.push(`(s.is_calibration = 1 OR p.calibration IS NOT NULL OR m.kind = 'calibration')`);
    if (query.before) {
      where.push('p.started_at < ?');
      params.push(query.before);
    }
    if (query.q) {
      const like = `%${escapeLike(query.q)}%`;
      where.push(`(s.file_name LIKE ? ESCAPE '\\' OR s.objects LIKE ? ESCAPE '\\' OR m.name LIKE ? ESCAPE '\\'
        OR p.notes LIKE ? ESCAPE '\\' OR p.conclusion LIKE ? ESCAPE '\\')`);
      params.push(like, like, like, like, like);
    }
    return this.db
      .prepare(
        `SELECT p.id, p.started_at AS date FROM prints p
         LEFT JOIN slices s ON s.id = p.slice_id
         LEFT JOIN models m ON m.id = COALESCE(p.model_id, s.model_id)
         WHERE ${where.length ? where.join(' AND ') : '1'}
         ORDER BY p.started_at DESC, p.id DESC LIMIT ?`,
      )
      .all(...params, query.limit) as unknown as { id: number; date: string }[];
  }

  private sliceIds(query: TimelineQuery): { id: number; date: string }[] {
    const where: string[] = [];
    const params: SQLInputValue[] = [];
    if (query.kind === 'all' || query.kind === 'unprinted') where.push('s.discarded_at IS NULL');
    if (query.kind === 'all' || query.kind === 'unprinted') where.push(`NOT ${archivedSql('s', this.archiveDirs)}`);
    if (query.kind === 'discarded') where.push('s.discarded_at IS NOT NULL');
    if (query.kind === 'archived') where.push(archivedSql('s', this.archiveDirs));
    if (query.kind === 'all' || query.kind === 'unprinted') where.push('NOT EXISTS (SELECT 1 FROM prints p WHERE p.slice_id = s.id)');
    if (query.modelId !== null) {
      where.push('s.model_id = ?');
      params.push(query.modelId);
    }
    if (query.calibration) where.push(`(s.is_calibration = 1 OR m.kind = 'calibration')`);
    if (query.before) {
      where.push('s.sliced_at < ?');
      params.push(query.before);
    }
    if (query.q) {
      const like = `%${escapeLike(query.q)}%`;
      where.push(`(s.file_name LIKE ? ESCAPE '\\' OR s.objects LIKE ? ESCAPE '\\' OR m.name LIKE ? ESCAPE '\\')`);
      params.push(like, like, like);
    }
    return this.db
      .prepare(
        `SELECT s.id, s.sliced_at AS date FROM slices s
         LEFT JOIN models m ON m.id = s.model_id
         WHERE ${where.length ? where.join(' AND ') : '1'}
         ORDER BY s.sliced_at DESC, s.id DESC LIMIT ?`,
      )
      .all(...params, query.limit) as unknown as { id: number; date: string }[];
  }

  private eventIds(query: TimelineQuery): { id: number; date: string }[] {
    const where: string[] = [];
    const params: SQLInputValue[] = [];
    if (query.before) {
      where.push('occurred_at < ?');
      params.push(query.before);
    }
    if (query.q) {
      const like = `%${escapeLike(query.q)}%`;
      where.push(`(title LIKE ? ESCAPE '\\' OR notes LIKE ? ESCAPE '\\')`);
      params.push(like, like);
    }
    return this.db
      .prepare(
        `SELECT id, occurred_at AS date FROM events WHERE ${where.length ? where.join(' AND ') : '1'}
         ORDER BY occurred_at DESC, id DESC LIMIT ?`,
      )
      .all(...params, query.limit) as unknown as { id: number; date: string }[];
  }

  query(query: TimelineQuery): TimelineItem[] {
    const wantsPrints = query.kind === 'all' || query.kind === 'prints';
    const unfiltered = query.result === null && query.seriesId === null && query.modelId === null && !query.calibration;
    const wantsSlices = query.kind !== 'prints' && query.kind !== 'events' && query.result === null && query.seriesId === null;
    const wantsEvents = (query.kind === 'all' || query.kind === 'events') && unfiltered;
    const entries = [
      ...(wantsPrints ? this.printIds(query).map((e) => ({ ...e, type: 'print' as const })) : []),
      ...(wantsSlices ? this.sliceIds(query).map((e) => ({ ...e, type: 'slice' as const })) : []),
      ...(wantsEvents ? this.eventIds(query).map((e) => ({ ...e, type: 'event' as const })) : []),
    ]
      .sort((a, b) => (a.date === b.date ? b.id - a.id : a.date < b.date ? 1 : -1))
      .slice(0, query.limit);

    const prints = this.prints.summaries(entries.filter((e) => e.type === 'print').map((e) => e.id));
    const slices = this.slices.summaries(entries.filter((e) => e.type === 'slice').map((e) => e.id));
    const events = this.events.byIds(entries.filter((e) => e.type === 'event').map((e) => e.id));
    const models = this.models.refs([...slices.values()].flatMap((s) => (s.modelId === null ? [] : [s.modelId])));

    return entries.map((e): TimelineItem => {
      if (e.type === 'print') {
        const print = prints.get(e.id)!;
        return { type: 'print', date: e.date, print, slice: print.slice, event: null, model: print.model };
      }
      if (e.type === 'event') return { type: 'event', date: e.date, print: null, slice: null, event: events.get(e.id)!, model: null };
      const slice = slices.get(e.id)!;
      return { type: 'slice', date: e.date, print: null, slice, event: null, model: slice.modelId === null ? null : (models.get(slice.modelId) ?? null) };
    });
  }
}
