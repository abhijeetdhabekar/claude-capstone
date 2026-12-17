import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Routes, Route, Link, useLocation } from 'react-router-dom';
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

// ---- Image zoom -----------------------------------------------------------

// Test-only: shows the router location so "URL unchanged" can be asserted.
function LocationProbe() {
  const { pathname, search } = useLocation();
  return <span data-testid="location">{`${pathname}${search}`}</span>;
}

// Like renderDetails, plus a link to another product id and a location probe.
const renderDetailsWithNav = (product) => {
  api.get.mockImplementation((url) =>
    Promise.resolve(url === '/wishlist' ? { data: { wishlist: [] } } : { data: { product } })
  );
  return renderWithProviders(
    <>
      <Link to="/product/p2">Next product</Link>
      <LocationProbe />
      <Routes>
        <Route path="/product/:id" element={<ProductDetailsPage />} />
      </Routes>
    </>,
    { route: '/product/p1', user: testUser }
  );
};

const PLACEHOLDER = 'https://via.placeholder.com/500x500?text=Product';
const productCalls = () => api.get.mock.calls.filter(([url]) => url.startsWith('/products')).length;

const waitForDialogGone = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

describe('ProductDetailsPage image zoom', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('opens the enlarged image when the product image is clicked', async () => {
    renderDetails(detailed());

    await userEvent.click(await screen.findByRole('img', { name: 'Blue Mug' }));

    const dialog = screen.getByRole('dialog', { name: 'Enlarged image of Blue Mug' });
    expect(within(dialog).getByRole('img', { name: 'Blue Mug' })).toHaveAttribute('src', 'mug.png');
  });

  it('opens the enlarged image when the Zoom button is clicked', async () => {
    renderDetails(detailed());

    await userEvent.click(await screen.findByRole('button', { name: 'Zoom' }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('img', { name: 'Blue Mug' })).toHaveAttribute('src', 'mug.png');
  });

  it.each([
    ['image click', () => screen.findByRole('img', { name: 'Blue Mug' })],
    ['Zoom button', () => screen.findByRole('button', { name: 'Zoom' })]
  ])('closes with X and returns focus to the Zoom button (opened by %s)', async (_name, opener) => {
    renderDetails(detailed());

    await userEvent.click(await opener());
    await userEvent.click(screen.getByRole('button', { name: 'Close zoomed image' }));

    await waitForDialogGone();
    expect(screen.getByRole('button', { name: 'Zoom' })).toHaveFocus();
  });

  it('closes with Escape, and Escape does nothing while closed', async () => {
    renderDetails(detailed());
    await userEvent.click(await screen.findByRole('button', { name: 'Zoom' }));

    await userEvent.keyboard('{Escape}');
    await waitForDialogGone();
    expect(screen.getByRole('button', { name: 'Zoom' })).toHaveFocus();

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Blue Mug' })).toBeInTheDocument();
  });

  it('closes on a backdrop click', async () => {
    renderDetails(detailed());
    await userEvent.click(await screen.findByRole('button', { name: 'Zoom' }));

    await userEvent.click(screen.getByTestId('zoom-overlay'));

    await waitForDialogGone();
  });

  it.each([
    ['the default placeholder', PLACEHOLDER],
    ['a protocol-relative upper-case host', '//VIA.placeholder.com/x'],
    ['a whitespace-prefixed URL', ' https://via.placeholder.com/y']
  ])('offers no zoom for %s', async (_name, image) => {
    renderDetails(detailed({ image }));

    const img = await screen.findByRole('img', { name: 'Blue Mug' });
    expect(screen.queryByRole('button', { name: 'Zoom' })).toBeNull();
    await userEvent.click(img);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it.each([
    ['empty', ''],
    ['whitespace-only', '   ']
  ])('shows the placeholder and offers no zoom for a %s image', async (_name, image) => {
    renderDetails(detailed({ image }));

    const img = await screen.findByRole('img', { name: 'Blue Mug' });
    expect(img).toHaveAttribute('src', PLACEHOLDER);
    expect(screen.queryByRole('button', { name: 'Zoom' })).toBeNull();
    await userEvent.click(img);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows only the image and a close button in the dialog', async () => {
    renderDetails(detailed());
    await userEvent.click(await screen.findByRole('button', { name: 'Zoom' }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getAllByRole('img')).toHaveLength(1);
    const buttons = within(dialog).getAllByRole('button');
    expect(buttons).toHaveLength(1);
    expect(buttons[0]).toHaveAccessibleName('Close zoomed image');
  });

  it('keeps page state and the URL unchanged by opening and closing', async () => {
    renderDetailsWithNav(detailed());
    await screen.findByRole('button', { name: 'Zoom' });
    await userEvent.selectOptions(screen.getAllByRole('combobox')[0], '3');
    await userEvent.type(screen.getByRole('textbox'), 'Nice mug');
    const before = screen.getByTestId('location').textContent;

    await userEvent.click(screen.getByRole('button', { name: 'Zoom' }));
    expect(screen.getByTestId('location')).toHaveTextContent(before);
    await userEvent.click(screen.getByRole('button', { name: 'Close zoomed image' }));
    await waitForDialogGone();

    expect(screen.getByTestId('location')).toHaveTextContent(before);
    expect(screen.getAllByRole('combobox')[0]).toHaveValue('3');
    expect(screen.getByRole('textbox')).toHaveValue('Nice mug');
    expect(screen.getByRole('heading', { name: 'Blue Mug' })).toBeInTheDocument();
  });

  it('makes no extra API calls when opening and closing', async () => {
    api.post.mockResolvedValue({ data: {} });
    renderDetails(detailed());
    const zoom = await screen.findByRole('button', { name: 'Zoom' });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Add to wishlist' })).toBeEnabled()
    );
    const getCalls = api.get.mock.calls.length;
    const postCalls = api.post.mock.calls.length;

    await userEvent.click(zoom);
    await userEvent.click(screen.getByRole('button', { name: 'Close zoomed image' }));
    await waitForDialogGone();

    expect(api.get.mock.calls.length).toBe(getCalls);
    expect(api.post.mock.calls.length).toBe(postCalls);
  });

  it('locks body scroll while open and releases it after close', async () => {
    renderDetails(detailed());
    await userEvent.click(await screen.findByRole('button', { name: 'Zoom' }));
    expect(document.body.style.overflow).toBe('hidden');

    await userEvent.keyboard('{Escape}');
    await waitForDialogGone();

    expect(document.body.style.overflow).not.toBe('hidden');
  });

  it('closes the modal when the product id changes', async () => {
    renderDetailsWithNav(detailed());
    await userEvent.click(await screen.findByRole('button', { name: 'Zoom' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    const callsBefore = productCalls();

    await userEvent.click(screen.getByRole('link', { name: 'Next product' }));

    await waitFor(() => expect(productCalls()).toBe(callsBefore + 1));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/product/p2'));
    await screen.findByRole('button', { name: 'Zoom' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('does not reopen the modal after a review submit reloads the product', async () => {
    let resolvePost;
    api.post.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvePost = resolve;
        })
    );
    renderDetails(detailed());
    await userEvent.click(await screen.findByRole('button', { name: 'Zoom' }));
    await userEvent.click(screen.getByRole('button', { name: 'Submit Review' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    const callsBefore = productCalls();

    resolvePost({ data: {} });

    await waitFor(() => expect(productCalls()).toBe(callsBefore + 1));
    expect(await screen.findByText('Review submitted!')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Zoom' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
