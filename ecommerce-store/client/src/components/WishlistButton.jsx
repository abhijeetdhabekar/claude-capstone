import { memo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useWishlist } from '../context/WishlistContext';

function WishlistButton({ product, className = '' }) {
  const { user } = useAuth();
  const { loaded, isSaved, isPending, toggle } = useWishlist();
  const navigate = useNavigate();
  const location = useLocation();

  const saved = user ? isSaved(product._id) : false;
  // Logged-in users can't act until the list has loaded or while this product is updating
  const disabled = Boolean(user) && (!loaded || isPending(product._id));
  const label = saved ? 'Remove from wishlist' : 'Add to wishlist';

  const handleClick = (e) => {
    // The button can sit on top of a product link: never trigger the link
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }
    toggle(product);
  };

  return (
    <button
      type="button"
      className={`wishlist-btn${saved ? ' is-saved' : ''} ${className}`.trim()}
      onClick={handleClick}
      disabled={disabled}
      aria-pressed={saved}
      aria-label={label}
      title={label}
    >
      <span aria-hidden="true">{saved ? '♥' : '♡'}</span>
    </button>
  );
}

export default memo(WishlistButton);
