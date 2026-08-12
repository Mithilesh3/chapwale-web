"use client";

import { useMemo, useState } from "react";
import { useAdminAuth } from "../../../hooks/use-admin-auth";
import { useCustomers } from "../../../hooks/use-customers";
import {
  deriveCustomerStats,
  sortCustomers,
  type CustomerListFilter,
  type CustomerSort,
  type CustomerSummary,
} from "../../../lib/admin/customers";
import { getSafeErrorMessage } from "../../../lib/auth-errors";
import CustomerCard from "./CustomerCard";
import CustomerFilters from "./CustomerFilters";
import CustomerSearch from "./CustomerSearch";
import CustomerTable from "./CustomerTable";

function CustomersSkeleton() {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-white/10 bg-[#141414]/92 p-4">
        <div className="h-11 w-full animate-pulse rounded-xl bg-white/10 md:max-w-sm" />
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={`customer-filter-skeleton-${index}`} className="h-10 animate-pulse rounded-xl bg-white/10" />
          ))}
        </div>
      </div>
      <div className="rounded-2xl border border-white/10 bg-[#141414]/92 p-4">
        {Array.from({ length: 7 }).map((_, index) => (
          <div key={`customer-row-skeleton-${index}`} className="mb-2 h-12 animate-pulse rounded-lg bg-white/10" />
        ))}
      </div>
    </div>
  );
}

export default function CustomersManagement() {
  const { adminProfile } = useAdminAuth();
  const [searchValue, setSearchValue] = useState("");
  const [filter, setFilter] = useState<CustomerListFilter>("all");
  const [sort, setSort] = useState<CustomerSort>("recent-activity");
  const [actionError, setActionError] = useState<string | null>(null);

  const {
    customers,
    loading,
    error,
    isConfigured,
    updatingCustomerId,
    vipThreshold,
    setVipThreshold,
    setCustomerBlocked,
    exportCustomersCsv,
  } = useCustomers({ searchValue, filter });

  const visibleCustomers = useMemo(() => sortCustomers(customers, sort), [customers, sort]);
  const stats = useMemo(() => deriveCustomerStats(visibleCustomers, vipThreshold), [visibleCustomers, vipThreshold]);

  const handleToggleBlock = async (customer: CustomerSummary) => {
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
    return <CustomersSkeleton />;
  }

  return (
    <section className="space-y-4">
      {error || actionError ? (
        <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-100">
          {actionError ?? error}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-xl border border-white/10 bg-[#141414]/92 p-3">
          <p className="text-xs uppercase tracking-[0.12em] text-white/50">Customers</p>
          <p className="mt-1 text-2xl font-semibold text-white">{stats.totalCustomers}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#141414]/92 p-3">
          <p className="text-xs uppercase tracking-[0.12em] text-white/50">Active</p>
          <p className="mt-1 text-2xl font-semibold text-white">{stats.activeCustomers}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#141414]/92 p-3">
          <p className="text-xs uppercase tracking-[0.12em] text-white/50">Blocked</p>
          <p className="mt-1 text-2xl font-semibold text-white">{stats.blockedCustomers}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#141414]/92 p-3">
          <p className="text-xs uppercase tracking-[0.12em] text-white/50">VIP</p>
          <p className="mt-1 text-2xl font-semibold text-white">{stats.vipCustomers}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#141414]/92 p-3">
          <p className="text-xs uppercase tracking-[0.12em] text-white/50">Active Orders</p>
          <p className="mt-1 text-2xl font-semibold text-white">{stats.customersWithActiveOrders}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#141414]/92 p-4 shadow-[0_14px_38px_rgba(0,0,0,0.35)]">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <CustomerSearch value={searchValue} onChange={setSearchValue} />
            <button
              type="button"
              onClick={() => exportCustomersCsv(visibleCustomers)}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-white/20 px-4 text-sm font-semibold text-white transition hover:border-[#FF6B00]"
            >
              Export CSV
            </button>
          </div>
          <CustomerFilters
            filter={filter}
            sort={sort}
            vipThreshold={vipThreshold}
            onFilterChange={setFilter}
            onSortChange={setSort}
            onVipThresholdChange={setVipThreshold}
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#141414]/92 shadow-[0_14px_38px_rgba(0,0,0,0.35)]">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-white/50">Realtime Customers</p>
            <h2 className="mt-1 text-lg font-semibold text-white sm:text-xl">Customer Management</h2>
          </div>
          <div className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs text-white/70 sm:text-sm">
            Showing {visibleCustomers.length}
          </div>
        </div>

        {visibleCustomers.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-lg font-medium text-white/85">No customers found</p>
            <p className="mt-2 text-sm text-white/60">Try changing your search query or filters.</p>
          </div>
        ) : (
          <>
            <div className="hidden lg:block">
              <CustomerTable
                customers={visibleCustomers}
                vipThreshold={vipThreshold}
                updatingCustomerId={updatingCustomerId}
                onToggleBlock={(customer) => void handleToggleBlock(customer)}
              />
            </div>
            <div className="space-y-3 p-4 lg:hidden">
              {visibleCustomers.map((customer) => (
                <CustomerCard
                  key={customer.uid}
                  customer={customer}
                  vipThreshold={vipThreshold}
                  updating={updatingCustomerId === customer.uid}
                  onToggleBlock={(selected) => void handleToggleBlock(selected)}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
