import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import api from '../api/axios';
import Header from './Header';
import WishlistButton from './WishlistButton';
import { renderWithProviders, testUser, makeProduct } from '../test/utils';

vi.mock('../api/axios', () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

describe('Header wishlist link', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.get.mockResolvedValue({ data: { wishlist: [] } });
  });

  it('is hidden for guests', () => {
    renderWithProviders(<Header />);
    expect(screen.queryByRole('link', { name: /wishlist/i })).not.toBeInTheDocument();
  });

  it('is shown for logged-in users and points to /wishlist', async () => {
    renderWithProviders(<Header />, { user: testUser });

    const link = screen.getByRole('link', { name: /wishlist/i });
    expect(link).toHaveAttribute('href', '/wishlist');
    await waitFor(() => expect(api.get).toHaveBeenCalled());
  });

  it('shows no badge when the wishlist is empty', async () => {
    renderWithProviders(<Header />, { user: testUser });
    await waitFor(() => expect(api.get).toHaveBeenCalled());

    const link = screen.getByRole('link', { name: /wishlist/i });
    expect(link.querySelector('.cart-count')).toBeNull();
  });

  it('shows the number of saved items as a badge', async () => {
    api.get.mockResolvedValue({
      data: { wishlist: [makeProduct({ _id: 'p1' }), makeProduct({ _id: 'p2', name: 'Lamp' })] }
    });
    renderWithProviders(<Header />, { user: testUser });

    const link = screen.getByRole('link', { name: /wishlist/i });
    expect(await within(link).findByText('2')).toBeInTheDocument();
  });

  it('updates the badge as soon as an item is saved', async () => {
    api.post.mockResolvedValue({ data: { success: true } });
    renderWithProviders(
      <>
        <Header />
        <WishlistButton product={makeProduct()} />
      </>,
      { user: testUser }
    );
    const heart = screen.getByRole('button', { name: 'Add to wishlist' });
    await waitFor(() => expect(heart).toBeEnabled());

    await userEvent.click(heart);

    const link = screen.getByRole('link', { name: /wishlist/i });
    expect(await within(link).findByText('1')).toBeInTheDocument();
  });
});
