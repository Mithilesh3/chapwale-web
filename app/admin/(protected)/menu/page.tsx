import dynamic from "next/dynamic";

const MenuManagement = dynamic(() => import("../../../../components/admin/menu/menu-management"), {
  loading: () => <div className="h-56 animate-pulse rounded-2xl border border-white/10 bg-[#141414]/92" />,
});

export default function AdminMenuPage() {
  return <MenuManagement />;
}
