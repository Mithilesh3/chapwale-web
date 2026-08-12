import { type OrderStatus } from "../lib/order-status";

export type CustomerOrderItem = {
  id: string;
  menuItemId?: string;
  name: string;
  image: string;
  categoryId?: string;
  category: string;
  pricingModel?: "single" | "half_full";
  variantId?: "single" | "half" | "full";
  variantLabel?: string;
  unitPrice?: number;
  lineTotal?: number;
  gstRate?: number;
  price: number;
  quantity: number;
};

export type CustomerOrder = {
  id: string;
  orderNumber: string;
  customerUid: string;
  customerName: string;
  phone: string;
  items: CustomerOrderItem[];
  subtotal: number;
  gst: number;
  deliveryCharge: number;
  grandTotal: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: OrderStatus;
  deliveryAddress: string;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type OrderBucket = "current" | "previous";
