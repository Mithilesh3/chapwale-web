import { Timestamp, type FieldValue } from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { storage } from "../firebase";

export type RestaurantStatus = "Open" | "Closed";
export type ThemeMode = "Light" | "Dark";
export type CurrencyCode = "INR" | "USD";

const DEFAULT_ESTIMATED_DELIVERY_TIME = "40";

export type RestaurantSettingsValues = {
  restaurantName: string;
  logo: string;
  ownerName: string;
  phone: string;
  email: string;
  address: string;
  googleMapsUrl: string;
  openingTime: string;
  closingTime: string;
  restaurantStatus: RestaurantStatus;
  deliveryCharge: string;
  freeDeliveryAbove: string;
  minimumOrderAmount: string;
  estimatedDeliveryTime: string;
  deliveryRadius: string;
  gstEnabled: boolean;
  gstPercentage: string;
  gstNumber: string;
  onlinePaymentEnabled: boolean;
  codEnabled: boolean;
  currency: CurrencyCode;
  timezone: string;
  notificationSound: boolean;
  theme: ThemeMode;
  instagram: string;
  facebook: string;
  whatsapp: string;
};

export type RestaurantSettingsDoc = {
  restaurantName: string;
  logo: string;
  ownerName: string;
  phone: string;
  email: string;
  address: string;
  googleMapsUrl: string;
  openingTime: string;
  closingTime: string;
  restaurantStatus: RestaurantStatus;
  deliveryCharge: number;
  freeDeliveryAbove: number;
  minimumOrderAmount: number;
  estimatedDeliveryTime: number;
  deliveryRadius: number;
  gstEnabled: boolean;
  gstPercentage: number;
  gstNumber: string;
  onlinePaymentEnabled: boolean;
  codEnabled: boolean;
  currency: CurrencyCode;
  timezone: string;
  notificationSound: boolean;
  theme: ThemeMode;
  instagram: string;
  facebook: string;
  whatsapp: string;
  updatedAt?: Timestamp | Date | null;
  updatedBy?: string;
};

export type RestaurantSettingsErrors = Partial<Record<keyof RestaurantSettingsValues, string>>;

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function asNumberString(value: unknown, fallback: string): string {
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : fallback;
  }

  return fallback;
}

function parseAmount(value: string): number {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric >= 0 ? numeric : 0;
}

export function getDefaultRestaurantSettings(): RestaurantSettingsValues {
  return {
    restaurantName: "ChaapWale",
    logo: "",
    ownerName: "",
    phone: "",
    email: "",
    address: "",
    googleMapsUrl: "",
    openingTime: "10:00",
    closingTime: "22:00",
    restaurantStatus: "Open",
    deliveryCharge: "30",
    freeDeliveryAbove: "399",
    minimumOrderAmount: "0",
    estimatedDeliveryTime: DEFAULT_ESTIMATED_DELIVERY_TIME,
    deliveryRadius: "7",
    gstEnabled: true,
    gstPercentage: "5",
    gstNumber: "",
    onlinePaymentEnabled: true,
    codEnabled: true,
    currency: "INR",
    timezone: "Asia/Kolkata",
    notificationSound: true,
    theme: "Dark",
    instagram: "",
    facebook: "",
    whatsapp: "",
  };
}

