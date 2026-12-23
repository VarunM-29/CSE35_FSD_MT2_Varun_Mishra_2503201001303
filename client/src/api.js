const API_BASE = import.meta.env.VITE_API_URL || "";

async function request(path, options) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...options?.headers },
    ...options,
  });

  let data = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    data = await response.json();
  } else {
    const text = await response.text();
    data = text ? { error: text } : null;
  }

  if (!response.ok) {
    throw new Error(data?.error || "Something went wrong. Please try again.");
  }
  return data;
}

export const api = {
  getProducts: () => request("/products"),
  getProduct: (id) => request(`/products/${id}`),
  searchProducts: (query) =>
    request(`/products/search?q=${encodeURIComponent(query)}`),
  getCart: () => request("/cart"),
  addToCart: (productId, quantity = 1) =>
    request("/cart", {
      method: "POST",
      body: JSON.stringify({ productId, quantity }),
    }),
  updateCartItem: (id, quantity) =>
    request(`/cart/${id}`, {
      method: "PUT",
      body: JSON.stringify({ quantity }),
    }),
  removeCartItem: (id) => request(`/cart/${id}`, { method: "DELETE" }),
  clearCart: () => request("/cart", { method: "DELETE" }),
  checkout: (customer) =>
    request("/cart/checkout", {
      method: "POST",
      body: JSON.stringify(customer),
    }),
  getOrders: () => request("/orders"),
};
