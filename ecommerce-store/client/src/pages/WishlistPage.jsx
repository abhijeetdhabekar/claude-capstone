import { Link } from 'react-router-dom';
import Loader from '../components/Loader';
import ProductCard from '../components/ProductCard';
import { useWishlist } from '../context/WishlistContext';

export default function WishlistPage() {
  const { items, count, loaded, error, isPending, remove } = useWishlist();

  if (!loaded) {
    // The global WishlistNotice banner shows the reason and a Retry action
    return error ? (
      <div className="container page">
        <h1 className="section-title">My Wishlist</h1>
        <p>We couldn&apos;t load your wishlist.</p>
      </div>
    ) : (
      <Loader />
    );
  }

  if (count === 0) {
    return (
      <div className="container page">
        <h1 className="section-title">My Wishlist</h1>
        <div className="empty-state">
          <h2>Your wishlist is empty</h2>
          <p style={{ margin: '12px 0' }}>Tap the heart on any product to save it for later.</p>
          <Link to="/" className="btn btn-primary">
            Continue shopping
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container page">
      <h1 className="section-title">My Wishlist ({count})</h1>
      <div className="grid">
        {items.map((product) => (
          <ProductCard key={product._id} product={product}>
            <button
              type="button"
              className="btn btn-sm wishlist-remove"
              onClick={() => remove(product._id)}
              disabled={isPending(product._id)}
              aria-label={`Remove ${product.name} from wishlist`}
            >
              Remove
            </button>
          </ProductCard>
        ))}
      </div>
    </div>
  );
}
