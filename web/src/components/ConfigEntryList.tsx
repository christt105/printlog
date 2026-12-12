import type { ConfigEntry } from '../../../shared/types/ConfigEntry.ts';
import { longValueSummary, unescapeValue } from '../text.ts';

/** Settings present in only one of two compared slices. */
export function ConfigEntryList({ entries }: { entries: ConfigEntry[] }) {
  return (
    <dl class="only-list">
      {entries.map((e) => (
        <div key={e.key} class="config-row">
          <dt>{e.label}</dt>
          <dd>
            {e.long ? (
              <details>
                <summary>{longValueSummary(e.value)}</summary>
                <pre>{unescapeValue(e.value)}</pre>
              </details>
            ) : (
              <span class="value">{e.value}</span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
