const request = require('supertest');
const app = require('../app');
const User = require('../models/User');
const Product = require('../models/Product');
const Wishlist = require('../models/Wishlist');
const generateToken = require('../config/generateToken');
const { MAX_ITEMS } = require('../controllers/wishlistController');
const {
  createUser,
  createProduct,
  createProducts,
  authHeader,
  expiredToken
} = require('./helpers');

const api = (method, path, token) => {
  const req = request(app)[method](path);
  return token ? req.set(authHeader(token)) : req;
};

describe('Wishlist API', () => {
  let user;
  let token;

  beforeEach(async () => {
    ({ user, token } = await createUser());
  });

  describe('authentication on every route', () => {
    const routes = [
      ['get', '/api/wishlist'],
      ['post', '/api/wishlist/507f1f77bcf86cd799439011'],
      ['delete', '/api/wishlist/507f1f77bcf86cd799439011']
    ];

    it.each(routes)('%s %s without a token returns 401', async (method, path) => {
      const res = await api(method, path);
      expect(res.status).toBe(401);
    });

    it.each(routes)('%s %s with a malformed token returns 401', async (method, path) => {
      const res = await api(method, path, 'not-a-jwt');
      expect(res.status).toBe(401);
    });

    it.each(routes)('%s %s with an expired token returns 401', async (method, path) => {
      const res = await api(method, path, expiredToken(user._id));
      expect(res.status).toBe(401);
    });

    it.each(routes)('%s %s with a deleted user token returns 401', async (method, path) => {
      await User.deleteOne({ _id: user._id });
      const res = await api(method, path, token);
      expect(res.status).toBe(401);
    });

    it('does not create rows for unauthenticated adds', async () => {
      const product = await createProduct();
      await api('post', `/api/wishlist/${product._id}`);
      expect(await Wishlist.countDocuments()).toBe(0);
    });
  });

  describe('POST /api/wishlist/:productId', () => {
    it('adds a product (201) and it appears in the list', async () => {
      const product = await createProduct({ name: 'Blue Mug' });

      const res = await api('post', `/api/wishlist/${product._id}`, token);
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ success: true, saved: true, count: 1 });
      expect(res.body.productId).toBe(String(product._id));

      const list = await api('get', '/api/wishlist', token);
      expect(list.body.wishlist.map((p) => p.name)).toEqual(['Blue Mug']);
    });

    it('is idempotent: adding twice returns 200 and keeps one row', async () => {
      const product = await createProduct();
      await api('post', `/api/wishlist/${product._id}`, token);

      const res = await api('post', `/api/wishlist/${product._id}`, token);
      expect(res.status).toBe(200);
      expect(res.body.count).toBe(1);
      expect(await Wishlist.countDocuments({ user: user._id })).toBe(1);
    });

    it('returns 404 for an unknown product and creates nothing', async () => {
      const res = await api('post', '/api/wishlist/507f1f77bcf86cd799439011', token);
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(await Wishlist.countDocuments()).toBe(0);
    });

    it('returns 400 for a malformed product id', async () => {
      const res = await api('post', '/api/wishlist/not-an-id', token);
      expect(res.status).toBe(400);
      expect(await Wishlist.countDocuments()).toBe(0);
    });

    it('returns 500 and saves nothing when the database fails unexpectedly', async () => {
      const product = await createProduct();
      const update = jest.spyOn(Wishlist, 'updateOne').mockRejectedValueOnce(new Error('db down'));

      const res = await api('post', `/api/wishlist/${product._id}`, token);

      expect(res.status).toBe(500);
      expect(res.body.success).toBe(false);
      expect(await Wishlist.countDocuments()).toBe(0);
      update.mockRestore();
    });

    it('still succeeds if the new row disappears before the cap check', async () => {
      const product = await createProduct();
      const findOne = jest.spyOn(Wishlist, 'findOne').mockReturnValueOnce({
        select: () => ({ lean: () => Promise.resolve(null) })
      });

      const res = await api('post', `/api/wishlist/${product._id}`, token);

      expect(findOne).toHaveBeenCalled();
      expect(res.status).toBe(201);
      findOne.mockRestore();
    });

    it('rejects a new product at the cap but still accepts re-adding a saved one', async () => {
      const products = await createProducts(MAX_ITEMS);
      await Wishlist.insertMany(products.map((p) => ({ user: user._id, product: p._id })));
      const extra = await createProduct();

      const blocked = await api('post', `/api/wishlist/${extra._id}`, token);
      expect(blocked.status).toBe(400);
      expect(blocked.body.message).toMatch(/limit/i);
      expect(await Wishlist.countDocuments({ user: user._id })).toBe(MAX_ITEMS);

      const again = await api('post', `/api/wishlist/${products[0]._id}`, token);
      expect(again.status).toBe(200);
    });
  });

  describe('GET /api/wishlist', () => {
    it('returns an empty list for a new user', async () => {
      const res = await api('get', '/api/wishlist', token);
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ success: true, count: 0, wishlist: [] });
    });

    it('returns items newest first', async () => {
      const [a, b, c] = await createProducts(3);
      await Wishlist.create({ user: user._id, product: a._id, createdAt: new Date('2026-01-01') });
      await Wishlist.create({ user: user._id, product: b._id, createdAt: new Date('2026-01-03') });
      await Wishlist.create({ user: user._id, product: c._id, createdAt: new Date('2026-01-02') });

      const res = await api('get', '/api/wishlist', token);
      expect(res.body.wishlist.map((p) => p._id)).toEqual([b, c, a].map((p) => String(p._id)));
    });

    it('returns only the product summary fields', async () => {
      const product = await createProduct();
      await Wishlist.create({ user: user._id, product: product._id });

      const res = await api('get', '/api/wishlist', token);
      const [item] = res.body.wishlist;
      expect(item).toEqual(
        expect.objectContaining({
          _id: String(product._id),
          name: product.name,
          price: 100,
          category: 'Test',
          countInStock: 10
        })
      );
      expect(item.description).toBeUndefined();
      expect(item.reviews).toBeUndefined();
    });

    it('drops rows whose product was deleted and removes them from the database', async () => {
      const [keep, gone] = await createProducts(2);
      await Wishlist.create([
        { user: user._id, product: keep._id },
        { user: user._id, product: gone._id }
      ]);
      await Product.deleteOne({ _id: gone._id });

      const res = await api('get', '/api/wishlist', token);
      expect(res.body.wishlist.map((p) => p._id)).toEqual([String(keep._id)]);
      expect(res.body.count).toBe(1);
      expect(await Wishlist.countDocuments({ user: user._id })).toBe(1);
    });

    it('still returns the list when stale-row cleanup fails', async () => {
      const [keep, gone] = await createProducts(2);
      await Wishlist.create([
        { user: user._id, product: keep._id },
        { user: user._id, product: gone._id }
      ]);
      await Product.deleteOne({ _id: gone._id });
      const cleanup = jest.spyOn(Wishlist, 'deleteMany').mockRejectedValueOnce(new Error('boom'));
      const logged = jest.spyOn(console, 'error').mockImplementation(() => {});

      const res = await api('get', '/api/wishlist', token);

      expect(res.status).toBe(200);
      expect(res.body.wishlist.map((p) => p._id)).toEqual([String(keep._id)]);
      expect(logged).toHaveBeenCalledWith(expect.stringContaining('stale-row cleanup failed'));
      cleanup.mockRestore();
      logged.mockRestore();
    });

    it('persists across sessions (a new token for the same user sees the same list)', async () => {
      const product = await createProduct();
      await api('post', `/api/wishlist/${product._id}`, token);

      const res = await api('get', '/api/wishlist', generateToken(user._id));
      expect(res.body.count).toBe(1);
    });
  });

  describe('DELETE /api/wishlist/:productId', () => {
    it('removes a saved product', async () => {
      const product = await createProduct();
      await api('post', `/api/wishlist/${product._id}`, token);

      const res = await api('delete', `/api/wishlist/${product._id}`, token);
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ success: true, saved: false, count: 0 });

      const list = await api('get', '/api/wishlist', token);
      expect(list.body.wishlist).toEqual([]);
    });

    it('is idempotent when the product is not saved', async () => {
      const product = await createProduct();
      const res = await api('delete', `/api/wishlist/${product._id}`, token);
      expect(res.status).toBe(200);
      expect(res.body.count).toBe(0);
    });

    it('can remove a stale row whose product no longer exists', async () => {
      const product = await createProduct();
      await Wishlist.create({ user: user._id, product: product._id });
      await Product.deleteOne({ _id: product._id });

      const res = await api('delete', `/api/wishlist/${product._id}`, token);
      expect(res.status).toBe(200);
      expect(await Wishlist.countDocuments()).toBe(0);
    });

    it('returns 400 for a malformed product id', async () => {
      const res = await api('delete', '/api/wishlist/not-an-id', token);
      expect(res.status).toBe(400);
    });
  });

  describe('user isolation', () => {
    it("never exposes or alters another user's wishlist", async () => {
      const other = await createUser();
      const product = await createProduct();
      await api('post', `/api/wishlist/${product._id}`, token);

      const otherList = await api('get', '/api/wishlist', other.token);
      expect(otherList.body.wishlist).toEqual([]);

      await api('delete', `/api/wishlist/${product._id}`, other.token);
      expect(await Wishlist.countDocuments({ user: user._id })).toBe(1);

      await api('post', `/api/wishlist/${product._id}`, other.token);
      expect(await Wishlist.countDocuments({ user: user._id })).toBe(1);
      expect(await Wishlist.countDocuments({ user: other.user._id })).toBe(1);
    });
  });

  describe('schema', () => {
    it('has the unique (user, product) and product indexes', async () => {
      const indexes = await Wishlist.collection.indexes();
      const pair = indexes.find((i) => i.key.user === 1 && i.key.product === 1);
      expect(pair).toBeDefined();
      expect(pair.unique).toBe(true);
      expect(
        indexes.some((i) => Object.keys(i.key).length === 1 && i.key.product === 1)
      ).toBe(true);
    });

    it('rejects a duplicate (user, product) pair at the database level', async () => {
      const product = await createProduct();
      await Wishlist.create({ user: user._id, product: product._id });
      await expect(
        Wishlist.create({ user: user._id, product: product._id })
      ).rejects.toMatchObject({ code: 11000 });
    });
  });
});
