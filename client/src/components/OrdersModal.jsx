import { useEffect } from "react";
import { formatDate, formatPrice } from "../utils.js";

export default function OrdersModal({ orders, onClose }) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="orders-modal-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal-card orders-modal">
        <button className="modal-close" type="button" onClick={onClose} aria-label="Close orders">
          ×
        </button>

        <span className="eyebrow">ORDER HISTORY</span>
        <h2 id="orders-modal-title">
          Your <em>orders.</em>
        </h2>

        {!orders.length ? (
          <div className="empty-cart">
            <span className="empty-bag-icon" aria-hidden="true">⌑</span>
            <h3>No orders yet</h3>
            <p>Demo orders you place at checkout will appear here.</p>
          </div>
        ) : (
          <ul className="orders-list">
            {orders.map((order) => (
              <li className="order-entry" key={order.id}>
                <div className="order-entry-header">
                  <div>
                    <strong>{order.id}</strong>
                    <span>{formatDate(order.createdAt)}</span>
                  </div>
                  <span className="order-status">{order.status}</span>
                </div>
                <ul className="order-entry-items">
                  {order.items.map((item) => (
                    <li key={item.id}>
                      <span>
                        {item.title} × {item.quantity}
                      </span>
                      <span>{formatPrice(item.lineTotal)}</span>
                    </li>
                  ))}
                </ul>
                <div className="order-entry-footer">
                  <span>
                    {order.customer?.city ? `To ${order.customer.city}` : ""}
                  </span>
                  <strong>Total: {formatPrice(order.total)}</strong>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
