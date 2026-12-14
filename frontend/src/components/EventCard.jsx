import { CATEGORY_COLORS, EVENT_STATUS_COLORS, fmtDateTime, hasStarted, money } from '../utils';

/** A single event rendered as a ticket stub, with booking and admin actions. */
export default function EventCard({ event, isAdmin, onBook, onEdit, onDelete, onAddSeats }) {
  const started = hasStarted(event.dateTime);
  const soldOut = event.seatsAvailable <= 0;
  const blocked = started || soldOut;
  const status = started ? 'Started' : soldOut ? 'Sold out' : `${event.seatsAvailable} seats left`;
  const eventStatus = event.status || 'UPCOMING';
  const displayStatus = started ? 'Started' : eventStatus === 'CANCELLED' ? 'Cancelled' : eventStatus;
  const displayStatusColor = started ? 'bg-amber-100 text-amber-800' : eventStatus === 'CANCELLED' ? 'bg-red-100 text-red-800' : EVENT_STATUS_COLORS[eventStatus] || EVENT_STATUS_COLORS.UPCOMING;
  const adminDisabled = started || eventStatus === 'CANCELLED';

  return (
    <article className="drop-shadow-md">
      <div className="stub flex h-full flex-col bg-white">
        <div className={`flex items-center justify-between px-5 py-2 text-xs font-bold capitalize ${CATEGORY_COLORS[event.category] || 'bg-ink text-white'}`}>
          <span>{event.category}</span>
          <span>#{event.code}</span>
          <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${displayStatusColor}`}>
            {displayStatus}
          </span>
        </div>
        <div className="flex-1 px-5 pb-6 pt-4">
          <h3 className="font-display text-xl font-extrabold leading-tight">{event.name}</h3>
          <p className="mt-1 text-sm text-ink/70">{event.venue}</p>
          <p className="mt-3 text-sm font-bold">{fmtDateTime(event.dateTime)}</p>
          {event.description && <p className="mt-3 text-sm text-ink/60">{event.description}</p>}
        </div>
        <div className="border-t-2 border-dashed border-ink/20 px-5 pb-5 pt-6">
          <div className="flex items-end justify-between">
            <div>
              <p className="font-display text-2xl font-extrabold">{money(event.price)}</p>
              <p className={`text-xs font-bold ${blocked ? 'text-red-600' : 'text-ink/60'}`}>{status}</p>
            </div>
            <button className="btn-primary" disabled={blocked || eventStatus !== 'UPCOMING'} onClick={() => onBook(event)}>Book</button>
          </div>
          {isAdmin && (
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="btn-ghost !px-3 !py-1" onClick={() => onEdit(event)} disabled={adminDisabled || eventStatus !== 'UPCOMING'}>Edit</button>
              <button className="btn-ghost !px-3 !py-1" onClick={() => onAddSeats(event)} disabled={adminDisabled || eventStatus !== 'UPCOMING'}>Add seats</button>
              <button className="btn-danger !px-3 !py-1" onClick={() => onDelete(event)} disabled={adminDisabled}>Delete</button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
