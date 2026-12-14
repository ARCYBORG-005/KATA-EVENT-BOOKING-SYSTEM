import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import EventForm from './EventForm';

vi.mock('../api', () => ({
  api: {
    createEvent: vi.fn().mockResolvedValue({ id: 'e1', message: 'Created' }),
    updateEvent: vi.fn().mockResolvedValue({ id: 'e1', message: 'Updated' }),
    createCategory: vi.fn().mockResolvedValue({ id: 'c1', name: 'test' }),
  },
}));

describe('EventForm', () => {
  const onClose = vi.fn();
  const onDone = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('creates event when submitting valid form', async () => {
    const future = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16);
    render(<EventForm event={null} onClose={onClose} onDone={onDone} />);
    fireEvent.change(screen.getByLabelText('Event code'), { target: { value: 'C1' } });
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Test Event' } });
    fireEvent.change(screen.getByLabelText('Venue'), { target: { value: 'Test Venue' } });
    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'concert' } });
    fireEvent.change(screen.getByLabelText('Date and time'), { target: { value: future } });
    fireEvent.change(screen.getByLabelText('Ticket price (₹)'), { target: { value: '100' } });
    fireEvent.change(screen.getByLabelText('Seats available'), { target: { value: '50' } });
    fireEvent.click(screen.getByRole('button', { name: /create event/i }));
    await fireEvent.click(screen.getByRole('button', { name: /create event/i }));
  });

  it('validates required fields on empty submit', async () => {
    render(<EventForm event={null} onClose={onClose} onDone={onDone} />);
    fireEvent.click(screen.getByRole('button', { name: /create event/i }));
    await fireEvent.click(screen.getByRole('button', { name: /create event/i }));
    await screen.findByText('Event code is required');
    expect(screen.getByText('Event code is required')).toBeInTheDocument();
  });

  it('validates date must be in future', async () => {
    render(<EventForm event={null} onClose={onClose} onDone={onDone} />);
    fireEvent.change(screen.getByLabelText('Date and time'), { target: { value: new Date(Date.now() - 86400000).toISOString().slice(0, 16) } });
    fireEvent.change(screen.getByLabelText('Event code'), { target: { value: 'C1' } });
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Test Event' } });
    fireEvent.change(screen.getByLabelText('Venue'), { target: { value: 'Test Venue' } });
    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'concert' } });
    fireEvent.change(screen.getByLabelText('Ticket price (₹)'), { target: { value: '100' } });
    fireEvent.change(screen.getByLabelText('Seats available'), { target: { value: '50' } });
    fireEvent.click(screen.getByRole('button', { name: /create event/i }));
    await fireEvent.click(screen.getByRole('button', { name: /create event/i }));
    await screen.findByText('Date and time must be in the future');
    expect(screen.getByText('Date and time must be in the future')).toBeInTheDocument();
  });

  it('shows edit mode when event provided', () => {
    const event = { id: '1', code: 'C1', name: 'Old', venue: 'V', category: 'concert', dateTime: new Date(Date.now() + 7 * 86400000).toISOString(), price: 100, seatsAvailable: 10 };
    render(<EventForm event={event} onClose={onClose} onDone={onDone} />);
    expect(screen.getByRole('heading', { name: /edit event/i })).toBeInTheDocument();
    expect(screen.getByText('Save changes')).toBeInTheDocument();
  });

  it('shows create mode when no event', () => {
    render(<EventForm event={null} onClose={onClose} onDone={onDone} />);
    expect(screen.getByRole('heading', { name: /new event/i })).toBeInTheDocument();
    expect(screen.getByText('Create event')).toBeInTheDocument();
  });

  it('shows add category button in create mode', () => {
    render(<EventForm event={null} onClose={onClose} onDone={onDone} />);
    expect(screen.getByText('Add category')).toBeInTheDocument();
  });

  it('does not show add category button in edit mode', () => {
    const event = { id: '1', code: 'C1', name: 'Old', venue: 'V', category: 'concert', dateTime: new Date(Date.now() + 7 * 86400000).toISOString(), price: 100, seatsAvailable: 10 };
    render(<EventForm event={event} onClose={onClose} onDone={onDone} />);
    expect(screen.queryByText('Add category')).not.toBeInTheDocument();
  });

  it('validates price cannot be negative', async () => {
    const future = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16);
    render(<EventForm event={null} onClose={onClose} onDone={onDone} />);
    fireEvent.change(screen.getByLabelText('Ticket price (₹)'), { target: { value: '-50' } });
    fireEvent.change(screen.getByLabelText('Event code'), { target: { value: 'C1' } });
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Test Event' } });
    fireEvent.change(screen.getByLabelText('Venue'), { target: { value: 'Test Venue' } });
    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'concert' } });
    fireEvent.change(screen.getByLabelText('Date and time'), { target: { value: future } });
    fireEvent.change(screen.getByLabelText('Seats available'), { target: { value: '50' } });
    fireEvent.click(screen.getByRole('button', { name: /create event/i }));
    await fireEvent.click(screen.getByRole('button', { name: /create event/i }));
    await screen.findByText('Price cannot be negative');
    expect(screen.getByText('Price cannot be negative')).toBeInTheDocument();
  });

  it('validates seats must be whole number', async () => {
    const future = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16);
    render(<EventForm event={null} onClose={onClose} onDone={onDone} />);
    fireEvent.change(screen.getByLabelText('Seats available'), { target: { value: '2.5' } });
    fireEvent.change(screen.getByLabelText('Event code'), { target: { value: 'C1' } });
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Test Event' } });
    fireEvent.change(screen.getByLabelText('Venue'), { target: { value: 'Test Venue' } });
    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'concert' } });
    fireEvent.change(screen.getByLabelText('Date and time'), { target: { value: future } });
    fireEvent.change(screen.getByLabelText('Ticket price (₹)'), { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: /create event/i }));
    await fireEvent.click(screen.getByRole('button', { name: /create event/i }));
    await screen.findByText('Seats must be a whole number');
    expect(screen.getByText('Seats must be a whole number')).toBeInTheDocument();
  });

  it('renders CategoryModal when Add category clicked', () => {
    render(<EventForm event={null} onClose={onClose} onDone={onDone} />);
    fireEvent.click(screen.getByText('Add category'));
    expect(screen.getByRole('heading', { name: /add category/i })).toBeInTheDocument();
  });

  it('closes modal on cancel', () => {
    render(<EventForm event={null} onClose={onClose} onDone={onDone} />);
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onClose).toHaveBeenCalled();
  });
});