# ShopEase — Simple E-commerce Store

A beginner-friendly full-stack e-commerce project built with HTML, CSS, JavaScript, Node.js, Express.js and SQLite.

## Features

- Product listing and individual product details
- Shopping cart with quantity updates and item removal
- User registration, login and logout
- Password hashing with bcryptjs
- Checkout and order processing
- SQLite database for users, products, orders and order items
- View previous orders after logging in
- Responsive layout for desktop and mobile

## Requirements

- Node.js 18 or later
- npm

## Run locally

1. Open this project folder in VS Code.
2. Open the terminal in the project folder.
3. Install dependencies:

   ```bash
   npm install
   ```

4. Start the server:

   ```bash
   npm start
   ```

5. Open **http://localhost:3000** in your browser.

The SQLite database is created automatically at `data/store.db`. Six sample products are inserted the first time the app starts.

## Project structure

```text
 ecommerce-store/
 ├── data/              # SQLite database is created here
 ├── public/
 │   ├── index.html     # Store page
 │   ├── styles.css     # Styling and responsive layout
 │   └── app.js         # Frontend interactions and API calls
 ├── .gitignore
 ├── package.json
 ├── README.md
 └── server.js          # Express server, API and database
```

## API routes

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/products` | Get all products |
| GET | `/api/products/:id` | Get one product |
| GET | `/api/me` | Get the logged-in user |
| POST | `/api/register` | Register a user |
| POST | `/api/login` | Log in |
| POST | `/api/logout` | Log out |
| POST | `/api/orders` | Place an order (login required) |
| GET | `/api/orders` | View your orders (login required) |

## Upload to GitHub

Create a new empty GitHub repository, then run these commands from this folder:

```bash
git init
git add .
git commit -m "Build simple e-commerce store"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```

Replace the remote URL with your own repository URL. Do not upload `node_modules`, database files or secrets.

## Before deploying publicly

Set a strong `SESSION_SECRET` environment variable, use HTTPS, configure secure session cookies, and replace the default in-memory session store with a persistent production session store. Add CSRF protection, rate limiting, input validation and payment-provider integration before accepting real payments. This student project records orders but does not charge customers.
