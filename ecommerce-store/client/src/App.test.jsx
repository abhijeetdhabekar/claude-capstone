import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import api from './api/axios';
import App from './App';
import { renderWithProviders, testUser } from './test/utils';

vi.mock('./api/axios', () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

describe('/wishlist route', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.get.mockResolvedValue({ data: { wishlist: [] } });
  });

  it('redirects a guest to the login page without calling the wishlist API', async () => {
    renderWithProviders(<App />, { route: '/wishlist' });

    expect(await screen.findByRole('heading', { name: 'Login' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /my wishlist/i })).not.toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
  });

  it('shows the wishlist page to a logged-in user', async () => {
    renderWithProviders(<App />, { route: '/wishlist', user: testUser });

    expect(
      await screen.findByRole('heading', { name: 'Your wishlist is empty' })
    ).toBeInTheDocument();
  });

  it('returns a guest to /wishlist after logging in', async () => {
    api.post.mockResolvedValue({ data: { user: testUser, token: 'tok' } });
    const { container } = renderWithProviders(<App />, { route: '/wishlist' });
    await screen.findByRole('heading', { name: 'Login' });

    await userEvent.type(container.querySelector('input[type="email"]'), 'test@example.com');
    await userEvent.type(container.querySelector('input[type="password"]'), 'password123');
    await userEvent.click(screen.getByRole('button', { name: 'Login' }));

    expect(
      await screen.findByRole('heading', { name: 'Your wishlist is empty' })
    ).toBeInTheDocument();
  });
});
