import dynamic from "next/dynamic";

const CustomersManagement = dynamic(
  () => import("../../../../components/admin/customers/customers-management"),
  {
    loading: () => <div className="h-56 animate-pulse rounded-2xl border border-white/10 bg-[#141414]/92" />,
  }
);

export default function AdminCustomersPage() {
  return <CustomersManagement />;
}
