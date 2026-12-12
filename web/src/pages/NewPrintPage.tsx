import { PageHeader } from '../components/PageHeader.tsx';
import { PrintForm } from '../components/PrintForm.tsx';
import { newPrintState } from '../forms/newPrintState.ts';

/** `/impresion/nueva?slice=` registers a print. */
export function NewPrintPage({ query }: { query: string }) {
  return (
    <>
      <PageHeader title="Registrar impresión" back="/" />
      <PrintForm print={null} initial={newPrintState(query)} />
    </>
  );
}
