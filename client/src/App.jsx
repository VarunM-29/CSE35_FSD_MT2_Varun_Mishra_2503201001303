import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "./api.js";
import CartPanel from "./components/CartPanel.jsx";
import CheckoutModal from "./components/CheckoutModal.jsx";
import OrdersModal from "./components/OrdersModal.jsx";
import ProductCard from "./components/ProductCard.jsx";
import ProductDetailModal from "./components/ProductDetailModal.jsx";
import { formatPrice } from "./utils.js";

const EMPTY_CART = {
  currency: "INR",
  items: [],
  itemCount: 0,
  distinctItemCount: 0,
  subtotal: 0,
  shipping: 0,
  total: 0,
  freeShippingThreshold: 5000,
  remainingForFreeShipping: 5000,
};

const SORT_OPTIONS = [
  { value: "featured", label: "Featured" },
  { value: "rating-desc", label: "Top rated" },
  { value: "discount-desc", label: "Biggest savings" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
];

export default function App() {
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState(EMPTY_CART);
  const [orders, setOrders] = useState([]);
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All items");
  const [sortBy, setSortBy] = useState("featured");
  const [noteworthyOnly, setNoteworthyOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);

  const initialLoaded = useRef(false);
  const toastTimer = useRef(null);
  const searchRequestId = useRef(0);

  const showToast = useCallback((message) => {
    setToast(message);
    if (toastTimer.current) {
      window.clearTimeout(toastTimer.current);
    }
    toastTimer.current = window.setTimeout(() => {
      setToast("");
    }, 2800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  useEffect(() => {
    Promise.all([api.getProducts(), api.getCart(), api.getOrders().catch(() => ({ orders: [] }))])
      .then(([productData, cartData, orderData]) => {
        setProducts(productData.products || []);
        setCart(cartData || EMPTY_CART);
        setOrders(orderData?.orders || []);
        initialLoaded.current = true;
      })
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  const runSearch = useCallback((rawQuery) => {
    const requestId = ++searchRequestId.current;
    const trimmedQuery = rawQuery.trim();
    setSearching(true);
    const loadProducts = trimmedQuery ? api.searchProducts(trimmedQuery) : api.getProducts();
    loadProducts
      .then((data) => {
        if (requestId !== searchRequestId.current) return;
        setProducts(data.products || []);
        setError("");
      })
      .catch((requestError) => {
        if (requestId !== searchRequestId.current) return;
        setError(requestError.message);
      })
      .finally(() => {
        if (requestId === searchRequestId.current) setSearching(false);
      });
  }, []);

  useEffect(() => {
    if (!initialLoaded.current) return undefined;

    const timeout = window.setTimeout(() => {
      runSearch(query);
    }, 250);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [query, runSearch]);

  const categories = useMemo(
    () => ["All items", ...new Set(products.map((product) => product.category))],
    [products],
  );

  const visibleProducts = useMemo(() => {
    let filtered =
      activeCategory === "All items"
        ? products
        : products.filter((product) => product.category === activeCategory);

    if (noteworthyOnly) {
      filtered = filtered.filter(
        (product) => Number(product.rating || 0) >= 4.4 || Number(product.discountPercentage || 0) >= 12,
      );
    }

    const sorted = [...filtered];
    if (sortBy === "price-asc") {
      sorted.sort((a, b) => a.price - b.price);
    } else if (sortBy === "price-desc") {
      sorted.sort((a, b) => b.price - a.price);
    } else if (sortBy === "rating-desc") {
      sorted.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    } else if (sortBy === "discount-desc") {
      sorted.sort((a, b) => (b.discountPercentage || 0) - (a.discountPercentage || 0));
    }
    return sorted;
  }, [activeCategory, noteworthyOnly, products, sortBy]);

  const quantities = useMemo(
    () => new Map((cart.items || []).map((item) => [item.id, item.quantity])),
    [cart.items],
  );

  async function updateCart(action, successMessage) {
    setBusy(true);
    setError("");
    try {
      const nextCart = await action();
      setCart(nextCart);
      if (successMessage) showToast(successMessage);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  function addProduct(product, amount = 1) {
    const stock = Number(product.stock) || 0;
    const quantity = quantities.get(product.id) || 0;
    if (stock <= 0) {
      setError("This item is currently out of stock.");
      return;
    }
    if (quantity + amount > stock) {
      setError("That item has reached its available stock limit.");
      return;
    }
    updateCart(
      () => api.addToCart(product.id, amount),
      amount > 1
        ? `Added ${amount} × ${product.title} to your bag.`
        : `Added ${product.title} to your bag.`,
    );
  }

  async function handleCheckoutSubmit(customer) {
    setBusy(true);
    setError("");
    try {
      const result = await api.checkout(customer);
      setCart(result.cart || EMPTY_CART);
      setOrders((current) => [result.order, ...current]);
      showToast(`Order ${result.order.id} confirmed.`);
      return result.order;
    } finally {
      setBusy(false);
    }
  }

  function scrollToSection(id) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  }

  function handleShowAll(event) {
    event?.preventDefault();
    setNoteworthyOnly(false);
    setActiveCategory("All items");
    setSortBy("featured");
    setQuery("");
    scrollToSection("shop");
  }

  function handleShowNoteworthy(event) {
    event?.preventDefault();
    setNoteworthyOnly(true);
    setActiveCategory("All items");
    setSortBy("rating-desc");
    scrollToSection("shop");
  }

  function handleOpenPov(event) {
    event?.preventDefault();
    scrollToSection("point-of-view");
  }

  function handleSearchKeyDown(event) {
    if (event.key === "Enter") {
      event.preventDefault();
      if (initialLoaded.current) {
        runSearch(query);
      }
    }
  }

  const cartTotal = Number(cart.total ?? cart.subtotal ?? 0);

  return (
    <div className="app-shell">
      <div className="announcement">
        A little something good for your everyday <span aria-hidden="true">✳</span> Free shipping on orders over ₹5,000
      </div>

      <header className="site-header">
        <a className="wordmark" href="#" aria-label="Goodgoods home">
          goodgoods<span>®</span>
        </a>
        <nav className="desktop-nav" aria-label="Main navigation">
          <a href="#shop" onClick={handleShowAll}>
            Shop all
          </a>
          <a href="#shop" onClick={handleShowNoteworthy}>
            New &amp; noteworthy
          </a>
          <a href="#point-of-view" onClick={handleOpenPov}>
            Our point of view
          </a>
        </nav>
        <div className="header-actions">
          <button
            className="header-orders"
            type="button"
            onClick={() => setOrdersOpen(true)}
          >
            Orders{orders.length > 0 ? ` (${orders.length})` : ""}
          </button>
          <button className="header-cart" type="button" onClick={() => scrollToSection("cart")}>
            Bag <span>{cart.itemCount || 0}</span>
          </button>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow">A GOOD PLACE TO START</span>
            <h1>
              Good things.
              <br />
              <em>Thoughtfully found.</em>
            </h1>
            <p>
              Everyday essentials, little luxuries, and the things you didn’t know you needed — until now.
            </p>
            <a className="hero-link" href="#shop" onClick={handleShowAll}>
              Explore the collection <span aria-hidden="true">↓</span>
            </a>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="sun-shape" />
            <div className="hero-art-label">
              THE EVERYDAY EDIT
              <br />
              VOL. 01 — 2026
            </div>
            <div className="hero-art-product hero-art-product--one" />
            <div className="hero-art-product hero-art-product--two" />
            <div className="hero-art-product hero-art-product--three" />
            <span className="hero-art-star">✳</span>
          </div>
        </section>

        <section className="shop-section" id="shop">
          <div className="section-heading">
            <div>
              <span className="eyebrow">
                {noteworthyOnly ? "NEW & NOTEWORTHY" : "A FEW OF OUR FAVORITES"}
              </span>
              <h2>
                {noteworthyOnly ? (
                  <>
                    Well-loved &amp; <em>worth a look.</em>
                  </>
                ) : (
                  <>
                    Made for the <em>everyday.</em>
                  </>
                )}
              </h2>
            </div>
            <label className="search-box">
              <span className="search-icon" aria-hidden="true">⌕</span>
              <input
                type="search"
                placeholder="Search the good stuff"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActiveCategory("All items");
                }}
                onKeyDown={handleSearchKeyDown}
                aria-label="Search products"
              />
              {query ? (
                <button
                  type="button"
                  className="search-clear"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                >
                  ×
                </button>
              ) : (
                <kbd>↵</kbd>
              )}
            </label>
          </div>

          <div className="shop-layout">
            <div className="catalog">
              <div className="catalog-toolbar">
                <div className="category-list" aria-label="Filter by category">
                  {categories.map((category) => (
                    <button
                      type="button"
                      key={category}
                      className={activeCategory === category ? "category-chip active" : "category-chip"}
                      onClick={() => setActiveCategory(category)}
                    >
                      {category}
                    </button>
                  ))}
                </div>
                <div className="toolbar-controls">
                  {noteworthyOnly && (
                    <button
                      type="button"
                      className="filter-reset-chip"
                      onClick={() => setNoteworthyOnly(false)}
                    >
                      Noteworthy ×
                    </button>
                  )}
                  <label className="sort-control">
                    <span className="sr-only">Sort products</span>
                    <select
                      value={sortBy}
                      onChange={(event) => setSortBy(event.target.value)}
                      aria-label="Sort products"
                    >
                      {SORT_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <span className="result-count">
                    {searching ? "Searching..." : `${visibleProducts.length} finds`}
                  </span>
                </div>
              </div>

              {error && (
                <div className="error-banner" role="alert">
                  <span>{error}</span>
                  <button
                    type="button"
                    className="banner-close"
                    onClick={() => setError("")}
                    aria-label="Dismiss error"
                  >
                    ×
                  </button>
                </div>
              )}

              {loading ? (
                <div className="loading-state">
                  Finding the good stuff<span>...</span>
                </div>
              ) : visibleProducts.length ? (
                <div className={`product-grid ${searching ? "product-grid--loading" : ""}`}>
                  {visibleProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      quantity={quantities.get(product.id) || 0}
                      busy={busy}
                      onAdd={addProduct}
                      onSelect={setSelectedProduct}
                    />
                  ))}
                </div>
              ) : (
                <div className="loading-state">
                  No finds just yet. Try another search or{" "}
                  <button type="button" className="text-button inline-reset" onClick={handleShowAll}>
                    view all items
                  </button>
                  .
                </div>
              )}
            </div>

            <CartPanel
              cart={cart}
              busy={busy}
              orderCount={orders.length}
              onQuantityChange={(id, quantity) =>
                updateCart(() => api.updateCartItem(id, quantity))
              }
              onRemove={(id) => {
                const item = (cart.items || []).find((entry) => entry.id === id);
                updateCart(
                  () => api.removeCartItem(id),
                  item ? `Removed ${item.title} from your bag.` : "Item removed.",
                );
              }}
              onClear={() => updateCart(() => api.clearCart(), "Your bag has been cleared.")}
              onCheckout={() => setCheckoutOpen(true)}
              onOpenOrders={() => setOrdersOpen(true)}
            />
          </div>
        </section>

        <section className="pov-section" id="point-of-view">
          <div className="pov-inner">
            <div className="pov-heading">
              <span className="eyebrow">OUR POINT OF VIEW</span>
              <h2>
                Fewer things, <em>better kept.</em>
              </h2>
            </div>
            <div className="pov-grid">
              <article className="pov-card">
                <span className="pov-number">01</span>
                <h3>Thoughtful curation</h3>
                <p>
                  Practical staples and quiet surprises gathered in one place, so browsing feels calm instead of crowded.
                </p>
              </article>
              <article className="pov-card">
                <span className="pov-number">02</span>
                <h3>Honest pricing</h3>
                <p>
                  Clear discounts, live stock counts, and simple shipping math — free once your bag reaches ₹5,000.
                </p>
              </article>
              <article className="pov-card">
                <span className="pov-number">03</span>
                <h3>Built for everyday use</h3>
                <p>
                  Your bag and demo order history persist across refreshes and server restarts, ready whenever you return.
                </p>
              </article>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <a className="wordmark" href="#">
          goodgoods<span>®</span>
        </a>
        <span>Thoughtfully found. Happily kept.</span>
        <span>© 2026 Goodgoods demo</span>
      </footer>

      <button className="mobile-bag" type="button" onClick={() => scrollToSection("cart")}>
        View bag · {cart.itemCount || 0} <span>{formatPrice(cartTotal)}</span>
      </button>

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      {selectedProduct && (
        <ProductDetailModal
          product={selectedProduct}
          inBagQuantity={quantities.get(selectedProduct.id) || 0}
          busy={busy}
          onAdd={addProduct}
          onClose={() => setSelectedProduct(null)}
        />
      )}

      {checkoutOpen && (
        <CheckoutModal
          cart={cart}
          busy={busy}
          onSubmit={handleCheckoutSubmit}
          onClose={() => setCheckoutOpen(false)}
        />
      )}

      {ordersOpen && (
        <OrdersModal orders={orders} onClose={() => setOrdersOpen(false)} />
      )}
    </div>
  );
}
