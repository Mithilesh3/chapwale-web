import { type CategorySales } from "../../../hooks/use-analytics";

type CategoryTableProps = {
  rows: CategorySales[];
};

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

export default function CategoryTable({ rows }: CategoryTableProps) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#141414]/92">
      <div className="border-b border-white/10 px-4 py-4 sm:px-6">
        <h3 className="text-lg font-semibold text-white">Category Sales</h3>
      </div>

      {rows.length === 0 ? (
        <div className="px-6 py-12 text-center text-sm text-white/60">No category data in selected range.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-white/10 text-sm">
            <thead className="bg-white/[0.03] text-left text-xs uppercase tracking-[0.12em] text-white/55">
              <tr>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Orders</th>
                <th className="px-4 py-3 font-medium">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 text-white/80">
              {rows.map((row) => (
                <tr key={row.category}>
                  <td className="px-4 py-3 font-medium text-white">{row.category}</td>
                  <td className="px-4 py-3">{row.orders}</td>
                  <td className="px-4 py-3">{formatCurrency(row.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
