import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from './AuthContext';
import { useWishlist } from './WishlistContext';
import { renderWithProviders, testUser, makeProduct } from '../test/utils';

vi.mock('../api/axios', () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const failure = (status, message) => ({ response: { status, data: { message } } });

function Probe({ product }) {
  const { loaded, count, error, items, isSaved, isPending, toggle, remove } = useWishlist();
  const { logout, login } = useAuth();
  const { pathname, state } = useLocation();
  return (
    <div>
      <span data-testid="loaded">{String(loaded)}</span>
      <span data-testid="count">{count}</span>
      <span data-testid="names">{items.map((i) => i.name).join(',')}</span>
      <span data-testid="saved">{String(isSaved(product._id))}</span>
      <span data-testid="pending">{String(isPending(product._id))}</span>
      <span data-testid="error">{error || ''}</span>
      <span data-testid="path">{pathname}</span>
      <span data-testid="from">{String(state?.from?.pathname)}</span>
      <button onClick={() => toggle(product)}>toggle</button>
      <button onClick={() => remove(product._id)}>remove</button>
      <button onClick={logout}>logout</button>
      <button onClick={() => login('b@example.com', 'pw').catch(() => {})}>login-b</button>
    </div>
  );
}

const text = (id) => screen.getByTestId(id);
const renderProbe = (product, options) =>
  renderWithProviders(<Probe product={product} />, options);

describe('WishlistContext', () => {
  const product = makeProduct();

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('loads the wishlist for a logged-in user', async () => {
    api.get.mockResolvedValue({ data: { wishlist: [product] } });
    renderProbe(product, { user: testUser });

    await waitFor(() => expect(text('loaded')).toHaveTextContent('true'));
    expect(api.get).toHaveBeenCalledWith('/wishlist', expect.any(Object));
    expect(text('count')).toHaveTextContent('1');
    expect(text('saved')).toHaveTextContent('true');
  });

  it('does not call the API for a guest', () => {
    renderProbe(product);
    expect(api.get).not.toHaveBeenCalled();
    expect(text('loaded')).toHaveTextContent('false');
  });

  it('adds optimistically, then settles when the request succeeds', async () => {
    api.get.mockResolvedValue({ data: { wishlist: [] } });
    const post = deferred();
    api.post.mockReturnValue(post.promise);
    renderProbe(product, { user: testUser });
    await waitFor(() => expect(text('loaded')).toHaveTextContent('true'));

    await userEvent.click(screen.getByText('toggle'));
    expect(text('saved')).toHaveTextContent('true');
    expect(text('pending')).toHaveTextContent('true');
    expect(api.post).toHaveBeenCalledWith('/wishlist/p1');

    await act(async () => post.resolve({ data: { success: true } }));
    await waitFor(() => expect(text('pending')).toHaveTextContent('false'));
    expect(text('saved')).toHaveTextContent('true');
  });

  it('rolls back a failed add and shows the server message', async () => {
    api.get.mockResolvedValue({ data: { wishlist: [] } });
    api.post.mockRejectedValue(failure(400, 'Wishlist limit reached (100 items)'));
    renderProbe(product, { user: testUser });
    await waitFor(() => expect(text('loaded')).toHaveTextContent('true'));

    await userEvent.click(screen.getByText('toggle'));

    await waitFor(() =>
      expect(text('error')).toHaveTextContent('Wishlist limit reached (100 items)')
    );
    expect(text('saved')).toHaveTextContent('false');
    expect(text('count')).toHaveTextContent('0');
  });

  it('rolls back a failed remove and restores the item', async () => {
    api.get.mockResolvedValue({ data: { wishlist: [product] } });
    api.delete.mockRejectedValue(failure(500, 'boom'));
    renderProbe(product, { user: testUser });
    await waitFor(() => expect(text('loaded')).toHaveTextContent('true'));

    await userEvent.click(screen.getByText('remove'));

    await waitFor(() => expect(text('error')).toHaveTextContent('boom'));
    expect(text('saved')).toHaveTextContent('true');
    expect(text('count')).toHaveTextContent('1');
    expect(api.delete).toHaveBeenCalledWith('/wishlist/p1');
  });

  it('ignores a second click while the first request is in flight', async () => {
    api.get.mockResolvedValue({ data: { wishlist: [] } });
    api.post.mockReturnValue(deferred().promise);
    renderProbe(product, { user: testUser });
    await waitFor(() => expect(text('loaded')).toHaveTextContent('true'));

    await userEvent.click(screen.getByText('toggle'));
    await userEvent.click(screen.getByText('toggle'));

    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.delete).not.toHaveBeenCalled();
  });

  it('does nothing before the list has loaded', async () => {
    api.get.mockReturnValue(deferred().promise);
    renderProbe(product, { user: testUser });

    await userEvent.click(screen.getByText('toggle'));

    expect(api.post).not.toHaveBeenCalled();
    expect(text('saved')).toHaveTextContent('false');
  });

  it('logs out and redirects to login on a 401', async () => {
    api.get.mockResolvedValue({ data: { wishlist: [] } });
    api.post.mockRejectedValue(failure(401, 'Not authorized'));
    renderProbe(product, { user: testUser });
    await waitFor(() => expect(text('loaded')).toHaveTextContent('true'));

    await userEvent.click(screen.getByText('toggle'));

    await waitFor(() => expect(text('path')).toHaveTextContent('/login'));
    expect(localStorage.getItem('user')).toBeNull();
    expect(text('saved')).toHaveTextContent('false');
  });

  it('does not redirect, or set a return path, when a 401 happens on the login page', async () => {
    api.get.mockRejectedValue(failure(401, 'Not authorized'));
    renderProbe(product, { user: testUser, route: '/login' });

    await waitFor(() => expect(localStorage.getItem('user')).toBeNull());
    expect(text('path')).toHaveTextContent('/login');
    expect(text('from')).toHaveTextContent('undefined');
  });

  it('discards a stale response when the user logs out mid-request', async () => {
    const first = deferred();
    api.get.mockReturnValue(first.promise);
    renderProbe(product, { user: testUser });

    await userEvent.click(screen.getByText('logout'));
    await act(async () => first.resolve({ data: { wishlist: [product] } }));

    expect(text('count')).toHaveTextContent('0');
    expect(text('loaded')).toHaveTextContent('false');
  });

  it("never shows the previous user's list after switching users mid-request", async () => {
    const pA = makeProduct({ _id: 'pA', name: 'A item' });
    const pB = makeProduct({ _id: 'pB', name: 'B item' });
    const getA = deferred();
    let calls = 0;
    api.get.mockImplementation(() =>
      ++calls === 1 ? getA.promise : Promise.resolve({ data: { wishlist: [pB] } })
    );
    api.post.mockResolvedValue({
      data: { user: { _id: 'u2', name: 'B', email: 'b@example.com', role: 'user' }, token: 'tok' }
    });
    renderProbe(pA, { user: testUser });

    await userEvent.click(screen.getByText('login-b'));
    await waitFor(() => expect(text('names')).toHaveTextContent('B item'));

    await act(async () => getA.resolve({ data: { wishlist: [pA] } }));

    expect(text('names')).toHaveTextContent('B item');
    expect(text('names')).not.toHaveTextContent('A item');
    expect(text('count')).toHaveTextContent('1');
  });
});
