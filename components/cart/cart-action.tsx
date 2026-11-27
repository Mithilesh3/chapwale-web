"use client";

import { useCartItem } from "../../hooks/use-cart-item";
import type { CartItemInput } from "../../types/cart";

type CartActionProps = {
  item: CartItemInput;
  addButtonClassName: string;
  quantityWrapClassName: string;
  quantityButtonClassName: string;
  quantityValueClassName: string;
  addLabel?: string;
  decreaseLabel?: string;
  increaseLabel?: string;
  disabled?: boolean;
  disabledLabel?: string;
  /** Full class list for the disabled (out of stock) state; avoids mixing with the add button colours. */
  disabledClassName?: string;
};

export default function CartAction({
  item,
  addButtonClassName,
  quantityWrapClassName,
  quantityButtonClassName,
  quantityValueClassName,
  addLabel = "Add to Cart",
  decreaseLabel = "[-]",
  increaseLabel = "[+]",
  disabled = false,
  disabledLabel = "Out Of Stock",
  disabledClassName,
}: CartActionProps) {
  const { quantity, add, increase, decrease } = useCartItem(item);

  if (disabled) {
    return (
      <button
        type="button"
        disabled
        aria-disabled="true"
        className={
          disabledClassName ??
          `${addButtonClassName} cursor-not-allowed border-red-400/50 bg-red-500/15 text-red-100 opacity-75 hover:translate-y-0 hover:brightness-100`
        }
      >
        {disabledLabel}
      </button>
    );
  }

  if (quantity === 0) {
    return (
      <button type="button" onClick={add} className={addButtonClassName}>
        {addLabel}
      </button>
    );
  }

  return (
    <div className={quantityWrapClassName} aria-label={`Quantity controls for ${item.name}`}>
      <button
        type="button"
        onClick={decrease}
        className={quantityButtonClassName}
        aria-label={`Decrease quantity of ${item.name}`}
      >
        {decreaseLabel}
      </button>
      <span className={quantityValueClassName}>{quantity}</span>
      <button
        type="button"
        onClick={increase}
        className={quantityButtonClassName}
        aria-label={`Increase quantity of ${item.name}`}
      >
        {increaseLabel}
      </button>
    </div>
  );
}
