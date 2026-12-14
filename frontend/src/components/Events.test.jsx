import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Events from './Events';

vi.mock('../api', () => ({
  api: {
    events: vi.fn().mockResolvedValue([
      { id: '1', code: 'C1', name: 'Show A', venue: 'Hall A', category: 'concert', dateTime: new Date(Date.now() + 7 * 86400000).toISOString(), price: 100, seatsAvailable: 10, description: null, status: 'UPCOMING' },
      { id: '2', code: 'C2', name: 'Show B', venue: 'Hall B', category: 'sports', dateTime: new Date(Date.now() + 7 * 86400000).toISOString(), price: 200, seatsAvailable: 5, description: null, status: 'UPCOMING' },
    ]),
    search: vi.fn().mockResolvedValue([
      { id: '1', code: 'C1', name: 'Show A', venue: 'Hall A', category: 'concert', dateTime: new Date(Date.now() + 7 * 86400000).toISOString(), price: 100, seatsAvailable: 10, description: null, status: 'UPCOMING' },
    ]),
    categories: vi.fn().mockResolvedValue([
      { id: '1', name: 'concert' },
      { id: '2', name: 'sports' },
    ]),
    createEvent: vi.fn().mockResolvedValue({ id: 'e1' }),
    updateEvent: vi.fn().mockResolvedValue({ id: 'e1' }),
    deleteEvent: vi.fn().mockResolvedValue({ message: 'Deleted' }),
    cancelEvent: vi.fn().mockResolvedValue({ message: 'Cancelled' }),
    addSeats: vi.fn().mockResolvedValue({}),
    book: vi.fn().mockResolvedValue({}),
    myBookings: vi.fn().mockResolvedValue([]),
    cancelBooking: vi.fn().mockResolvedValue({}),
    analytics: vi.fn().mockResolvedValue({}),
    getEventBookings: vi.fn().mockResolvedValue({ count: 0, total: 0 }),
  },
  session: { get token() { return null; }, save: vi.fn(), clear: vi.fn(), get user() { return null; } },
}));

describe('Events', () => {
  const notify = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders events grid when events loaded', async () => {
    render(<Events isAdmin={false} notify={notify} />);
    await waitFor(() => {
      expect(screen.getByText('Show A')).toBeInTheDocument();
      expect(screen.getByText('Show B')).toBeInTheDocument();
    });
  });

  it('shows loading state initially', () => {
    const { unmount } = render(<Events isAdmin={false} notify={notify} />);
    expect(screen.getByText('Loading events…')).toBeInTheDocument();
    unmount();
  });

  it('renders filter form when showFilters is true', async () => {
    render(<Events isAdmin={false} notify={notify} />);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /show filters/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /show filters/i }));
    expect(screen.getByText('Event name')).toBeInTheDocument();
  });

  it('admin sees add category and new event buttons', async () => {
    render(<Events isAdmin={true} notify={notify} />);
    await waitFor(() => {
      expect(screen.getByText('Add category')).toBeInTheDocument();
      expect(screen.getByText('New event')).toBeInTheDocument();
    });
  });

  it('non-admin does not see admin buttons', async () => {
    render(<Events isAdmin={false} notify={notify} />);
    await waitFor(() => {
      expect(screen.queryByText('Add category')).not.toBeInTheDocument();
      expect(screen.queryByText('New event')).not.toBeInTheDocument();
    });
  });

  it('handles search with category filter', async () => {
    render(<Events isAdmin={false} notify={notify} />);
    await waitFor(() => {
      const toggleBtn = screen.getByRole('button', { name: /show filters/i });
      fireEvent.click(toggleBtn);
      const categorySelect = screen.getByLabelText('Category');
      fireEvent.change(categorySelect, { target: { value: 'concert' } });
    });
    await waitFor(() => {
      expect(screen.getByText('Show A')).toBeInTheDocument();
      expect(screen.queryByText('Show B')).not.toBeInTheDocument();
    });
  });

  it('clears filters', async () => {
    render(<Events isAdmin={false} notify={notify} />);
    await waitFor(() => {
      const toggleBtn = screen.getByRole('button', { name: /show filters/i });
      fireEvent.click(toggleBtn);
      const categorySelect = screen.getByLabelText('Category');
      fireEvent.change(categorySelect, { target: { value: 'concert' } });
    });
    await waitFor(() => {
      const clearBtn = screen.getByRole('button', { name: /clear/i });
      fireEvent.click(clearBtn);
    });
    expect(screen.getByLabelText('Category')).not.toHaveValue('concert');
  });
});