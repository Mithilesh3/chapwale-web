import dynamic from "next/dynamic";

const AdminDashboard = dynamic(() => import("../../../../components/admin/admin-dashboard"), {
  loading: () => <div className="h-56 animate-pulse rounded-2xl border border-white/10 bg-[#141414]/92" />,
});

export default function AdminDashboardPage() {
  return <AdminDashboard />;
}
