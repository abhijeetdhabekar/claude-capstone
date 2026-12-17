const request = require('supertest');
const app = require('../app');
const Wishlist = require('../models/Wishlist');
const { MAX_ITEMS } = require('../controllers/wishlistController');
const { createUser, createProduct, createProducts, authHeader } = require('./helpers');

describe('Wishlist concurrency', () => {
  it('never stores more than the cap under parallel adds of distinct products', async () => {
    const { user, token } = await createUser();
    const products = await createProducts(MAX_ITEMS + 20);

    const responses = await Promise.all(
      products.map((p) => request(app).post(`/api/wishlist/${p._id}`).set(authHeader(token)))
    );

    const statuses = responses.map((r) => r.status);
    expect(statuses.every((s) => s === 201 || s === 400)).toBe(true);

    const rows = await Wishlist.countDocuments({ user: user._id });
    const created = statuses.filter((s) => s === 201).length;
    expect(rows).toBeLessThanOrEqual(MAX_ITEMS);
    // the cap is actually used: the first arrivals win, later ones are rejected
    expect(rows).toBeGreaterThanOrEqual(90);
    // every surviving row corresponds to exactly one successful (201) response
    expect(rows).toBe(created);
  });

  it('keeps a single row and no server errors for parallel duplicate adds', async () => {
    const { user, token } = await createUser();
    const product = await createProduct();

    const responses = await Promise.all(
      Array.from({ length: 20 }, () =>
        request(app).post(`/api/wishlist/${product._id}`).set(authHeader(token))
      )
    );

    const statuses = responses.map((r) => r.status);
    expect(statuses.every((s) => s === 200 || s === 201)).toBe(true);
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(await Wishlist.countDocuments({ user: user._id })).toBe(1);
  });
});
