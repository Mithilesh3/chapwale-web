export type CustomerProfile = {
  uid: string;
  name: string;
  fullName: string;
  phone: string;
  email: string;
  photoURL: string;
  authMethod: "phone" | "email";
  isBlocked: boolean;
  totalOrders: number;
  totalSpent: number;
  isProfileComplete: boolean;
  createdAt: Date | null;
  lastLogin: Date | null;
  updatedAt: Date | null;
};

export type CustomerAuthOpenOptions = {
  postLoginRedirect?: string;
  preferredMethod?: "phone";
};
