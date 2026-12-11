const request = require('supertest');
const app = require('../app');
const Product = require('../models/Product');
const Wishlist = require('../models/Wishlist');
const { createUser, createProducts, authHeader } = require('./helpers');

describe('Product delete and wishlist cleanup', () => {
  it('removes wishlist rows of the deleted product only', async () => {
    const { token: adminToken } = await createUser({ role: 'admin' });
    const { user } = await createUser();
    const [doomed, kept] = await createProducts(2);
    await Wishlist.create([
      { user: user._id, product: doomed._id },
      { user: user._id, product: kept._id }
    ]);

    const res = await request(app)
      .delete(`/api/products/${doomed._id}`)
      .set(authHeader(adminToken));

    expect(res.status).toBe(200);
    const rows = await Wishlist.find({ user: user._id });
    expect(rows.map((r) => String(r.product))).toEqual([String(kept._id)]);
  });

  it('still deletes the product when wishlist cleanup fails', async () => {
    const { token: adminToken } = await createUser({ role: 'admin' });
    const [product] = await createProducts(1);
    const cleanup = jest.spyOn(Wishlist, 'deleteMany').mockRejectedValueOnce(new Error('boom'));
    const logged = jest.spyOn(console, 'error').mockImplementation(() => {});

    const res = await request(app)
      .delete(`/api/products/${product._id}`)
      .set(authHeader(adminToken));

    expect(res.status).toBe(200);
    expect(await Product.findById(product._id)).toBeNull();
    expect(logged).toHaveBeenCalled();

    cleanup.mockRestore();
    logged.mockRestore();
  });
});
