// Browser-only stand-in for the backend, used when VITE_API_URL is not set.
// Data lives in localStorage and enforces the kata's business rules.
const KEY = 'stubly-mock-db';
const DAY = 86400000;

function seed() {
  const t = Date.now();
  const ev = (id, code, name, venue, category, days, price, seats) => ({
    id, code, name, venue, category, dateTime: new Date(t + days * DAY).toISOString(), price, seatsAvailable: seats, status: 'UPCOMING',
  });
  return {
    nextId: 100,
    users: [{ id: 'u1', name: 'Admin', email: 'admin@stubly.dev', password: 'admin123', role: 'admin' }],
    categories: [
      { id: '1', name: 'concert', description: '' },
      { id: '2', name: 'conference', description: '' },
      { id: '3', name: 'sports', description: '' },
      { id: '4', name: 'theatre', description: '' },
    ],
    events: [
      ev('1', 'CON-001', 'Neon Nights Live', 'YMCA Grounds, Chennai', 'concert', 5, 1500, 120),
      ev('2', 'CNF-014', 'DevSummit India', 'Chennai Trade Centre', 'conference', 12, 3500, 300),
      ev('3', 'SPT-022', 'Super Kings vs Titans', 'Chepauk Stadium', 'sports', 8, 2200, 40),
      ev('4', 'THR-007', 'The Last Monsoon', 'Museum Theatre', 'theatre', 3, 600, 0),
      ev('5', 'CON-002', 'Carnatic Fusion Evening', 'Music Academy', 'concert', 20, 900, 80),
    ],
    bookings: [],
  };
}
const load = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d) return d; } catch { /* fall through */ } const d = seed(); save(d); return d; };
const save = (d) => localStorage.setItem(KEY, JSON.stringify(d));
const wait = (v) => new Promise((r) => setTimeout(() => r(structuredClone(v)), 150));
const fail = (m) => Promise.reject(new Error(m));
const started = (e) => new Date(e.dateTime).getTime() <= Date.now();
const currentUser = () => { try { return JSON.parse(localStorage.getItem('user')); } catch { return null; } };
const needUser = () => currentUser() || null;

function validateEvent(db, b, selfId) {
  if (!b.code || !b.name || !b.venue || !b.dateTime) return 'Code, name, venue and date are required';
  if (db.events.some((e) => e.code === b.code && e.id !== selfId)) return `Event code "${b.code}" already exists`;
  if (!(b.price >= 0) || !Number.isInteger(b.seatsAvailable) || b.seatsAvailable < 0) return 'Price and seats must be valid numbers';
  return null;
}

// Simulated refund - 95% success rate
function simulateRefund() {
  return Math.random() < 0.95;
}

