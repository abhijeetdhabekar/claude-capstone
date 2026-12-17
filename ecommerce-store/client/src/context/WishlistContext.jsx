import { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from './AuthContext';

const WishlistContext = createContext(null);

const pickSummary = (p) => ({
  _id: p._id,
  name: p.name,
  price: p.price,
  image: p.image,
  category: p.category,
  brand: p.brand,
  countInStock: p.countInStock,
  rating: p.rating,
  numReviews: p.numReviews
});

export function WishlistProvider({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const userId = user?._id;

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(() => new Set());

  // Refs hold the latest values so the action callbacks below stay stable.
  const itemsRef = useRef([]);
  const loadedRef = useRef(false);
  const pendingRef = useRef(new Set());
  const sessionRef = useRef(0); // bumped whenever the logged-in user changes
  const unauthorizedRef = useRef(() => {});

  // A 401 means the token is no longer valid: log out and send the user to login.
  unauthorizedRef.current = () => {
    logout();
    // Already on the login page (stale session): redirecting with from=/login
    // would make a later login return to /login
    if (location.pathname !== '/login') {
      navigate('/login', { state: { from: location } });
    }
  };

  const commit = useCallback((next) => {
    itemsRef.current = next;
    setItems(next);
  }, []);

  const markLoaded = useCallback((value) => {
    loadedRef.current = value;
    setLoaded(value);
  }, []);

  const setPendingFor = useCallback((id, on) => {
    const next = new Set(pendingRef.current);
    if (on) next.add(id);
    else next.delete(id);
    pendingRef.current = next;
    setPending(next);
  }, []);

  const fetchList = useCallback(
    async (session, signal) => {
      setLoading(true);
      try {
        const { data } = await api.get('/wishlist', { signal });
        if (sessionRef.current !== session) return;
        commit(data.wishlist);
        markLoaded(true);
        setError(null);
      } catch (err) {
        if (sessionRef.current !== session) return;
        if (err.response?.status === 401) {
          unauthorizedRef.current();
          return;
        }
        setError(err.response?.data?.message || 'Failed to load your wishlist');
      } finally {
        if (sessionRef.current === session) setLoading(false);
      }
    },
    [commit, markLoaded]
  );

  // Reset and (re)load whenever the logged-in user changes. Responses that belong to a
  // previous session are discarded via sessionRef, so one user's data never reaches another.
  useEffect(() => {
    const session = sessionRef.current;
    const controller = new AbortController();

    commit([]);
    markLoaded(false);
    setError(null);
    setLoading(false);
    pendingRef.current = new Set();
    setPending(pendingRef.current);

    if (userId) fetchList(session, controller.signal);

    return () => {
      sessionRef.current += 1;
      controller.abort();
    };
  }, [userId, fetchList, commit, markLoaded]);

  const mutate = useCallback(
    async (product, shouldSave) => {
      const id = product._id;
      if (!loadedRef.current || pendingRef.current.has(id)) return;

      const session = sessionRef.current;
      const before = itemsRef.current;
      const originalIndex = before.findIndex((i) => i._id === id);
      const original = originalIndex >= 0 ? before[originalIndex] : null;

      setError(null);
      setPendingFor(id, true);
      const others = before.filter((i) => i._id !== id);
      commit(shouldSave ? [pickSummary(product), ...others] : others);

      try {
        if (shouldSave) await api.post(`/wishlist/${id}`);
        else await api.delete(`/wishlist/${id}`);
      } catch (err) {
        if (sessionRef.current !== session) return;
        // Revert only this product's optimistic change
        const current = itemsRef.current.filter((i) => i._id !== id);
        if (original) current.splice(Math.min(originalIndex, current.length), 0, original);
        commit(current);
        if (err.response?.status === 401) {
          unauthorizedRef.current();
          return;
        }
        setError(err.response?.data?.message || 'Could not update your wishlist. Please try again.');
      } finally {
        if (sessionRef.current === session) setPendingFor(id, false);
      }
    },
    [commit, setPendingFor]
  );

  const ids = useMemo(() => new Set(items.map((i) => i._id)), [items]);
  const isSaved = useCallback((id) => ids.has(id), [ids]);
  const isPending = useCallback((id) => pending.has(id), [pending]);

  const toggle = useCallback(
    (product) => mutate(product, !itemsRef.current.some((i) => i._id === product._id)),
    [mutate]
  );

  const remove = useCallback(
    (id) => {
      const product = itemsRef.current.find((i) => i._id === id);
      return product ? mutate(product, false) : undefined;
    },
    [mutate]
  );

  const refresh = useCallback(
    () => (userId ? fetchList(sessionRef.current) : undefined),
    [userId, fetchList]
  );

  const clearError = useCallback(() => setError(null), []);

  const value = useMemo(
    () => ({
      items,
      count: items.length,
      loading,
      loaded,
      error,
      isSaved,
      isPending,
      toggle,
      remove,
      refresh,
      clearError
    }),
    [items, loading, loaded, error, isSaved, isPending, toggle, remove, refresh, clearError]
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export const useWishlist = () => {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider');
  return ctx;
};
