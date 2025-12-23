const CART = {
  items: [],
  orders: {}
};

export const addToCart = async (partNumber, quantity = 1) => {
  const resp = await fetch("/api/cart/add", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ partNumber, quantity })
  });
  if (!resp.ok) throw new Error("Failed to add to cart");
  return resp.json();
};

export const getCart = async () => {
  const resp = await fetch("/api/cart");
  if (!resp.ok) throw new Error("Failed to fetch cart");
  return resp.json();
};

export const getOrderStatus = async (orderId) => {
  const resp = await fetch("/api/order-status", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ orderId })
  });
  if (!resp.ok) throw new Error("Failed to fetch order status");
  return resp.json();
};

// In-memory store (for reference); the real state lives server-side.
export const cartStore = CART;
