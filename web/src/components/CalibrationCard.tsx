import { formatNumber } from '../../../shared/format.ts';
import type { PrintCalibration } from '../../../shared/types/PrintCalibration.ts';
import '../forms.css';

/** What a calibration print tested and the value chosen, with the chosen value large. */
export function CalibrationCard({ calibration }: { calibration: PrintCalibration }) {
  const unit = calibration.unit ? ` ${calibration.unit}` : '';
  const n = (v: number) => `${formatNumber(v, 3)}${unit}`;
  return (
    <div class="card calibration-card">
      <div>
        <div class="stat-label">{calibration.parameter}</div>
        {calibration.from !== null && calibration.to !== null && (
          <div class="item-sub">
            De {n(calibration.from)} a {n(calibration.to)}
          </div>
        )}
      </div>
      <div class="calibration-chosen">
        <span class="stat-label">Elegido</span>
        <strong>{calibration.chosen !== null ? n(calibration.chosen) : 'Sin elegir'}</strong>
      </div>
    </div>
  );
}
