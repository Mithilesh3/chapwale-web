"use client";

import { useMemo, useState } from "react";
import CouponDrawer from "./coupon-drawer";
import CouponAnalytics from "./CouponAnalytics";
import CouponFilters from "./CouponFilters";
import CouponForm from "./CouponForm";
import CouponSearch from "./CouponSearch";
import CouponTable from "./CouponTable";
import { useCoupons } from "../../../hooks/use-coupons";
import { useAdminAuth } from "../../../hooks/use-admin-auth";
import { filterCoupons, sortCoupons, type CouponFilter, type CouponSort } from "../../../lib/admin/coupons";
import { toCouponFormValues, type Coupon } from "../../../lib/coupon";
import { getSafeErrorMessage } from "../../../lib/auth-errors";

type FormState = {
  open: boolean;
  mode: "create" | "edit";
  coupon: Coupon | null;
};

function CouponsSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={`coupon-stat-${index}`} className="h-24 animate-pulse rounded-2xl border border-white/10 bg-white/10" />
        ))}
      </div>
      <div className="rounded-2xl border border-white/10 bg-[#141414]/92 p-4">
        <div className="h-11 w-full animate-pulse rounded-xl bg-white/10 md:max-w-sm" />
        <div className="mt-3 h-9 w-full animate-pulse rounded-xl bg-white/10" />
      </div>
      <div className="rounded-2xl border border-white/10 bg-[#141414]/92 p-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={`coupon-row-${index}`} className="mb-2 h-10 animate-pulse rounded-lg bg-white/10" />
        ))}
      </div>
    </div>
  );
}

export default function CouponsManagement() {
  const { user } = useAdminAuth();
  const {
    coupons,
    usage,
    loading,
    error,
    isConfigured,
    busyId,
    stats,
    saveCoupon,
    duplicateCoupon,
    toggleCouponActive,
    deleteCoupon,
  } = useCoupons();

  const [searchValue, setSearchValue] = useState("");
  const [activeFilter, setActiveFilter] = useState<CouponFilter>("all");
  const [sortBy, setSortBy] = useState<CouponSort>("newest");
  const [formState, setFormState] = useState<FormState>({ open: false, mode: "create", coupon: null });
  const [selectedCoupon, setSelectedCoupon] = useState<Coupon | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filteredCoupons = useMemo(() => {
    const query = searchValue.trim().toLowerCase();
    const filtered = coupons.filter((coupon) => {
      if (!filterCoupons(coupon, activeFilter)) {
        return false;
      }

      if (!query) {
        return true;
      }

      return coupon.code.toLowerCase().includes(query) || coupon.title.toLowerCase().includes(query);
    });

    return sortCoupons(filtered, sortBy);
  }, [activeFilter, coupons, searchValue, sortBy]);

  const closeForm = () => {
    setFormState({ open: false, mode: "create", coupon: null });
  };

  const handleDelete = async (coupon: Coupon) => {
    if (!user?.uid) {
      setActionError("Admin session is invalid. Please sign in again.");
      return;
    }

    const confirmed = window.confirm(`Delete coupon ${coupon.code}?`);
    if (!confirmed) {
      return;
    }

    try {
      setActionError(null);
      await deleteCoupon(coupon.id, user.uid);
      if (selectedCoupon?.id === coupon.id) {
        setSelectedCoupon(null);
      }
    } catch (err) {
      setActionError(getSafeErrorMessage(err, "Unable to delete coupon."));
    }
  };

  const handleDuplicate = async (coupon: Coupon) => {
    try {
      setActionError(null);
      await duplicateCoupon(coupon);
    } catch (err) {
      setActionError(getSafeErrorMessage(err, "Unable to duplicate coupon."));
    }
  };

  const handleToggleActive = async (coupon: Coupon) => {
    if (!user?.uid) {
      setActionError("Admin session is invalid. Please sign in again.");
      return;
    }

    try {
      setActionError(null);
      await toggleCouponActive(coupon.id, !coupon.isActive, user.uid);
    } catch (err) {
      setActionError(getSafeErrorMessage(err, "Unable to update coupon status."));
    }
  };

  if (!isConfigured) {
    return (
      <section className="rounded-2xl border border-red-500/40 bg-red-500/10 p-6 text-red-100">
        <h2 className="text-xl font-semibold">Firestore not configured</h2>
        <p className="mt-2 text-sm text-red-100/80">
          Coupons management requires NEXT_PUBLIC_FIREBASE_* environment variables.
        </p>
      </section>
    );
  }

  if (loading) {
    return <CouponsSkeleton />;
  }

  return (
    <section className="space-y-4">
      {error || actionError ? (
        <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-100">
          {actionError ?? error}
        </div>
      ) : null}

      <CouponAnalytics stats={stats} />

      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={() => setFormState({ open: true, mode: "create", coupon: null })}
          className="inline-flex h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#FF6B00] to-[#E53935] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(255,107,0,0.28)] transition duration-300 hover:brightness-110"
        >
          Add Coupon
        </button>
      </div>

      <div className="grid gap-3">
        <CouponSearch value={searchValue} onChange={setSearchValue} />
        <CouponFilters
          activeFilter={activeFilter}
          sortBy={sortBy}
          onFilterChange={setActiveFilter}
          onSortChange={setSortBy}
        />
      </div>

      {filteredCoupons.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#141414]/92 px-6 py-14 text-center shadow-[0_14px_38px_rgba(0,0,0,0.35)]">
          <p className="text-lg font-medium text-white/85">No coupons found</p>
          <p className="mt-2 text-sm text-white/60">Try updating your search or create a new coupon.</p>
        </div>
      ) : (
        <CouponTable
          coupons={filteredCoupons}
          busyId={busyId}
          onEdit={(coupon) => setFormState({ open: true, mode: "edit", coupon })}
          onDuplicate={(coupon) => void handleDuplicate(coupon)}
          onToggleActive={(coupon) => void handleToggleActive(coupon)}
          onDelete={(coupon) => void handleDelete(coupon)}
          onView={setSelectedCoupon}
        />
      )}

      <CouponForm
        key={`${formState.mode}-${formState.coupon?.id ?? "new"}-${formState.open ? "open" : "closed"}`}
        open={formState.open}
        mode={formState.mode}
        initialValues={formState.coupon ? toCouponFormValues(formState.coupon) : undefined}
        onClose={closeForm}
        onSubmit={async (values, bannerFile) => {
            if (!user?.uid) {
              throw new Error("Admin session is invalid. Please sign in again.");
            }

          await saveCoupon({
              adminUid: user.uid,
            values,
            bannerFile,
            editId: formState.coupon?.id,
            existingBanner: formState.coupon?.bannerImage,
          });
        }}
      />

      <CouponDrawer
        coupon={selectedCoupon}
        usage={usage}
        onClose={() => setSelectedCoupon(null)}
      />
    </section>
  );
}
