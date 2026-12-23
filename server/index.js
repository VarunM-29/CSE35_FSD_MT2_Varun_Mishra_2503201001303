import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = Number(process.env.PORT) || 3001;
const productsUrl = "https://dummyjson.com/products";
const storeFile =
  process.env.STORE_FILE || path.join(__dirname, "data", "store.json");
const clientDistDir = path.resolve(__dirname, "..", "client", "dist");

const USD_TO_INR_RATE = Number(process.env.USD_TO_INR_RATE) || 84;
const FREE_SHIPPING_THRESHOLD = 5000;
const STANDARD_SHIPPING_FEE = 99;
const CACHE_TTL_MS = 5 * 60 * 1000;
const FETCH_TIMEOUT_MS = 8000;

const productCache = new Map();
const cart = new Map();
let orders = [];

function loadStore() {
  try {
    if (!existsSync(storeFile)) return;
    const raw = JSON.parse(readFileSync(storeFile, "utf8"));
    if (Array.isArray(raw?.cart)) {
      for (const item of raw.cart) {
        if (
          item &&
          Number.isInteger(item.id) &&
          item.id > 0 &&
          Number.isInteger(item.quantity) &&
          item.quantity > 0
        ) {
          cart.set(item.id, item);
        }
      }
    }
    if (Array.isArray(raw?.orders)) {
      orders = raw.orders;
    }
  } catch (error) {
    console.warn("Could not read persisted store, starting fresh:", error.message);
  }
}

function saveStore() {
  try {
    const dir = path.dirname(storeFile);
    mkdirSync(dir, { recursive: true });
    const tempFile = `${storeFile}.tmp`;
    const payload = JSON.stringify(
      { cart: Array.from(cart.values()), orders },
      null,
      2,
    );
    writeFileSync(tempFile, payload, "utf8");
    renameSync(tempFile, storeFile);
  } catch (error) {
    console.error("Could not persist store:", error.message);
  }
}

loadStore();

const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
  }),
);
app.use(express.json());

function roundMoney(value) {
  return Number(Number(value || 0).toFixed(2));
}

function toInr(usdAmount) {
  return Math.round(Number(usdAmount || 0) * USD_TO_INR_RATE);
}

function convertProductToInr(product) {
  if (!product || typeof product !== "object") return product;
  return {
    ...product,
    price: toInr(product.price),
    currency: "INR",
  };
}

function convertProductPayloadToInr(payload) {
  if (Array.isArray(payload?.products)) {
    return {
      ...payload,
      currency: "INR",
      products: payload.products.map(convertProductToInr),
    };
  }
  return convertProductToInr(payload);
}

function getCached(key) {
  const entry = productCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
    productCache.delete(key);
    return null;
  }
  return entry.data;
}

function setCached(key, data) {
  productCache.set(key, { data, timestamp: Date.now() });
}

async function fetchProductData(apiPath) {
  const cached = getCached(apiPath);
  if (cached) return cached;

  let response;
  try {
    response = await fetch(`${productsUrl}${apiPath}`, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch (cause) {
    const error = new Error(
      cause?.name === "TimeoutError"
        ? "Product service timed out. Please try again."
        : "Unable to reach the product service right now.",
    );
    error.status = 502;
    throw error;
  }

  if (!response.ok) {
    const error = new Error(
      response.status === 404
        ? "Product not found."
        : `Product service returned ${response.status}`,
    );
    error.status = response.status;
    throw error;
  }

  const data = await response.json();
  setCached(apiPath, data);
  return data;
}

function getCartItems() {
  return Array.from(cart.values());
}

function getCartSummary() {
  const items = getCartItems();
  const itemCount = items.reduce((count, item) => count + item.quantity, 0);
  const subtotal = roundMoney(
    items.reduce((total, item) => total + item.price * item.quantity, 0),
  );
  const shipping =
    itemCount === 0 || subtotal >= FREE_SHIPPING_THRESHOLD
      ? 0
      : STANDARD_SHIPPING_FEE;
  const total = roundMoney(subtotal + shipping);
  const remainingForFreeShipping =
    itemCount === 0 ? FREE_SHIPPING_THRESHOLD : roundMoney(Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal));

  return {
    currency: "INR",
    itemCount,
    distinctItemCount: items.length,
    subtotal,
    shipping,
    total,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    remainingForFreeShipping,
  };
}

function getCartResponse() {
  return { items: getCartItems(), ...getCartSummary() };
}

function sanitizeCartItem(product, quantity) {
  return {
    id: product.id,
    title: product.title,
    price: Number(product.price),
    thumbnail: product.thumbnail,
    category: product.category,
    stock: Number(product.stock) || 0,
    quantity,
  };
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    cartItemCount: getCartSummary().itemCount,
    orderCount: orders.length,
  });
});

app.get("/products/search", async (req, res, next) => {
  const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (!query) {
    return res.status(400).json({ error: "Search query q is required." });
  }

  try {
    const result = await fetchProductData(
      `/search?q=${encodeURIComponent(query)}&limit=0`,
    );
    return res.json(convertProductPayloadToInr(result));
  } catch (error) {
    return next(error);
  }
});

app.get("/products", async (_req, res, next) => {
  try {
    const result = await fetchProductData("?limit=0");
    return res.json(convertProductPayloadToInr(result));
  } catch (error) {
    return next(error);
  }
});

