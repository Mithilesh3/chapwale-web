export type CartItem = {
  id: string;
  name: string;
  image: string;
  category: string;
  price: number;
  quantity: number;
};

export type CartItemInput = Omit<CartItem, "quantity">;
