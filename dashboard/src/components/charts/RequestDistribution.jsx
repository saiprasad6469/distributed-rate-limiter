import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
} from "recharts";

const COLORS = ["#22c55e", "#f97316"];

export default function RequestDistribution({ metrics }) {
  const distributionData = [
    {
      name: "Allowed",
      value: metrics?.allowed_requests ?? 0,
    },
    {
      name: "Blocked",
      value: metrics?.blocked_requests ?? 0,
    },
  ];

  const total = distributionData.reduce(
    (sum, item) => sum + item.value,
    0
  );

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5">
      <h2 className="text-lg font-semibold text-white">
        Request Distribution
      </h2>

      <p className="mb-6 mt-1 text-sm text-slate-400">
        Live allowed vs blocked requests
      </p>

      <div className="h-72 w-full">
        {total === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-500">
            No requests recorded yet.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={distributionData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={65}
                outerRadius={100}
                paddingAngle={4}
              >
                {distributionData.map((entry, index) => (
                  <Cell
                    key={entry.name}
                    fill={COLORS[index]}
                  />
                ))}
              </Pie>

              <Tooltip
                contentStyle={{
                  backgroundColor: "#0f172a",
                  border: "1px solid #334155",
                  borderRadius: "8px",
                  color: "#fff",
                }}
              />

              <Legend />
            </PieChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}