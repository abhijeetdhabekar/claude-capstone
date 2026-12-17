import { useState } from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ImageZoomModal from './ImageZoomModal';

const LABEL = 'Enlarged image of Blue Mug';
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const renderModal = (onClose, props = {}) =>
  render(<ImageZoomModal src="mug.png" alt="Blue Mug" label={LABEL} onClose={onClose} {...props} />);

// Unmounts the modal when it asks to close, like the page does.
function Harness({ onClose }) {
  const [open, setOpen] = useState(true);
  if (!open) return <p>closed</p>;
  return (
    <ImageZoomModal
      src="mug.png"
      alt="Blue Mug"
      label={LABEL}
      onClose={() => {
        onClose();
        setOpen(false);
      }}
    />
  );
}

const stubReducedMotion = () => {
  const matchMedia = vi.fn().mockReturnValue({ matches: true });
  vi.stubGlobal('matchMedia', matchMedia);
  return matchMedia;
};

const originalInnerWidth = window.innerWidth;

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete document.documentElement.clientWidth;
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    writable: true,
    value: originalInnerWidth
  });
  document.body.removeAttribute('style');
});

describe('ImageZoomModal', () => {
  it('sees a stubbed matchMedia as window.matchMedia (test harness check)', () => {
    const matchMedia = stubReducedMotion();
    expect(window.matchMedia).toBe(matchMedia);
  });

  it('is a labelled modal dialog', () => {
    renderModal(vi.fn());

    const dialog = screen.getByRole('dialog', { name: LABEL });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
  });

  it('moves focus to the close button on mount', () => {
    renderModal(vi.fn());

    expect(screen.getByRole('button', { name: 'Close zoomed image' })).toHaveFocus();
  });

  it('shows exactly one image and one button, nothing else to operate', () => {
    renderModal(vi.fn());
    const dialog = screen.getByRole('dialog');

    const images = within(dialog).getAllByRole('img');
    expect(images).toHaveLength(1);
    expect(images[0]).toHaveAttribute('src', 'mug.png');
    expect(images[0]).toHaveAttribute('alt', 'Blue Mug');
    expect(within(dialog).getAllByRole('button')).toHaveLength(1);
  });

  it('closes from the X button after the exit delay, not immediately', async () => {
    const onClose = vi.fn();
    renderModal(onClose);

    await userEvent.click(screen.getByRole('button', { name: 'Close zoomed image' }));

    expect(onClose).not.toHaveBeenCalled();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('closes on Escape after the exit delay, not immediately', async () => {
    const onClose = vi.fn();
    renderModal(onClose);

    await userEvent.keyboard('{Escape}');

    expect(onClose).not.toHaveBeenCalled();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('ignores other keys', async () => {
    const onClose = vi.fn();
    renderModal(onClose);

    // Not Enter: focus is on the close button, where Enter is a click
    await userEvent.keyboard('a{ArrowDown}');
    await wait(300);

    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes on a backdrop click but not on clicks inside the dialog or on the image', async () => {
    const onClose = vi.fn();
    renderModal(onClose);

    await userEvent.click(screen.getByRole('dialog'));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('img'));
    await wait(300);
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.click(screen.getByTestId('zoom-overlay'));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('calls onClose once for Escape, backdrop and X in quick succession (normal motion)', async () => {
    const onClose = vi.fn();
    renderModal(onClose);

    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByTestId('zoom-overlay'));
    await userEvent.click(screen.getByRole('button', { name: 'Close zoomed image' }));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    await wait(300);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('calls onClose immediately and once with reduced motion, even if the parent keeps it mounted', async () => {
    stubReducedMotion();
    const onClose = vi.fn();
    renderModal(onClose);

    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByTestId('zoom-overlay'));
    await userEvent.click(screen.getByRole('button', { name: 'Close zoomed image' }));
    await wait(300);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('uses the latest onClose without restarting the exit', async () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = renderModal(first);

    await userEvent.keyboard('{Escape}');
    rerender(<ImageZoomModal src="mug.png" alt="Blue Mug" label={LABEL} onClose={second} />);

    await waitFor(() => expect(second).toHaveBeenCalledTimes(1));
    expect(first).not.toHaveBeenCalled();
  });

  it('adds one Escape listener while open and removes it after close and on unmount', async () => {
    const addSpy = vi.spyOn(document, 'addEventListener');
    const removeSpy = vi.spyOn(document, 'removeEventListener');

    const { unmount } = render(<Harness onClose={vi.fn()} />);
    const keydownAdds = addSpy.mock.calls.filter(([type]) => type === 'keydown');
    expect(keydownAdds.length).toBeGreaterThan(0);
    const handler = keydownAdds[keydownAdds.length - 1][1];

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.getByText('closed')).toBeInTheDocument());
    expect(removeSpy).toHaveBeenCalledWith('keydown', handler);
    unmount();

    removeSpy.mockClear();
    addSpy.mockClear();
    const second = render(<Harness onClose={vi.fn()} />);
    const adds = addSpy.mock.calls.filter(([type]) => type === 'keydown');
    const handler2 = adds[adds.length - 1][1];
    second.unmount();
    expect(removeSpy).toHaveBeenCalledWith('keydown', handler2);
  });

  it('does not call onClose or leave a timer behind when unmounted mid-exit', async () => {
    const onClose = vi.fn();
    const { unmount } = renderModal(onClose);

    await userEvent.keyboard('{Escape}');
    unmount();
    await wait(300);

    expect(onClose).not.toHaveBeenCalled();
  });

  it('does not react to Escape after unmount', async () => {
    const onClose = vi.fn();
    const { unmount } = renderModal(onClose);
    unmount();

    await userEvent.keyboard('{Escape}');
    await wait(300);

    expect(onClose).not.toHaveBeenCalled();
  });

  it('locks body scroll while open and restores the previous inline value on unmount', () => {
    document.body.style.overflow = 'scroll';
    const { unmount } = renderModal(vi.fn());

    expect(document.body.style.overflow).toBe('hidden');
    unmount();
    expect(document.body.style.overflow).toBe('scroll');
  });

  it('restores body scroll after the modal closes', async () => {
    document.body.style.overflow = 'auto';
    render(<Harness onClose={vi.fn()} />);
    expect(document.body.style.overflow).toBe('hidden');

    await userEvent.click(screen.getByRole('button', { name: 'Close zoomed image' }));

    await waitFor(() => expect(screen.getByText('closed')).toBeInTheDocument());
    expect(document.body.style.overflow).toBe('auto');
  });

  it('compensates for the scrollbar width and restores padding afterwards', () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 1040 });
    Object.defineProperty(document.documentElement, 'clientWidth', {
      configurable: true,
      value: 1025
    });
    document.body.style.paddingRight = '10px';

    const { unmount } = renderModal(vi.fn());
    expect(document.body.style.paddingRight).toBe('25px');

    unmount();
    expect(document.body.style.paddingRight).toBe('10px');
  });

  it('adds no padding when the client width is unknown (jsdom default of 0)', () => {
    const { unmount } = renderModal(vi.fn());

    expect(document.body.style.paddingRight).toBe('');
    unmount();
    expect(document.body.style.paddingRight).toBe('');
  });
});
