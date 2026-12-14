export const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'];

export const CATEGORY_COLORS = {
  concert: 'bg-violet text-white',
  conference: 'bg-ink text-white',
  sports: 'bg-emerald-600 text-white',
  theatre: 'bg-gold text-ink',
};

export const EVENT_STATUS_COLORS = {
  UPCOMING: 'bg-blue-100 text-blue-800',
  COMPLETED: 'bg-emerald-100 text-emerald-800',
  CANCELLED: 'bg-red-100 text-red-800',
};

export const BOOKING_STATUS_COLORS = {
  confirmed: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-red-100 text-red-800',
};

export const REFUND_STATUS_COLORS = {
  none: 'bg-slate-100 text-slate-800',
  REFUND_PENDING: 'bg-amber-100 text-amber-800',
  REFUNDED: 'bg-emerald-100 text-emerald-800',
  REFUND_FAILED: 'bg-red-100 text-red-800',
};

export const money = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n ?? 0);

export const fmtDateTime = (iso) =>
  new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export const hasStarted = (iso) => new Date(iso).getTime() <= Date.now();

/** Converts an ISO string to the value a <input type="datetime-local"> expects. */
export const toLocalInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
