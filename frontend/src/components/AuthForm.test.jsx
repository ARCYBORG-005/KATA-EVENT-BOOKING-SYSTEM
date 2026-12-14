import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import AuthForm from './AuthForm';

vi.mock('../api', () => ({
  api: {
    register: vi.fn().mockResolvedValue({ message: 'Registered' }),
    login: vi.fn().mockResolvedValue({ token: 'mock-token', user: { id: 'u1', name: 'Test User', email: 'test@test.com', role: 'user' } }),
  },
  session: {
    save: vi.fn(),
    clear: vi.fn(),
    get token() { return 'mock-token'; },
    get user() { return { id: 'u1', name: 'Test User' }; },
  },
}));

const logInButtons = () => screen.getAllByRole('button', { name: /^log in$/i });
const logInSubmit = () => logInButtons().find((b) => b.type === 'submit');
const logInTab = () => logInButtons().find((b) => b.type === 'button');

describe('AuthForm', () => {
  const onAuth = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders login mode by default', () => {
    render(<AuthForm onAuth={onAuth} />);
    expect(logInButtons().some((b) => b.type === 'submit')).toBe(true);
    expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument();
  });

  it('shows name field when register mode', () => {
    render(<AuthForm onAuth={onAuth} />);
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    expect(screen.getByLabelText('Full name')).toBeInTheDocument();
  });

  it('hides name field when login mode', () => {
    render(<AuthForm onAuth={onAuth} />);
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    fireEvent.click(logInButtons()[0]);
    expect(screen.queryByLabelText('Full name')).not.toBeInTheDocument();
  });

  it('calls api.register and api.login on register submit', async () => {
    const { register, login } = await import('../api');
    render(<AuthForm onAuth={onAuth} />);
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'John Doe' } });
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'john@test.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret1' } });
    fireEvent.click(registerButtons()[0]);
    await waitFor(() => {
      expect(register).toHaveBeenCalledWith({ name: 'John Doe', email: 'john@test.com', password: 'secret1' });
      expect(login).toHaveBeenCalledWith({ email: 'john@test.com', password: 'secret1' });
      expect(onAuth).toHaveBeenCalledWith({ id: 'u1', name: 'Test User', email: 'test@test.com', role: 'user' });
    });
  });

  it('shows error on failed register', async () => {
    const { register } = await import('../api');
    register.mockRejectedValueOnce(new Error('Email is already registered'));
    render(<AuthForm onAuth={onAuth} />);
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'John Doe' } });
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'john@test.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret1' } });
    fireEvent.click(registerButtons()[0]);
    await screen.findByText('Email is already registered');
    expect(screen.getByText('Email is already registered')).toBeInTheDocument();
  });

  it('shows error on failed login', async () => {
    const { login } = await import('../api');
    login.mockRejectedValueOnce(new Error('Invalid email or password'));
    render(<AuthForm onAuth={onAuth} />);
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'john@test.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong' } });
    fireEvent.click(logInButtons()[1]);
    await screen.findByText('Invalid email or password');
    expect(screen.getByText('Invalid email or password')).toBeInTheDocument();
  });

  it('toggles password visibility', () => {
    render(<AuthForm onAuth={onAuth} />);
    const passwordInput = screen.getByLabelText('Password');
    expect(passwordInput).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: /^show$/i }));
    expect(passwordInput).toHaveAttribute('type', 'text');
    fireEvent.click(screen.getByRole('button', { name: /^hide$/i }));
    expect(passwordInput).toHaveAttribute('type', 'password');
  });

  it('can switch from register to login via link', () => {
    render(<AuthForm onAuth={onAuth} />);
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    expect(screen.getByLabelText('Full name')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Log in', { selector: 'span' }));
    expect(screen.queryByLabelText('Full name')).not.toBeInTheDocument();
  });

  it('shows category selector in login view', () => {
    render(<AuthForm onAuth={onAuth} />);
    expect(screen.getAllByText('LIVE MUSIC').length).toBeGreaterThan(0);
    expect(screen.getByText('STADIUM & ARENA')).toBeInTheDocument();
  });
});
