import { useState } from 'preact/hooks';
import { formatGrams } from '../../../shared/format.ts';
import { weighSpool } from '../../../shared/inventory/weighing.ts';
import { parseDecimal } from '../numberInput.ts';

interface Props {
  emptySpoolGrams: number | null;
  estimatedRemainingGrams: number;
  editHref: string;
}

function describe(difference: number): string {
  if (Math.abs(difference) < 1) return 'Coincide con lo que calcula la app.';
  return difference > 0
    ? `Hay ${formatGrams(difference)} más de lo que calcula la app.`
    : `Hay ${formatGrams(-difference)} menos de lo que calcula la app.`;
}

/** Compares the real remaining filament, from a scale reading, with the app's estimate. Writes nothing. */
export function WeighHelper({ emptySpoolGrams, estimatedRemainingGrams, editHref }: Props) {
  const [text, setText] = useState('');
  const reading = parseDecimal(text);
  const result = weighSpool(reading, emptySpoolGrams, estimatedRemainingGrams);

  return (
    <div class="card pad weigh">
      <label class="lf-label" for="weigh-input">
        Peso en la báscula, con carrete
      </label>
      <div class="input-unit">
        <input id="weigh-input" class="lf-input" type="text" inputMode="decimal" placeholder="Ej. 740" value={text} onInput={(e) => setText(e.currentTarget.value)} />
        <span>g</span>
      </div>
      {emptySpoolGrams === null ? (
        <p class="lf-hint">
          Para calcular lo que queda hace falta el peso del carrete vacío. <a href={editHref}>Añádelo en la bobina</a>.
        </p>
      ) : result ? (
        <dl class="weigh-result">
          <div>
            <dt>Queda de verdad</dt>
            <dd>{formatGrams(result.realRemainingGrams)}</dd>
          </div>
          <div>
            <dt>Según la app</dt>
            <dd>{formatGrams(estimatedRemainingGrams)}</dd>
          </div>
          <p class="weigh-diff">{describe(result.differenceGrams)}</p>
        </dl>
      ) : (
        <p class="lf-hint">Carrete vacío: {formatGrams(emptySpoolGrams)}. Es solo informativo, no se guarda nada.</p>
      )}
    </div>
  );
}
