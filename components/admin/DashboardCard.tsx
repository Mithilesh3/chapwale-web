type DashboardCardProps = {
  title: string;
  value: string;
};

export default function DashboardCard({ title, value }: DashboardCardProps) {
  return (
    <article className="rounded-2xl border border-white/10 bg-[#151515]/90 p-4 shadow-[0_14px_35px_rgba(0,0,0,0.34)] sm:p-5">
      <p className="text-xs uppercase tracking-[0.18em] text-white/55">{title}</p>
      <p className="mt-3 text-2xl font-bold text-white">{value}</p>
    </article>
  );
}
