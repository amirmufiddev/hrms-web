import React from 'react';
import axios from 'axios';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LoginPage from './page';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';

// Mock useRouter
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}));

// Mock AuthContext
jest.mock('@/contexts/AuthContext', () => ({
  useAuth: jest.fn(),
}));

// Mock UI components
jest.mock('@/components/ui', () => ({
  Button: ({ children, loading, ...props }: any) => (
    <button disabled={loading} {...props}>
      {loading ? 'Memproses...' : children}
    </button>
  ),
  FormError: ({ message }: any) =>
    message ? <div role="alert">{message}</div> : null,
}));

describe('LoginPage', () => {
  const mockPush = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue({
      push: mockPush,
    });
  });

  it('submits email and password', async () => {
    const mockLogin = jest.fn().mockResolvedValue(undefined);
    (useAuth as jest.Mock).mockReturnValue({
      isAuthenticated: false,
      isLoading: false,
      login: mockLogin,
    });

    render(<LoginPage />);

    await userEvent.type(screen.getByLabelText(/email/i), 'user@test.com');
    await userEvent.type(screen.getByLabelText(/kata sandi/i), 'password123');
    await userEvent.click(screen.getByRole('button', { name: /^masuk$/i }));

    expect(mockLogin).toHaveBeenCalledWith('user@test.com', 'password123');
  });

  it('shows the login error message', async () => {
    const mockLogin = jest.fn().mockRejectedValue(new Error('Invalid credentials'));
    (useAuth as jest.Mock).mockReturnValue({
      isAuthenticated: false,
      isLoading: false,
      login: mockLogin,
    });

    render(<LoginPage />);
    await userEvent.type(screen.getByLabelText(/email/i), 'user@test.com');
    await userEvent.type(screen.getByLabelText(/kata sandi/i), 'password123');
    await userEvent.click(screen.getByRole('button', { name: /^masuk$/i }));

    expect(await screen.findByText('Invalid credentials')).toBeInTheDocument();
  });

  it('shows the API message from an axios 401', async () => {
    const axiosError = new axios.AxiosError('Request failed with status code 401');
    axiosError.response = {
      status: 401,
      statusText: 'Unauthorized',
      headers: {},
      config: { headers: new axios.AxiosHeaders() },
      data: { message: 'Invalid credentials' },
    };
    const mockLogin = jest.fn().mockRejectedValue(axiosError);
    (useAuth as jest.Mock).mockReturnValue({
      isAuthenticated: false,
      isLoading: false,
      login: mockLogin,
    });

    render(<LoginPage />);
    await userEvent.type(screen.getByLabelText(/email/i), 'user@test.com');
    await userEvent.type(screen.getByLabelText(/kata sandi/i), 'password123');
    await userEvent.click(screen.getByRole('button', { name: /^masuk$/i }));

    expect(await screen.findByText('Invalid credentials')).toBeInTheDocument();
    expect(screen.queryByText('Request failed with status code 401')).not.toBeInTheDocument();
  });

  it('redirects to /dashboard if already authenticated', () => {
    (useAuth as jest.Mock).mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
      login: jest.fn(),
    });

    render(<LoginPage />);

    expect(mockPush).toHaveBeenCalledWith('/dashboard');
  });

  it('shows loading spinner when auth is loading', () => {
    (useAuth as jest.Mock).mockReturnValue({
      isAuthenticated: false,
      isLoading: true,
      login: jest.fn(),
    });

    const { container } = render(<LoginPage />);
    expect(container.querySelector('.animate-spin')).toBeInTheDocument();
  });
});