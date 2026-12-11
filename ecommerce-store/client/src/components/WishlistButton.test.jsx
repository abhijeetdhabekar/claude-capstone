import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import api from '../api/axios';
import WishlistButton from './WishlistButton';
import { renderWithProviders, testUser, makeProduct } from '../test/utils';

vi.mock('../api/axios', () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

const deferred = () => {
  let resolve;
  const promise = new Promise((res) => {
    resolve = res;
  });
  return { promise, resolve };
};

function PathProbe() {
  return <span data-testid="path">{useLocation().pathname}</span>;
}

const product = makeProduct();
const renderButton = (options, onParentClick = () => {}) =>
  renderWithProviders(
    <div onClick={onParentClick}>
      <WishlistButton product={product} />
      <PathProbe />
    </div>,
    options
  );
const button = () => screen.getByRole('button');

describe('WishlistButton', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('sends a guest to login without calling the API', async () => {
    renderButton({ route: '/product/p1' });

    expect(button()).toHaveAttribute('aria-pressed', 'false');
    expect(button()).toHaveAccessibleName('Add to wishlist');
    expect(button()).toBeEnabled();

    await userEvent.click(button());

    expect(screen.getByTestId('path')).toHaveTextContent('/login');
    expect(api.get).not.toHaveBeenCalled();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('is disabled until the wishlist has loaded', async () => {
    const list = deferred();
    api.get.mockReturnValue(list.promise);
    renderButton({ user: testUser });

    expect(button()).toBeDisabled();

    await act(async () => list.resolve({ data: { wishlist: [] } }));
    await waitFor(() => expect(button()).toBeEnabled());
  });

  it('shows a saved product as pressed with a remove label', async () => {
    api.get.mockResolvedValue({ data: { wishlist: [product] } });
    renderButton({ user: testUser });

    await waitFor(() => expect(button()).toHaveAttribute('aria-pressed', 'true'));
    expect(button()).toHaveAccessibleName('Remove from wishlist');
  });

  it('saves the product on click', async () => {
    api.get.mockResolvedValue({ data: { wishlist: [] } });
    api.post.mockResolvedValue({ data: { success: true } });
    renderButton({ user: testUser });
    await waitFor(() => expect(button()).toBeEnabled());

    await userEvent.click(button());

    expect(api.post).toHaveBeenCalledWith('/wishlist/p1');
    await waitFor(() => expect(button()).toHaveAttribute('aria-pressed', 'true'));
  });

  it('removes the product when it is already saved', async () => {
    api.get.mockResolvedValue({ data: { wishlist: [product] } });
    api.delete.mockResolvedValue({ data: { success: true } });
    renderButton({ user: testUser });
    await waitFor(() => expect(button()).toHaveAttribute('aria-pressed', 'true'));

    await userEvent.click(button());

    expect(api.delete).toHaveBeenCalledWith('/wishlist/p1');
    await waitFor(() => expect(button()).toHaveAttribute('aria-pressed', 'false'));
  });

  it('is disabled while its own request is in flight', async () => {
    api.get.mockResolvedValue({ data: { wishlist: [] } });
    const post = deferred();
    api.post.mockReturnValue(post.promise);
    renderButton({ user: testUser });
    await waitFor(() => expect(button()).toBeEnabled());

    await userEvent.click(button());
    expect(button()).toBeDisabled();

    await act(async () => post.resolve({ data: { success: true } }));
    await waitFor(() => expect(button()).toBeEnabled());
  });

  it('does not propagate clicks to a parent (e.g. a product link)', async () => {
    api.get.mockResolvedValue({ data: { wishlist: [] } });
    api.post.mockResolvedValue({ data: { success: true } });
    const onParentClick = vi.fn();
    renderButton({ user: testUser }, onParentClick);
    await waitFor(() => expect(button()).toBeEnabled());

    await userEvent.click(button());

    expect(onParentClick).not.toHaveBeenCalled();
  });
});
