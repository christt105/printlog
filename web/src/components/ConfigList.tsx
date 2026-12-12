import { useMemo, useState } from 'preact/hooks';
import { isLongValue, isNoiseKey } from '../../../shared/configDiff/classify.ts';
import { CONFIG_GROUPS, groupOf } from '../../../shared/configDiff/groups.ts';
import { labelOf } from '../../../shared/configDiff/labels.ts';
import { longValueSummary, unescapeValue } from '../text.ts';
import { SearchBox } from './SearchBox.tsx';

interface Entry {
  key: string;
  label: string;
  value: string;
}

/** Every slicer setting of a slice, grouped and searchable by name, key or value. */
export function ConfigList({ config }: { config: Record<string, string> }) {
  const [q, setQ] = useState('');
  const groups = useMemo(() => {
    const byGroup = new Map<string, Entry[]>();
    for (const [key, value] of Object.entries(config)) {
      if (isNoiseKey(key)) continue;
      const group = groupOf(key);
      const list = byGroup.get(group) ?? [];
      list.push({ key, label: labelOf(key), value });
      byGroup.set(group, list);
    }
    return CONFIG_GROUPS.flatMap((g) => {
      const entries = byGroup.get(g);
      return entries ? [{ group: g as string, entries: entries.sort((a, b) => a.label.localeCompare(b.label, 'es')) }] : [];
    });
  }, [config]);

  const needle = q.trim().toLowerCase();
  const visible = groups
    .map(({ group, entries }) => ({
      group,
      entries: needle
        ? entries.filter((e) => e.key.includes(needle) || e.label.toLowerCase().includes(needle) || e.value.toLowerCase().includes(needle))
        : entries,
    }))
    .filter((g) => g.entries.length > 0);

  return (
    <div class="config-list">
      <SearchBox value={q} onChange={setQ} placeholder="Buscar ajuste" delay={150} />
      {visible.length === 0 && <p class="empty">Ningún ajuste coincide.</p>}
      {visible.map(({ group, entries }) => (
        <div key={group} class="config-group">
          <h3>
            {group}
            <span class="count">{entries.length}</span>
          </h3>
          <dl>
            {entries.map((e) => (
              <div key={e.key} class="config-row">
                <dt>
                  {e.label}
                  {e.label !== e.key.replaceAll('_', ' ') && <small>{e.key}</small>}
                </dt>
                <dd>
                  {isLongValue(e.value) ? (
                    <details>
                      <summary>{longValueSummary(e.value)}</summary>
                      <pre>{unescapeValue(e.value)}</pre>
                    </details>
                  ) : (
                    <span class="value">{e.value === '' ? <em class="muted">vacío</em> : e.value}</span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}
