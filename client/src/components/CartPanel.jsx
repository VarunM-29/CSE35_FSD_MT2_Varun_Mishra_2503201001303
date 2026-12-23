import { formatPrice } from "../utils.js";

export default function CartPanel({
  cart,
  busy,
  orderCount,
  onQuantityChange,
  onRemove,
  onClear,
  onCheckout,
  onOpenOrders,
}) {
  const threshold = Number(cart.freeShippingThreshold) || 5000;
  const subtotal = Number(cart.subtotal) || 0;
  const shipping = Number(cart.shipping) || 0;
  const total = Number(cart.total ?? subtotal + shipping);
  const remaining = Math.max(0, Number(cart.remainingForFreeShipping ?? threshold - subtotal));
  const progress = Math.min(100, Math.round((subtotal / threshold) * 100));
  const hasFreeShipping = subtotal >= threshold && cart.items?.length > 0;

  return (
    <aside className="cart-panel" id="cart">
      <div className="cart-heading">
        <div>
          <span className="eyebrow">YOUR SELECTION</span>
          <h2>
            Your bag <span className="cart-count">{cart.itemCount || 0}</span>
          </h2>
        </div>
        {cart.items?.length > 0 && (
          <button className="text-button" type="button" onClick={onClear} disabled={busy}>
            Clear
          </button>
        )}
      </div>

      {!cart.items?.length ? (
        <div className="empty-cart">
          <span className="empty-bag-icon" aria-hidden="true">⌑</span>
          <h3>Your bag is taking a little break</h3>
          <p>Find something you love and it’ll show up here.</p>
          {orderCount > 0 && (
            <button className="text-button empty-orders-link" type="button" onClick={onOpenOrders}>
              View past orders ({orderCount})
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="shipping-progress" aria-live="polite">
            <p className={hasFreeShipping ? "shipping-progress-text shipping-progress-text--done" : "shipping-progress-text"}>
              {hasFreeShipping
                ? "You’ve unlocked free shipping."
                : `Add ${formatPrice(remaining)} more for free shipping`}
            </p>
            <div className="shipping-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
              <div className="shipping-bar-fill" style={{ width: `${progress}%` }} />
            </div>
          </div>

          <ul className="cart-items">
            {cart.items.map((item) => (
              <li className="cart-item" key={item.id}>
                <img
                  src={item.thumbnail}
                  alt={item.title}
                  onError={(event) => {
                    event.currentTarget.style.visibility = "hidden";
                  }}
                />
                <div className="cart-item-details">
                  <h3>{item.title}</h3>
                  <span>{formatPrice(item.price)}</span>
                  <div className="quantity-control" aria-label={`Quantity for ${item.title}`}>
                    <button
                      type="button"
                      aria-label={`Decrease ${item.title} quantity`}
                      disabled={busy || item.quantity <= 1}
                      onClick={() => onQuantityChange(item.id, item.quantity - 1)}
                    >
                      −
                    </button>
                    <span>{item.quantity}</span>
                    <button
                      type="button"
                      aria-label={`Increase ${item.title} quantity`}
                      disabled={busy || item.quantity >= item.stock}
                      onClick={() => onQuantityChange(item.id, item.quantity + 1)}
                    >
                      +
                    </button>
                  </div>
                  {item.quantity >= item.stock && (
                    <span className="stock-limit-note">Max stock reached</span>
                  )}
                </div>
                <div className="cart-item-end">
                  <strong>{formatPrice(item.price * item.quantity)}</strong>
                  <button
                    className="remove-button"
                    type="button"
                    disabled={busy}
                    onClick={() => onRemove(item.id)}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className="cart-totals">
            <div>
              <span>Subtotal</span>
              <strong>{formatPrice(subtotal)}</strong>
            </div>
            <div>
              <span>Shipping</span>
              <strong className={shipping === 0 ? "shipping-free" : ""}>
                {shipping === 0 ? "Free" : formatPrice(shipping)}
              </strong>
            </div>
            <div className="total-row">
              <span>Total</span>
              <strong>{formatPrice(total)}</strong>
            </div>
            <button
              className="checkout-button"
              type="button"
              disabled={busy}
              onClick={onCheckout}
            >
              Checkout <span aria-hidden="true">↗</span>
            </button>
            <p className="checkout-note">Demo checkout — no real payment will be taken.</p>
            {orderCount > 0 && (
              <button className="text-button cart-orders-link" type="button" onClick={onOpenOrders}>
                View past orders ({orderCount})
              </button>
            )}
          </div>
        </>
      )}
    </aside>
  );
}
