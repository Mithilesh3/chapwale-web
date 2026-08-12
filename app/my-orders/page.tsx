"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "../../components/layout/navbar";
import Footer from "../../components/layout/footer";
import { NAVBAR_TOTAL_OFFSET_PX } from "../../components/layout/navbar-constants";
import NotificationToast from "../../components/notifications/NotificationToast";
import { useCustomerAuth } from "../../hooks/use-customer-auth";
import { useMyOrders } from "../../hooks/use-my-orders";
import { getOrderBucket } from "../../lib/my-orders";
import OrdersSkeleton from "../../components/my-orders/orders-skeleton";
import OrderCard from "../../components/my-orders/order-card";

export default function MyOrdersPage() {
  const router = useRouter();
  const { loading: authLoading, isAuthenticated, user, openAuthDrawer } = useCustomerAuth();
  const redirectOpenedRef = useRef(false);
  const [searchValue, setSearchValue] = useState("");
  const toastIdRef = useRef(0);
  const {
    orders,
    loading,
    error,
    actionError,
    reorderingOrderId,
    reorder,
    clearActionFeedback,
  } = useMyOrders(user?.uid ?? null);
  const [toasts, setToasts] = useState<Array<{ id: string; message: string }>>([]);

  const pushToast = (message: string) => {
    toastIdRef.current += 1;
    const id = `toast-${toastIdRef.current}`;
    setToasts((current) => [...current, { id, message }]);

    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, 2400);
  };

  const dismissToast = (id: string) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  };

  useEffect(() => {
    if (authLoading || isAuthenticated || redirectOpenedRef.current) {
      return;
    }

    redirectOpenedRef.current = true;
    openAuthDrawer({ preferredMethod: "phone", postLoginRedirect: "/my-orders" });
    router.replace("/");
  }, [authLoading, isAuthenticated, openAuthDrawer, router]);

  const searchedOrders = useMemo(() => {
    const query = searchValue.trim().toUpperCase();

    if (!query) {
      return orders;
    }

    return orders.filter((order) => order.orderNumber.toUpperCase().includes(query));
  }, [orders, searchValue]);

  const currentOrders = useMemo(
    () => searchedOrders.filter((order) => getOrderBucket(order.orderStatus) === "current"),
    [searchedOrders]
  );

  const previousOrders = useMemo(
    () => searchedOrders.filter((order) => getOrderBucket(order.orderStatus) === "previous"),
    [searchedOrders]
  );

  return (
    <>
      <Navbar />
      <section className="relative min-h-[70vh] bg-[#090909] px-4 pb-16 sm:px-6 lg:px-8" style={{ paddingTop: `${NAVBAR_TOTAL_OFFSET_PX}px` }}>
        <div className="mx-auto w-full max-w-5xl py-10">
          <article className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-[0_18px_40px_rgba(0,0,0,0.35)] backdrop-blur-md sm:p-8">
            <h1 className="text-3xl font-bold text-white">My Orders</h1>
            <p className="mt-2 text-sm text-white/70">Track current orders, view past orders, and quickly reorder your favorites.</p>

            <label className="mt-5 block max-w-sm space-y-2">
              <span className="text-xs uppercase tracking-[0.12em] text-white/55">Search by order number</span>
              <input
                value={searchValue}
                onChange={(event) => {
                  setSearchValue(event.target.value);
                  clearActionFeedback();
                }}
                placeholder="e.g. CW100245"
                className="h-11 w-full rounded-xl border border-white/15 bg-[#101010] px-3.5 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#FF6B00]"
              />
            </label>

            {error ? (
              <p className="mt-4 rounded-xl border border-rose-400/40 bg-rose-500/12 px-4 py-3 text-sm text-rose-100">{error}</p>
            ) : null}

            {actionError ? (
              <p className="mt-4 rounded-xl border border-rose-400/40 bg-rose-500/12 px-4 py-3 text-sm text-rose-100">{actionError}</p>
            ) : null}

            {loading || authLoading || !isAuthenticated ? (
              <div className="mt-6">
                <OrdersSkeleton />
              </div>
            ) : searchedOrders.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-white/20 bg-[#121212] px-5 py-8 text-center">
                <p className="text-lg font-semibold text-white">No orders found</p>
                <p className="mt-2 text-sm text-white/65">Try searching with a different order number, or place your first order.</p>
              </div>
            ) : (
              <div className="mt-6 space-y-6">
                <section>
                  <h2 className="text-lg font-semibold text-white">Current Orders</h2>
                  {currentOrders.length === 0 ? (
                    <p className="mt-2 text-sm text-white/60">No active orders right now.</p>
                  ) : (
                    <div className="mt-3 grid grid-cols-1 gap-3">
                      {currentOrders.map((order) => (
                        <OrderCard
                          key={order.id}
                          order={order}
                          reordering={reorderingOrderId === order.id}
                          onReorder={async () => {
                            const result = await reorder(order);

                            if (result.addedItems === 0) {
                              return;
                            }

                            pushToast("Previous order added to your cart.");

                            if (result.skippedItems > 0) {
                              pushToast("Some items are no longer available and were removed.");
                            }

                            window.setTimeout(() => {
                              router.push("/checkout");
                            }, 900);
                          }}
                        />
                      ))}
                    </div>
                  )}
                </section>

                <section>
                  <h2 className="text-lg font-semibold text-white">Previous Orders</h2>
                  {previousOrders.length === 0 ? (
                    <p className="mt-2 text-sm text-white/60">No previous orders yet.</p>
                  ) : (
                    <div className="mt-3 grid grid-cols-1 gap-3">
                      {previousOrders.map((order) => (
                        <OrderCard
                          key={order.id}
                          order={order}
                          reordering={reorderingOrderId === order.id}
                          onReorder={async () => {
                            const result = await reorder(order);

                            if (result.addedItems === 0) {
                              return;
                            }

                            pushToast("Previous order added to your cart.");

                            if (result.skippedItems > 0) {
                              pushToast("Some items are no longer available and were removed.");
                            }

                            window.setTimeout(() => {
                              router.push("/checkout");
                            }, 900);
                          }}
                        />
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}
          </article>
        </div>

        {toasts.map((toast, index) => (
          <NotificationToast
            key={toast.id}
            message={toast.message}
            onClose={() => dismissToast(toast.id)}
            offsetPx={20 + index * 86}
          />
        ))}
      </section>
      <Footer />
    </>
  );
}
