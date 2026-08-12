"use client";

import Link from "next/link";
import { useState } from "react";
import { useAdminAuth } from "../../../hooks/use-admin-auth";
import { useCustomerDetails } from "../../../hooks/use-customers";
import { DEFAULT_VIP_THRESHOLD } from "../../../lib/admin/customers";
import { getSafeErrorMessage } from "../../../lib/auth-errors";
import CustomerAddresses from "./CustomerAddresses";
import CustomerNotes from "./CustomerNotes";
import CustomerOrders from "./CustomerOrders";
import CustomerProfile from "./CustomerProfile";

type CustomerDetailsManagementProps = {
  customerId: string;
};

function CustomerDetailsSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-44 animate-pulse rounded-2xl border border-white/10 bg-[#141414]/92" />
      <div className="h-56 animate-pulse rounded-2xl border border-white/10 bg-[#141414]/92" />
      <div className="h-56 animate-pulse rounded-2xl border border-white/10 bg-[#141414]/92" />
    </div>
  );
}

export default function CustomerDetailsManagement({ customerId }: CustomerDetailsManagementProps) {
  const { adminProfile } = useAdminAuth();
  const [actionError, setActionError] = useState<string | null>(null);

  const {
    customer,
    orders,
    addresses,
    metrics,
    loading,
    error,
    isConfigured,
    updatingCustomerId,
    setCustomerBlocked,
    saveCustomerNote,
  } = useCustomerDetails(customerId);

  const handleToggleBlock = async () => {
    if (!customer) {
      return;
    }

    try {
      setActionError(null);
      const nextBlocked = !customer.blocked;
      const reason = nextBlocked
        ? window.prompt("Block reason (required):", customer.blockedReason || "Policy violation")?.trim() ?? ""
        : "";

      await setCustomerBlocked({
        uid: customer.uid,
        blocked: nextBlocked,
        reason,
        adminUid: adminProfile?.uid ?? "",
      });
    } catch (nextError) {
      setActionError(getSafeErrorMessage(nextError, "Unable to update customer status."));
    }
  };

  const handleSaveNotes = async (value: string) => {
    if (!customer) {
      return;
    }

    await saveCustomerNote(customer.uid, value, adminProfile?.uid ?? "");
  };

  if (!isConfigured) {
    return (
      <section className="rounded-2xl border border-red-500/40 bg-red-500/10 p-6 text-red-100">
        <h2 className="text-xl font-semibold">Firestore not configured</h2>
        <p className="mt-2 text-sm text-red-100/80">
          Customer management requires NEXT_PUBLIC_FIREBASE_* environment variables.
        </p>
      </section>
    );
  }

  if (loading) {
    return <CustomerDetailsSkeleton />;
  }

  if (!customer) {
    return (
      <section className="rounded-2xl border border-white/10 bg-[#141414]/92 p-6">
        <p className="text-lg font-semibold text-white">Customer not found</p>
        <p className="mt-2 text-sm text-white/65">The selected customer profile does not exist or is inaccessible.</p>
        <Link
          href="/admin/customers"
          className="mt-4 inline-flex h-10 items-center justify-center rounded-xl border border-white/20 px-4 text-sm font-semibold text-white transition hover:border-[#FF6B00]"
        >
          Back to Customers
        </Link>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      {error || actionError ? (
        <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-100">
          {actionError ?? error}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/customers"
          className="inline-flex h-10 items-center justify-center rounded-xl border border-white/20 px-4 text-sm font-semibold text-white transition hover:border-[#FF6B00]"
        >
          Back to Customers
        </Link>
        <button
          type="button"
          onClick={() => void handleToggleBlock()}
          disabled={updatingCustomerId === customer.uid}
          className="inline-flex h-10 items-center justify-center rounded-xl border border-white/20 px-4 text-sm font-semibold text-white transition hover:border-[#FF6B00] disabled:opacity-60"
        >
          {updatingCustomerId === customer.uid
            ? "Updating..."
            : customer.blocked
              ? "Unblock Customer"
              : "Block Customer"}
        </button>
      </div>

      <CustomerProfile customer={customer} metrics={metrics} vipThreshold={DEFAULT_VIP_THRESHOLD} />
      <CustomerNotes
        key={`${customer.uid}-${customer.notes}`}
        initialNote={customer.notes}
        isSaving={updatingCustomerId === customer.uid}
        onSave={handleSaveNotes}
      />
      <CustomerOrders orders={orders} />
      <CustomerAddresses addresses={addresses} />
    </section>
  );
}
