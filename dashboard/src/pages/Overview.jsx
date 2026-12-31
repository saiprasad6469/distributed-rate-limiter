import MetricCard from "../components/MetricCard";
import TrafficChart from "../components/charts/TrafficChart";
import RequestDistribution from "../components/charts/RequestDistribution";
import useGatewayMetrics from "../hooks/useGatewayMetrics";

export default function Overview() {
  const { metrics, history, loading, error } = useGatewayMetrics();

  const formatNumber = (value) => {
    if (value === undefined || value === null) return "--";
    return Number(value).toLocaleString("en-IN");
  };

  const metricCards = [
    {
      title: "Total Requests",
      value: formatNumber(metrics?.total_requests),
      subtitle: "Total requests processed",
      icon: "activity",
      color: "bg-blue-500/10 text-blue-400",
    },
    {
      title: "Allowed Requests",
      value: formatNumber(metrics?.allowed_requests),
      subtitle: `${formatNumber(metrics?.allowed_percentage)}% successfully allowed`,
      icon: "allowed",
      color: "bg-green-500/10 text-green-400",
    },
    {
      title: "Blocked Requests",
      value: formatNumber(metrics?.blocked_requests),
      subtitle: `${formatNumber(metrics?.blocked_percentage)}% rejected by limiter`,
      icon: "blocked",
      color: "bg-orange-500/10 text-orange-400",
    },
    {
      title: "Requests Per Second",
      value: formatNumber(metrics?.requests_per_second),
      subtitle: "Requests in the last second",
      icon: "speed",
      color: "bg-purple-500/10 text-purple-400",
    },
  ];

  return (
    <div className="space-y-8">

      {/* Page Header */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-white">
            System Overview
          </h1>

          <div className="flex items-center gap-2 text-sm">
            <span
              className={`h-2 w-2 rounded-full ${
                error
                  ? "bg-red-500"
                  : loading
                  ? "bg-yellow-500"
                  : "bg-green-500"
              }`}
            />

            <span className="text-slate-400">
              {error
                ? "Connection Error"
                : loading
                ? "Loading Metrics..."
                : "Live Metrics"}
            </span>
          </div>
        </div>

        <p className="mt-2 text-sm text-slate-400">
          Monitor your API Gateway performance and traffic.
        </p>
      </div>

      {/* API Error */}
      {error && (
        <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
          Unable to fetch Gateway metrics: {error}
        </div>
      )}

      {/* Metric Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {metricCards.map((metric) => (
          <MetricCard
            key={metric.title}
            {...metric}
          />
        ))}
      </div>

      {/* Analytics Charts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <TrafficChart data={history} />
        <RequestDistribution metrics={metrics} />
      </div>

    </div>
  );
}