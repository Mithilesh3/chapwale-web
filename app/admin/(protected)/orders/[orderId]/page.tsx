import dynamic from "next/dynamic";

const OrderDetailsManagement = dynamic(
  () => import("../../../../../components/admin/order-details-management"),
  {
    loading: () => <div className="h-56 animate-pulse rounded-2xl border border-white/10 bg-[#141414]/92" />,
  }
);

type OrderDetailsPageProps = {
  params: Promise<{
    orderId: string;
  }>;
};

export default async function AdminOrderDetailsPage({ params }: OrderDetailsPageProps) {
  const resolvedParams = await params;

  return <OrderDetailsManagement orderId={decodeURIComponent(resolvedParams.orderId)} />;
}
