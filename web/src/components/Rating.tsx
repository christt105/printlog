/** Read-only 1 to 5 star rating. */
export function Rating({ value }: { value: number }) {
  return (
    <span class="rating" role="img" aria-label={`${value} de 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} class={n <= value ? 'on' : ''}>
          ★
        </span>
      ))}
    </span>
  );
}
