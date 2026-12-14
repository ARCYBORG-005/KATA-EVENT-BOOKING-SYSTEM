import { render, screen, fireEvent } from '@testing-library/react';
import EventCard from './EventCard';

const baseEvent = {
  id: '1',
  code: 'CON-001',
  name: 'Neon Nights Live',
  venue: 'YMCA Grounds, Chennai',
  category: 'concert',
  description: null,
  dateTime: new Date(Date.now() + 7 * 86400000).toISOString(),
  price: 1500,
  seatsAvailable: 120,
};

describe('EventCard', () => {
  it('renders event details when event is upcoming', () => {
    render(<EventCard event={baseEvent} isAdmin={false} onBook={() => {}} onEdit={() => {}} onDelete={() => {}} onAddSeats={() => {}} />);
    expect(screen.getByText('Neon Nights Live')).toBeInTheDocument();
    expect(screen.getByText('YMCA Grounds, Chennai')).toBeInTheDocument();
    expect(screen.getByText('concert')).toBeInTheDocument();
  });

  it('shows correct status when event has seats available', () => {
    render(<EventCard event={baseEvent} isAdmin={false} onBook={() => {}} onEdit={() => {}} onDelete={() => {}} onAddSeats={() => {}} />);
    const status = screen.getByText('120 seats left');
    expect(status).toBeInTheDocument();
  });

  it('shows sold out when seatsAvailable <= 0', () => {
    const soldOutEvent = { ...baseEvent, seatsAvailable: 0 };
    render(<EventCard event={soldOutEvent} isAdmin={false} onBook={() => {}} onEdit={() => {}} onDelete={() => {}} onAddSeats={() => {}} />);
    const status = screen.getByText('Sold out');
    expect(status).toBeInTheDocument();
  });

  it('disables Book button when event is not UPCOMING', () => {
    const nonUpcomingEvent = { ...baseEvent, status: 'COMPLETED' };
    render(<EventCard event={nonUpcomingEvent} isAdmin={false} onBook={() => {}} onEdit={() => {}} onDelete={() => {}} onAddSeats={() => {}} />);
    const bookBtn = screen.getByRole('button', { name: /book/i });
    expect(bookBtn).toBeDisabled();
  });

  it('disables admin buttons when event is started', () => {
    const startedEvent = { ...baseEvent, dateTime: new Date(Date.now() - 3600000).toISOString(), status: 'COMPLETED' };
    render(<EventCard event={startedEvent} isAdmin={true} onBook={() => {}} onEdit={() => {}} onDelete={() => {}} onAddSeats={() => {}} />);
    const editBtn = screen.getByRole('button', { name: /edit/i });
    const addSeatsBtn = screen.getByRole('button', { name: /add seats/i });
    const deleteBtn = screen.getByRole('button', { name: /delete/i });
    expect(editBtn).toBeDisabled();
    expect(addSeatsBtn).toBeDisabled();
    expect(deleteBtn).toBeDisabled();
  });

  it('calls onBook when Book button is clicked', () => {
    const onBook = vi.fn();
    render(<EventCard event={baseEvent} isAdmin={false} onBook={onBook} onEdit={() => {}} onDelete={() => {}} onAddSeats={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /book/i }));
    expect(onBook).toHaveBeenCalledWith(baseEvent);
  });

  it('calls onEdit when admin clicks Edit', () => {
    const onEdit = vi.fn();
    render(<EventCard event={baseEvent} isAdmin={true} onBook={() => {}} onEdit={onEdit} onDelete={() => {}} onAddSeats={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /edit/i }));
    expect(onEdit).toHaveBeenCalledWith(baseEvent);
  });

  it('calls onDelete when admin clicks Delete', () => {
    const onDelete = vi.fn();
    render(<EventCard event={baseEvent} isAdmin={true} onBook={() => {}} onEdit={() => {}} onDelete={onDelete} onAddSeats={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /delete/i }));
    expect(onDelete).toHaveBeenCalledWith(baseEvent);
  });

  it('calls onAddSeats when admin clicks Add seats', () => {
    const onAddSeats = vi.fn();
    render(<EventCard event={baseEvent} isAdmin={true} onBook={() => {}} onEdit={() => {}} onDelete={() => {}} onAddSeats={onAddSeats} />);
    fireEvent.click(screen.getByRole('button', { name: /add seats/i }));
    expect(onAddSeats).toHaveBeenCalledWith(baseEvent);
  });

  it('hides admin buttons when not admin', () => {
    render(<EventCard event={baseEvent} isAdmin={false} onBook={() => {}} onEdit={() => {}} onDelete={() => {}} onAddSeats={() => {}} />);
    expect(screen.queryByRole('button', { name: /edit/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /add seats/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument();
  });

  it('shows cancelled status when event is cancelled', () => {
    const cancelledEvent = { ...baseEvent, status: 'CANCELLED', seatsAvailable: 5 };
    render(<EventCard event={cancelledEvent} isAdmin={false} onBook={() => {}} onEdit={() => {}} onDelete={() => {}} onAddSeats={() => {}} />);
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
  });
});