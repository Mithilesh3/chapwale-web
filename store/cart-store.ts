"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CartItem, CartItemInput } from "../types/cart";

type CartState = {
  items: CartItem[];
  subtotal: number;
  totalItems: number;
  addItem: (item: CartItemInput) => void;
  removeItem: (id: string) => void;
  increaseQuantity: (id: string) => void;
  decreaseQuantity: (id: string) => void;
  clearCart: () => void;
};

type CartTotals = {
  subtotal: number;
  totalItems: number;
};

function normalizeCartItem(item: CartItem): CartItem {
  const unitPrice = Number.isFinite(item.unitPrice) ? item.unitPrice : item.price;

  return {
    ...item,
    menuItemId: item.menuItemId || item.id,
    categoryId: item.categoryId || "",
    pricingModel: item.pricingModel === "half_full" ? "half_full" : "single",
    variantId: item.variantId ?? "single",
    variantLabel: item.variantLabel || "Single",
    gstRate: Number.isFinite(item.gstRate) ? item.gstRate : 5,
    offerPrice: Number.isFinite(item.offerPrice) ? item.offerPrice : 0,
    unitPrice,
    price: unitPrice,
    quantity: Math.max(0, item.quantity),
  };
}

function calculateTotals(items: CartItem[]): CartTotals {
  return items.reduce(
    (acc, item) => {
      acc.subtotal += item.unitPrice * item.quantity;
      acc.totalItems += item.quantity;
      return acc;
    },
    { subtotal: 0, totalItems: 0 }
  );
}

function withTotals(items: CartItem[]) {
  return {
    items,
    ...calculateTotals(items),
  };
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      subtotal: 0,
      totalItems: 0,

      addItem: (item) => {
        set((state) => {
          const nextItem = normalizeCartItem({ ...item, quantity: 1 });
          const existingItem = state.items.find((entry) => entry.id === nextItem.id);

          if (existingItem) {
            const items = state.items.map((entry) =>
              entry.id === nextItem.id ? { ...entry, quantity: entry.quantity + 1 } : entry
            );
            return withTotals(items);
          }

          const items = [...state.items, nextItem];
          return withTotals(items);
        });
      },

      removeItem: (id) => {
        set((state) => {
          const items = state.items.filter((entry) => entry.id !== id);
          return withTotals(items);
        });
      },

      increaseQuantity: (id) => {
        set((state) => {
          const items = state.items.map((entry) =>
            entry.id === id ? { ...entry, quantity: entry.quantity + 1 } : entry
          );
          return withTotals(items);
        });
      },

      decreaseQuantity: (id) => {
        set((state) => {
          const items = state.items
            .map((entry) =>
              entry.id === id ? { ...entry, quantity: Math.max(0, entry.quantity - 1) } : entry
            )
            .filter((entry) => entry.quantity > 0);

          return withTotals(items);
        });
      },

      clearCart: () => {
        set({ items: [], subtotal: 0, totalItems: 0 });
      },
    }),
    {
      name: "chaapwale-cart",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        items: state.items,
      }),
      merge: (persistedState, currentState) => {
        const persistedItemsRaw = (persistedState as Partial<CartState> | undefined)?.items ?? [];
        const persistedItems = persistedItemsRaw.map(normalizeCartItem);

        return {
          ...currentState,
          ...withTotals(persistedItems),
        };
      },
    }
  )
);
