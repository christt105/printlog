import { formatGrams } from '../../../shared/format.ts';
import type { ResultGrams } from '../../../shared/types/ResultGrams.ts';

const SEGMENTS: { key: keyof ResultGrams; label: string }[] = [
  { key: 'ok', label: 'Bien' },
  { key: 'partial', label: 'A medias' },
  { key: 'failed', label: 'Fallidas' },
  { key: 'pending', label: 'Pendientes' },
];

/** Stacked bar of grams by print result, with a legend. */
export function ResultStack({ grams }: { grams: ResultGrams }) {
  const total = SEGMENTS.reduce((sum, s) => sum + grams[s.key], 0);
  if (total <= 0) return <p class="muted">Aún no hay consumo registrado.</p>;
  return (
    <div>
      <div class="result-stack" role="img" aria-label="Gramos por resultado">
        {SEGMENTS.filter((s) => grams[s.key] > 0).map((s) => (
          <div key={s.key} class={`result-seg seg-${s.key}`} style={{ flexGrow: grams[s.key] }} />
        ))}
      </div>
      <ul class="result-legend">
        {SEGMENTS.map((s) => (
          <li key={s.key}>
            <span class={`legend-dot seg-${s.key}`} />
            <span>{s.label}</span>
            <span class="legend-value">
              {formatGrams(grams[s.key])}
              <span class="muted"> · {Math.round((grams[s.key] / total) * 100)} %</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
