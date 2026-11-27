import dynamic from "next/dynamic";
import { redirect } from "next/navigation";
import { ADMIN_FEATURES } from "../../../../lib/admin/features";

const KitchenBoard = dynamic(
  () => import("../../../../components/admin/kitchen/KitchenBoard"),
  {
    loading: () => (
      <div className="h-56 animate-pulse rounded-2xl border border-white/10 bg-[#141414]/92" />
    ),
  }
);

export default function AdminKitchenPage() {
  // Kitchen is switched off for now (lib/admin/features.ts); its code is kept for later.
  if (!ADMIN_FEATURES.kitchen) {
    redirect("/admin/orders");
  }

  return <KitchenBoard />;
}
