
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

const benchmarkRuns = [
  {
    algorithm: "Token Bucket",
    run: 1,
    rps: 131.16,
    average: 359.36,
    p95: 997.71,
    p99: 1388.48,
  },
  {
    algorithm: "Token Bucket",
    run: 2,
    rps: 120.69,
    average: 385.69,
    p95: 992.65,
    p99: 1591.57,
  },
  {
    algorithm: "Token Bucket",
    run: 3,
    rps: 119.29,
    average: 396.12,
    p95: 1009.91,
    p99: 1641.55,
  },
  {
    algorithm: "Sliding Window",
    run: 1,
    rps: 71.34,
    average: 660.23,
    p95: 2006.54,
    p99: 2852.97,
  },
  {
    algorithm: "Sliding Window",
    run: 2,
    rps: 111.23,
    average: 423.24,
    p95: 1212.83,
    p99: 1711.02,
  },
  {
    algorithm: "Sliding Window",
    run: 3,
    rps: 123.10,
    average: 383.09,
    p95: 1057.45,
    p99: 1438.14,
  },
];

const averages = [
  {
    algorithm: "Token Bucket",
    rps: 123.71,
    average: 380.39,
    p95: 1000.09,
    p99: 1540.53,
  },
  {
    algorithm: "Sliding Window",
    rps: 101.89,
    average: 488.85,
    p95: 1425.61,
    p99: 2000.71,
  },
];

const latencyData = [
  {
    metric: "Average",
    tokenBucket: 380.39,
    slidingWindow: 488.85,
  },
  {
    metric: "P95",
    tokenBucket: 1000.09,
    slidingWindow: 1425.61,
  },
  {
    metric: "P99",
    tokenBucket: 1540.53,
    slidingWindow: 2000.71,
  },
];

const chartTooltipStyle = {
  background: "#0f172a",
  border: "1px solid #334155",
  borderRadius: "10px",
  color: "#fff",
};

function SummaryCard({ title, value, unit, description }) {
  return (
    <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-5">
      <p className="text-sm text-slate-400">{title}</p>
      <h3 className="mt-3 text-2xl font-bold text-white">
        {value} {unit}
      </h3>
      <p className="mt-2 text-xs text-slate-500">{description}</p>
    </div>
  );
}

export default function BenchmarkComparison() {
  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white">
          Algorithm Benchmark Comparison
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Historical performance across three benchmark runs per algorithm.
          Each run processed 500 requests at concurrency 50.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Token Bucket Throughput"
          value="123.71"
          unit="RPS"
          description="Average across 3 runs"
        />
        <SummaryCard
          title="Sliding Window Throughput"
          value="101.89"
          unit="RPS"
          description="Average across 3 runs"
        />
        <SummaryCard
          title="Token Bucket Avg Latency"
          value="380.39"
          unit="ms"
          description="Average across 3 runs"
        />
        <SummaryCard
          title="Sliding Window Avg Latency"
          value="488.85"
          unit="ms"
          description="Average across 3 runs"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5">
          <h3 className="mb-1 font-semibold text-white">
            Throughput Comparison
          </h3>
          <p className="mb-5 text-xs text-slate-500">
            Higher throughput is better.
          </p>

          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={averages}>
              <CartesianGrid strokeDasharray="3 3" stroke="#263244" />
              <XAxis
                dataKey="algorithm"
                stroke="#94a3b8"
                tick={{ fontSize: 11 }}
              />
              <YAxis stroke="#94a3b8" />
              <Tooltip
                contentStyle={chartTooltipStyle}
                formatter={(value) => [`${value} RPS`, "Throughput"]}
              />
              <Bar
                dataKey="rps"
                name="Requests per second"
                fill="#f97316"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5">
          <h3 className="mb-1 font-semibold text-white">
            Latency Percentile Comparison
          </h3>
          <p className="mb-5 text-xs text-slate-500">
            Lower latency is better. Values in milliseconds.
          </p>

          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={latencyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#263244" />
              <XAxis dataKey="metric" stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" />
              <Tooltip
                contentStyle={chartTooltipStyle}
                formatter={(value) => [`${value} ms`, "Latency"]}
              />
              <Legend />
              <Bar
                dataKey="tokenBucket"
                name="Token Bucket"
                fill="#f97316"
                radius={[5, 5, 0, 0]}
              />
              <Bar
                dataKey="slidingWindow"
                name="Sliding Window"
                fill="#8b5cf6"
                radius={[5, 5, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5">
        <h3 className="mb-1 font-semibold text-white">
          Individual Benchmark Results
        </h3>
        <p className="mb-5 text-xs text-slate-500">
          Three measured runs for each algorithm.
        </p>

        <table className="w-full min-w-[650px] text-left text-sm">
          <thead className="border-b border-white/10 text-slate-400">
            <tr>
              <th className="p-3">Algorithm</th>
              <th className="p-3">Run</th>
              <th className="p-3">RPS</th>
              <th className="p-3">Average</th>
              <th className="p-3">P95</th>
              <th className="p-3">P99</th>
            </tr>
          </thead>
          <tbody>
            {benchmarkRuns.map((item) => (
              <tr
                key={`${item.algorithm}-${item.run}`}
                className="border-b border-white/[0.05] text-slate-300"
              >
                <td className="p-3">{item.algorithm}</td>
                <td className="p-3">{item.run}</td>
                <td className="p-3">{item.rps}</td>
                <td className="p-3">{item.average} ms</td>
                <td className="p-3">{item.p95} ms</td>
                <td className="p-3">{item.p99} ms</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs leading-relaxed text-slate-500">
        Results are historical benchmark measurements, not live gateway
        metrics. Three runs were conducted per algorithm at 500 requests
        and concurrency 50. These results should not be generalized to
        other workloads without further testing.
      </p>
    </section>
  );
}
