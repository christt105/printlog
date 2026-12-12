/** Placeholder while a page loads, or its error with a retry button. */
export function LoadState({ error, onRetry, rows = 4 }: { error: string | null; onRetry?: () => void; rows?: number }) {
  if (error) {
    return (
      <div class="empty">
        <p>No se pudo cargar: {error}</p>
        {onRetry && <button onClick={onRetry}>Reintentar</button>}
      </div>
    );
  }
  return (
    <div class="stack" aria-busy="true" aria-label="Cargando">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} class="card item skeleton">
          <div class="thumb" />
          <div class="item-body">
            <div class="bar" />
            <div class="bar short" />
          </div>
        </div>
      ))}
    </div>
  );
}
