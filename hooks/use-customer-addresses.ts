"use client";

import { useEffect, useMemo, useState } from "react";
import {
  addCustomerAddress,
  deleteCustomerAddress,
  getAddressErrorMessage,
  MAX_ADDRESSES,
  setDefaultCustomerAddress,
  subscribeCustomerAddresses,
  updateCustomerAddress,
  validateAddressForm,
} from "../lib/addresses";
import {
  initialAddressFormValues,
  type AddressFormErrors,
  type AddressFormValues,
  type CustomerAddress,
} from "../types/address";

type ToastState = {
  message: string;
  kind: "success" | "error";
};

type UseCustomerAddressesResult = {
  addresses: CustomerAddress[];
  loading: boolean;
  saving: boolean;
  deletingAddressId: string | null;
  formValues: AddressFormValues;
  formErrors: AddressFormErrors;
  editingAddressId: string | null;
  isFormOpen: boolean;
  toast: ToastState | null;
  canAddMore: boolean;
  beginAdd: () => void;
  beginEdit: (address: CustomerAddress) => void;
  closeForm: () => void;
  clearToast: () => void;
  updateField: <K extends keyof AddressFormValues>(field: K, value: AddressFormValues[K]) => void;
  save: () => Promise<void>;
  remove: (address: CustomerAddress) => Promise<void>;
  markDefault: (addressId: string) => Promise<void>;
};

function toFormValues(address: CustomerAddress): AddressFormValues {
  return {
    label: address.label,
    fullAddress: address.fullAddress,
    landmark: address.landmark,
    city: address.city,
    state: address.state,
    pincode: address.pincode,
    latitude: typeof address.latitude === "number" ? String(address.latitude) : "",
    longitude: typeof address.longitude === "number" ? String(address.longitude) : "",
    isDefault: address.isDefault,
  };
}

export function useCustomerAddresses(uid: string | null): UseCustomerAddressesResult {
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [loading, setLoading] = useState(Boolean(uid));
  const [saving, setSaving] = useState(false);
  const [deletingAddressId, setDeletingAddressId] = useState<string | null>(null);
  const [formValues, setFormValues] = useState<AddressFormValues>(initialAddressFormValues);
  const [formErrors, setFormErrors] = useState<AddressFormErrors>({});
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    if (!uid) {
      return;
    }

    const unsubscribe = subscribeCustomerAddresses(
      uid,
      (nextAddresses) => {
        setAddresses(nextAddresses);
        setLoading(false);
      },
      (error) => {
        setToast({
          kind: "error",
          message: getAddressErrorMessage(error),
        });
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [uid]);

  const canAddMore = useMemo(() => addresses.length < MAX_ADDRESSES, [addresses.length]);

  const clearToast = () => setToast(null);

  const beginAdd = () => {
    setFormValues(initialAddressFormValues);
    setFormErrors({});
    setEditingAddressId(null);
    setIsFormOpen(true);
  };

  const beginEdit = (address: CustomerAddress) => {
    setFormValues(toFormValues(address));
    setFormErrors({});
    setEditingAddressId(address.id);
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setFormErrors({});
    setEditingAddressId(null);
    setFormValues(initialAddressFormValues);
  };

  const updateField = <K extends keyof AddressFormValues>(field: K, value: AddressFormValues[K]) => {
    setFormValues((previous) => ({ ...previous, [field]: value }));
    setFormErrors((previous) => ({ ...previous, [field]: undefined }));
  };

  const save = async () => {
    if (!uid || saving) {
      return;
    }

    const nextErrors = validateAddressForm(formValues);
    setFormErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setToast({ kind: "error", message: "Please fix the highlighted fields." });
      return;
    }

    try {
      setSaving(true);
      clearToast();

      if (editingAddressId) {
        await updateCustomerAddress(uid, editingAddressId, formValues);
        setToast({ kind: "success", message: "Address updated successfully." });
      } else {
        await addCustomerAddress(uid, formValues);
        setToast({ kind: "success", message: "Address added successfully." });
      }

      closeForm();
    } catch (error) {
      setToast({ kind: "error", message: getAddressErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (address: CustomerAddress) => {
    if (!uid || deletingAddressId) {
      return;
    }

    try {
      setDeletingAddressId(address.id);
      clearToast();
      await deleteCustomerAddress(uid, address.id);
      setToast({ kind: "success", message: "Address deleted successfully." });
    } catch (error) {
      setToast({ kind: "error", message: getAddressErrorMessage(error) });
    } finally {
      setDeletingAddressId(null);
    }
  };

  const markDefault = async (addressId: string) => {
    if (!uid || saving) {
      return;
    }

    try {
      setSaving(true);
      clearToast();
      await setDefaultCustomerAddress(uid, addressId);
      setToast({ kind: "success", message: "Default address updated." });
    } catch (error) {
      setToast({ kind: "error", message: getAddressErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  return {
    addresses,
    loading,
    saving,
    deletingAddressId,
    formValues,
    formErrors,
    editingAddressId,
    isFormOpen,
    toast,
    canAddMore,
    beginAdd,
    beginEdit,
    closeForm,
    clearToast,
    updateField,
    save,
    remove,
    markDefault,
  };
}
