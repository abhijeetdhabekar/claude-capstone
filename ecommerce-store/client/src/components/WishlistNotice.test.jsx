import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import api from '../api/axios';
import WishlistNotice from './WishlistNotice';
import WishlistButton from './WishlistButton';
import { renderWithProviders, testUser, makeProduct } from '../test/utils';

vi.mock('../api/axios', () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

const failure = (status, message) => ({ response: { status, data: { message } } });

describe('WishlistNotice', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('renders nothing when there is no error', async () => {
    api.get.mockResolvedValue({ data: { wishlist: [] } });
    renderWithProviders(<WishlistNotice />, { user: testUser });
    await waitFor(() => expect(api.get).toHaveBeenCalled());

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows the error and reverts the heart when saving fails', async () => {
    api.get.mockResolvedValue({ data: { wishlist: [] } });
    api.post.mockRejectedValue(failure(400, 'Wishlist limit reached (100 items)'));
    renderWithProviders(
      <>
        <WishlistNotice />
        <WishlistButton product={makeProduct()} />
      </>,
      { user: testUser }
    );
    const heart = screen.getByRole('button', { name: 'Add to wishlist' });
    await waitFor(() => expect(heart).toBeEnabled());

    await userEvent.click(heart);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Wishlist limit reached (100 items)'
    );
    expect(screen.getByRole('button', { name: 'Add to wishlist' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  });

  it('can be dismissed', async () => {
    api.get.mockResolvedValue({ data: { wishlist: [] } });
    api.post.mockRejectedValue(failure(500, 'boom'));
    renderWithProviders(
      <>
        <WishlistNotice />
        <WishlistButton product={makeProduct()} />
      </>,
      { user: testUser }
    );
    const heart = screen.getByRole('button', { name: 'Add to wishlist' });
    await waitFor(() => expect(heart).toBeEnabled());
    await userEvent.click(heart);
    await screen.findByRole('alert');

    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('offers Retry after a failed load and recovers when it succeeds', async () => {
    api.get
      .mockRejectedValueOnce(failure(500, 'DB down'))
      .mockResolvedValue({ data: { wishlist: [] } });
    renderWithProviders(
      <>
        <WishlistNotice />
        <WishlistButton product={makeProduct()} />
      </>,
      { user: testUser }
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('DB down');
    expect(screen.getByRole('button', { name: 'Add to wishlist' })).toBeDisabled();
    // Dismiss is hidden here: dismissing would leave the page stuck with disabled hearts
    expect(screen.queryByRole('button', { name: 'Dismiss' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Add to wishlist' })).toBeEnabled();
  });
});
