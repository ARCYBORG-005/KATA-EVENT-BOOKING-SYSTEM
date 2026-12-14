import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Bookings from './Bookings';

vi.mock('../api', () => ({
  myBookings: vi.fn().mockResolvedValue([
    {
      id: 'b1',
      tickets: 2,
      totalPrice: 3000,
      bookedAt: new Date().toISOString(),
      status: 'confirmed',
      paymentMethod: 'upi',
      paymentRef: 'PAY-123',
      paymentStatus: 'paid',
      refundStatus: 'none',
      refundAmount: 0,
      event: {
        id: 'e1',
        name: 'Neon Nights Live',
        venue: 'YMCA Grounds, Chennai',
        dateTime: new Date(Date.now() + 7 * 86400000).toISOString(),
        status: 'UPCOMING',
      },
    },
    {
      id: 'b2',
      tickets: 1,
      totalPrice: 2200,
      bookedAt: new Date().toISOString(),
      status: 'cancelled',
      paymentMethod: 'card',
      paymentRef: 'PAY-456',
      paymentStatus: 'refunded',
      refundStatus: 'REFUNDED',
      refundAmount: 2200,
      event: {
        id: 'e2',
        name: 'Super Kings vs Titans',
        venue: 'Chepauk Stadium',
        dateTime: new Date(Date.now() + 7 * 86400000).toISOString(),
        status: 'UPCOMING',
      },
    },
  ]),
  cancelBooking: vi.fn().mockResolvedValue({}),
}));

describe('Bookings', () => {
  const notify = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows loading state', () => {
    const { unmount } = render(<Bookings notify={notify} />);
    expect(screen.getByText('Loading your bookings…')).toBeInTheDocument();
    unmount();
  });

  it('renders confirmed booking with cancel button', async () => {
    render(<Bookings notify={notify} />);
    await waitFor(() => {
      expect(screen.getByText('Neon Nights Live')).toBeInTheDocument();
    });
    expect(screen.getByText('confirmed')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /view ticket/i })).toBeInTheDocument();
  });

  it('shows cancelled booking without cancel button', async () => {
    render(<Bookings notify={notify} />);
    await waitFor(() => {
      expect(screen.getByText('Super Kings vs Titans')).toBeInTheDocument();
    });
    const cancelledCard = screen.getByText('cancelled').closest('li');
    expect(cancelledCard).toHaveClass('opacity-60');
    expect(screen.queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();
  });

  it('calls cancelBooking when cancel confirmed', async () => {
    const { cancelBooking } = await import('../api');
    render(<Bookings notify={notify} />);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(screen.getByRole('button', { name: /yes, cancel booking/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /yes, cancel booking/i }));
    await waitFor(() => {
      expect(cancelBooking).toHaveBeenCalledWith('b1');
    });
  });

  it('shows refund status and amount for refunded bookings', async () => {
    render(<Bookings notify={notify} />);
    await waitFor(() => {
      expect(screen.getByText('REFUNDED')).toBeInTheDocument();
      expect(screen.getByText('₹2,200')).toBeInTheDocument();
    });
  });

  it('shows payment method and ref', async () => {
    render(<Bookings notify={notify} />);
    await waitFor(() => {
      expect(screen.getByText('Paid via UPI · Ref PAY-123')).toBeInTheDocument();
    });
  });

  it('shows Refunded label for refunded payment', async () => {
    render(<Bookings notify={notify} />);
    await waitFor(() => {
      expect(screen.getByText('Refunded via Card · Ref PAY-456')).toBeInTheDocument();
    });
  });

  it('can keep booking (close cancel modal)', async () => {
    render(<Bookings notify={notify} />);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    fireEvent.click(screen.getByRole('button', { name: /keep booking/i }));
    expect(screen.queryByText('Cancel booking')).not.toBeInTheDocument();
  });
});