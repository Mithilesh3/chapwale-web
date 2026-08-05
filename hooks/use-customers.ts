"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import {
  ACTIVE_ORDER_STATUSES,
  DEFAULT_VIP_THRESHOLD,
  buildCustomerList,
  buildCustomerMetrics,
  extractActiveOrder,
  extractBlockedSnapshot,
  extractNotes,
  toLower,
  type AdminCustomer,
  type CustomerAddressRecord,
  type CustomerListFilter,
  type CustomerOrderSource,
  type CustomerOrderSummary,
  type CustomerSummary,
} from "../lib/admin/customers";

export type UseCustomersValue = {
  customers: CustomerSummary[];
  loading: boolean;
  error: string | null;
  isConfigured: boolean;
  updatingCustomerId: string | null;
  vipThreshold: number;
  setVipThreshold: (value: number) => void;
  setCustomerBlocked: (params: {
    uid: string;
    blocked: boolean;
    reason: string;
    adminUid: string;
  }) => Promise<void>;
  saveCustomerNote: (uid: string, note: string, adminUid: string) => Promise<void>;
  exportCustomersCsv: (rows?: CustomerSummary[]) => void;
};

export type UseCustomerDetailsValue = {
  customer: CustomerSummary | null;
  orders: CustomerOrderSummary[];
  addresses: CustomerAddressRecord[];
  metrics: ReturnType<typeof buildCustomerMetrics>;
  loading: boolean;
  error: string | null;
  isConfigured: boolean;
  updatingCustomerId: string | null;
  setCustomerBlocked: (params: {
    uid: string;
    blocked: boolean;
    reason: string;
    adminUid: string;
  }) => Promise<void>;
  saveCustomerNote: (uid: string, note: string, adminUid: string) => Promise<void>;
};

function parseDate(value: unknown): Date | null {
  if (value instanceof Timestamp) {
    return value.toDate();
  }

  if (value instanceof Date) {
    return value;
  }

  return null;
}

function parseNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function parseOrder(snapshot: QueryDocumentSnapshot<DocumentData>): CustomerOrderSource {
  const data = snapshot.data();

  return {
    id: snapshot.id,
    customerUid: typeof data.customerUid === "string" ? data.customerUid : "",
    orderNumber: typeof data.orderNumber === "string" ? data.orderNumber : snapshot.id,
    customerName: typeof data.customerName === "string" ? data.customerName : "Guest",
    phone: typeof data.phone === "string" ? data.phone : "",
    grandTotal: parseNumber(data.grandTotal ?? data.total),
    createdAt: parseDate(data.createdAt),
    orderStatus: typeof data.orderStatus === "string" ? data.orderStatus : "Unknown",
    paymentStatus: typeof data.paymentStatus === "string" ? data.paymentStatus : "Unknown",
  };
}

function parseCustomerData(id: string, data: Record<string, unknown>): AdminCustomer {
  const fullName = typeof data.fullName === "string" ? data.fullName : "";
  const name = typeof data.name === "string" && data.name.trim().length > 0 ? data.name : fullName;
  const blockedSnapshot = extractBlockedSnapshot(data);

  return {
    uid: id,
    name: name.trim() || "Customer",
    phone: typeof data.phone === "string" ? data.phone : "",
    email: typeof data.email === "string" ? data.email : "",
    createdAt: parseDate(data.createdAt),
    lastLogin: parseDate(data.lastLogin),
    blocked: blockedSnapshot.blocked,
    blockedReason: blockedSnapshot.blockedReason,
    blockedAt: blockedSnapshot.blockedAt,
    blockedBy: blockedSnapshot.blockedBy,
    notes: extractNotes(data),
  };
}

function parseCustomer(snapshot: QueryDocumentSnapshot<DocumentData>): AdminCustomer {
  return parseCustomerData(snapshot.id, snapshot.data() as Record<string, unknown>);
}

