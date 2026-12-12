import '../forms.css';

/** The short code of a calibration print, large, to write on the piece. */
export function PrintCode({ code }: { code: string }) {
  return (
    <div class="print-code">
      <strong>{code}</strong>
      <span>Escríbelo en la pieza para saber cuál es</span>
    </div>
  );
}
