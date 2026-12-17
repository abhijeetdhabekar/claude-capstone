import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import api from '../api/axios';
import ProductCard from './ProductCard';
import { renderWithProviders, testUser, makeProduct } from '../test/utils';

vi.mock('../api/axios', () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

function PathProbe() {
  return <span data-testid="path">{useLocation().pathname}</span>;
}

const product = makeProduct();
const renderCard = (options, children) =>
  renderWithProviders(
    <>
      <ProductCard product={product}>{children}</ProductCard>
      <PathProbe />
    </>,
    options
  );

describe('ProductCard', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.get.mockResolvedValue({ data: { wishlist: [] } });
  });

  it('shows the product details and links to the product page', () => {
    renderCard();

    expect(screen.getByRole('heading', { name: 'Blue Mug' })).toBeInTheDocument();
    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.getByText('₹499')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Blue Mug/ })).toHaveAttribute('href', '/product/p1');
  });

  it('shows an out-of-stock badge only when stock is zero', () => {
    renderWithProviders(<ProductCard product={makeProduct({ countInStock: 0 })} />);
    expect(screen.getByText('Out of stock')).toBeInTheDocument();
  });

  it('renders the heart next to the link, not inside it', () => {
    renderCard();

    const link = screen.getByRole('link', { name: /Blue Mug/ });
    const heart = screen.getByRole('button', { name: 'Add to wishlist' });
    expect(link).not.toContainElement(heart);
  });

  it('does not navigate to the product page when the heart is clicked', async () => {
    api.post.mockResolvedValue({ data: { success: true } });
    renderCard({ user: testUser, route: '/' });
    const heart = screen.getByRole('button', { name: 'Add to wishlist' });
    await waitFor(() => expect(heart).toBeEnabled());

    await userEvent.click(heart);

    expect(api.post).toHaveBeenCalledWith('/wishlist/p1');
    expect(screen.getByTestId('path')).toHaveTextContent('/');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Remove from wishlist' })).toBeInTheDocument()
    );
  });

  it('still navigates to the product page when the card itself is clicked', async () => {
    renderCard({ route: '/' });

    await userEvent.click(screen.getByRole('link', { name: /Blue Mug/ }));

    expect(screen.getByTestId('path')).toHaveTextContent('/product/p1');
  });

  it('shows an already saved product as saved', async () => {
    api.get.mockResolvedValue({ data: { wishlist: [product] } });
    renderCard({ user: testUser });

    expect(await screen.findByRole('button', { name: 'Remove from wishlist' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  it('renders extra content passed as children', () => {
    renderCard({}, <button type="button">Extra action</button>);
    expect(screen.getByRole('button', { name: 'Extra action' })).toBeInTheDocument();
  });
});