function useCustomerActions() {
  const [updatingCustomerId, setUpdatingCustomerId] = useState<string | null>(null);

  const setCustomerBlocked = useCallback(async (payload: {
    uid: string;
    blocked: boolean;
    reason: string;
    adminUid: string;
  }) => {
    if (!db) {
      throw new Error("Firestore is not configured.");
    }

    if (!payload.uid.trim()) {
      throw new Error("Only registered customers can be blocked or unblocked.");
    }

    if (!payload.adminUid.trim()) {
      throw new Error("Admin session is invalid. Please sign in again.");
    }

    const reason = payload.reason.trim();

    if (payload.blocked && reason.length === 0) {
      throw new Error("Blocked reason is required.");
    }

    setUpdatingCustomerId(payload.uid);
    try {
      await updateDoc(doc(db, "customers", payload.uid), {
        blocked: payload.blocked,
        isBlocked: payload.blocked,
        blockedReason: payload.blocked ? reason : "",
        blockedAt: payload.blocked ? serverTimestamp() : null,
        blockedBy: payload.blocked ? payload.adminUid : "",
        updatedAt: serverTimestamp(),
      });
    } finally {
      setUpdatingCustomerId(null);
    }
  }, []);

  const saveCustomerNote = useCallback(async (uid: string, note: string, adminUid: string) => {
    if (!db) {
      throw new Error("Firestore is not configured.");
    }

    if (!uid.trim()) {
      throw new Error("Customer ID is missing.");
    }

    if (!adminUid.trim()) {
      throw new Error("Admin session is invalid. Please sign in again.");
    }

    const normalized = note.trim();

    setUpdatingCustomerId(uid);
    try {
      await updateDoc(doc(db, "customers", uid), {
        notes: normalized,
        updatedAt: serverTimestamp(),
        updatedBy: adminUid,
      });
    } finally {
      setUpdatingCustomerId(null);
    }
  }, []);

  return {
    updatingCustomerId,
    setCustomerBlocked,
    saveCustomerNote,
  };
}

function matchesCustomerSearch(customer: CustomerSummary, searchValue: string): boolean {
  const query = toLower(searchValue);

  if (!query) {
    return true;
  }

  return (
    toLower(customer.name).includes(query) ||
    toLower(customer.phone).includes(query) ||
    toLower(customer.email).includes(query)
  );
}

function matchesFilter(customer: CustomerSummary, filter: CustomerListFilter, vipThreshold: number): boolean {
  if (filter === "all") {
    return true;
  }

  if (filter === "active") {
    return !customer.blocked;
  }

  if (filter === "active-orders") {
    return customer.activeOrdersCount > 0;
  }

  return customer.lifetimeSpent >= vipThreshold;
}

