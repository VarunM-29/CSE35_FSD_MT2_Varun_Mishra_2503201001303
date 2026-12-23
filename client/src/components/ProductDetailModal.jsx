import { useEffect, useState } from "react";
import { api } from "../api.js";
import { formatDate, formatPrice, getOriginalPrice } from "../utils.js";

export default function ProductDetailModal({
  product,
  inBagQuantity,
  busy,
  onAdd,
  onClose,
}) {
  const [detail, setDetail] = useState(product);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [activeImage, setActiveImage] = useState(product?.images?.[0] || product?.thumbnail || "");
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    setDetail(product);
    setActiveImage(product?.images?.[0] || product?.thumbnail || "");
    setQuantity(1);

    let cancelled = false;
    setLoadingDetail(true);
    api
      .getProduct(product.id)
      .then((fresh) => {
        if (cancelled) return;
        setDetail(fresh);
        setActiveImage(fresh.images?.[0] || fresh.thumbnail || "");
      })
      .catch(() => {
        // Keep displaying the summary product data we already have.
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });

    return () => {
      cancelled = true;
    };
  }, [product]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  if (!detail) return null;

  const images =
    Array.isArray(detail.images) && detail.images.length > 0
      ? detail.images
      : detail.thumbnail
        ? [detail.thumbnail]
        : [];
  const stock = Number(detail.stock) || 0;
  const remainingStock = Math.max(0, stock - inBagQuantity);
  const discount = Math.round(detail.discountPercentage || 0);
  const originalPrice = getOriginalPrice(detail.price, detail.discountPercentage);
  const reviews = Array.isArray(detail.reviews) ? detail.reviews : [];

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal-card product-modal">
        <button className="modal-close" type="button" onClick={onClose} aria-label="Close product details">
          ×
        </button>

        <div className="product-modal-layout">
          <div className="product-modal-media">
            <div className="product-modal-image-frame">
              {discount > 0 && <span className="discount-badge">-{discount}%</span>}
              {activeImage && (
                <img src={activeImage} alt={detail.title} className="product-modal-image" />
              )}
            </div>
            {images.length > 1 && (
              <div className="product-modal-thumbs">
                {images.slice(0, 5).map((imgUrl, index) => (
                  <button
                    key={imgUrl}
                    type="button"
                    className={activeImage === imgUrl ? "thumb-button active" : "thumb-button"}
                    onClick={() => setActiveImage(imgUrl)}
                    aria-label={`View image ${index + 1} of ${detail.title}`}
                  >
                    <img src={imgUrl} alt="" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="product-modal-body">
            <div className="product-modal-meta">
              <span className="eyebrow">{detail.category}</span>
              {detail.brand && <span className="meta-dot">· {detail.brand}</span>}
            </div>
            <h2 id="product-modal-title">{detail.title}</h2>

            <div className="product-modal-price-row">
              <strong className="modal-price">{formatPrice(detail.price)}</strong>
              {discount > 0 && originalPrice && (
                <span className="modal-original-price">{formatPrice(originalPrice)}</span>
              )}
              <span className="modal-rating">
                <span aria-hidden="true">★</span> {Number(detail.rating || 0).toFixed(1)}
                {reviews.length > 0 && ` (${reviews.length} reviews)`}
              </span>
            </div>

            <p className="product-modal-description">{detail.description}</p>

            <div className="product-modal-specs">
              <div>
                <span>Availability</span>
                <strong>
                  {stock <= 0
                    ? "Out of stock"
                    : remainingStock === 0
                      ? `All ${stock} in your bag`
                      : `${stock} in stock`}
                </strong>
              </div>
              {detail.shippingInformation && (
                <div>
                  <span>Shipping</span>
                  <strong>{detail.shippingInformation}</strong>
                </div>
              )}
              {detail.warrantyInformation && (
                <div>
                  <span>Warranty</span>
                  <strong>{detail.warrantyInformation}</strong>
                </div>
              )}
              {detail.returnPolicy && (
                <div>
                  <span>Returns</span>
                  <strong>{detail.returnPolicy}</strong>
                </div>
              )}
            </div>

            <div className="product-modal-actions">
              <div className="quantity-control modal-qty" aria-label="Quantity to add">
                <button
                  type="button"
                  disabled={remainingStock === 0 || quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                >
                  −
                </button>
                <span>{remainingStock === 0 ? 0 : quantity}</span>
                <button
                  type="button"
                  disabled={remainingStock === 0 || quantity >= remainingStock}
                  onClick={() => setQuantity((q) => Math.min(remainingStock, q + 1))}
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>
              <button
                className="modal-primary-button"
                type="button"
                disabled={busy || remainingStock === 0}
                onClick={() => onAdd(detail, quantity)}
              >
                {stock <= 0
                  ? "Out of stock"
                  : remainingStock === 0
                    ? "Stock limit in bag"
                    : `Add to bag · ${formatPrice(detail.price * quantity)}`}
              </button>
            </div>
            {inBagQuantity > 0 && (
              <p className="in-bag-note">
                Currently {inBagQuantity} {inBagQuantity === 1 ? "item" : "items"} in your bag.
              </p>
            )}

            {loadingDetail && <p className="detail-loading">Loading extra details...</p>}

            {reviews.length > 0 && (
              <div className="product-reviews">
                <h3>Customer notes</h3>
                <ul>
                  {reviews.slice(0, 3).map((review, index) => (
                    <li key={`${review.reviewerEmail || review.reviewerName}-${index}`}>
                      <div className="review-header">
                        <strong>{review.reviewerName}</strong>
                        <span>
                          <span aria-hidden="true">★</span> {review.rating}
                          {review.date && ` · ${formatDate(review.date)}`}
                        </span>
                      </div>
                      <p>{review.comment}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