function processEventRefunds(db, eventId) {
  const bookings = db.bookings.filter(b => b.eventId === eventId && b.status === 'confirmed' && b.paymentStatus === 'paid' && b.refundStatus === 'none');
  let succeeded = 0;
  let failed = 0;
  
  for (const b of bookings) {
    b.refundStatus = 'REFUND_PENDING';
    const success = simulateRefund();
    if (success) {
      b.refundStatus = 'REFUNDED';
      b.refundAmount = b.totalPrice;
      b.paymentStatus = 'refunded';
      b.paymentRef = `REF-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
      succeeded++;
    } else {
      b.refundStatus = 'REFUND_FAILED';
      failed++;
    }
  }
  
  return { count: bookings.length, total: bookings.reduce((sum, b) => sum + b.totalPrice, 0), succeeded, failed };
}

export const mockApi = {
  async register({ name, email, password }) {
    const db = load();
    if (db.users.some((u) => u.email === email)) return fail('Email is already registered');
    db.users.push({ id: `u${db.nextId++}`, name, email, password, role: 'user' });
    save(db);
    return wait({ message: 'Registered' });
  },
  async login({ email, password }) {
    const u = load().users.find((x) => x.email === email && x.password === password);
    if (!u) return fail('Invalid email or password');
    const { password: _p, ...user } = u;
    return wait({ token: `mock-${u.id}`, user });
  },
  async events() { return mockApi.search({}); },
  async search(f) {
    const min = f.minPrice === '' || f.minPrice == null ? -Infinity : Number(f.minPrice);
    const max = f.maxPrice === '' || f.maxPrice == null ? Infinity : Number(f.maxPrice);
    const has = (s, q) => !q || s.toLowerCase().includes(q.toLowerCase());
    const out = load().events
      .filter((e) => e.status === 'UPCOMING' && has(e.name, f.name) && has(e.venue, f.venue) && (!f.category || e.category === f.category)
        && (!f.dateFrom || e.dateTime.slice(0, 10) >= f.dateFrom) && (!f.dateTo || e.dateTime.slice(0, 10) <= f.dateTo)
        && e.price >= min && e.price <= max)
      .sort((a, b) => a.dateTime.localeCompare(b.dateTime));
    return wait(out);
  },
  async createEvent(b) {
    const db = load(); const err = validateEvent(db, b);
    if (currentUser()?.role !== 'admin') return fail('Admin access required');
    if (err) return fail(err);
    const e = { ...b, id: String(db.nextId++), status: 'UPCOMING' }; db.events.push(e); save(db); return wait(e);
  },
  async updateEvent(id, b) {
    const db = load(); const e = db.events.find((x) => x.id === id);
    if (currentUser()?.role !== 'admin') return fail('Admin access required');
    if (!e) return fail('Event not found');
    if (e.status !== 'UPCOMING') return fail('Only UPCOMING events can be edited');
    const err = validateEvent(db, b, id); if (err) return fail(err);
    Object.assign(e, b); save(db); return wait(e);
  },
  async deleteEvent(id) {
    const db = load();
    if (currentUser()?.role !== 'admin') return fail('Admin access required');
    const e = db.events.find((x) => x.id === id);
    if (!e) return fail('Event not found');
    if (e.status !== 'UPCOMING') return fail('Only UPCOMING events can be deleted');
    db.events = db.events.filter((e) => e.id !== id); save(db); return wait({ message: 'Deleted' });
  },
  async cancelEvent(id) {
    const db = load();
    if (currentUser()?.role !== 'admin') return fail('Admin access required');
    const e = db.events.find((x) => x.id === id);
    if (!e) return fail('Event not found');
    if (e.status !== 'UPCOMING') return fail('Only UPCOMING events can be cancelled');
    if (e.status === 'CANCELLED') return fail('Event is already cancelled');
    
    const result = processEventRefunds(db, id);
    e.status = 'CANCELLED';
    save(db);
    return wait({ message: 'Event cancelled and refunds processed', ...result });
  },
  async addSeats(id, seats) {
    const db = load(); const e = db.events.find((x) => x.id === id);
    if (currentUser()?.role !== 'admin') return fail('Admin access required');
    if (!e) return fail('Event not found');
    if (e.status !== 'UPCOMING') return fail('Seats can only be added to UPCOMING events');
    if (!Number.isInteger(seats) || seats < 1) return fail('Seats must be a whole number of at least 1');
    e.seatsAvailable += seats; save(db); return wait(e);
  },
  async book(id, tickets, paymentMethod) {
    const db = load(); const e = db.events.find((x) => x.id === id); const u = needUser();
    if (!u) return fail('Please log in');
    if (!e) return fail('Event not found');
    if (e.status !== 'UPCOMING') return fail('This event is not available for booking');
    if (started(e)) return fail('This event has already started');
    if (!Number.isInteger(tickets) || tickets < 1) return fail('Tickets must be a whole number of at least 1');
    if (tickets > e.seatsAvailable) return fail(`Only ${e.seatsAvailable} seats available`);
    e.seatsAvailable -= tickets;
    const b = { 
      id: `b${db.nextId++}`, 
      userId: u.id, 
      eventId: id, 
      tickets, 
      totalPrice: e.price * tickets, 
      bookedAt: new Date().toISOString(), 
      status: 'confirmed',
      paymentMethod: paymentMethod || 'upi',
      paymentRef: `PAY-${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
      paymentStatus: 'paid',
      refundStatus: 'none',
      refundAmount: 0
    };
    db.bookings.push(b); save(db); return wait(b);
  },
  async myBookings() {
    const db = load(); const u = needUser();
    return wait(db.bookings.filter((b) => b.userId === u?.id).reverse()
      .map((b) => ({ 
        ...b, 
        event: db.events.find((e) => e.id === b.eventId),
        refundStatus: b.refundStatus || 'none',
        refundAmount: b.refundAmount || 0
      })));
  },
  async cancelBooking(id) {
    const db = load(); const b = db.bookings.find((x) => x.id === id); const u = needUser();
    if (!b || b.userId !== u?.id) return fail('Only the user who made a booking can cancel it');
    if (b.status === 'cancelled') return fail('Booking is already cancelled');
    const e = db.events.find((x) => x.id === b.eventId);
    if (e && e.status !== 'UPCOMING') return fail('Cannot cancel booking for a non-UPCOMING event');
    if (e) e.seatsAvailable += b.tickets;
    b.status = 'cancelled'; 
    b.paymentStatus = 'refunded';
    save(db); return wait(b);
  },
  async categories() {
    const db = load();
    return wait(db.categories || []);
  },
  async createCategory(b) {
    const db = load();
    if (currentUser()?.role !== 'admin') return fail('Admin access required');
    const name = b?.name?.trim();
    if (!name) return fail('Category name is required');
    const description = typeof b?.description === 'string' ? b.description.trim() : null;
    const exists = db.categories?.some((c) => c.name === name);
    if (exists) return fail('Category already exists');
    const newCategory = { id: String(db.nextId++), name: name.toLowerCase().replace(/\s+/g, ' '), description };
    db.categories = (db.categories || []).concat([newCategory]);
    save(db);
    return wait(newCategory);
  },
  async getEventBookings(id) {
    const db = load();
    if (currentUser()?.role !== 'admin') return fail('Admin access required');
    const e = db.events.find((x) => x.id === id);
    if (!e) return fail('Event not found');
    
    const bookings = db.bookings.filter(b => b.eventId === id && b.status === 'confirmed' && b.paymentStatus === 'paid');
    const count = bookings.length;
    const total = bookings.reduce((sum, b) => sum + b.totalPrice, 0);
    return wait({ count, total });
  },
};
