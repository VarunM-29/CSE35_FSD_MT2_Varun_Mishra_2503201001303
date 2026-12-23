import { useEffect, useState } from "react";
import { formatDate, formatPrice } from "../utils.js";

const INITIAL_FORM = {
  name: "",
  email: "",
  address: "",
  city: "",
  postalCode: "",
  note: "",
};

export default function CheckoutModal({ cart, busy, onSubmit, onClose }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState("");
  const [order, setOrder] = useState(null);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    if (formError) setFormError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!form.name.trim()) {
      setFormError("Please enter your full name.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setFormError("Please enter a valid email address.");
      return;
    }
    if (!form.address.trim() || !form.city.trim() || !form.postalCode.trim()) {
      setFormError("Please complete your shipping address, city, and postal code.");
      return;
    }

    try {
      const placedOrder = await onSubmit(form);
      if (placedOrder) {
        setOrder(placedOrder);
      }
    } catch (error) {
      setFormError(error.message);
    }
  }

  const subtotal = Number(cart.subtotal) || 0;
  const shipping = Number(cart.shipping) || 0;
  const total = Number(cart.total ?? subtotal + shipping);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div className="modal-card checkout-modal">
        <button
          className="modal-close"
          type="button"
          onClick={onClose}
          aria-label="Close checkout"
          disabled={busy}
        >
          ×
        </button>

        {order ? (
          <div className="order-confirmation">
            <span className="eyebrow">ORDER CONFIRMED · DEMO</span>
            <h2 id="checkout-modal-title">
              Thank you, <em>{order.customer.name.split(" ")[0]}.</em>
            </h2>
            <p className="confirmation-subtitle">
              Your demo order <strong>{order.id}</strong> has been saved on{" "}
              {formatDate(order.createdAt)}. No payment was processed.
            </p>

            <div className="confirmation-box">
              <div className="confirmation-address">
                <span className="eyebrow">SHIPPING TO</span>
                <p>
                  {order.customer.name}
                  <br />
                  {order.customer.address}
                  <br />
                  {order.customer.city}, {order.customer.postalCode}
                  <br />
                  {order.customer.email}
                </p>
              </div>
              <ul className="confirmation-items">
                {order.items.map((item) => (
                  <li key={item.id}>
                    <span>
                      {item.title} × {item.quantity}
                    </span>
                    <strong>{formatPrice(item.lineTotal)}</strong>
                  </li>
                ))}
              </ul>
              <div className="confirmation-totals">
                <div>
                  <span>Subtotal</span>
                  <span>{formatPrice(order.subtotal)}</span>
                </div>
                <div>
                  <span>Shipping</span>
                  <span>{order.shipping === 0 ? "Free" : formatPrice(order.shipping)}</span>
                </div>
                <div className="confirmation-grand-total">
                  <span>Total</span>
                  <strong>{formatPrice(order.total)}</strong>
                </div>
              </div>
            </div>

            <button className="modal-primary-button" type="button" onClick={onClose}>
              Continue shopping
            </button>
          </div>
        ) : (
          <div className="checkout-layout">
            <form className="checkout-form" onSubmit={handleSubmit} noValidate>
              <span className="eyebrow">DEMO CHECKOUT</span>
              <h2 id="checkout-modal-title">
                Shipping <em>details.</em>
              </h2>
              <p className="checkout-subtitle">
                Enter sample details to place a demo order. No payment is taken.
              </p>

              {formError && (
                <div className="error-banner" role="alert">
                  {formError}
                </div>
              )}

              <div className="form-field">
                <label htmlFor="checkout-name">Full name</label>
                <input
                  id="checkout-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Alex Rivera"
                  value={form.name}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="checkout-email">Email</label>
                <input
                  id="checkout-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="alex@example.com"
                  value={form.email}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="checkout-address">Street address</label>
                <input
                  id="checkout-address"
                  name="address"
                  type="text"
                  autoComplete="street-address"
                  placeholder="123 Market Street, Apt 4B"
                  value={form.address}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-field">
                  <label htmlFor="checkout-city">City</label>
                  <input
                    id="checkout-city"
                    name="city"
                    type="text"
                    autoComplete="address-level2"
                    placeholder="Portland"
                    value={form.city}
                    onChange={handleChange}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="checkout-postal">Postal code</label>
                  <input
                    id="checkout-postal"
                    name="postalCode"
                    type="text"
                    autoComplete="postal-code"
                    placeholder="97205"
                    value={form.postalCode}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="checkout-note">Order note (optional)</label>
                <input
                  id="checkout-note"
                  name="note"
                  type="text"
                  maxLength={300}
                  placeholder="Leave at front porch"
                  value={form.note}
                  onChange={handleChange}
                />
              </div>

              <button className="modal-primary-button" type="submit" disabled={busy}>
                {busy ? "Placing demo order..." : `Place demo order · ${formatPrice(total)}`}
              </button>
            </form>

            <div className="checkout-summary">
              <span className="eyebrow">ORDER SUMMARY</span>
              <ul className="checkout-summary-items">
                {(cart.items || []).map((item) => (
                  <li key={item.id}>
                    <img src={item.thumbnail} alt="" />
                    <div>
                      <strong>{item.title}</strong>
                      <span>Qty {item.quantity}</span>
                    </div>
                    <span>{formatPrice(item.price * item.quantity)}</span>
                  </li>
                ))}
              </ul>
              <div className="checkout-summary-totals">
                <div>
                  <span>Subtotal</span>
                  <span>{formatPrice(subtotal)}</span>
                </div>
                <div>
                  <span>Shipping</span>
                  <span>{shipping === 0 ? "Free" : formatPrice(shipping)}</span>
                </div>
                <div className="summary-total-row">
                  <span>Total</span>
                  <strong>{formatPrice(total)}</strong>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
