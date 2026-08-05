import { type AnalyticsSummary } from "../../../hooks/use-analytics";

type AnalyticsCardsProps = {
  summary: AnalyticsSummary;
};

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function Card({ label, value }: { label: string; value: string }) {
  return (
    <article className="rounded-2xl border border-white/10 bg-[#151515]/85 p-4 shadow-[0_14px_35px_rgba(0,0,0,0.34)] sm:p-5">
      <p className="text-xs uppercase tracking-[0.16em] text-white/50">{label}</p>
      <p className="mt-3 text-xl font-bold text-white sm:text-2xl">{value}</p>
    </article>
  );
}

export default function AnalyticsCards({ summary }: AnalyticsCardsProps) {
  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Card label="Today's Revenue" value={formatCurrency(summary.totalRevenue)} />
      <Card label="Today's Orders" value={String(summary.totalOrders)} />
      <Card label="Completed Orders" value={String(summary.completedOrders)} />
      <Card label="Pending Orders" value={String(summary.pendingOrders)} />
      <Card label="Cancelled Orders" value={String(summary.cancelledOrders)} />
      <Card label="Average Order Value" value={formatCurrency(summary.averageOrderValue)} />
      <Card label="Online Payments" value={String(summary.onlinePayments)} />
      <Card label="Cash On Delivery" value={String(summary.cashOnDelivery)} />
    </section>
  );
}
