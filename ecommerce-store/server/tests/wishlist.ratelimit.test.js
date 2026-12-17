// Must be set before the app (and its limiter) is loaded
process.env.WISHLIST_RATE_LIMIT_MAX = '3';

const request = require('supertest');
const app = require('../app');
const { createUser, createProducts, authHeader } = require('./helpers');

describe('Wishlist mutation rate limit', () => {
  it('limits POST/DELETE per user but not GET or other users', async () => {
    const { token } = await createUser();
    const other = await createUser();
    const products = await createProducts(5);
    const add = (id, t) => request(app).post(`/api/wishlist/${id}`).set(authHeader(t));

    for (let i = 0; i < 3; i += 1) {
      const ok = await add(products[i]._id, token);
      expect(ok.status).toBe(201);
    }

    const limited = await add(products[3]._id, token);
    expect(limited.status).toBe(429);
    expect(limited.body.success).toBe(false);

    const del = await request(app)
      .delete(`/api/wishlist/${products[0]._id}`)
      .set(authHeader(token));
    expect(del.status).toBe(429);

    const list = await request(app).get('/api/wishlist').set(authHeader(token));
    expect(list.status).toBe(200);

    const otherUser = await add(products[4]._id, other.token);
    expect(otherUser.status).toBe(201);
  });
});
