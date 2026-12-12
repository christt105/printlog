import { useEffect, useRef, useState } from 'preact/hooks';
import { dayLabel, localToday } from '../../../shared/dates.ts';
import type { TimelineItem } from '../../../shared/types/TimelineItem.ts';
import { dataGeneration, request, useConfig } from '../api.ts';
import { ChipRow } from '../components/ChipRow.tsx';
import { EventCard } from '../components/EventCard.tsx';
import { Icon } from '../components/Icon.tsx';
import { LoadState } from '../components/LoadState.tsx';
import { NewPrintSheet } from '../components/NewPrintSheet.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { PrintCard } from '../components/PrintCard.tsx';
import { SearchBox } from '../components/SearchBox.tsx';
import { SliceCard } from '../components/SliceCard.tsx';
import { ICONS } from '../icons.ts';

type Filter = 'all' | 'prints' | 'slices' | 'unprinted' | 'calibration' | 'events' | 'discarded' | 'archived';
type ResultFilter = 'any' | 'ok' | 'partial' | 'failed' | 'pending';

interface State {
  q: string;
  filter: Filter;
  result: ResultFilter;
  items: TimelineItem[];
  done: boolean;
  loading: boolean;
  error: string | null;
  loadedAt: number;
  generation: number;
}

const PAGE_SIZE = 30;
const STALE_MS = 5 * 60 * 1000;

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Todo' },
  { value: 'prints', label: 'Impresiones' },
  { value: 'slices', label: 'Laminados' },
  { value: 'unprinted', label: 'Sin imprimir' },
  { value: 'calibration', label: 'Calibración' },
  { value: 'events', label: 'Eventos' },
  { value: 'discarded', label: 'Descartados' },
  { value: 'archived', label: 'Archivo' },
];

const RESULTS: { value: ResultFilter; label: string }[] = [
  { value: 'any', label: 'Cualquier resultado' },
  { value: 'ok', label: 'Bien' },
  { value: 'partial', label: 'A medias' },
  { value: 'failed', label: 'Fallida' },
  { value: 'pending', label: 'Pendiente' },
];

/** Kept between visits so going back to the diary shows the same list at the same place. */
let saved: State | null = null;

function initialState(): State {
  return {
    q: '',
    filter: 'all',
    result: 'any',
    items: [],
    done: false,
    loading: true,
    error: null,
    loadedAt: 0,
    generation: dataGeneration(),
  };
}

function timelineUrl(state: Pick<State, 'q' | 'filter' | 'result'>, before: string | null): string {
  const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
  if (state.q) params.set('q', state.q);
  if (state.filter === 'calibration') {
    params.set('kind', 'all');
    params.set('calibration', '1');
  } else {
    params.set('kind', state.filter);
  }
  if (state.filter === 'prints' && state.result !== 'any') params.set('result', state.result);
  if (before) params.set('before', before);
  return `/api/timeline?${params}`;
}

function itemKey(item: TimelineItem): string {
  if (item.type === 'print') return `p${item.print!.id}`;
  if (item.type === 'event') return `e${item.event!.id}`;
  return `s${item.slice!.id}`;
}

function emptyMessage(state: State): string {
  if (state.q) return `Nada coincide con «${state.q}».`;
  switch (state.filter) {
    case 'prints':
      return 'Todavía no hay impresiones registradas.';
    case 'unprinted':
      return 'Todos los laminados tienen alguna impresión.';
    case 'calibration':
      return 'No hay calibraciones.';
    case 'discarded':
      return 'No has descartado ningún laminado.';
    case 'archived':
      return 'No hay laminados en carpetas de archivo.';
    case 'events':
      return 'No hay eventos de mantenimiento.';
    default:
      return 'El diario está vacío. Los laminados aparecen aquí en cuanto se guardan en la biblioteca.';
  }
}

