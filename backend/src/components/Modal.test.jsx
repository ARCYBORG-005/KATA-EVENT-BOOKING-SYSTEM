import { render, screen, fireEvent } from '@testing-library/react';
import Modal from './Modal';

describe('Modal', () => {
  const onClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders title and children', () => {
    render(<Modal title="Test Modal" onClose={onClose}><p>Modal content</p></Modal>);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Test Modal')).toBeInTheDocument();
    expect(screen.getByText('Modal content')).toBeInTheDocument();
  });

  it('closes on backdrop click', () => {
    render(<Modal title="Test Modal" onClose={onClose}><p>Modal content</p></Modal>);
    // The backdrop is the outer div that contains the dialog
    const backdrop = screen.getByRole('dialog').parentElement;
    fireEvent.click(backdrop);
    expect(onClose).toHaveBeenCalled();
  });

  it('closes on Escape key', () => {
    render(<Modal title="Test Modal" onClose={onClose}><p>Modal content</p></Modal>);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('does not close when clicking inside dialog', () => {
    render(<Modal title="Test Modal" onClose={onClose}><p>Modal content</p></Modal>);
    fireEvent.click(screen.getByRole('dialog'));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('renders with correct structure and classes', () => {
    render(<Modal title="Test Modal" onClose={onClose}><p>Modal content</p></Modal>);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('aria-label', 'Test Modal');
    // Dialog panel classes
    expect(dialog).toHaveClass('max-h-[90vh]', 'w-full', 'max-w-md', 'overflow-y-auto', 'rounded-3xl', 'bg-white', 'p-6', 'shadow-2xl');
    // Backdrop classes
    const backdrop = dialog.parentElement;
    expect(backdrop).toHaveClass('fixed', 'inset-0', 'z-50', 'flex', 'items-end', 'justify-center', 'bg-ink/60');
  });
});