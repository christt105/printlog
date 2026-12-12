import type { PrintDetail } from '../../../shared/types/PrintDetail.ts';
import { useApi } from '../api.ts';
import { LoadState } from '../components/LoadState.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { PrintForm } from '../components/PrintForm.tsx';
import { stateFromPrint } from '../forms/printForm.ts';

/** `/impresion/:id/editar` edits a print. */
export function EditPrintPage({ id }: { id: number }) {
  const { data: print, error, reload } = useApi<PrintDetail>(`/api/prints/${id}`);
  return (
    <>
      <PageHeader title="Editar impresión" back={`/impresion/${id}`} />
      {print ? <PrintForm print={print} initial={stateFromPrint(print)} /> : <LoadState error={error} onRetry={reload} rows={3} />}
    </>
  );
}
