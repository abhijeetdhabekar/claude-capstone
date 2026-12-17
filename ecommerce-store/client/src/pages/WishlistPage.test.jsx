import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import api from '../api/axios';
import WishlistPage from './WishlistPage';
import { renderWithProviders, testUser, makeProduct } from '../test/utils';

vi.mock('../api/axios', () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

const deferred = () => {
  let resolve;
  const promise = new Promise((res) => {
    resolve = res;
  });
  return { promise, resolve };
};

const mug = makeProduct({ _id: 'p1', name: 'Blue Mug', price: 499 });
const lamp = makeProduct({
  _id: 'p2',
  name: 'Desk Lamp',
  price: 1299,
  category: 'Office',
  countInStock: 0
});

const renderPage = () =>
  renderWithProviders(<WishlistPage />, { user: testUser, route: '/wishlist' });

describe('WishlistPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('shows a loader while the wishlist is loading', () => {
    api.get.mockReturnValue(deferred().promise);
    renderPage();
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('lists saved products with their basic details', async () => {
    api.get.mockResolvedValue({ data: { wishlist: [mug, lamp] } });
    renderPage();

    expect(await screen.findByRole('heading', { name: 'My Wishlist (2)' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Blue Mug' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Desk Lamp' })).toBeInTheDocument();
    expect(screen.getByText('₹499')).toBeInTheDocument();
    expect(screen.getByText('₹1,299')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Blue Mug/ })).toHaveAttribute('href', '/product/p1');
    expect(screen.getByText('Out of stock')).toBeInTheDocument();
  });

  it('removes an item from the list without a reload', async () => {
    api.get.mockResolvedValue({ data: { wishlist: [mug, lamp] } });
    api.delete.mockResolvedValue({ data: { success: true } });
    renderPage();
    await screen.findByRole('heading', { name: 'My Wishlist (2)' });

    await userEvent.click(screen.getByRole('button', { name: 'Remove Blue Mug from wishlist' }));

    expect(api.delete).toHaveBeenCalledWith('/wishlist/p1');
    expect(screen.queryByRole('heading', { name: 'Blue Mug' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'My Wishlist (1)' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Desk Lamp' })).toBeInTheDocument();
  });

  it('puts the item back if removing it fails', async () => {
    api.get.mockResolvedValue({ data: { wishlist: [mug, lamp] } });
    api.delete.mockRejectedValue({ response: { status: 500, data: { message: 'boom' } } });
    renderPage();
    await screen.findByRole('heading', { name: 'My Wishlist (2)' });

    await userEvent.click(screen.getByRole('button', { name: 'Remove Blue Mug from wishlist' }));

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Blue Mug' })).toBeInTheDocument()
    );
    expect(screen.getByRole('heading', { name: 'My Wishlist (2)' })).toBeInTheDocument();
  });

  it('shows the empty state with a Continue shopping action', async () => {
    api.get.mockResolvedValue({ data: { wishlist: [] } });
    renderPage();

    expect(
      await screen.findByRole('heading', { name: 'Your wishlist is empty' })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /continue shopping/i })).toHaveAttribute('href', '/');
  });

  it('switches to the empty state after the last item is removed', async () => {
    api.get.mockResolvedValue({ data: { wishlist: [mug] } });
    api.delete.mockResolvedValue({ data: { success: true } });
    renderPage();
    await screen.findByRole('heading', { name: 'My Wishlist (1)' });

    await userEvent.click(screen.getByRole('button', { name: 'Remove Blue Mug from wishlist' }));

    expect(
      await screen.findByRole('heading', { name: 'Your wishlist is empty' })
    ).toBeInTheDocument();
  });

  it('shows a load-failure message instead of a loader or an empty state', async () => {
    api.get.mockRejectedValue({ response: { status: 500, data: { message: 'DB down' } } });
    renderPage();

    expect(await screen.findByText(/couldn.t load your wishlist/i)).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Your wishlist is empty' })
    ).not.toBeInTheDocument();
  });
});
