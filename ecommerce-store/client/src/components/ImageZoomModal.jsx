import { useCallback, useEffect, useRef, useState } from 'react';

// Exit delay before onClose runs. Keep in sync with the `.zoom-overlay.is-closing`
// animation duration in styles/index.css.
const ZOOM_TRANSITION_MS = 200;

const prefersReducedMotion = () =>
  Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);

// Presentational modal that shows one enlarged image. It knows nothing about
// products or the API. The overlay look (rgba(10,10,10,0.6), z-index 100)
// matches the inline admin modal in AdminProductsPage.jsx (not refactored here).
export default function ImageZoomModal({ src, alt, label, onClose }) {
  const [closing, setClosing] = useState(false);
  const closeButtonRef = useRef(null);
  // Synchronous guard: a second request (Escape then backdrop, double click)
  // must not call onClose twice, even if the parent keeps the modal mounted.
  const closeRequestedRef = useRef(false);
  // Always call the latest onClose without depending on its identity.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  const requestClose = useCallback(() => {
    if (closeRequestedRef.current) return;
    closeRequestedRef.current = true;
    if (prefersReducedMotion()) {
      onCloseRef.current();
      return;
    }
    setClosing(true);
  }, []);

  // Escape closes the modal. The listener exists only while it is open.
  useEffect(() => {
    if (closing) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') requestClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [closing, requestClose]);

  // Let the exit animation play, then tell the parent to unmount us.
  useEffect(() => {
    if (!closing) return undefined;
    const timer = setTimeout(() => onCloseRef.current(), ZOOM_TRANSITION_MS);
    return () => clearTimeout(timer);
  }, [closing]);

  // Lock page scroll while open; restore the exact previous inline values.
  useEffect(() => {
    const { body, documentElement } = document;
    const previousOverflow = body.style.overflow;
    const previousPaddingRight = body.style.paddingRight;
    const clientWidth = documentElement.clientWidth;
    const scrollbarWidth = window.innerWidth - clientWidth;

    body.style.overflow = 'hidden';
    if (scrollbarWidth > 0 && clientWidth > 0) {
      // Replace the vanished scrollbar so the page does not shift sideways.
      const currentPadding = parseFloat(window.getComputedStyle(body).paddingRight) || 0;
      body.style.paddingRight = `${currentPadding + scrollbarWidth}px`;
    }

    return () => {
      body.style.overflow = previousOverflow;
      body.style.paddingRight = previousPaddingRight;
    };
  }, []);

  // Move focus into the dialog without scrolling the page.
  useEffect(() => {
    closeButtonRef.current?.focus({ preventScroll: true });
  }, []);

  const handleBackdropClick = (event) => {
    if (event.target === event.currentTarget) requestClose();
  };

  return (
    <div
      className={`zoom-overlay${closing ? ' is-closing' : ''}`}
      data-testid="zoom-overlay"
      onClick={handleBackdropClick}
    >
      <div className="zoom-dialog" role="dialog" aria-modal="true" aria-label={label}>
        <div className="zoom-close-row">
          <button
            type="button"
            className="zoom-close"
            ref={closeButtonRef}
            onClick={requestClose}
            aria-label="Close zoomed image"
            title="Close zoomed image"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
        <img className="zoom-image" src={src} alt={alt} />
      </div>
    </div>
  );
}
