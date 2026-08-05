import dynamic from "next/dynamic";

const CouponsManagement = dynamic(
  () => import("../../../../components/admin/coupons/coupons-management"),
  {
    loading: () => <div className="h-56 animate-pulse rounded-2xl border border-white/10 bg-[#141414]/92" />,
  }
);

export default function AdminCouponsPage() {
  return <CouponsManagement />;
}
