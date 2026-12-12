import { timeOf } from '../../../shared/dates.ts';
import type { PrinterEvent } from '../../../shared/types/PrinterEvent.ts';
import { EVENT_KIND_LABELS } from '../../../shared/vocab.ts';
import { ICONS } from '../icons.ts';
import { Badge } from './Badge.tsx';
import { Icon } from './Icon.tsx';

/** A printer maintenance log entry in the diary; opens its edit form. */
export function EventCard({ event, showTime = false, date }: { event: PrinterEvent; showTime?: boolean; date?: string }) {
  return (
    <a class="card item" href={`#/evento/${event.id}/editar`}>
      <div class="thumb">
        <Icon d={ICONS.wrench} size={24} />
      </div>
      <div class="item-body">
        <div class="item-title">{event.title}</div>
        {event.notes.trim() && <div class="item-sub clamp-2">{event.notes}</div>}
        <div class="badges">
          {date && <span class="time">{date}</span>}
          {showTime && <span class="time">{timeOf(event.occurredAt)}</span>}
          <Badge>{EVENT_KIND_LABELS[event.kind]}</Badge>
        </div>
      </div>
    </a>
  );
}