export function mapRestaurantSettings(data: unknown): RestaurantSettingsValues {
  const defaults = getDefaultRestaurantSettings();

  if (typeof data !== "object" || data === null) {
    return defaults;
  }

  const candidate = data as Record<string, unknown>;

  const status = asString(candidate.restaurantStatus, defaults.restaurantStatus);
  const theme = asString(candidate.theme, defaults.theme);
  const currency = asString(candidate.currency, defaults.currency);

  const general =
    typeof candidate.general === "object" && candidate.general !== null
      ? (candidate.general as Record<string, unknown>)
      : null;
  const orderSettings =
    typeof candidate.orderSettings === "object" && candidate.orderSettings !== null
      ? (candidate.orderSettings as Record<string, unknown>)
      : null;
  const deliverySettings =
    typeof candidate.deliverySettings === "object" && candidate.deliverySettings !== null
      ? (candidate.deliverySettings as Record<string, unknown>)
      : null;
  const socialMedia =
    typeof candidate.socialMedia === "object" && candidate.socialMedia !== null
      ? (candidate.socialMedia as Record<string, unknown>)
      : null;

  return {
    restaurantName: asString(candidate.restaurantName, defaults.restaurantName),
    logo: asString(candidate.logo) || asString(candidate.restaurantLogo),
    ownerName: asString(candidate.ownerName),
    phone: asString(candidate.phone) || asString(general?.supportPhone),
    email: asString(candidate.email) || asString(candidate.supportEmail) || asString(general?.supportEmail),
    address: asString(candidate.address),
    googleMapsUrl: asString(candidate.googleMapsUrl) || asString(candidate.googleMapsLink),
    openingTime: asString(candidate.openingTime, defaults.openingTime),
    closingTime: asString(candidate.closingTime, defaults.closingTime),
    restaurantStatus: status === "Closed" ? "Closed" : "Open",
    deliveryCharge: asNumberString(candidate.deliveryCharge, defaults.deliveryCharge),
    freeDeliveryAbove: asNumberString(candidate.freeDeliveryAbove, defaults.freeDeliveryAbove),
    minimumOrderAmount: asNumberString(candidate.minimumOrderAmount, defaults.minimumOrderAmount),
    estimatedDeliveryTime:
      asNumberString(candidate.estimatedDeliveryTime, "") ||
      asNumberString(orderSettings?.estimatedDeliveryTime, defaults.estimatedDeliveryTime),
    deliveryRadius:
      asNumberString(candidate.deliveryRadius, "") ||
      asNumberString(deliverySettings?.deliveryRadiusKm, defaults.deliveryRadius),
    gstEnabled: asBoolean(candidate.gstEnabled, defaults.gstEnabled),
    gstPercentage: asNumberString(candidate.gstPercentage, defaults.gstPercentage),
    gstNumber: asString(candidate.gstNumber),
    onlinePaymentEnabled: asBoolean(candidate.onlinePaymentEnabled, defaults.onlinePaymentEnabled),
    codEnabled: asBoolean(candidate.codEnabled, defaults.codEnabled),
    currency: currency === "USD" ? "USD" : "INR",
    timezone: asString(candidate.timezone, defaults.timezone),
    notificationSound: asBoolean(candidate.notificationSound, defaults.notificationSound),
    theme: theme === "Light" ? "Light" : "Dark",
    instagram: asString(candidate.instagram) || asString(socialMedia?.instagram),
    facebook: asString(candidate.facebook) || asString(socialMedia?.facebook),
    whatsapp: asString(candidate.whatsapp) || asString(general?.whatsappNumber),
  };
}

export function validateRestaurantSettings(values: RestaurantSettingsValues): RestaurantSettingsErrors {
  const errors: RestaurantSettingsErrors = {};
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const phoneRegex = /^\+?[0-9]{10,15}$/;

  if (!values.restaurantName.trim()) {
    errors.restaurantName = "Restaurant Name is required.";
  }

  if (!values.ownerName.trim()) {
    errors.ownerName = "Owner Name is required.";
  }

  if (!values.phone.trim()) {
    errors.phone = "Phone Number is required.";
  } else if (!phoneRegex.test(values.phone.replace(/\s+/g, ""))) {
    errors.phone = "Enter a valid phone number.";
  }

  if (!values.email.trim()) {
    errors.email = "Support Email is required.";
  } else if (!emailRegex.test(values.email.trim())) {
    errors.email = "Enter a valid email address.";
  }

  if (!values.address.trim()) {
    errors.address = "Address is required.";
  }

  if (values.googleMapsUrl.trim()) {
    try {
      const parsed = new URL(values.googleMapsUrl);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        errors.googleMapsUrl = "Google Maps URL must start with http:// or https://.";
      }
    } catch {
      errors.googleMapsUrl = "Enter a valid Google Maps URL.";
    }
  }

  if (!values.openingTime.trim()) {
    errors.openingTime = "Opening Time is required.";
  }

  if (!values.closingTime.trim()) {
    errors.closingTime = "Closing Time is required.";
  }

  if (!values.deliveryCharge.trim()) {
    errors.deliveryCharge = "Delivery Charge is required.";
  }

  const numericFields: Array<keyof RestaurantSettingsValues> = [
    "deliveryCharge",
    "freeDeliveryAbove",
    "minimumOrderAmount",
    "estimatedDeliveryTime",
    "deliveryRadius",
    "gstPercentage",
  ];

  numericFields.forEach((field) => {
    const value = values[field];

    if (typeof value !== "string") {
      return;
    }

    if (value.trim().length === 0) {
      return;
    }

    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0) {
      errors[field] = "Enter a valid non-negative number.";
    }
  });

  return errors;
}

