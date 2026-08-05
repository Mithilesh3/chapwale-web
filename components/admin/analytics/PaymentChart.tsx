import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { type PaymentSlice } from "../../../hooks/use-analytics";

type PaymentChartProps = {
  data: PaymentSlice[];
};

const PIE_COLORS = ["#FF6B00", "#6F8BFF"];

export default function PaymentChart({ data }: PaymentChartProps) {
  return (
    <section className="rounded-2xl border border-white/10 bg-[#141414]/92 p-5">
      <h3 className="text-lg font-semibold text-white">Payment Breakdown</h3>
      <div className="mt-4 h-72">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="label"
              cx="50%"
              cy="50%"
              outerRadius={90}
              innerRadius={55}
              paddingAngle={2}
            >
              {data.map((entry, index) => (
                <Cell key={entry.label} fill={PIE_COLORS[index % PIE_COLORS.length]} />
              ))}
            </Pie>
            <Legend formatter={(value) => <span style={{ color: "rgba(255,255,255,0.8)" }}>{value}</span>} />
            <Tooltip
              formatter={(value, name) => [Number(value), name]}
              contentStyle={{
                background: "#101010",
                border: "1px solid rgba(255,255,255,0.15)",
                borderRadius: 12,
                color: "white",
              }}
              labelStyle={{ color: "rgba(255,255,255,0.85)" }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
