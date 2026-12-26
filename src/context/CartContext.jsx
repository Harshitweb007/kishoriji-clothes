"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useToast } from "@/context/ToastContext";

const EMPTY_CART = {
  items: [],
  itemCount: 0,
  subtotal: 0,
  deliveryCharge: 0,
  totalAmount: 0,
  freeShippingRemaining: 1499,
};

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [cart, setCart] = useState(EMPTY_CART);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const { showToast } = useToast();

  const fetchCart = useCallback(async () => {
    try {
      const res = await fetch("/api/cart", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setCart(data);
    } catch {
      // ignore network flicker
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCart();
  }, [fetchCart]);

  const addToCart = useCallback(
    async ({ productId, quantity = 1, selectedSize, selectedColor, silent = false }) => {
      try {
        const res = await fetch("/api/cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId,
            quantity,
            selectedSize,
            selectedColor,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "Could not add item to cart.", "error");
          return { ok: false, error: data.error };
        }
        setCart(data);
        if (!silent) {
          showToast("Added to your bag", "success");
        }
        return { ok: true, cart: data };
      } catch {
        showToast("Network error while adding to cart.", "error");
        return { ok: false, error: "Network error" };
      }
    },
    [showToast]
  );

  const updateCartItem = useCallback(
    async (itemId, payload) => {
      setUpdatingId(itemId);
      try {
        const res = await fetch(`/api/cart/${itemId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "Could not update item.", "error");
          return { ok: false };
        }
        setCart(data);
        return { ok: true };
      } catch {
        showToast("Network error while updating cart.", "error");
        return { ok: false };
      } finally {
        setUpdatingId(null);
      }
    },
    [showToast]
  );

  const removeFromCart = useCallback(
    async (itemId) => {
      setUpdatingId(itemId);
      try {
        const res = await fetch(`/api/cart/${itemId}`, { method: "DELETE" });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "Could not remove item.", "error");
          return { ok: false };
        }
        setCart(data);
        showToast("Removed from bag", "info");
        return { ok: true };
      } catch {
        showToast("Network error while removing item.", "error");
        return { ok: false };
      } finally {
        setUpdatingId(null);
      }
    },
    [showToast]
  );

  const clearLocalCart = useCallback(() => {
    setCart(EMPTY_CART);
  }, []);

  return (
    <CartContext.Provider
      value={{
        cart,
        loading,
        updatingId,
        fetchCart,
        addToCart,
        updateCartItem,
        removeFromCart,
        clearLocalCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used inside CartProvider");
  }
  return ctx;
}