app.get("/products/:id", async (req, res, next) => {
  if (!/^\d+$/.test(req.params.id)) {
    return res.status(400).json({ error: "Product id must be a number." });
  }

  try {
    const product = await fetchProductData(`/${req.params.id}`);
    return res.json(convertProductPayloadToInr(product));
  } catch (error) {
    return next(error);
  }
});

app.get("/cart", (_req, res) => {
  res.json(getCartResponse());
});

app.get("/cart/summary", (_req, res) => {
  res.json(getCartSummary());
});

app.post("/cart", async (req, res, next) => {
  const productId = Number(req.body?.productId);
  const quantity = req.body?.quantity === undefined ? 1 : Number(req.body.quantity);
  if (!Number.isInteger(productId) || productId < 1) {
    return res.status(400).json({ error: "A valid productId is required." });
  }
  if (!Number.isInteger(quantity) || quantity < 1) {
    return res.status(400).json({ error: "Quantity must be a positive integer." });
  }

  try {
    const product = convertProductToInr(await fetchProductData(`/${productId}`));
    const stock = Number(product.stock) || 0;
    const currentQuantity = cart.get(productId)?.quantity || 0;
    if (stock <= 0) {
      return res.status(400).json({ error: "This item is currently out of stock." });
    }
    if (currentQuantity + quantity > stock) {
      return res
        .status(400)
        .json({ error: "Requested quantity exceeds available stock." });
    }

    cart.set(productId, sanitizeCartItem(product, currentQuantity + quantity));
    saveStore();
    return res.status(201).json(getCartResponse());
  } catch (error) {
    return next(error);
  }
});

app.put("/cart/:id", (req, res) => {
  const productId = Number(req.params.id);
  const quantity = Number(req.body?.quantity);
  const item = cart.get(productId);

  if (!Number.isInteger(productId) || productId < 1) {
    return res.status(400).json({ error: "A valid cart item id is required." });
  }
  if (!item) {
    return res.status(404).json({ error: "Cart item not found." });
  }
  if (!Number.isInteger(quantity) || quantity < 1) {
    return res.status(400).json({ error: "Quantity must be a positive integer." });
  }
  if (quantity > item.stock) {
    return res
      .status(400)
      .json({ error: "Requested quantity exceeds available stock." });
  }

  item.quantity = quantity;
  saveStore();
  return res.json(getCartResponse());
});

app.delete("/cart/:id", (req, res) => {
  const productId = Number(req.params.id);
  if (!Number.isInteger(productId) || productId < 1) {
    return res.status(400).json({ error: "A valid cart item id is required." });
  }
  if (!cart.delete(productId)) {
    return res.status(404).json({ error: "Cart item not found." });
  }
  saveStore();
  return res.json(getCartResponse());
});

app.delete("/cart", (_req, res) => {
  cart.clear();
  saveStore();
  res.json(getCartResponse());
});

app.post("/cart/checkout", (req, res) => {
  const items = getCartItems();
  if (!items.length) {
    return res.status(400).json({ error: "Your bag is empty." });
  }

  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
  const address = typeof req.body?.address === "string" ? req.body.address.trim() : "";
  const city = typeof req.body?.city === "string" ? req.body.city.trim() : "";
  const postalCode =
    typeof req.body?.postalCode === "string" ? req.body.postalCode.trim() : "";
  const note = typeof req.body?.note === "string" ? req.body.note.trim().slice(0, 300) : "";

  if (!name) {
    return res.status(400).json({ error: "Full name is required." });
  }
  if (!email || !isValidEmail(email)) {
    return res.status(400).json({ error: "A valid email address is required." });
  }
  if (!address || !city || !postalCode) {
    return res
      .status(400)
      .json({ error: "Complete shipping address, city, and postal code are required." });
  }

  const summary = getCartSummary();
  const orderId = `GG-${randomBytes(3).toString("hex").toUpperCase()}`;
  const order = {
    id: orderId,
    createdAt: new Date().toISOString(),
    status: "Confirmed (Demo)",
    currency: "INR",
    customer: { name, email, address, city, postalCode, note },
    items: items.map((item) => ({
      id: item.id,
      title: item.title,
      price: item.price,
      quantity: item.quantity,
      thumbnail: item.thumbnail,
      lineTotal: roundMoney(item.price * item.quantity),
    })),
    itemCount: summary.itemCount,
    subtotal: summary.subtotal,
    shipping: summary.shipping,
    total: summary.total,
  };

  orders.unshift(order);
  if (orders.length > 50) {
    orders = orders.slice(0, 50);
  }
  cart.clear();
  saveStore();

  return res.status(201).json({ order, cart: getCartResponse() });
});

app.get("/orders", (_req, res) => {
  res.json({ orders });
});

if (existsSync(path.join(clientDistDir, "index.html"))) {
  app.use(express.static(clientDistDir));
  app.get("*", (req, res, next) => {
    if (
      req.path.startsWith("/products") ||
      req.path.startsWith("/cart") ||
      req.path.startsWith("/orders") ||
      req.path.startsWith("/health")
    ) {
      return next();
    }
    return res.sendFile(path.join(clientDistDir, "index.html"));
  });
}

app.use((error, _req, res, _next) => {
  if (error?.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON request body." });
  }
  console.error(error);
  const status = Number.isInteger(error?.status) ? error.status : 502;
  return res.status(status).json({ error: error.message || "Request failed." });
});

app.listen(port, () => {
  console.log(`Shopping cart API listening on http://localhost:${port}`);
});
