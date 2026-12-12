import type { ConfigChange } from '../../../shared/types/ConfigChange.ts';
import { ICONS } from '../icons.ts';
import { longValueSummary, unescapeValue } from '../text.ts';
import { Icon } from './Icon.tsx';

/** One setting that differs between two slices: A value, then B value. */
export function ChangeRow({ change }: { change: ConfigChange }) {
  return (
    <div class="change">
      <div class="change-label">
        {change.label}
        {change.label !== change.key.replaceAll('_', ' ') && <small>{change.key}</small>}
      </div>
      {change.long ? (
        <details>
          <summary>{longValueSummary(change.a.length >= change.b.length ? change.a : change.b)}</summary>
          <div class="long-pair">
            <span class="side">A</span>
            <pre>{unescapeValue(change.a) || ' '}</pre>
            <span class="side">B</span>
            <pre>{unescapeValue(change.b) || ' '}</pre>
          </div>
        </details>
      ) : (
        <div class="change-values">
          <span class="value-a">{change.a === '' ? 'vacío' : change.a}</span>
          <Icon d={ICONS.arrow} size={16} />
          <span class="value-b">{change.b === '' ? 'vacío' : change.b}</span>
        </div>
      )}
    </div>
  );
}
