import { RotateCcw, Search, Loader2, AlertTriangle, SlidersHorizontal } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { CATEGORIES, money, hasStarted } from '../utils';
import EventCard from './EventCard';
import BookModal from './BookModal';
import EventForm from './EventForm';
import { CategoryModal } from './EventForm';
import Modal from './Modal';

const EMPTY = { name: '', venue: '', category: '', dateFrom: '', dateTo: '', minPrice: '', maxPrice: '' };

/** Home page: filters, event grid, and (for admins) management dialogs. */
export default function Events({ isAdmin, notify }) {
  const [filters, setFilters] = useState(EMPTY);
  const [events, setEvents] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState(null); // { type: 'book' | 'form' | 'seats', event }
  const [seats, setSeats] = useState(10);
  const [deleteConfirm, setDeleteConfirm] = useState(null); // { event, bookingsCount, totalRefund }
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState(null);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showFilters, setShowFilters] = useState(false); // filter panel is hidden until the icon is clicked

  useEffect(() => {
    api.categories().then(setCategories).catch(() => setCategories(CATEGORIES));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const active = Object.values(filters).some(Boolean);
      setEvents(await (active ? api.search(filters) : api.events()));
    } catch (err) { notify(err.message, true); }
    finally { setLoading(false); }
  }, [filters, notify]);

  // Debounce so typing in the search boxes doesn't fire a request per keystroke.
  useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t); }, [load]);

  const set = (k) => (e) => setFilters({ ...filters, [k]: e.target.value });
  const handleFilterSubmit = (e) => {
    e.preventDefault();
    load();
  };
  const handleClear = () => {
    setFilters(EMPTY);
  };
  const done = (msg) => { setDialog(null); notify(msg); load(); };
  const close = () => setDialog(null);

  const remove = async (ev) => {
    setDeleteConfirm({ event: ev, bookingsCount: 0, totalRefund: 0, loading: true });
    try {
      const bookings = await api.getEventBookings(ev.id);
      setDeleteConfirm({ event: ev, bookingsCount: bookings.count, totalRefund: bookings.total, loading: false });
    } catch (err) {
      setDeleteConfirm({ event: ev, bookingsCount: 0, totalRefund: 0, loading: false, error: err.message });
    }
  };

  const confirmDelete = async () => {
    if (!deleteConfirm) return;
    setDeleteLoading(true);
    setDeleteError(null);
    try {
      const { event, bookingsCount } = deleteConfirm;
      if (bookingsCount > 0) {
        await api.cancelEvent(event.id);
        notify(`Event cancelled · ${bookingsCount} booking(s) refunded`);
      } else {
        await api.deleteEvent(event.id);
        notify('Event deleted');
      }
      load();
      setDeleteConfirm(null);
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleteLoading(false);
    }
  };
  
  const addSeats = async () => {
    try { await api.addSeats(dialog.event.id, Number(seats)); done(`Added ${seats} seats`); } catch (err) { notify(err.message, true); }
  };

  const hasActiveFilters = Object.values(filters).some(Boolean);

  // Compute modal content based on event status and bookings
  const getModalContent = () => {
    if (!deleteConfirm) return null;
    const { event, bookingsCount, totalRefund, loading, error } = deleteConfirm;
    const status = event.status || 'UPCOMING';
    
    if (loading) {
      return {
        title: `Loading booking info for "${event.name}"…`,
        message: <div className="flex items-center gap-2"><Loader2 className="h-5 w-5 animate-spin" /> Fetching booking details…</div>,
        showAction: false,
      };
    }
    
    if (error) {
      return {
        title: `Error loading booking info`,
        message: <p className="text-red-600">Failed to load booking details: {error}</p>,
        showAction: false,
      };
    }
    
    if (status === 'CANCELLED') {
      return {
        title: `Event "${event.name}" is already cancelled`,
        message: 'This event has already been cancelled. No further action is possible.',
        showAction: false,
      };
    }
    
    if (status === 'COMPLETED') {
      return {
        title: `Cannot delete "${event.name}"`,
        message: 'This event has already completed. Events that have passed cannot be deleted or cancelled.',
        showAction: false,
      };
    }
    
    // UPCOMING event
    if (bookingsCount === 0) {
      return {
        title: `Delete "${event.name}"?`,
        message: 'This will permanently delete the event. There are no bookings to refund.',
        showAction: true,
        actionLabel: 'Delete',
        actionVariant: 'danger',
      };
    }
    
    // UPCOMING with bookings
    return {
      title: `Cancel "${event.name}" and refund ${bookingsCount} booking(s)?`,
      message: (
        <>
          <p className="mb-2">This event has <strong>{bookingsCount} booking(s)</strong> that will be refunded.</p>
          <p className="mb-2">Total refund amount: <strong className="text-emerald-700">{money(totalRefund)}</strong></p>
          <p className="text-sm text-ink/60">The event will be marked as CANCELLED. Each paid booking will be set to REFUND_PENDING, then REFUNDED (or REFUND_FAILED if the simulated gateway fails).</p>
        </>
      ),
      showAction: true,
      actionLabel: 'Cancel event and refund',
      actionVariant: 'danger',
    };
  };

  const modalContent = getModalContent();

  return (
    <section>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-4xl font-extrabold">Upcoming events</h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            aria-label={showFilters ? 'Hide filters' : 'Show filters'}
            aria-expanded={showFilters}
            aria-controls="filters-panel"
            title={showFilters ? 'Hide filters' : 'Show filters'}
            className={`btn-ghost relative !h-10 !w-10 !p-0 ${showFilters ? '!bg-ink !text-white' : ''}`}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            {/* Dot = filters are still applied while the panel is closed */}
            {hasActiveFilters && !showFilters && (
              <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-violet ring-2 ring-mist" aria-hidden="true" />
            )}
          </button>
          {isAdmin && (
            <>
              <button className="btn-primary" onClick={() => setShowCategoryModal(true)}>Add category</button>
              <button className="btn-primary" onClick={() => setDialog({ type: 'form', event: null })}>New event</button>
            </>
          )}
        </div>
      </div>

      {showFilters && (
      <form
        id="filters-panel"
        onSubmit={handleFilterSubmit}
        className="mb-8 rounded-3xl border border-ink/10 bg-white/95 p-4 sm:p-6 shadow-sm space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="label" htmlFor="filter-name">Event name</label>
            <input
              id="filter-name"
              aria-label="Event name"
              placeholder="e.g. Neon Nights, DevSummit"
              className="field"
              value={filters.name}
              onChange={set('name')}
            />
          </div>

          <div>
            <label className="label" htmlFor="filter-venue">Location</label>
            <input
              id="filter-venue"
              aria-label="Location"
              placeholder="e.g. Arena, Convention Hall"
              className="field"
              value={filters.venue}
              onChange={set('venue')}
            />
          </div>

          <div>
            <label className="label" htmlFor="filter-category">Category</label>
            <select
              id="filter-category"
              aria-label="Category"
              className="field capitalize"
              value={filters.category}
              onChange={set('category')}
            >
              <option value="">All categories</option>
              {categories.map((c, i) => <option key={c.id || i}>{c.name}</option>)}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="from">From</label>
            <input id="from" type="date" className="field" value={filters.dateFrom} onChange={set('dateFrom')} />
          </div>

          <div>
            <label className="label" htmlFor="to">To</label>
            <input id="to" type="date" className="field" value={filters.dateTo} onChange={set('dateTo')} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="min">Min price (₹)</label>
              <input id="min" type="number" min="0" className="field" value={filters.minPrice} onChange={set('minPrice')} />
            </div>
            <div>
              <label className="label" htmlFor="max">Max price (₹)</label>
              <input id="max" type="number" min="0" className="field" value={filters.maxPrice} onChange={set('maxPrice')} />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1 border-t border-ink/10">
          <button
            type="button"
            onClick={handleClear}
            disabled={!hasActiveFilters}
            aria-label="Clear filters"
            className="btn-ghost gap-2"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Clear</span>
          </button>

          <button
            type="submit"
            aria-label="Search events"
            className="btn-primary gap-2"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Search</span>
          </button>
        </div>
      </form>
      )}

      {loading ? <p>Loading events…</p> : events.length === 0 ? (
        <p className="rounded-3xl bg-white p-8 text-center">No events match. Try clearing a filter.</p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((ev) => (
            <EventCard key={ev.id} event={ev} isAdmin={isAdmin}
              onBook={(event) => setDialog({ type: 'book', event })}
              onEdit={(event) => setDialog({ type: 'form', event })}
              onAddSeats={(event) => setDialog({ type: 'seats', event })}
              onDelete={remove} />
          ))}
        </div>
      )}

      {dialog?.type === 'book' && <BookModal event={dialog.event} onClose={close} onDone={done} />}
      {dialog?.type === 'form' && <EventForm event={dialog.event} onClose={close} onDone={done} />}
      {dialog?.type === 'seats' && (
        <Modal title={`Add seats to ${dialog.event.name}`} onClose={close}>
          <label className="label" htmlFor="seats">Seats to add</label>
          <input id="seats" type="number" min="1" step="1" className="field" value={seats} onChange={(e) => setSeats(e.target.value)} />
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn-ghost" onClick={close}>Cancel</button>
            <button className="btn-primary" disabled={!(Number(seats) >= 1) || dialog.event.status !== 'UPCOMING' || hasStarted(dialog.event.dateTime)} onClick={addSeats}>Add seats</button>
          </div>
        </Modal>
      )}
      {showCategoryModal && <CategoryModal onClose={() => setShowCategoryModal(false)} onCreated={() => api.categories().then(setCategories)} />}
      {deleteConfirm && modalContent && (
        <Modal title={modalContent.title} onClose={() => setDeleteConfirm(null)}>
          <div className="mb-6">
            {typeof modalContent.message === 'string' ? (
              <p>{modalContent.message}</p>
            ) : (
              modalContent.message
            )}
            {deleteError && (
              <div className="mt-4 flex items-center gap-2 text-red-600 bg-red-50 p-3 rounded-lg">
                <AlertTriangle className="h-5 w-5 flex-shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <button className="btn-ghost" onClick={() => setDeleteConfirm(null)} disabled={deleteLoading}>Cancel</button>
            {modalContent.showAction && (
              <button
                className={`btn-${modalContent.actionVariant}`}
                onClick={confirmDelete}
                disabled={deleteLoading}
              >
                {deleteLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                {modalContent.actionLabel}
              </button>
            )}
          </div>
        </Modal>
      )}
    </section>
  );
}