import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import BookModal from './BookModal';

vi.mock('../api', () => ({
  book: vi.fn().mockResolvedValue({ id: 'b1', tickets: 1, totalPrice: 1500, paymentRef: 'PAY-123', paymentMethod: 'upi' }),
}));

const baseEvent = {
  id: '1',
  code: 'CON-001',
  name: 'Neon Nights Live',
  venue: 'YMCA Grounds, Chennai',
  category: 'concert',
  dateTime: new Date(Date.now() + 7 * 86400000).toISOString(),
  price: 1500,
  seatsAvailable: 120,
  status: 'UPCOMING',
};

describe('BookModal', () => {
  const onClose = vi.fn();
  const onDone = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders ticket selection step initially', () => {
    render(<BookModal event={baseEvent} onClose={onClose} onDone={onDone} />);
    expect(screen.getByText('Confirm your booking')).toBeInTheDocument();
    expect(screen.getByLabelText('Number of tickets')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /continue to payment/i })).toBeInTheDocument();
  });

  it('updates total price when tickets change', () => {
    render(<BookModal event={baseEvent} onClose={onClose} onDone={onDone} />);
    const ticketInput = screen.getByLabelText('Number of tickets');
    fireEvent.change(ticketInput, { target: { value: '2' } });
    expect(screen.getByText('₹3,000')).toBeInTheDocument();
  });

  it('disables decrease button when tickets <= 1', () => {
    render(<BookModal event={baseEvent} onClose={onClose} onDone={onDone} />);
    expect(screen.getByRole('button', { name: /fewer tickets/i })).toBeDisabled();
  });

  it('disables increase button when tickets >= max', () => {
    const soldOutEvent = { ...baseEvent, seatsAvailable: 1 };
    render(<BookModal event={soldOutEvent} onClose={onClose} onDone={onDone} />);
    expect(screen.getByRole('button', { name: /more tickets/i })).toBeDisabled();
  });

  it('renders payment methods in step 2', () => {
    render(<BookModal event={baseEvent} onClose={onClose} onDone={onDone} />);
    fireEvent.click(screen.getByRole('button', { name: /continue to payment/i }));
    expect(screen.getByRole('radio', { name: /upi/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /card/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /net banking/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /wallet/i })).toBeInTheDocument();
  });

  it('validates UPI ID format', async () => {
    render(<BookModal event={baseEvent} onClose={onClose} onDone={onDone} />);
    fireEvent.click(screen.getByRole('button', { name: /continue to payment/i }));
    fireEvent.change(screen.getByLabelText('UPI ID'), { target: { value: 'invalid' } });
    fireEvent.click(screen.getByRole('button', { name: /pay/i }));
    await waitFor(() => {
      expect(screen.getByText(/valid UPI ID/i)).toBeInTheDocument();
    });
  });

  it('calls api.book when payment details valid', async () => {
    const { book } = await import('../api');
    render(<BookModal event={baseEvent} onClose={onClose} onDone={onDone} />);
    fireEvent.click(screen.getByRole('button', { name: /continue to payment/i }));
    fireEvent.change(screen.getByLabelText('UPI ID'), { target: { value: 'test@okbank' } });
    fireEvent.click(screen.getByRole('button', { name: /pay/i }));
    await waitFor(() => {
      expect(book).toHaveBeenCalledWith('1', 1, 'upi');
    });
  });

  it('calls onDone after successful payment', async () => {
    render(<BookModal event={baseEvent} onClose={onClose} onDone={onDone} />);
    fireEvent.click(screen.getByRole('button', { name: /continue to payment/i }));
    fireEvent.change(screen.getByLabelText('UPI ID'), { target: { value: 'test@okbank' } });
    fireEvent.click(screen.getByRole('button', { name: /pay/i }));
    await waitFor(() => {
      expect(onDone).toHaveBeenCalledWith(expect.stringContaining('successful'));
    });
  });

  it('shows payment error when api.book fails', async () => {
    const { book } = await import('../api');
    book.mockRejectedValueOnce(new Error('Seats sold out'));
    render(<BookModal event={baseEvent} onClose={onClose} onDone={onDone} />);
    fireEvent.click(screen.getByRole('button', { name: /continue to payment/i }));
    fireEvent.change(screen.getByLabelText('UPI ID'), { target: { value: 'test@okbank' } });
    fireEvent.click(screen.getByRole('button', { name: /pay/i }));
    await waitFor(() => {
      expect(screen.getByText('Seats sold out')).toBeInTheDocument();
    });
  });

  it('validates card details', async () => {
    render(<BookModal event={baseEvent} onClose={onClose} onDone={onDone} />);
    fireEvent.click(screen.getByRole('button', { name: /continue to payment/i }));
    fireEvent.click(screen.getByRole('radio', { name: /card/i }));
    fireEvent.change(screen.getByLabelText('Card number'), { target: { value: '1234' } });
    fireEvent.click(screen.getByRole('button', { name: /pay/i }));
    await waitFor(() => {
      expect(screen.getByText(/card number must be 16 digits/i)).toBeInTheDocument();
    });
  });

  it('goes back to tickets step', () => {
    render(<BookModal event={baseEvent} onClose={onClose} onDone={onDone} />);
    fireEvent.click(screen.getByRole('button', { name: /continue to payment/i }));
    fireEvent.click(screen.getByRole('button', { name: /back/i }));
    expect(screen.getByText('Confirm your booking')).toBeInTheDocument();
  });

  it('closes modal on close button click', () => {
    render(<BookModal event={baseEvent} onClose={onClose} onDone={onDone} />);
    fireEvent.click(screen.getByRole('button', { name: /not now/i }));
    expect(onClose).toHaveBeenCalled();
  });
});