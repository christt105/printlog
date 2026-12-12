import { PageHeader } from '../components/PageHeader.tsx';

export function NotFoundPage() {
  return (
    <>
      <PageHeader title="No encontrado" back="/" />
      <div class="empty">
        <p>Esta página no existe.</p>
        <a class="button" href="#/">
          Ir al diario
        </a>
      </div>
    </>
  );
}
