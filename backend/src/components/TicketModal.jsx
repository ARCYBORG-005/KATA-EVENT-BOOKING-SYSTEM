import { QRCodeSVG } from 'qrcode.react';
import Modal from './Modal';
import { fmtDateTime } from '../utils';

/** Booking reference shown on the page and encoded in the QR (e.g. MJ-00012). */
export const bookingCode = (b) => `MJ-${String(b.id).padStart(5, '0')}`;

/** Entry ticket: event details plus a QR code the venue can scan to look up the booking. */
export default function TicketModal({ booking, onClose }) {
  const ev = booking.event || {};
  // Short payload = easier to scan. Staff match it against the booking code / payment ref.
  const payload = [bookingCode(booking), booking.paymentRef].filter(Boolean).join('|');

  return (
    <Modal title="Your ticket" onClose={onClose}>
      <div className="rounded-2xl bg-slate-50 p-4 text-center">
        <p className="font-display text-xl font-extrabold">{ev.name ?? 'Event'}</p>
        <p className="text-sm text-slate-600">{ev.venue}{ev.dateTime && ` · ${fmtDateTime(ev.dateTime)}`}</p>
        <div className="mx-auto my-4 w-fit rounded-2xl bg-white p-4 shadow-sm ring-1 ring-ink/10">
          <QRCodeSVG value={payload} size={192} level="M" role="img" aria-label={`QR code for booking ${bookingCode(booking)}`} />
        </div>
        <p className="font-display text-lg font-extrabold tracking-wide">{bookingCode(booking)}</p>
        <p className="text-sm text-slate-600">{booking.tickets} ticket{booking.tickets > 1 ? 's' : ''} · admit {booking.tickets}</p>
      </div>
      <p className="mt-3 text-center text-xs text-slate-500">Show this QR code at the entrance.</p>
      <div className="mt-4 flex justify-end"><button className="btn-ghost" onClick={onClose}>Close</button></div>
    </Modal>
  );
}