export function TimelinePage() {
  const [state, setState] = useState<State>(() => {
    if (saved && !saved.loading && saved.generation === dataGeneration() && Date.now() - saved.loadedAt < STALE_MS) return saved;
    return { ...initialState(), ...(saved ? { q: saved.q, filter: saved.filter, result: saved.result } : {}) };
  });
  const [adding, setAdding] = useState(false);
  const config = useConfig();
  const requestId = useRef(0);
  const sentinel = useRef<HTMLDivElement>(null);
  const today = localToday();

  useEffect(() => {
    saved = state;
  }, [state]);

  const load = (base: State, more: boolean) => {
    const id = ++requestId.current;
    const before = more ? (base.items.at(-1)?.date ?? null) : null;
    setState({
      ...base,
      loading: true,
      error: null,
      items: more ? base.items : [],
      done: more ? base.done : false,
      generation: dataGeneration(),
    });
    request<TimelineItem[]>(timelineUrl(base, before)).then(
      (page) => {
        if (id !== requestId.current) return;
        setState((s) => {
          const known = new Set(s.items.map(itemKey));
          const items = [...s.items, ...page.filter((item) => !known.has(itemKey(item)))];
          return { ...s, items, loading: false, done: page.length < PAGE_SIZE, loadedAt: Date.now() };
        });
      },
      (err: Error) => {
        if (id === requestId.current) setState((s) => ({ ...s, loading: false, error: err.message }));
      },
    );
  };

  useEffect(() => {
    if (state.loading && state.items.length === 0) load(state, false);
  }, []);

  useEffect(() => {
    const target = sentinel.current;
    if (!target || state.done || state.loading || state.error) return;
    const observer = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && load(state, true), {
      rootMargin: '800px 0px',
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, [state]);

  const update = (patch: Partial<Pick<State, 'q' | 'filter' | 'result'>>) => load({ ...state, ...patch }, false);

  const groups: { day: string; items: TimelineItem[] }[] = [];
  for (const item of state.items) {
    const day = item.date.slice(0, 10);
    const last = groups.at(-1);
    if (last?.day === day) last.items.push(item);
    else groups.push({ day, items: [item] });
  }

  return (
    <>
      <PageHeader
        title="Diario"
        actions={
          <a class="icon-button" href="#/evento/nuevo" aria-label="Registrar evento">
            <Icon d={ICONS.wrench} size={22} />
          </a>
        }
      />
      <div class="filters">
        <SearchBox value={state.q} onChange={(q) => update({ q: q.trim() })} placeholder="Buscar archivo, modelo o nota" />
        <ChipRow label="Mostrar" options={FILTERS} value={state.filter} onChange={(filter) => update({ filter })} />
        {state.filter === 'prints' && (
          <ChipRow label="Resultado" options={RESULTS} value={state.result} onChange={(result) => update({ result })} />
        )}
      </div>

      {state.items.length === 0 && (state.loading || state.error) ? (
        <LoadState error={state.error} onRetry={() => load(state, false)} rows={6} />
      ) : state.items.length === 0 ? (
        <p class="empty">{emptyMessage(state)}</p>
      ) : (
        groups.map((group) => (
          <section key={group.day} class="day">
            <h2 class="day-header">
              {dayLabel(group.day, today)}
              <span class="count">{group.items.length}</span>
            </h2>
            <div class="stack">
              {group.items.map((item) =>
                item.type === 'print' ? (
                  <PrintCard key={itemKey(item)} print={item.print!} showTime />
                ) : item.type === 'event' ? (
                  <EventCard key={itemKey(item)} event={item.event!} showTime />
                ) : (
                  <SliceCard key={itemKey(item)} slice={item.slice!} model={item.model} showTime />
                ),
              )}
            </div>
          </section>
        ))
      )}

      {state.items.length > 0 && (
        <div ref={sentinel} class="list-end">
          {state.error ? (
            <button onClick={() => load(state, true)}>Reintentar</button>
          ) : state.loading ? (
            'Cargando…'
          ) : state.done ? (
            'No hay más'
          ) : null}
        </div>
      )}

      <button type="button" class="fab" onClick={() => setAdding(true)} aria-label="Registrar impresión">
        <Icon d={ICONS.plus} size={30} />
      </button>
      {adding && <NewPrintSheet withPhotos={config?.immich === true} onClose={() => setAdding(false)} />}
    </>
  );
}
