import dynamic from "next/dynamic";

const KitchenBoard = dynamic(
  () => import("../../../../components/admin/kitchen/KitchenBoard"),
  {
    loading: () => (
      <div className="h-56 animate-pulse rounded-2xl border border-white/10 bg-[#141414]/92" />
    ),
  }
);

export default function AdminKitchenPage() {
  return <KitchenBoard />;
}