export function hasSettingsChanges(
  baseline: RestaurantSettingsValues,
  values: RestaurantSettingsValues
): boolean {
  return JSON.stringify(baseline) !== JSON.stringify(values);
}

export function buildRestaurantSettingsPayload(
  values: RestaurantSettingsValues,
  updatedAt: FieldValue,
  updatedBy: string
): Record<string, unknown> {
  const estimatedDeliveryMinutes = parseAmount(values.estimatedDeliveryTime) || Number(DEFAULT_ESTIMATED_DELIVERY_TIME);

  return {
    restaurantName: values.restaurantName.trim(),
    logo: values.logo,
    restaurantLogo: values.logo,
    ownerName: values.ownerName.trim(),
    phone: values.phone.trim(),
    email: values.email.trim(),
    supportEmail: values.email.trim(),
    address: values.address.trim(),
    googleMapsUrl: values.googleMapsUrl.trim(),
    googleMapsLink: values.googleMapsUrl.trim(),
    openingTime: values.openingTime,
    closingTime: values.closingTime,
    restaurantStatus: values.restaurantStatus,
    deliveryCharge: parseAmount(values.deliveryCharge),
    freeDeliveryAbove: parseAmount(values.freeDeliveryAbove),
    minimumOrderAmount: parseAmount(values.minimumOrderAmount),
    estimatedDeliveryTime: estimatedDeliveryMinutes,
    deliveryRadius: parseAmount(values.deliveryRadius),
    gstEnabled: values.gstEnabled,
    gstPercentage: parseAmount(values.gstPercentage),
    gstNumber: values.gstNumber.trim(),
    onlinePaymentEnabled: values.onlinePaymentEnabled,
    codEnabled: values.codEnabled,
    currency: values.currency,
    timezone: values.timezone,
    notificationSound: values.notificationSound,
    theme: values.theme,
    instagram: values.instagram.trim(),
    facebook: values.facebook.trim(),
    whatsapp: values.whatsapp.trim(),
    general: {
      supportPhone: values.phone.trim(),
      supportEmail: values.email.trim(),
      whatsappNumber: values.whatsapp.trim(),
    },
    orderSettings: {
      estimatedDeliveryTime: String(estimatedDeliveryMinutes),
      minimumOrderValue: values.minimumOrderAmount,
    },
    deliverySettings: {
      deliveryRadiusKm: values.deliveryRadius,
      baseDeliveryCharge: values.deliveryCharge,
      freeDeliveryAbove: values.freeDeliveryAbove,
    },
    socialMedia: {
      instagram: values.instagram.trim(),
      facebook: values.facebook.trim(),
    },
    updatedAt,
    updatedBy,
  };
}

export async function uploadRestaurantLogo(file: File): Promise<string> {
  if (!storage) {
    throw new Error("Storage is not configured.");
  }

  const extension = file.name.includes(".") ? file.name.slice(file.name.lastIndexOf(".")) : ".jpg";
  const storageRef = ref(storage, `settings/restaurant/logo-${Date.now()}${extension}`);
  await uploadBytes(storageRef, file, {
    contentType: file.type || "image/jpeg",
  });

  return getDownloadURL(storageRef);
}
