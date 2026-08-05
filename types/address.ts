export type AddressType = "Home" | "Work" | "Other";

export type CustomerAddress = {
  id: string;
  uid: string;
  label: AddressType;
  fullAddress: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
  isDefault: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type AddressFormValues = {
  label: AddressType;
  fullAddress: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
  latitude: string;
  longitude: string;
  isDefault: boolean;
};

export type AddressFormErrors = Partial<Record<keyof AddressFormValues, string>>;

export const initialAddressFormValues: AddressFormValues = {
  label: "Home",
  fullAddress: "",
  landmark: "",
  city: "",
  state: "",
  pincode: "",
  latitude: "",
  longitude: "",
  isDefault: false,
};
