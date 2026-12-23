# Goodgoods shopping cart

A responsive React storefront backed by an Express API. Product data is fetched by Express from DummyJSON (with a 5-minute in-memory cache and request timeouts); the browser sends its product, cart, and order requests only to the Express server (through Vite's development proxy while developing).

## Features

- Browse, search (debounced or instant on `Enter`), filter by category or **New & noteworthy**, and sort products (featured, top rated, biggest savings, price low/high).
- Product quick-view modal with image gallery, pricing/discounts, stock availability, shipping/warranty/return details, customer reviews, and multi-quantity add-to-bag.
- All product listings, cart totals, shipping fees, and demo orders are displayed in **Indian Rupees (INR / ₹)**, converted server-side from DummyJSON's USD prices (configurable with `USD_TO_INR_RATE`, default `84`).
- Editable shopping bag with stock limit enforcement, free-shipping progress bar (**free shipping on orders over ₹5,000**, otherwise `₹99`), clear/remove controls, and toast notifications.
- Working demo checkout modal with form validation, order confirmation receipt, and order history modal.
- JSON file persistence (`server/data/store.json`) so the cart and demo orders survive server restarts.
- Production serving: after running `npm run build`, Express serves `client/dist` alongside the API on the same port.

## Requirements

- Node.js 18 or newer
- npm

## Run it locally

1. Install the server dependencies:

   ```powershell
   cd server
   npm install
   ```

2. Install the frontend dependencies:

   ```powershell
   cd client
   npm install
   ```

3. Start the Express API in the first terminal:

   ```powershell
   cd server
   npm run dev
   ```

   It listens at `http://localhost:3001`.

4. Start React/Vite in the second terminal:

   ```powershell
   cd client
   npm run dev
   ```

5. Open the local URL printed by Vite (usually `http://localhost:5173`).

The root scripts can also be used from the project folder: `npm run dev:server`, `npm run dev:client`, `npm run build`, and `npm start` (production API + built frontend).

## API

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/health` | Return API status, cart item count, and order count |
| GET | `/products` | Return all products from DummyJSON |
| GET | `/products/:id` | Return one product |
| GET | `/products/search?q=phone` | Search products |
| GET | `/cart` | Return cart items, counts, subtotal, shipping, and total |
| POST | `/cart` | Add `{ "productId": 1, "quantity": 1 }` |
| PUT | `/cart/:id` | Set quantity with `{ "quantity": 2 }` |
| DELETE | `/cart/:id` | Remove one product |
| DELETE | `/cart` | Empty the cart |
| GET | `/cart/summary` | Return item counts, subtotal, shipping, total, and free-shipping progress |
| POST | `/cart/checkout` | Place a demo order with `{ "name", "email", "address", "city", "postalCode", "note?" }` |
| GET | `/orders` | Return saved demo orders (most recent first) |

Cart items and demo orders are persisted to `server/data/store.json` (override with the `STORE_FILE` environment variable).

## Production frontend

Build the static frontend with `npm run build` from the project root. You can then run `npm start` to serve both the API and the built frontend from `http://localhost:3001`. When hosting the static client separately from Express, set `VITE_API_URL` at build time to the API's origin (for example `https://api.example.com`) and configure `CLIENT_ORIGIN` on the server (comma-separated origins supported). In development, Vite proxies `/products`, `/cart`, `/orders`, and `/health` to `http://localhost:3001`.

## How it is organized

- `server/index.js` defines the Express endpoints, DummyJSON proxy/caching, shipping math, demo checkout, and JSON persistence.
- `client/src/api.js` is the frontend's only API client.
- `client/src/utils.js` provides price, date, and original-price formatting helpers.
- `client/src/App.jsx` coordinates search, filtering, sorting, navigation, cart actions, and modals.
- `client/src/components/ProductCard.jsx` and `CartPanel.jsx` render product cards and the editable bag with free-shipping progress.
- `client/src/components/ProductDetailModal.jsx`, `CheckoutModal.jsx`, and `OrdersModal.jsx` provide product details, demo checkout, and order history.
- `client/src/styles.css` contains the responsive storefront styles.
