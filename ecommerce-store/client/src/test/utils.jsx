import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { WishlistProvider } from '../context/WishlistContext';

export const testUser = { _id: 'u1', name: 'Test User', email: 'test@example.com', role: 'user' };

export const makeProduct = (overrides = {}) => ({
  _id: 'p1',
  name: 'Blue Mug',
  price: 499,
  image: 'mug.png',
  category: 'Home',
  brand: 'Acme',
  countInStock: 5,
  rating: 4,
  numReviews: 2,
  ...overrides
});

// Pass `user` to start logged in (AuthProvider reads it from localStorage).
export function renderWithProviders(ui, { route = '/', user = null } = {}) {
  if (user) {
    localStorage.setItem('user', JSON.stringify(user));
    localStorage.setItem('token', 'test-token');
  }
  return render(
    <MemoryRouter initialEntries={[route]}>
      <AuthProvider>
        <WishlistProvider>
          <CartProvider>{ui}</CartProvider>
        </WishlistProvider>
      </AuthProvider>
    </MemoryRouter>
  );
}
