import { Timestamp, type FieldValue } from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { storage } from "./firebase";

export const WEEK_DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export type WeekDay = (typeof WEEK_DAYS)[number];

export type DayHours = {
  openTime: string;
  closeTime: string;
  isClosed: boolean;
};

export type BusinessHours = Record<WeekDay, DayHours>;

export type RestaurantSettingsValues = {
  general: {
    restaurantName: string;
    shortDescription: string;
    fullDescription: string;
    gstNumber: string;
    fssaiLicenseNumber: string;
    panNumber: string;
    supportEmail: string;
    supportPhone: string;
    whatsappNumber: string;
    websiteUrl: string;
  };
  address: {
    completeAddress: string;
    city: string;
    state: string;
    country: string;
    pincode: string;
    latitude: string;
    longitude: string;
    googleMapsLink: string;
  };
  businessHours: BusinessHours;
  orderSettings: {
    enablePickup: boolean;
    enableDelivery: boolean;
    minimumOrderValue: string;
    maximumOrderValue: string;
    estimatedPreparationTime: string;
    estimatedDeliveryTime: string;
    maximumOrdersPerHour: string;
  };
  deliverySettings: {
    baseDeliveryCharge: string;
    freeDeliveryAbove: string;
    deliveryRadiusKm: string;
    extraChargePerKm: string;
    allowCashOnDelivery: boolean;
    allowOnlinePayment: boolean;
  };
  taxSettings: {
    gstPercentage: string;
    serviceChargePercentage: string;
    packingCharge: string;
    enableTax: boolean;
  };
  socialMedia: {
    facebook: string;
    instagram: string;
    youtube: string;
    twitterX: string;
    linkedIn: string;
  };
  seo: {
    metaTitle: string;
    metaDescription: string;
    keywords: string;
    openGraphImage: string;
  };
  media: {
    restaurantLogo: string;
    restaurantCoverImage: string;
    heroBannerImage: string;
    restaurantPhotos: string[];
  };
};

export type RestaurantSettingsDoc = RestaurantSettingsValues & {
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
};

export type RestaurantMediaFiles = {
  restaurantLogoFile: File | null;
  restaurantCoverImageFile: File | null;
  heroBannerImageFile: File | null;
  openGraphImageFile: File | null;
  restaurantPhotoFiles: File[];
};

export type RestaurantSettingsErrors = Record<string, string>;

export const emptyMediaFiles: RestaurantMediaFiles = {
  restaurantLogoFile: null,
  restaurantCoverImageFile: null,
  heroBannerImageFile: null,
  openGraphImageFile: null,
  restaurantPhotoFiles: [],
};

function defaultDayHours(): DayHours {
  return {
    openTime: "10:00",
    closeTime: "22:00",
    isClosed: false,
  };
}

export function getDefaultRestaurantSettings(): RestaurantSettingsValues {
  return {
    general: {
      restaurantName: "ChaapWale",
      shortDescription: "Premium veg grill house",
      fullDescription: "",
      gstNumber: "",
      fssaiLicenseNumber: "",
      panNumber: "",
      supportEmail: "",
      supportPhone: "",
      whatsappNumber: "",
      websiteUrl: "",
    },
    address: {
      completeAddress: "",
      city: "",
      state: "",
      country: "India",
      pincode: "",
      latitude: "",
      longitude: "",
      googleMapsLink: "",
    },
    businessHours: {
      Monday: defaultDayHours(),
      Tuesday: defaultDayHours(),
      Wednesday: defaultDayHours(),
      Thursday: defaultDayHours(),
      Friday: defaultDayHours(),
      Saturday: defaultDayHours(),
      Sunday: defaultDayHours(),
    },
    orderSettings: {
      enablePickup: true,
      enableDelivery: true,
      minimumOrderValue: "0",
      maximumOrderValue: "5000",
      estimatedPreparationTime: "20",
      estimatedDeliveryTime: "40",
      maximumOrdersPerHour: "30",
    },
    deliverySettings: {
      baseDeliveryCharge: "30",
      freeDeliveryAbove: "399",
      deliveryRadiusKm: "7",
      extraChargePerKm: "10",
      allowCashOnDelivery: true,
      allowOnlinePayment: true,
    },
    taxSettings: {
      gstPercentage: "5",
      serviceChargePercentage: "0",
      packingCharge: "0",
      enableTax: true,
    },
    socialMedia: {
      facebook: "",
      instagram: "",
      youtube: "",
      twitterX: "",
      linkedIn: "",
    },
    seo: {
      metaTitle: "",
      metaDescription: "",
      keywords: "",
      openGraphImage: "",
    },
    media: {
      restaurantLogo: "",
      restaurantCoverImage: "",
      heroBannerImage: "",
      restaurantPhotos: [],
    },
  };
}

