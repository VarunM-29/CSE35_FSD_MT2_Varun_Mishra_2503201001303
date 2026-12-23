import { formatPrice, getOriginalPrice } from "../utils.js";

export default function ProductCard({ product, quantity, busy, onAdd, onSelect }) {
  const discount = Math.round(product.discountPercentage || 0);
  const stock = Number(product.stock) || 0;
  const isOutOfStock = stock <= 0;
  const atStockLimit = !isOutOfStock && quantity >= stock;
  const originalPrice = getOriginalPrice(product.price, product.discountPercentage);

  const buttonLabel = isOutOfStock
    ? "Out of stock"
    : atStockLimit
      ? `Max in bag · ${quantity}`
      : quantity
        ? `In bag · ${quantity}  +`
        : "Add to bag  +";

  return (
    <article className={`product-card ${isOutOfStock ? "product-card--oos" : ""}`}>
      <div className="product-image-wrap">
        {discount > 0 && <span className="discount-badge">-{discount}%</span>}
        {isOutOfStock && <span className="stock-badge">Sold out</span>}
        <button
          className="product-image-button"
          type="button"
          onClick={() => onSelect(product)}
          aria-label={`View details for ${product.title}`}
        >
          <img
            className="product-image"
            src={product.thumbnail}
            alt={product.title}
            loading="lazy"
            onError={(event) => {
              event.currentTarget.style.visibility = "hidden";
            }}
          />
        </button>
        <button
          className={`quick-add ${quantity ? "quick-add--added" : ""} ${isOutOfStock || atStockLimit ? "quick-add--disabled" : ""}`}
          type="button"
          disabled={busy || isOutOfStock || atStockLimit}
          onClick={() => onAdd(product, 1)}
          aria-label={
            isOutOfStock
              ? `${product.title} is out of stock`
              : atStockLimit
                ? `${product.title} reached stock limit`
                : quantity
                  ? `Add another ${product.title}`
                  : `Add ${product.title} to cart`
          }
        >
          {buttonLabel}
        </button>
      </div>
      <div className="product-info">
        <div className="product-title-group">
          <span className="product-category">{product.category}</span>
          <h3>
            <button
              className="product-title-button"
              type="button"
              onClick={() => onSelect(product)}
            >
              {product.title}
            </button>
          </h3>
        </div>
        <div className="product-price-group">
          <span className="product-price">{formatPrice(product.price)}</span>
          {discount > 0 && originalPrice && (
            <span className="product-original-price">{formatPrice(originalPrice)}</span>
          )}
        </div>
      </div>
      <p className="product-rating">
        <span aria-hidden="true">★</span> {Number(product.rating || 0).toFixed(1)}
        <span className="rating-stock">
          {" "}· {isOutOfStock ? "Out of stock" : stock <= 5 ? `Only ${stock} left` : `${stock} in stock`}
        </span>
      </p>
    </article>
  );
}
