import { formatCost, formatGrams } from '../../../shared/format.ts';
import type { FilamentUsage } from '../../../shared/types/FilamentUsage.ts';
import type { SpoolSummary } from '../../../shared/types/SpoolSummary.ts';
import { useApi } from '../api.ts';
import { Icon } from '../components/Icon.tsx';
import { LoadState } from '../components/LoadState.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { Section } from '../components/Section.tsx';
import { SpoolCard } from '../components/SpoolCard.tsx';
import { UsageSections } from '../components/UsageSections.tsx';
import { ICONS } from '../icons.ts';
import { count } from '../text.ts';

function NewSpoolButton() {
  return (
    <a class="button small primary" href="#/bobina/nueva">
      <Icon d={ICONS.plus} size={18} />
      Nueva bobina
    </a>
  );
}

function Overview({ usage }: { usage: FilamentUsage }) {
  const { overall } = usage;
  return (
    <div class="card fl-summary">
      <div class="fl-summary-main">
        <div>
          <span class="stat-label">Filamento gastado</span>
          <span class="fl-big">{formatGrams(overall.totalGrams)}</span>
        </div>
        <div>
          <span class="stat-label">Coste</span>
          <span class="fl-big">{formatCost(overall.totalCost)}</span>
        </div>
      </div>
      <div class="fl-waste">
        <span class="fl-waste-title">Desperdiciado</span>
        <span class="fl-waste-value">
          {formatGrams(overall.wastedGrams)} · {formatCost(overall.wastedCost)}
        </span>
        <span class="muted fl-waste-note">en impresiones fallidas y a medias</span>
      </div>
      {usage.unassignedPrints > 0 && (
        <p class="fl-hint">
          {count(usage.unassignedPrints, 'impresión sin bobina', 'impresiones sin bobina')} ({formatGrams(usage.unassignedGrams)}). Asígnales una
          bobina para que cuenten en el coste y en lo que queda.
        </p>
      )}
    </div>
  );
}

export function FilamentPage() {
  const spools = useApi<SpoolSummary[]>('/api/spools');
  const usage = useApi<FilamentUsage>('/api/filament/usage');

  if (!spools.data || !usage.data) {
    return (
      <>
        <PageHeader title="Filamento" />
        <LoadState error={spools.error ?? usage.error} onRetry={() => (spools.reload(), usage.reload())} rows={3} />
      </>
    );
  }

  const active = spools.data.filter((s) => !s.archived);
  const archived = spools.data.filter((s) => s.archived);

  return (
    <>
      <PageHeader title="Filamento" actions={<NewSpoolButton />} />
      <Overview usage={usage.data} />

      <Section title="Bobinas" count={active.length}>
        {active.length === 0 ? (
          <div class="empty">
            <Icon d={ICONS.spool} size={40} />
            <p>{archived.length > 0 ? 'No tienes bobinas activas.' : 'Registra tus bobinas para saber cuánto filamento queda y cuánto cuesta cada pieza.'}</p>
          </div>
        ) : (
          <div class="stack">
            {active.map((s) => (
              <SpoolCard key={s.id} spool={s} />
            ))}
          </div>
        )}
        {archived.length > 0 && (
          <details class="fl-archived">
            <summary>
              Archivadas <span class="count">{archived.length}</span>
            </summary>
            <div class="stack">
              {archived.map((s) => (
                <SpoolCard key={s.id} spool={s} />
              ))}
            </div>
          </details>
        )}
      </Section>

      <h2 class="fl-where">¿A dónde ha ido?</h2>
      <UsageSections usage={usage.data.overall} />

      <Section title="Impresora">
        <a class="card item fl-link" href="#/ajustes-impresora">
          <div class="thumb">
            <Icon d={ICONS.nozzle} size={24} />
          </div>
          <div class="item-body">
            <div class="item-title">Ajustes de la impresora</div>
            <div class="item-sub">Valores calibrados y eventos de calibración</div>
          </div>
        </a>
      </Section>
    </>
  );
}
