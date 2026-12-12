import { localToday, shortDate } from '../../../shared/dates.ts';
import { formatCost, formatGrams, formatNumber } from '../../../shared/format.ts';
import type { SpoolDetail } from '../../../shared/types/SpoolDetail.ts';
import { useApi } from '../api.ts';
import { Icon } from '../components/Icon.tsx';
import { LoadState } from '../components/LoadState.tsx';
import { Markdown } from '../components/Markdown.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { Section } from '../components/Section.tsx';
import { SpoolBar } from '../components/SpoolBar.tsx';
import { SpoolPrintRow } from '../components/SpoolPrintRow.tsx';
import { SpoolSwatch } from '../components/SpoolSwatch.tsx';
import { Stat } from '../components/Stat.tsx';
import { UsageSections } from '../components/UsageSections.tsx';
import { WeighHelper } from '../components/WeighHelper.tsx';
import { Badge } from '../components/Badge.tsx';
import { ICONS } from '../icons.ts';
import { pricePerKg, spoolTitle } from '../spoolText.ts';

export function SpoolPage({ id }: { id: number }) {
  const { data: spool, error, reload } = useApi<SpoolDetail>(`/api/spools/${id}`);
  if (!spool) {
    return (
      <>
        <PageHeader title="Bobina" back="/filamento" />
        <LoadState error={error} onRetry={reload} rows={2} />
      </>
    );
  }

  const { usage } = spool;
  const percentLeft = 100 - usage.percentUsed;
  const perKg = pricePerKg(spool.price, spool.initialGrams);
  const currentYear = localToday().slice(0, 4);
  const edit = (
    <a class="icon-button" href={`#/bobina/${id}/editar`} aria-label="Editar bobina">
      <Icon d={ICONS.edit} size={22} />
    </a>
  );

  return (
    <>
      <PageHeader title="Bobina" back="/filamento" actions={edit} />

      <div class="card spool-hero">
        <SpoolSwatch colorHex={spool.colorHex} size={72} />
        <div class="spool-hero-body">
          <h2 class="detail-title">{spoolTitle(spool)}</h2>
          {spool.color && <p class="detail-meta">{spool.color}</p>}
          {spool.archived && (
            <div class="badges">
              <Badge>Archivada</Badge>
            </div>
          )}
        </div>
        <div class="spool-hero-bar">
          <SpoolBar percentLeft={percentLeft} />
          <div class="spool-card-meta">
            <span class="spool-left">{formatGrams(Math.max(0, usage.remainingGrams))}</span>
            <span class="muted">
              {formatNumber(Math.max(0, percentLeft), 0)} % de {formatGrams(spool.initialGrams)}
            </span>
          </div>
        </div>
      </div>

      <div class="data-grid fl-stats">
        <Stat label="Gastado">{formatGrams(usage.totalGrams)}</Stat>
        <Stat label="Coste">{formatCost(usage.totalCost)}</Stat>
        <Stat label="Desperdiciado">
          {formatGrams(usage.wastedGrams)} · {formatCost(usage.wastedCost)}
        </Stat>
        <Stat label="Precio">{perKg === null ? 'Sin precio' : `${formatCost(perKg)}/kg`}</Stat>
        {spool.price !== null && <Stat label="Pagada">{formatCost(spool.price)}</Stat>}
        {spool.purchasedOn && <Stat label="Comprada">{shortDate(spool.purchasedOn, currentYear)}</Stat>}
        {spool.spoolWeightGrams !== null && <Stat label="Carrete vacío">{formatGrams(spool.spoolWeightGrams)}</Stat>}
      </div>

      {spool.notes.trim() && (
        <Section title="Notas">
          <div class="card">
            <Markdown text={spool.notes} />
          </div>
        </Section>
      )}

      <Section title="Pesar bobina">
        <WeighHelper emptySpoolGrams={spool.spoolWeightGrams} estimatedRemainingGrams={usage.remainingGrams} editHref={`#/bobina/${id}/editar`} />
      </Section>

      <UsageSections usage={usage} />

      <Section title="Impresiones" count={spool.prints.length}>
        {spool.prints.length === 0 ? (
          <p class="muted">Esta bobina aún no se ha usado.</p>
        ) : (
          <div class="card list">
            {spool.prints.map((p) => (
              <SpoolPrintRow key={p.id} print={p} currentYear={currentYear} />
            ))}
          </div>
        )}
      </Section>
    </>
  );
}
