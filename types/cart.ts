export type CartItem = {
  id: string;
  menuItemId: string;
  name: string;
  image: string;
  categoryId: string;
  category: string;
  pricingModel: "single" | "half_full";
  variantId: "single" | "half" | "full";
  variantLabel: string;
  gstRate: number;
  offerPrice: number;
  unitPrice: number;
  price: number;
  quantity: number;
};

export type CartItemInput = Omit<CartItem, "quantity">;
