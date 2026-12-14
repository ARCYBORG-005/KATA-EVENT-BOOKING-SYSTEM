import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { fmtDateTime, hasStarted, money, EVENT_STATUS_COLORS, BOOKING_STATUS_COLORS, REFUND_STATUS_COLORS } from '../utils';
import TicketModal, { bookingCode } from './TicketModal';
import Modal from './Modal';

const METHOD_LABELS = { upi: 'UPI', card: 'Card', netbanking: 'Net banking', wallet: 'Wallet' };

/** "My Bookings" page with cancel for confirmed bookings of events that haven't started. */
export default function Bookings({ notify }) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [ticket, setTicket] = useState(null); // booking whose QR ticket is open
  const [confirmCancel, setConfirmCancel] = useState(null); // booking awaiting cancel confirmation

  const load = useCallback(async () => {
    try { setBookings(await api.myBookings()); } catch (err) { notify(err.message, true); }
    finally { setLoading(false); }
  }, [notify]);
  useEffect(() => { load(); }, [load]);

  const cancel = async (b) => {
    try {
      await api.cancelBooking(b.id);
      notify(`Booking cancelled · ${money(b.totalPrice)} refunded`);
      setConfirmCancel(null);
      load();
    } catch (err) { notify(err.message, true); }
  };

  if (loading) return <p>Loading your bookings…</p>;
  return (
    <section>
      <h1 className="mb-6 font-display text-4xl font-extrabold">My bookings</h1>
      {bookings.length === 0 ? (
        <p className="rounded-3xl bg-white p-8 text-center">You haven't booked anything yet. Head to Events to grab tickets.</p>
      ) : (
        <ul className="space-y-4">
          {bookings.map((b) => {
            const ev = b.event || {};
            const start = ev.dateTime ?? b.eventDateTime;
            const eventStatus = ev.status || 'UPCOMING';
            const bookingStatus = b.status;
            const refundStatus = b.refundStatus || 'none';
            const refundAmount = b.refundAmount || 0;
            const cancelled = bookingStatus === 'cancelled';
            const canCancel = !cancelled && start && !hasStarted(start) && eventStatus === 'UPCOMING';
            return (
              <li key={b.id} className={`flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white p-5 ${cancelled ? 'opacity-60' : ''}`}>
                <div>
                  <p className="text-xs font-bold text-ink/40">{bookingCode(b)}</p>
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-xl font-extrabold">{ev.name ?? b.eventName ?? 'Event'}</h2>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${EVENT_STATUS_COLORS[eventStatus] || EVENT_STATUS_COLORS.UPCOMING}`}>
                      {eventStatus}
                    </span>
                  </div>
                  <p className="text-sm text-ink/70">{ev.venue} {start && `· ${fmtDateTime(start)}`}</p>
                  <p className="mt-1 text-sm">{b.tickets} ticket{b.tickets > 1 ? 's' : ''} · {money(b.totalPrice)} · booked {fmtDateTime(b.bookedAt)}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs">
                    <span className={`rounded-full px-2 py-0.5 font-bold ${BOOKING_STATUS_COLORS[bookingStatus] || BOOKING_STATUS_COLORS.confirmed}`}>
                      {bookingStatus}
                    </span>
                    {refundStatus !== 'none' && (
                      <span className={`rounded-full px-2 py-0.5 font-bold ${REFUND_STATUS_COLORS[refundStatus] || REFUND_STATUS_COLORS.none}`}>
                        {refundStatus} {refundAmount > 0 && `· ${money(refundAmount)}`}
                      </span>
                    )}
                    {b.paymentRef && (
                      <span className="text-ink/60">
                        {b.paymentStatus === 'refunded' ? 'Refunded' : 'Paid'} via {METHOD_LABELS[b.paymentMethod] ?? b.paymentMethod} · Ref {b.paymentRef}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {!cancelled && <button className="btn-ghost" onClick={() => setTicket(b)}>View ticket</button>}
                  {canCancel && <button className="btn-danger" onClick={() => setConfirmCancel(b)}>Cancel</button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {ticket && <TicketModal booking={ticket} onClose={() => setTicket(null)} />}
      {confirmCancel && (
        <Modal title="Cancel booking" onClose={() => setConfirmCancel(null)}>
          <p className="mb-4">
            Cancel this booking? {money(confirmCancel.totalPrice)} will be refunded and your tickets released.
          </p>
          <div className="flex justify-end gap-3">
            <button className="btn-ghost" onClick={() => setConfirmCancel(null)}>Keep booking</button>
            <button className="btn-danger" onClick={() => cancel(confirmCancel)}>Yes, cancel booking</button>
          </div>
        </Modal>
      )}
    </section>
  );
}