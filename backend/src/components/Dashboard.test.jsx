import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Dashboard from './Dashboard';

vi.mock('../api', () => ({
  analytics: vi.fn().mockResolvedValue({
    kpis: {
      revenue: 1250000,
      ticketsSold: 542,
      confirmedBookings: 342,
      totalUsers: 892,
      averageOrderValue: 3657,
      cancellationRate: 4.5,
      occupancyRate: 68,
      totalEvents: 12,
      upcomingEvents: 8,
    },
    events: [
      {
        id: 'e1',
        code: 'C1',
        name: 'Neon Nights Live',
        category: 'concert',
        dateTime: new Date(Date.now() + 7 * 86400000).toISOString(),
        ticketsSold: 120,
        revenue: 180000,
        fillRate: 100,
        upcoming: true,
      },
      {
        id: 'e2',
        code: 'C2',
        name: 'DevSummit India',
        category: 'conference',
        dateTime: new Date(Date.now() + 15 * 86400000).toISOString(),
        ticketsSold: 350,
        revenue: 1225000,
        fillRate: 100,
        upcoming: true,
      },
      {
        id: 'e3',
        code: 'C3',
        name: 'Super Kings vs Titans',
        category: 'sports',
        dateTime: new Date(Date.now() + 3 * 86400000).toISOString(),
        ticketsSold: 40,
        revenue: 88000,
        fillRate: 100,
        upcoming: true,
      },
      {
        id: 'e4',
        code: 'C4',
        name: 'The Last Monsoon',
        category: 'theatre',
        dateTime: new Date(Date.now() - 30 * 86400000).toISOString(),
        ticketsSold: 0,
        revenue: 0,
        fillRate: 0,
        upcoming: false,
      },
    ],
    byCategory: [
      { category: 'concert', ticketsSold: 120 },
      { category: 'conference', ticketsSold: 350 },
      { category: 'sports', ticketsSold: 40 },
      { category: 'theatre', ticketsSold: 0 },
    ],
    daily: [
      { date: new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10), revenue: 10000, ticketsSold: 10 },
      { date: new Date(Date.now() - 28 * 86400000).toISOString().slice(0, 10), revenue: 15000, ticketsSold: 15 },
      { date: new Date(Date.now() - 27 * 86400000).toISOString().slice(0, 10), revenue: 8000, ticketsSold: 8 },
    ],
  }),
}));

describe('Dashboard', () => {
  const notify = vi.fn();

  it('renders KPIs', async () => {
    render(<Dashboard notify={notify} />);
    await waitFor(() => {
      expect(screen.getByText('Revenue')).toBeInTheDocument();
      expect(screen.getByText('Tickets sold')).toBeInTheDocument();
      expect(screen.getByText('Bookings')).toBeInTheDocument();
      expect(screen.getByText('Avg. order')).toBeInTheDocument();
      expect(screen.getByText('Cancellation rate')).toBeInTheDocument();
      expect(screen.getByText('Seat occupancy')).toBeInTheDocument();
    });
  });

  it('renders admin dashboard title', async () => {
    render(<Dashboard notify={notify} />);
    await waitFor(() => {
      expect(screen.getByText('Admin dashboard')).toBeInTheDocument();
    });
  });

  it('shows refresh button', async () => {
    render(<Dashboard notify={notify} />);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /refresh/i })).toBeInTheDocument();
    });
  });

  it('renders sales trend panel', async () => {
    render(<Dashboard notify={notify} />);
    await waitFor(() => {
      expect(screen.getByText('Sales trend')).toBeInTheDocument();
    });
  });

  it('renders metric toggle buttons', async () => {
    render(<Dashboard notify={notify} />);
    await waitFor(() => {
      expect(screen.getByText('Revenue')).toBeInTheDocument();
      expect(screen.getByText('Tickets')).toBeInTheDocument();
    });
  });

  it('renders Donut chart for booking outcomes', async () => {
    render(<Dashboard notify={notify} />);
    await waitFor(() => {
      expect(screen.getByText('Confirmed')).toBeInTheDocument();
      expect(screen.getByText('cancelled')).toBeInTheDocument();
    });
  });

  it('renders events table with columns', async () => {
    render(<Dashboard notify={notify} />);
    await waitFor(() => {
      expect(screen.getByText('Event')).toBeInTheDocument();
      expect(screen.getByText('Category')).toBeInTheDocument();
      expect(screen.getByText('Date')).toBeInTheDocument();
      expect(screen.getByText('Sold')).toBeInTheDocument();
      expect(screen.getByText('Revenue')).toBeInTheDocument();
      expect(screen.getByText('Fill rate')).toBeInTheDocument();
    });
  });

  it('renders top sellers with fill rate', async () => {
    render(<Dashboard notify={notify} />);
    await waitFor(() => {
      expect(screen.getByText('Neon Nights Live')).toBeInTheDocument();
    });
  });

  it('renders needs attention section', async () => {
    render(<Dashboard notify={notify} />);
    await waitFor(() => {
      expect(screen.getByText('Needs attention')).toBeInTheDocument();
    });
  });
});