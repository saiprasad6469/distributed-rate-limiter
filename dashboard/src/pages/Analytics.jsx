import BenchmarkComparison from "../components/BenchmarkComparison";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ShieldCheck,
  ShieldAlert,
  Clock,
  Gauge,
  Server,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";

import {
  fetchGatewayMetrics,
  fetchGatewayRequests,
} from "../services/api";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";

const COLORS = {
  allowed: "#10b981",
  blocked: "#f97316",
  latency: "#a78bfa",
};

function Analytics() {
  const [metrics, setMetrics] = useState(null);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);
  const requestInProgress = useRef(false);

  const loadAnalytics = useCallback(async (isActive = () => true) => {
  if (requestInProgress.current) return;

  requestInProgress.current = true;

  try {
    const [metricsResponse, requestsResponse] = await Promise.all([
      fetchGatewayMetrics(),
      fetchGatewayRequests(100),
    ]);

    if (!isActive()) return;

    setMetrics(metricsResponse.metrics ?? metricsResponse);
    setRequests(requestsResponse.events ?? []);
    setError("");
    setLastUpdated(new Date());
  } catch (err) {
    if (isActive()) {
      setError(err.message || "Unable to load analytics data.");
    }
  } finally {
    requestInProgress.current = false;

    if (isActive()) {
      setLoading(false);
    }
  }
}, []);

  useEffect(() => {
  let active = true;
  const isActive = () => active;

  const initialTimeout = setTimeout(() => {
    loadAnalytics(isActive);
  }, 0);

  const interval = setInterval(() => {
    loadAnalytics(isActive);
  }, 2000);

  return () => {
    active = false;
    clearTimeout(initialTimeout);
    clearInterval(interval);
  };
}, [loadAnalytics]);

  // Calculate latency statistics from actual request events.
  const latencyStats = useMemo(() => {
    const values = requests
      .map((request) => Number(request.duration_ms))
      .filter((value) => Number.isFinite(value))
      .sort((a, b) => a - b);

    if (!values.length) {
      return {
        average: "0.00",
        p95: "0.00",
        p99: "0.00",
      };
    }

    const average =
      values.reduce((sum, value) => sum + value, 0) / values.length;

    const percentile = (p) => {
      const index = Math.max(0, Math.ceil(p * values.length) - 1);
      return values[index];
    };

    return {
      average: average.toFixed(2),
      p95: percentile(0.95).toFixed(2),
      p99: percentile(0.99).toFixed(2),
    };
  }, [requests]);

  // Group actual events by minute for the traffic chart.
  const trafficData = useMemo(() => {
    const buckets = {};

    requests.forEach((request) => {
      if (!request.timestamp) return;

      const date = new Date(request.timestamp);

      if (Number.isNaN(date.getTime())) return;

      date.setSeconds(0, 0);

      const key = date.getTime();

      if (!buckets[key]) {
        buckets[key] = {
          timestamp: key,
          time: date.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
          allowed: 0,
          blocked: 0,
        };
      }

      if (request.decision === "ALLOWED") {
        buckets[key].allowed += 1;
      } else if (request.decision === "BLOCKED") {
        buckets[key].blocked += 1;
      }
    });

    return Object.values(buckets).sort(
      (a, b) => a.timestamp - b.timestamp
    );
  }, [requests]);

  // Latency over individual requests, in chronological order.
  const latencyData = useMemo(() => {
    return requests
      .filter(
        (request) =>
          request.timestamp &&
          Number.isFinite(Number(request.duration_ms))
      )
      .slice()
      .sort(
        (a, b) =>
          new Date(a.timestamp).getTime() -
          new Date(b.timestamp).getTime()
      )
      .map((request, index) => ({
        request: index + 1,
        latency: Number(request.duration_ms),
        time: new Date(request.timestamp).toLocaleTimeString(),
      }));
  }, [requests]);

  const distributionData = useMemo(() => {
    return [
      {
        name: "Allowed",
        value: Number(metrics?.allowed_requests ?? 0),
      },
      {
        name: "Blocked",
        value: Number(metrics?.blocked_requests ?? 0),
      },
    ];
  }, [metrics]);

  const totalRequests = Number(metrics?.total_requests ?? 0);
  const allowedRequests = Number(metrics?.allowed_requests ?? 0);
  const blockedRequests = Number(metrics?.blocked_requests ?? 0);

  const backendSuccess = Number(
    metrics?.successful_backend_requests ?? 0
  );

  const backendFailures = Number(
    metrics?.failed_backend_requests ?? 0
  );

  const requestsPerSecond = Number(
    metrics?.requests_per_second ?? 0
  );

  if (loading && !metrics) {
    return (
      <div className="flex min-h-[300px] items-center justify-center text-slate-400">
        Loading analytics...
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Advanced Analytics
          </h1>

          <p className="mt-1 text-sm text-slate-400">
            Real-time API gateway traffic and performance insights.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="flex items-center gap-2 text-xs text-emerald-400">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
            Auto refresh: 2s
          </span>

          <button
            onClick={loadAnalytics}
            className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm text-white transition hover:bg-white/10"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
          <AlertTriangle size={18} />
          {error}
        </div>
      )}

      {/* Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <MetricCard
          title="Total Requests"
          value={totalRequests}
          subtitle="Gateway requests processed"
          icon={<Activity size={20} />}
          color="text-blue-400"
        />

        <MetricCard
          title="Allowed Requests"
          value={allowedRequests}
          subtitle={`${metrics?.allowed_percentage ?? 0}% of total`}
          icon={<ShieldCheck size={20} />}
          color="text-emerald-400"
        />

        <MetricCard
          title="Blocked Requests"
          value={blockedRequests}
          subtitle={`${metrics?.blocked_percentage ?? 0}% of total`}
          icon={<ShieldAlert size={20} />}
          color="text-orange-400"
        />

        <MetricCard
          title="Current RPS"
          value={requestsPerSecond}
          subtitle="Requests in the last second"
          icon={<Gauge size={20} />}
          color="text-purple-400"
        />

      </div>

      {/* Traffic and Distribution */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">

        {/* Traffic Chart */}
        <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5 xl:col-span-2">
          <div className="mb-5">
            <h2 className="font-semibold text-white">
              API Traffic Trends
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Allowed and blocked requests grouped by minute.
            </p>
          </div>

          {trafficData.length === 0 ? (
            <EmptyChart message="No request events available yet." />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={trafficData}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#263244"
                />

                <XAxis
                  dataKey="time"
                  stroke="#64748b"
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                />

                <YAxis
                  allowDecimals={false}
                  stroke="#64748b"
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                />

                <Tooltip
                  contentStyle={{
                    background: "#0f172a",
                    border: "1px solid #334155",
                    borderRadius: "10px",
                    color: "#fff",
                  }}
                />

                <Legend />

                <Line
                  type="monotone"
                  dataKey="allowed"
                  name="Allowed"
                  stroke={COLORS.allowed}
                  strokeWidth={2}
                  dot={{ r: 4 }}
                  activeDot={{ r: 6 }}
                />

                <Line
                  type="monotone"
                  dataKey="blocked"
                  name="Blocked"
                  stroke={COLORS.blocked}
                  strokeWidth={2}
                  dot={{ r: 4 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Distribution Chart */}
        <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5">
          <div className="mb-5">
            <h2 className="font-semibold text-white">
              Request Distribution
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Allowed vs blocked requests.
            </p>
          </div>

          {totalRequests === 0 ? (
            <EmptyChart message="No request data available." />
          ) : (
            <>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={distributionData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={85}
                    paddingAngle={5}
                  >
                    <Cell fill={COLORS.allowed} />
                    <Cell fill={COLORS.blocked} />
                  </Pie>

                  <Tooltip
                    contentStyle={{
                      background: "#0f172a",
                      border: "1px solid #334155",
                      borderRadius: "10px",
                      color: "#fff",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>

              <div className="mt-2 space-y-3">
                <DistributionLegend
                  label="Allowed"
                  value={allowedRequests}
                  color="bg-emerald-400"
                />

                <DistributionLegend
                  label="Blocked"
                  value={blockedRequests}
                  color="bg-orange-400"
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Latency Analysis */}
      <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5">

        <div className="mb-5">
          <h2 className="font-semibold text-white">
            Request Latency Analysis
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Processing duration for individual recorded requests.
          </p>
        </div>

        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <LatencyCard
            title="Average Latency"
            value={`${latencyStats.average} ms`}
          />

          <LatencyCard
            title="P95 Latency"
            value={`${latencyStats.p95} ms`}
          />

          <LatencyCard
            title="P99 Latency"
            value={`${latencyStats.p99} ms`}
          />
        </div>

        {latencyData.length === 0 ? (
          <EmptyChart message="No latency measurements available." />
        ) : (
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={latencyData}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#263244"
              />

              <XAxis
                dataKey="request"
                stroke="#64748b"
                tick={{ fill: "#94a3b8", fontSize: 11 }}
                label={{
                  value: "Request sequence",
                  position: "insideBottom",
                  offset: -5,
                  fill: "#94a3b8",
                }}
              />

              <YAxis
                stroke="#64748b"
                tick={{ fill: "#94a3b8", fontSize: 11 }}
                label={{
                  value: "Latency (ms)",
                  angle: -90,
                  position: "insideLeft",
                  fill: "#94a3b8",
                }}
              />

              <Tooltip
                contentStyle={{
                  background: "#0f172a",
                  border: "1px solid #334155",
                  borderRadius: "10px",
                  color: "#fff",
                }}
                formatter={(value) => [`${value} ms`, "Latency"]}
                labelFormatter={(value) => `Request ${value}`}
              />

              <Line
                type="monotone"
                dataKey="latency"
                name="Latency"
                stroke={COLORS.latency}
                strokeWidth={2}
                dot={{ r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}

        <p className="mt-3 text-xs text-slate-500">
          Percentiles are calculated from the currently retrieved request
          events, not from the gateway's entire lifetime.
        </p>
      </div>

      <BenchmarkComparison />

      {/* Backend Monitoring */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">

        <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5">
          <div className="flex items-center gap-3">
            <Server className="text-blue-400" size={21} />

            <div>
              <h2 className="font-semibold text-white">
                Backend Performance
              </h2>

              <p className="text-xs text-slate-500">
                Forwarded request outcomes
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4">
            <LatencyCard
              title="Successful"
              value={backendSuccess}
              valueColor="text-emerald-400"
            />

            <LatencyCard
              title="Failed"
              value={backendFailures}
              valueColor="text-red-400"
            />
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5">
          <div className="flex items-center gap-3">
            <Clock className="text-purple-400" size={21} />

            <div>
              <h2 className="font-semibold text-white">
                Gateway Information
              </h2>

              <p className="text-xs text-slate-500">
                Current gateway configuration
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-4">
            <InfoRow
              label="Rate Limit Algorithm"
              value={requests[0]?.algorithm?.replace("_", " ") || "N/A"}
            />

            <InfoRow
              label="Events Retrieved"
              value={requests.length}
            />

            <InfoRow
              label="Auto Refresh"
              value="Every 2 seconds"
            />

            <InfoRow
              label="Last Updated"
              value={
                lastUpdated
                  ? lastUpdated.toLocaleTimeString()
                  : "Waiting..."
              }
            />
          </div>
        </div>

      </div>

    </div>
  );
}

function MetricCard({ title, value, subtitle, icon, color }) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{title}</p>
        <span className={color}>{icon}</span>
      </div>

      <h3 className="mt-4 text-2xl font-bold text-white">
        {value}
      </h3>

      <p className="mt-1 text-xs text-slate-500">
        {subtitle}
      </p>
    </div>
  );
}

function LatencyCard({
  title,
  value,
  valueColor = "text-white",
}) {
  return (
    <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
      <p className="text-xs text-slate-500">{title}</p>

      <h3 className={`mt-2 text-xl font-bold ${valueColor}`}>
        {value}
      </h3>
    </div>
  );
}

function DistributionLegend({ label, value, color }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <div className="flex items-center gap-2 text-slate-400">
        <span className={`h-2.5 w-2.5 rounded-full ${color}`} />
        {label}
      </div>

      <span className="font-semibold text-white">{value}</span>
    </div>
  );
}

function InfoRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-white/[0.05] pb-3 last:border-0">
      <span className="text-sm text-slate-400">{label}</span>
      <span className="text-sm font-medium capitalize text-white">
        {value}
      </span>
    </div>
  );
}

function EmptyChart({ message }) {
  return (
    <div className="flex h-[220px] items-center justify-center text-center text-sm text-slate-500">
      {message}
    </div>
  );
}

export default Analytics;
