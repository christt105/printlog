/** 1 to 5 stars; tapping the current value again clears it. */
export function RatingInput({ value, onChange }: { value: number | null; onChange: (value: number | null) => void }) {
  return (
    <div class="rating-input" role="group" aria-label="Valoración">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          class={value !== null && n <= value ? 'on' : ''}
          aria-pressed={value === n}
          aria-label={`${n} de 5`}
          onClick={() => onChange(value === n ? null : n)}
        >
          ★
        </button>
      ))}
    </div>
  );
}
