"use client";

import { useMemo } from "react";
import { useCartStore } from "../store/cart-store";
import { useShallow } from "zustand/react/shallow";

export function useCart() {
  const cart = useCartStore(
    useShallow((state) => ({
      items: state.items,
      subtotal: state.subtotal,
      totalItems: state.totalItems,
      addItem: state.addItem,
      removeItem: state.removeItem,
      increaseQuantity: state.increaseQuantity,
      decreaseQuantity: state.decreaseQuantity,
      clearCart: state.clearCart,
    }))
  );

  const subtotalLabel = useMemo(() => `₹${cart.subtotal.toFixed(2)}`, [cart.subtotal]);

  return {
    ...cart,
    subtotalLabel,
  };
}
