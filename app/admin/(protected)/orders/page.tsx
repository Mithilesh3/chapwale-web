import dynamic from "next/dynamic";

const LiveOrdersManagement = dynamic(
  () => import("../../../../components/admin/live-orders-management"),
  {
    loading: () => <div className="h-56 animate-pulse rounded-2xl border border-white/10 bg-[#141414]/92" />,
  }
);

export default function AdminOrdersPage() {
  return <LiveOrdersManagement />;
}
