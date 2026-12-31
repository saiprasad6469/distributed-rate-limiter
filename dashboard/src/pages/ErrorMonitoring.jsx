
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  RefreshCw,
  ServerCrash,
  Clock,
  Activity,
} from "lucide-react";

import { fetchGatewayErrors } from "../services/api";

function ErrorMonitoring() {
  const [errors, setErrors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);
  const requestInProgress = useRef(false);

  const loadErrors = useCallback(async (isActive = () => true) => {
  if (requestInProgress.current) return;

  requestInProgress.current = true;

  try {
    const data = await fetchGatewayErrors(100);

    if (!isActive()) return;

    const events = Array.isArray(data)
      ? data
      : data.events ?? data.errors ?? [];

    setErrors(events);
    setError("");
    setLastUpdated(new Date());
  } catch (err) {
    if (isActive()) {
      setError(err.message || "Unable to load gateway errors.");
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
    loadErrors(isActive);
  }, 0);

  const interval = setInterval(() => {
    loadErrors(isActive);
  }, 3000);

  return () => {
    active = false;
    clearTimeout(initialTimeout);
    clearInterval(interval);
  };
}, [loadErrors]);

  const stats = useMemo(() => {
    const serverErrors = errors.filter(
      (item) => Number(item.status_code) >= 500
    ).length;

    const clientErrors = errors.filter(
      (item) =>
        Number(item.status_code) >= 400 &&
        Number(item.status_code) < 500
    ).length;

    return {
      total: errors.length,
      server: serverErrors,
      client: clientErrors,
    };
  }, [errors]);

  if (loading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center text-slate-400">
        Loading error monitoring...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Error Monitoring
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Monitor backend failures, gateway errors and request timeouts.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-emerald-400">
            Auto refresh: 3s
          </span>

          <button
            onClick={loadErrors}
            className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm text-white hover:bg-white/10"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard
          title="Total Recorded Errors"
          value={stats.total}
          icon={<Activity size={20} />}
          color="text-orange-400"
        />

        <MetricCard
          title="Server Errors (5xx)"
          value={stats.server}
          icon={<ServerCrash size={20} />}
          color="text-red-400"
        />

        <MetricCard
          title="Client Errors (4xx)"
          value={stats.client}
          icon={<AlertTriangle size={20} />}
          color="text-yellow-400"
        />
      </div>

      <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-white">
              Recent Error Events
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Latest errors recorded by the API gateway.
            </p>
          </div>

          <Clock size={20} className="text-orange-400" />
        </div>

        {errors.length === 0 ? (
          <div className="flex min-h-[180px] items-center justify-center text-center text-sm text-slate-500">
            No errors recorded yet. Your gateway is not reporting any
            recorded errors.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[750px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-slate-500">
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Error Type</th>
                  <th className="px-3 py-3">Method</th>
                  <th className="px-3 py-3">Endpoint</th>
                  <th className="px-3 py-3">Message</th>
                  <th className="px-3 py-3">Duration</th>
                  <th className="px-3 py-3">Timestamp</th>
                </tr>
              </thead>

              <tbody>
                {errors.map((item, index) => (
                  <tr
                    key={item.request_id || index}
                    className="border-b border-white/[0.05] text-slate-300 hover:bg-white/[0.03]"
                  >
                    <td className="px-3 py-4">
                      <span className="rounded-md bg-red-500/10 px-2 py-1 text-xs font-semibold text-red-400">
                        {item.status_code ?? "N/A"}
                      </span>
                    </td>

                    <td className="px-3 py-4">
                      {item.error_type ?? "Unknown"}
                    </td>

                    <td className="px-3 py-4">
                      {item.method ?? "N/A"}
                    </td>

                    <td className="px-3 py-4 font-mono text-xs">
                      {item.path ?? "N/A"}
                    </td>

                    <td className="max-w-[220px] truncate px-3 py-4">
                      {item.message ?? "No message"}
                    </td>

                    <td className="px-3 py-4">
                      {item.duration_ms ?? 0} ms
                    </td>

                    <td className="whitespace-nowrap px-3 py-4 text-xs text-slate-400">
                      {item.timestamp
                        ? new Date(item.timestamp).toLocaleString()
                        : "N/A"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p className="mt-4 text-xs text-slate-500">
          Last updated:{" "}
          {lastUpdated ? lastUpdated.toLocaleTimeString() : "Waiting..."}
        </p>
      </div>
    </div>
  );
}

function MetricCard({ title, value, icon, color }) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{title}</p>
        <span className={color}>{icon}</span>
      </div>

      <h3 className="mt-4 text-2xl font-bold text-white">{value}</h3>
    </div>
  );
}

export default ErrorMonitoring;
