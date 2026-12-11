import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Routes, Route } from 'react-router-dom';
import api from '../api/axios';
import ProductDetailsPage from './ProductDetailsPage';
import { renderWithProviders, testUser, makeProduct } from '../test/utils';

vi.mock('../api/axios', () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

const renderDetails = (product) => {
  api.get.mockImplementation((url) =>
    Promise.resolve(url === '/wishlist' ? { data: { wishlist: [] } } : { data: { product } })
  );
  return renderWithProviders(
    <Routes>
      <Route path="/product/:id" element={<ProductDetailsPage />} />
    </Routes>,
    { route: '/product/p1', user: testUser }
  );
};

const detailed = (overrides) =>
  makeProduct({ description: 'A sturdy mug', reviews: [], ...overrides });

describe('ProductDetailsPage wishlist heart', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('shows the heart next to Add to Cart', async () => {
    renderDetails(detailed());

    expect(await screen.findByRole('button', { name: 'Add to Cart' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add to wishlist' })).toBeInTheDocument();
  });

  it('saves the product when the heart is clicked', async () => {
    api.post.mockResolvedValue({ data: { success: true } });
    renderDetails(detailed());
    const heart = await screen.findByRole('button', { name: 'Add to wishlist' });
    await waitFor(() => expect(heart).toBeEnabled());

    await userEvent.click(heart);

    expect(api.post).toHaveBeenCalledWith('/wishlist/p1');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Remove from wishlist' })).toHaveAttribute(
        'aria-pressed',
        'true'
      )
    );
  });

  it('lets an out-of-stock product be saved while Add to Cart is disabled', async () => {
    api.post.mockResolvedValue({ data: { success: true } });
    renderDetails(detailed({ countInStock: 0 }));
    const heart = await screen.findByRole('button', { name: 'Add to wishlist' });
    await waitFor(() => expect(heart).toBeEnabled());

    expect(screen.getByRole('button', { name: 'Add to Cart' })).toBeDisabled();
    await userEvent.click(heart);

    expect(api.post).toHaveBeenCalledWith('/wishlist/p1');
  });
});