function ensureString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function ensureBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function ensureStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === "string");
}

function ensureDayHours(value: unknown): DayHours {
  const fallback = defaultDayHours();
  if (typeof value !== "object" || value === null) {
    return fallback;
  }

  const candidate = value as Record<string, unknown>;
  return {
    openTime: ensureString(candidate.openTime) || fallback.openTime,
    closeTime: ensureString(candidate.closeTime) || fallback.closeTime,
    isClosed: ensureBoolean(candidate.isClosed, fallback.isClosed),
  };
}

export function mapRestaurantSettings(data: unknown): RestaurantSettingsValues {
  const defaults = getDefaultRestaurantSettings();

  if (typeof data !== "object" || data === null) {
    return defaults;
  }

  const candidate = data as Record<string, unknown>;
  const general = (candidate.general as Record<string, unknown> | undefined) ?? {};
  const address = (candidate.address as Record<string, unknown> | undefined) ?? {};
  const businessHours = (candidate.businessHours as Record<string, unknown> | undefined) ?? {};
  const orderSettings = (candidate.orderSettings as Record<string, unknown> | undefined) ?? {};
  const deliverySettings = (candidate.deliverySettings as Record<string, unknown> | undefined) ?? {};
  const taxSettings = (candidate.taxSettings as Record<string, unknown> | undefined) ?? {};
  const socialMedia = (candidate.socialMedia as Record<string, unknown> | undefined) ?? {};
  const seo = (candidate.seo as Record<string, unknown> | undefined) ?? {};
  const media = (candidate.media as Record<string, unknown> | undefined) ?? {};

  return {
    general: {
      restaurantName: ensureString(general.restaurantName) || defaults.general.restaurantName,
      shortDescription: ensureString(general.shortDescription),
      fullDescription: ensureString(general.fullDescription),
      gstNumber: ensureString(general.gstNumber),
      fssaiLicenseNumber: ensureString(general.fssaiLicenseNumber),
      panNumber: ensureString(general.panNumber),
      supportEmail: ensureString(general.supportEmail),
      supportPhone: ensureString(general.supportPhone),
      whatsappNumber: ensureString(general.whatsappNumber),
      websiteUrl: ensureString(general.websiteUrl),
    },
    address: {
      completeAddress: ensureString(address.completeAddress),
      city: ensureString(address.city),
      state: ensureString(address.state),
      country: ensureString(address.country) || defaults.address.country,
      pincode: ensureString(address.pincode),
      latitude: ensureString(address.latitude),
      longitude: ensureString(address.longitude),
      googleMapsLink: ensureString(address.googleMapsLink),
    },
    businessHours: {
      Monday: ensureDayHours(businessHours.Monday),
      Tuesday: ensureDayHours(businessHours.Tuesday),
      Wednesday: ensureDayHours(businessHours.Wednesday),
      Thursday: ensureDayHours(businessHours.Thursday),
      Friday: ensureDayHours(businessHours.Friday),
      Saturday: ensureDayHours(businessHours.Saturday),
      Sunday: ensureDayHours(businessHours.Sunday),
    },
    orderSettings: {
      enablePickup: ensureBoolean(orderSettings.enablePickup, defaults.orderSettings.enablePickup),
      enableDelivery: ensureBoolean(orderSettings.enableDelivery, defaults.orderSettings.enableDelivery),
      minimumOrderValue: ensureString(orderSettings.minimumOrderValue) || defaults.orderSettings.minimumOrderValue,
      maximumOrderValue: ensureString(orderSettings.maximumOrderValue) || defaults.orderSettings.maximumOrderValue,
      estimatedPreparationTime: ensureString(orderSettings.estimatedPreparationTime) || defaults.orderSettings.estimatedPreparationTime,
      estimatedDeliveryTime: ensureString(orderSettings.estimatedDeliveryTime) || defaults.orderSettings.estimatedDeliveryTime,
      maximumOrdersPerHour: ensureString(orderSettings.maximumOrdersPerHour) || defaults.orderSettings.maximumOrdersPerHour,
    },
    deliverySettings: {
      baseDeliveryCharge: ensureString(deliverySettings.baseDeliveryCharge) || defaults.deliverySettings.baseDeliveryCharge,
      freeDeliveryAbove: ensureString(deliverySettings.freeDeliveryAbove) || defaults.deliverySettings.freeDeliveryAbove,
      deliveryRadiusKm: ensureString(deliverySettings.deliveryRadiusKm) || defaults.deliverySettings.deliveryRadiusKm,
      extraChargePerKm: ensureString(deliverySettings.extraChargePerKm) || defaults.deliverySettings.extraChargePerKm,
      allowCashOnDelivery: ensureBoolean(deliverySettings.allowCashOnDelivery, defaults.deliverySettings.allowCashOnDelivery),
      allowOnlinePayment: ensureBoolean(deliverySettings.allowOnlinePayment, defaults.deliverySettings.allowOnlinePayment),
    },
    taxSettings: {
      gstPercentage: ensureString(taxSettings.gstPercentage) || defaults.taxSettings.gstPercentage,
      serviceChargePercentage: ensureString(taxSettings.serviceChargePercentage) || defaults.taxSettings.serviceChargePercentage,
      packingCharge: ensureString(taxSettings.packingCharge) || defaults.taxSettings.packingCharge,
      enableTax: ensureBoolean(taxSettings.enableTax, defaults.taxSettings.enableTax),
    },
    socialMedia: {
      facebook: ensureString(socialMedia.facebook),
      instagram: ensureString(socialMedia.instagram),
      youtube: ensureString(socialMedia.youtube),
      twitterX: ensureString(socialMedia.twitterX),
      linkedIn: ensureString(socialMedia.linkedIn),
    },
    seo: {
      metaTitle: ensureString(seo.metaTitle),
      metaDescription: ensureString(seo.metaDescription),
      keywords: ensureString(seo.keywords),
      openGraphImage: ensureString(seo.openGraphImage),
    },
    media: {
      restaurantLogo: ensureString(media.restaurantLogo),
      restaurantCoverImage: ensureString(media.restaurantCoverImage),
      heroBannerImage: ensureString(media.heroBannerImage),
      restaurantPhotos: ensureStringArray(media.restaurantPhotos),
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isEqualValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function hasSettingsChanges(
  baseline: RestaurantSettingsValues,
  draft: RestaurantSettingsValues
): boolean {
  return !isEqualValue(baseline, draft);
}

export function getChangedSettingsFields(
  baseline: RestaurantSettingsValues,
  draft: RestaurantSettingsValues
): Record<string, unknown> {
  const output: Record<string, unknown> = {};

  const walk = (baseValue: unknown, draftValue: unknown, prefix: string) => {
    if (isRecord(baseValue) && isRecord(draftValue)) {
      const keys = new Set([...Object.keys(baseValue), ...Object.keys(draftValue)]);
      keys.forEach((key) => {
        const nextPrefix = prefix ? `${prefix}.${key}` : key;
        walk(baseValue[key], draftValue[key], nextPrefix);
      });
      return;
    }

    if (!isEqualValue(baseValue, draftValue)) {
      output[prefix] = draftValue;
    }
  };

  walk(baseline, draft, "");
  delete output[""];
  return output;
}

function isValidUrl(value: string): boolean {
  if (!value.trim()) {
    return true;
  }

  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function validateRestaurantSettings(values: RestaurantSettingsValues): RestaurantSettingsErrors {
  const errors: RestaurantSettingsErrors = {};

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const phoneRegex = /^\+?[0-9]{10,15}$/;
  const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/i;

  if (!values.general.restaurantName.trim()) {
    errors["general.restaurantName"] = "Restaurant name is required.";
  }

  if (!values.general.supportEmail.trim()) {
    errors["general.supportEmail"] = "Support email is required.";
  } else if (!emailRegex.test(values.general.supportEmail.trim())) {
    errors["general.supportEmail"] = "Enter a valid email address.";
  }

  if (!values.general.supportPhone.trim()) {
    errors["general.supportPhone"] = "Support phone is required.";
  } else if (!phoneRegex.test(values.general.supportPhone.replace(/\s+/g, ""))) {
    errors["general.supportPhone"] = "Enter a valid phone number.";
  }

  if (values.general.whatsappNumber.trim() && !phoneRegex.test(values.general.whatsappNumber.replace(/\s+/g, ""))) {
    errors["general.whatsappNumber"] = "Enter a valid WhatsApp number.";
  }

  if (!values.address.completeAddress.trim()) {
    errors["address.completeAddress"] = "Complete address is required.";
  }

  if (!values.address.city.trim()) {
    errors["address.city"] = "City is required.";
  }

  if (!values.address.state.trim()) {
    errors["address.state"] = "State is required.";
  }

  if (!values.address.country.trim()) {
    errors["address.country"] = "Country is required.";
  }

  if (!values.address.pincode.trim()) {
    errors["address.pincode"] = "Pincode is required.";
  }

  if (values.general.gstNumber.trim() && !gstRegex.test(values.general.gstNumber.trim())) {
    errors["general.gstNumber"] = "Enter a valid GST number.";
  }

  if (values.general.websiteUrl.trim() && !isValidUrl(values.general.websiteUrl)) {
    errors["general.websiteUrl"] = "Enter a valid website URL.";
  }

  if (values.address.googleMapsLink.trim() && !isValidUrl(values.address.googleMapsLink)) {
    errors["address.googleMapsLink"] = "Enter a valid Google Maps link.";
  }

  const latitude = Number(values.address.latitude || "0");
  if (values.address.latitude.trim() && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) {
    errors["address.latitude"] = "Latitude must be between -90 and 90.";
  }

  const longitude = Number(values.address.longitude || "0");
  if (values.address.longitude.trim() && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)) {
    errors["address.longitude"] = "Longitude must be between -180 and 180.";
  }

  return errors;
}

export function getCurrentOpenStatus(hours: BusinessHours, nowDate = new Date()): "Open Now" | "Closed" {
  const dayIndex = nowDate.getDay();
  const dayMap: WeekDay[] = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];

  const dayName = dayMap[dayIndex];
  const dayHours = hours[dayName];

  if (!dayHours || dayHours.isClosed) {
    return "Closed";
  }

  const [openHour, openMinute] = dayHours.openTime.split(":").map((chunk) => Number(chunk));
  const [closeHour, closeMinute] = dayHours.closeTime.split(":").map((chunk) => Number(chunk));

  if (!Number.isFinite(openHour) || !Number.isFinite(openMinute) || !Number.isFinite(closeHour) || !Number.isFinite(closeMinute)) {
    return "Closed";
  }

  const nowMinutes = nowDate.getHours() * 60 + nowDate.getMinutes();
  const openMinutes = openHour * 60 + openMinute;
  const closeMinutes = closeHour * 60 + closeMinute;

  if (closeMinutes <= openMinutes) {
    return nowMinutes >= openMinutes || nowMinutes <= closeMinutes ? "Open Now" : "Closed";
  }

  return nowMinutes >= openMinutes && nowMinutes <= closeMinutes ? "Open Now" : "Closed";
}

export async function compressImage(file: File): Promise<Blob> {
  const objectUrl = URL.createObjectURL(file);

  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Unable to read image."));
      img.src = objectUrl;
    });

    const maxDimension = 1800;
    const ratio = Math.min(1, maxDimension / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * ratio));
    const height = Math.max(1, Math.round(image.height * ratio));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Unable to process image.");
    }

    context.drawImage(image, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (nextBlob) => {
          if (!nextBlob) {
            reject(new Error("Unable to compress image."));
            return;
          }

          resolve(nextBlob);
        },
        "image/webp",
        0.84
      );
    });

    return blob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function uploadSettingsImage(file: File, key: string): Promise<string> {
  if (!storage) {
    throw new Error("Firebase Storage is not configured.");
  }

  const compressed = await compressImage(file);
  const storageRef = ref(storage, `settings/restaurant/${key}-${Date.now()}.webp`);
  await uploadBytes(storageRef, compressed, { contentType: "image/webp" });
  return getDownloadURL(storageRef);
}

export function buildUpdatePayload(
  baseline: RestaurantSettingsValues,
  draft: RestaurantSettingsValues,
  updatedAt: FieldValue,
  includeCreatedAt: FieldValue | null
): Record<string, unknown> {
  const changed = getChangedSettingsFields(baseline, draft);

  if (includeCreatedAt) {
    changed.createdAt = includeCreatedAt;
  }

  changed.updatedAt = updatedAt;
  return changed;
}
