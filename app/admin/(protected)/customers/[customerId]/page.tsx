import dynamic from "next/dynamic";

const CustomerDetailsManagement = dynamic(
  () => import("../../../../../components/admin/customers/customer-details-management"),
  {
    loading: () => <div className="h-56 animate-pulse rounded-2xl border border-white/10 bg-[#141414]/92" />,
  }
);

type CustomerDetailsPageProps = {
  params: Promise<{
    customerId: string;
  }>;
};

export default async function AdminCustomerDetailsPage({ params }: CustomerDetailsPageProps) {
  const resolvedParams = await params;

  return <CustomerDetailsManagement customerId={decodeURIComponent(resolvedParams.customerId)} />;
}
