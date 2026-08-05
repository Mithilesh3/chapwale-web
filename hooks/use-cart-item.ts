"use client";

import { useCallback } from "react";
import type { CartItemInput } from "../types/cart";
import { useCartStore } from "../store/cart-store";

export function useCartItem(item: CartItemInput) {
  const selectQuantity = useCallback(
    (state: ReturnType<typeof useCartStore.getState>) =>
      state.items.find((entry) => entry.id === item.id)?.quantity ?? 0,
    [item.id]
  );

  const quantity = useCartStore(selectQuantity);
  const addItem = useCartStore((state) => state.addItem);
  const increaseQuantity = useCartStore((state) => state.increaseQuantity);
  const decreaseQuantity = useCartStore((state) => state.decreaseQuantity);

  return {
    quantity,
    add: () => addItem(item),
    increase: () => increaseQuantity(item.id),
    decrease: () => decreaseQuantity(item.id),
  };
}
