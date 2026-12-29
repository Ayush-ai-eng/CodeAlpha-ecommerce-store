const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const Database = require('better-sqlite3');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const db = new Database(path.join(__dirname, 'data', 'store.db'));

// Create database tables.
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    price REAL NOT NULL,
    image TEXT NOT NULL,
    category TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    total REAL NOT NULL,
    status TEXT DEFAULT 'Placed',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    price REAL NOT NULL,
    FOREIGN KEY(order_id) REFERENCES orders(id),
    FOREIGN KEY(product_id) REFERENCES products(id)
  );
`);

const count = db.prepare('SELECT COUNT(*) AS total FROM products').get().total;
if (count === 0) {
  const add = db.prepare('INSERT INTO products (name, description, price, image, category) VALUES (?, ?, ?, ?, ?)');
  const products = [
    ['Classic White Sneakers', 'Comfortable everyday sneakers with a clean, timeless design.', 1499, 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=700', 'Footwear'],
    ['Minimalist Wrist Watch', 'A stylish everyday watch with a simple dial and durable strap.', 2199, 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=700', 'Accessories'],
    ['Wireless Headphones', 'Enjoy clear sound and comfortable listening throughout the day.', 2999, 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=700', 'Electronics'],
    ['Everyday Backpack', 'A practical backpack with plenty of room for your daily essentials.', 1299, 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=700', 'Accessories'],
    ['Classic Sunglasses', 'Lightweight sunglasses for a relaxed and confident look.', 899, 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=700', 'Accessories'],
    ['Smart Desk Lamp', 'A modern desk lamp for your study table or workspace.', 1699, 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=700', 'Home']
  ];
  const insertMany = db.transaction(rows => rows.forEach(p => add.run(...p)));
  insertMany(products);
}

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(session({
  secret: process.env.SESSION_SECRET || 'change-this-secret-before-deployment',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 24 }
}));
app.use(express.static(path.join(__dirname, 'public')));

const safeUser = user => user ? ({ id: user.id, name: user.name, email: user.email }) : null;
const requireLogin = (req, res, next) => req.session.userId ? next() : res.status(401).json({ error: 'Please log in to continue.' });

app.get('/api/products', (req, res) => {
  res.json(db.prepare('SELECT id, name, description, price, image, category FROM products ORDER BY id').all());
});
app.get('/api/products/:id', (req, res) => {
  const product = db.prepare('SELECT id, name, description, price, image, category FROM products WHERE id = ?').get(Number(req.params.id));
  if (!product) return res.status(404).json({ error: 'Product not found.' });
  res.json(product);
});
app.get('/api/me', (req, res) => {
  const user = req.session.userId ? db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(req.session.userId) : null;
  res.json({ user: safeUser(user) });
});
app.post('/api/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name?.trim() || !email?.trim() || !password) return res.status(400).json({ error: 'Please complete all fields.' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  try {
    const hash = await bcrypt.hash(password, 10);
    const result = db.prepare('INSERT INTO users (name, email, password) VALUES (?, ?, ?)').run(name.trim(), email.trim().toLowerCase(), hash);
    req.session.userId = result.lastInsertRowid;
    res.status(201).json({ user: { id: result.lastInsertRowid, name: name.trim(), email: email.trim().toLowerCase() } });
  } catch (error) {
    if (String(error.code).includes('SQLITE_CONSTRAINT')) return res.status(409).json({ error: 'An account with this email already exists.' });
    res.status(500).json({ error: 'Could not create account.' });
  }
});
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email || '').trim().toLowerCase());
  if (!user || !await bcrypt.compare(password || '', user.password)) return res.status(401).json({ error: 'Invalid email or password.' });
  req.session.userId = user.id;
  res.json({ user: safeUser(user) });
});
app.post('/api/logout', (req, res) => req.session.destroy(() => res.json({ message: 'Logged out.' })));
app.post('/api/orders', requireLogin, (req, res) => {
  const items = req.body.items;
  if (!Array.isArray(items) || items.length === 0) return res.status(400).json({ error: 'Your cart is empty.' });
  try {
    const createOrder = db.transaction(() => {
      let total = 0;
      const verified = items.map(item => {
        const product = db.prepare('SELECT id, price FROM products WHERE id = ?').get(Number(item.id));
        const quantity = Number(item.quantity);
        if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) throw new Error('Invalid cart item.');
        total += product.price * quantity;
        return { id: product.id, price: product.price, quantity };
      });
      const order = db.prepare('INSERT INTO orders (user_id, total) VALUES (?, ?)').run(req.session.userId, total);
      const addItem = db.prepare('INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)');
      verified.forEach(item => addItem.run(order.lastInsertRowid, item.id, item.quantity, item.price));
      return { orderId: order.lastInsertRowid, total };
    });
    res.status(201).json(createOrder());
  } catch (error) {
    res.status(400).json({ error: error.message || 'Could not place order.' });
  }
});
app.get('/api/orders', requireLogin, (req, res) => {
  const orders = db.prepare(`SELECT o.id, o.total, o.status, o.created_at,
    json_group_array(json_object('name', p.name, 'quantity', oi.quantity, 'price', oi.price)) AS items
    FROM orders o JOIN order_items oi ON oi.order_id = o.id JOIN products p ON p.id = oi.product_id
    WHERE o.user_id = ? GROUP BY o.id ORDER BY o.id DESC`).all(req.session.userId);
  res.json(orders.map(order => ({ ...order, items: JSON.parse(order.items) })));
});

app.listen(PORT, () => console.log(`Store running at http://localhost:${PORT}`));
