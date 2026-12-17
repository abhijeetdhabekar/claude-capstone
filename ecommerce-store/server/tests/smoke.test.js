const request = require('supertest');
const app = require('../app');
const { createUser, createProduct, authHeader } = require('./helpers');

describe('test harness smoke', () => {
  it('GET /api/health returns 200', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('GET /api/products returns products from the in-memory database', async () => {
    await createProduct({ name: 'Smoke Product' });
    const res = await request(app).get('/api/products');
    expect(res.status).toBe(200);
    expect(res.body.products).toHaveLength(1);
    expect(res.body.products[0].name).toBe('Smoke Product');
  });

  it('rejects a protected route without a token (401)', async () => {
    const res = await request(app).get('/api/orders/my');
    expect(res.status).toBe(401);
  });

  it('accepts a protected route with a valid token (200)', async () => {
    const { token } = await createUser();
    const res = await request(app).get('/api/orders/my').set(authHeader(token));
    expect(res.status).toBe(200);
    expect(res.body.orders).toEqual([]);
  });
});
