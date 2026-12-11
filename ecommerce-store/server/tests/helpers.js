const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Product = require('../models/Product');
const generateToken = require('../config/generateToken');

let counter = 0;
const next = () => {
  counter += 1;
  return counter;
};

const createUser = async (overrides = {}) => {
  const n = next();
  const user = await User.create({
    name: `Test User ${n}`,
    email: `user${n}@test.com`,
    password: 'password123',
    ...overrides
  });
  return { user, token: generateToken(user._id) };
};

const createProduct = (overrides = {}) => {
  const n = next();
  return Product.create({
    name: `Test Product ${n}`,
    description: 'A product used in tests',
    price: 100,
    category: 'Test',
    countInStock: 10,
    ...overrides
  });
};

const createProducts = (n) => Promise.all(Array.from({ length: n }, () => createProduct()));

const authHeader = (token) => ({ Authorization: `Bearer ${token}` });

const expiredToken = (userId) =>
  jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: -10 });

module.exports = { createUser, createProduct, createProducts, authHeader, expiredToken };
