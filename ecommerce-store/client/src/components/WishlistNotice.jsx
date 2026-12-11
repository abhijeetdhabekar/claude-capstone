import { useWishlist } from '../context/WishlistContext';
import Message from './Message';

export default function WishlistNotice() {
  const { error, loaded, clearError, refresh } = useWishlist();
  if (!error) return null;

  return (
    <div className="container wishlist-notice" role="alert">
      <Message>
        <span>{error}</span>
        <span className="wishlist-notice-actions">
          {!loaded && (
            <button type="button" className="btn btn-sm" onClick={refresh}>
              Retry
            </button>
          )}
          {/* Dismissing a failed load would leave the page on a spinner with every heart disabled */}
          {loaded && (
            <button type="button" className="btn btn-sm" onClick={clearError}>
              Dismiss
            </button>
          )}
        </span>
      </Message>
    </div>
  );
}
