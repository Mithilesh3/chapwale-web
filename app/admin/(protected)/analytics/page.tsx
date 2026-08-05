import dynamic from "next/dynamic";

const AnalyticsManagement = dynamic(
  () => import("../../../../components/admin/analytics/analytics-management"),
  {
    loading: () => <div className="h-56 animate-pulse rounded-2xl border border-white/10 bg-[#141414]/92" />,
  }
);

export default function AdminAnalyticsPage() {
  return <AnalyticsManagement />;
}
