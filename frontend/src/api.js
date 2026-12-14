import { mockApi } from './mockApi.js';

// Thin client for the Event Ticket Booking REST API.
const BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

/** Persists the JWT and user profile between page loads. */
export const session = {
  get token() { return localStorage.getItem('token'); },
  get user() {
    try { return JSON.parse(localStorage.getItem('user')); } catch { return null; }
  },
  save(token, user) {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
  },
  clear() { localStorage.removeItem('token'); localStorage.removeItem('user'); },
};

async function request(path, { method = 'GET', body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(session.token && { Authorization: `Bearer ${session.token}` }),
    },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  // Expired/invalid token on a protected call: drop the session and return to login.
  if (res.status === 401 && session.token) { session.clear(); window.location.reload(); }
  if (!res.ok) {
    const detail = data.message || data.error || data.detail;
    throw new Error(typeof detail === 'string' ? detail : `Request failed (${res.status})`);
  }
  return data;
}

const query = (filters) => {
  const params = new URLSearchParams(Object.entries(filters).filter(([, v]) => v !== '' && v != null));
  return params.toString() ? `?${params}` : '';
};
// Accept either a bare array or a wrapped payload such as { events: [...] }.
const list = (key) => (d) => (Array.isArray(d) ? d : d[key] || d.items || []);

const realApi = {
  register: (body) => request('/auth/register', { method: 'POST', body }),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  events: () => request('/events').then(list('events')),
  search: (filters) => request(`/events/search${query(filters)}`).then(list('events')),
  createEvent: (body) => request('/events', { method: 'POST', body }),
  updateEvent: (id, body) => request(`/events/${id}`, { method: 'PUT', body }),
  deleteEvent: (id) => request(`/events/${id}`, { method: 'DELETE' }),
  cancelEvent: (id) => request(`/events/${id}/cancel`, { method: 'POST' }),
  getEventBookings: (id) => request(`/events/${id}/bookings`),
  addSeats: (id, seats) => request(`/events/${id}/add-seats`, { method: 'POST', body: { seats } }),
  book: (id, tickets, paymentMethod) => request(`/events/${id}/book`, { method: 'POST', body: { tickets, paymentMethod } }),
  myBookings: () => request('/bookings/me').then(list('bookings')),
  cancelBooking: (id) => request(`/bookings/${id}/cancel`, { method: 'POST' }),
  analytics: () => request('/admin/analytics'),
  categories: () => request('/categories').then(list('categories')),
  createCategory: (body) => request('/categories', { method: 'POST', body }),
};

// With no VITE_API_URL configured, fall back to the in-browser mock so the UI works standalone.
export const api = import.meta.env.VITE_API_URL ? realApi : mockApi;