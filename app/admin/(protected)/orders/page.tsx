import dynamic from "next/dynamic";
import { Suspense } from "react";

const loadingPlaceholder = <div className="h-56 animate-pulse rounded-2xl border border-white/10 bg-[#141414]/92" />;

const LiveOrdersManagement = dynamic(
  () => import("../../../../components/admin/live-orders-management"),
  {
    loading: () => loadingPlaceholder,
  }
);

export default function AdminOrdersPage() {
  // The orders screen reads ?status= (dashboard links), which needs a Suspense boundary.
  return (
    <Suspense fallback={loadingPlaceholder}>
      <LiveOrdersManagement />
    </Suspense>
  );
}
