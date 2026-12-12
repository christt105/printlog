import { formatDuration, localToday } from '../../../shared/dates.ts';
import { formatGrams, formatMm, formatTemp } from '../../../shared/format.ts';
import type { ConfigChange } from '../../../shared/types/ConfigChange.ts';
import type { ConfigDiff } from '../../../shared/types/ConfigDiff.ts';
import type { SliceDetail } from '../../../shared/types/SliceDetail.ts';
import { useApi } from '../api.ts';
import { ChangeRow } from '../components/ChangeRow.tsx';
import { CompareHead } from '../components/CompareHead.tsx';
import { ConfigEntryList } from '../components/ConfigEntryList.tsx';
import { Icon } from '../components/Icon.tsx';
import { LoadState } from '../components/LoadState.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { Section } from '../components/Section.tsx';
import { SummaryRow } from '../components/SummaryRow.tsx';
import { ICONS } from '../icons.ts';
import { navigate } from '../router.ts';
import { count } from '../text.ts';

/** Splits changes, already sorted by group, into consecutive runs of one group. */
function groupChanges(changes: ConfigChange[]): { group: string; changes: ConfigChange[] }[] {
  const groups: { group: string; changes: ConfigChange[] }[] = [];
  for (const change of changes) {
    const last = groups.at(-1);
    if (last?.group === change.group) last.changes.push(change);
    else groups.push({ group: change.group, changes: [change] });
  }
  return groups;
}

function fmt(value: number | null, format: (v: number) => string): string | null {
  return value === null ? null : format(value);
}

export function ComparePage({ a, b }: { a: number; b: number }) {
  const sliceA = useApi<SliceDetail>(`/api/slices/${a}`);
  const sliceB = useApi<SliceDetail>(`/api/slices/${b}`);
  const diff = useApi<ConfigDiff>(`/api/slices/${a}/diff/${b}`);
  const today = localToday();
  const swap = (
    <button class="icon-button" onClick={() => navigate(`/comparar/${b}/${a}`, true)} aria-label="Intercambiar A y B">
      <Icon d={ICONS.swap} size={22} />
    </button>
  );

  const error = sliceA.error ?? sliceB.error ?? diff.error;
  if (!sliceA.data || !sliceB.data || !diff.data) {
    return (
      <>
        <PageHeader title="Comparar" back={`/laminado/${a}`} actions={swap} />
        <LoadState error={error} onRetry={() => [sliceA, sliceB, diff].forEach((r) => r.reload())} rows={3} />
      </>
    );
  }

  const A = sliceA.data;
  const B = sliceB.data;
  const d = diff.data;
  const groups = groupChanges(d.changed);

  return (
    <>
      <PageHeader title="Comparar" back={`/laminado/${a}`} actions={swap} />

      <div class="compare-heads">
        <CompareHead slice={A} side="A" today={today} />
        <CompareHead slice={B} side="B" today={today} />
      </div>

      <table class="compare-summary">
        <thead>
          <tr>
            <td />
            <th scope="col">A</th>
            <th scope="col">B</th>
          </tr>
        </thead>
        <tbody>
          <SummaryRow label="Tiempo" a={fmt(A.estimatedSeconds, formatDuration)} b={fmt(B.estimatedSeconds, formatDuration)} />
          <SummaryRow label="Filamento" a={fmt(A.totalGrams, formatGrams)} b={fmt(B.totalGrams, formatGrams)} />
          <SummaryRow label="Altura de capa" a={fmt(A.layerHeight, formatMm)} b={fmt(B.layerHeight, formatMm)} />
          <SummaryRow label="Boquilla" a={fmt(A.nozzleTemp, formatTemp)} b={fmt(B.nozzleTemp, formatTemp)} />
          <SummaryRow label="Cama" a={fmt(A.bedTemp, formatTemp)} b={fmt(B.bedTemp, formatTemp)} />
        </tbody>
      </table>

      {d.changed.length === 0 && d.profiles.length === 0 ? (
        <p class="empty">Los dos laminados tienen los mismos ajustes.</p>
      ) : (
        <Section title="Ajustes distintos" count={d.changed.length}>
          {groups.map(({ group, changes }) => (
            <div key={group} class="change-group">
              <h3>
                {group}
                <span class="count">{changes.length}</span>
              </h3>
              <div class="card list">
                {changes.map((c) => (
                  <ChangeRow key={c.key} change={c} />
                ))}
              </div>
            </div>
          ))}
        </Section>
      )}

      {d.profiles.length > 0 && (
        <Section title="Perfiles" count={d.profiles.length}>
          <div class="card list">
            {d.profiles.map((c) => (
              <ChangeRow key={c.key} change={c} />
            ))}
          </div>
        </Section>
      )}

      {d.onlyA.length > 0 && (
        <details class="settings">
          <summary>
            Solo en A <span class="count">{count(d.onlyA.length, 'ajuste', 'ajustes')}</span>
          </summary>
          <ConfigEntryList entries={d.onlyA} />
        </details>
      )}
      {d.onlyB.length > 0 && (
        <details class="settings">
          <summary>
            Solo en B <span class="count">{count(d.onlyB.length, 'ajuste', 'ajustes')}</span>
          </summary>
          <ConfigEntryList entries={d.onlyB} />
        </details>
      )}

      <p class="list-end">{d.sameCount === 1 ? '1 ajuste igual' : `${d.sameCount} ajustes iguales`}</p>
    </>
  );
}