function csvCell(value: string | number): string {
  const raw = String(value ?? "");
  const escaped = raw.replace(/"/g, '""');
  return `"${escaped}"`;
}

function downloadCsvFile(fileName: string, content: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function buildCsv(customers: CustomerSummary[]): string {
  const headers = [
    "Customer Name",
    "Phone Number",
    "Email",
    "Total Orders",
    "Lifetime Spending",
    "Last Order Date",
    "Current Active Order",
    "Status",
  ];

  const rows = customers.map((customer) => {
    const lastDate = customer.lastOrderDate ? customer.lastOrderDate.toISOString() : "-";
    const activeOrder = customer.currentActiveOrder?.orderNumber ?? "No Active Order";

    return [
      csvCell(customer.name),
      csvCell(customer.phone || "-"),
      csvCell(customer.email || "-"),
      csvCell(customer.lifetimeOrders),
      csvCell(customer.lifetimeSpent.toFixed(2)),
      csvCell(lastDate),
      csvCell(activeOrder),
      csvCell(customer.blocked ? "Blocked" : "Active"),
    ].join(",");
  });

  return [headers.map((header) => csvCell(header)).join(","), ...rows].join("\n");
}

export function useCustomers(params?: {
  searchValue?: string;
  filter?: CustomerListFilter;
}): UseCustomersValue {
  const isConfigured = db !== null;
  const [customerDocs, setCustomerDocs] = useState<AdminCustomer[]>([]);
  const [orderDocs, setOrderDocs] = useState<CustomerOrderSource[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(isConfigured);
  const [loadingOrders, setLoadingOrders] = useState(isConfigured);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [vipThreshold, setVipThreshold] = useState(DEFAULT_VIP_THRESHOLD);
  const { updatingCustomerId, setCustomerBlocked, saveCustomerNote } = useCustomerActions();

  useEffect(() => {
    if (!db) {
      return;
    }

    const customersQuery = query(collection(db, "customers"), orderBy("lastLogin", "desc"));
    const ordersQuery = query(collection(db, "orders"), orderBy("createdAt", "desc"));

    const unsubscribeCustomers = onSnapshot(
      customersQuery,
      (snapshot) => {
        setCustomerDocs(snapshot.docs.map(parseCustomer));
        setRuntimeError(null);
        setLoadingCustomers(false);
      },
      () => {
        setRuntimeError("Unable to load customer profiles in real time.");
        setLoadingCustomers(false);
      }
    );

    const unsubscribeOrders = onSnapshot(
      ordersQuery,
      (snapshot) => {
        setOrderDocs(snapshot.docs.map(parseOrder));
        setRuntimeError(null);
        setLoadingOrders(false);
      },
      () => {
        setRuntimeError("Unable to load customers in real time.");
        setLoadingOrders(false);
      }
    );

    return () => {
      unsubscribeCustomers();
      unsubscribeOrders();
    };
  }, []);

  const error = useMemo(() => {
    if (!isConfigured) {
      return "Firestore is not configured.";
    }

    return runtimeError;
  }, [isConfigured, runtimeError]);

  const customers = useMemo(() => {
    const all = buildCustomerList(customerDocs, orderDocs);
    const searchValue = params?.searchValue ?? "";
    const filter = params?.filter ?? "all";

    return all.filter((customer) => {
      if (!matchesCustomerSearch(customer, searchValue)) {
        return false;
      }

      return matchesFilter(customer, filter, vipThreshold);
    });
  }, [customerDocs, orderDocs, params?.filter, params?.searchValue, vipThreshold]);

  const exportCustomersCsv = useCallback((rows?: CustomerSummary[]) => {
    const targetRows = rows ?? customers;
    const csv = buildCsv(targetRows);
    downloadCsvFile(`chaapwale-customers-${Date.now()}.csv`, csv);
  }, [customers]);

  return {
    customers,
    loading: loadingCustomers || loadingOrders,
    error,
    isConfigured,
    updatingCustomerId,
    vipThreshold,
    setVipThreshold,
    setCustomerBlocked,
    saveCustomerNote,
    exportCustomersCsv,
  };
}

function mapAddressDoc(snapshot: QueryDocumentSnapshot<DocumentData>): CustomerAddressRecord {
  const data = snapshot.data() as Record<string, unknown>;

  return {
    id: snapshot.id,
    label: data.label === "Work" || data.label === "Other" ? data.label : "Home",
    fullAddress: typeof data.fullAddress === "string" ? data.fullAddress : "",
    landmark: typeof data.landmark === "string" ? data.landmark : "",
    isDefault: Boolean(data.isDefault),
  };
}

export function useCustomerDetails(customerId: string): UseCustomerDetailsValue {
  const isConfigured = db !== null;
  const [customer, setCustomer] = useState<CustomerSummary | null>(null);
  const [orders, setOrders] = useState<CustomerOrderSummary[]>([]);
  const [addresses, setAddresses] = useState<CustomerAddressRecord[]>([]);
  const [loading, setLoading] = useState(isConfigured);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const { updatingCustomerId, setCustomerBlocked, saveCustomerNote } = useCustomerActions();

  useEffect(() => {
    if (!db || !customerId.trim()) {
      return;
    }

    let currentCustomer: AdminCustomer | null = null;
    let currentOrders: CustomerOrderSource[] = [];

    const emit = () => {
      if (!currentCustomer) {
        setCustomer(null);
        setOrders([]);
        return;
      }

      const list = buildCustomerList([currentCustomer], currentOrders);
      const next = list[0] ?? null;
      setCustomer(next);
      setOrders(next?.orders ?? []);
      setLoading(false);
    };

    const customerRef = doc(db, "customers", customerId);
    const unsubscribeCustomer = onSnapshot(
      customerRef,
      (snapshot) => {
        if (!snapshot.exists()) {
          currentCustomer = null;
          setRuntimeError("Customer not found.");
          setLoading(false);
          return;
        }

        currentCustomer = parseCustomerData(snapshot.id, snapshot.data() as Record<string, unknown>);
        setRuntimeError(null);
        emit();
      },
      () => {
        setRuntimeError("Unable to load customer profile.");
        setLoading(false);
      }
    );

    const ordersQuery = query(collection(db, "orders"), orderBy("createdAt", "desc"));
    const unsubscribeOrders = onSnapshot(
      ordersQuery,
      (snapshot) => {
        currentOrders = snapshot.docs
          .map(parseOrder)
          .filter((order) => order.customerUid === customerId);
        emit();
      },
      () => {
        setRuntimeError("Unable to load customer orders.");
      }
    );

    const addressesQuery = query(collection(db, "customers", customerId, "addresses"), orderBy("updatedAt", "desc"));
    const unsubscribeAddresses = onSnapshot(
      addressesQuery,
      (snapshot) => {
        setAddresses(snapshot.docs.map(mapAddressDoc));
      },
      () => {
        setRuntimeError("Unable to load customer addresses.");
      }
    );

    return () => {
      unsubscribeCustomer();
      unsubscribeOrders();
      unsubscribeAddresses();
    };
  }, [customerId]);

  const metrics = useMemo(() => buildCustomerMetrics(orders), [orders]);

  return {
    customer,
    orders,
    addresses,
    metrics,
    loading,
    error: isConfigured ? runtimeError : "Firestore is not configured.",
    isConfigured,
    updatingCustomerId,
    setCustomerBlocked,
    saveCustomerNote,
  };
}

export { ACTIVE_ORDER_STATUSES, DEFAULT_VIP_THRESHOLD, extractActiveOrder };
