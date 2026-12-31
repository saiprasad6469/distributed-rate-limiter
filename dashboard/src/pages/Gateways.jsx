import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  Server,
  Database,
  Clock,
  RefreshCw,
  AlertCircle,
} from "lucide-react";

import { fetchGatewayHealth } from "../services/api";

function StatusCard({ title, value, description, icon: Icon, healthy }) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{title}</p>
        <Icon size={20} className="text-orange-400" />
      </div>

      <h3 className="mt-4 text-2xl font-semibold text-white">
        {value}
      </h3>

      <p className={`mt-2 text-xs ${
        healthy ? "text-emerald-400" : "text-slate-400"
      }`}>
        {description}
      </p>
    </div>
  );
}

export default function Gateways() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestInProgress = useRef(false);

const loadHealth = useCallback(async (isActive = () => true) => {
  if (requestInProgress.current) return;

  requestInProgress.current = true;

  try {
    const data = await fetchGatewayHealth();

    if (!isActive()) return;

    setHealth(data);
    setError("");
  } catch (err) {
    if (isActive()) {
      setError(err.message || "Unable to connect to API Gateway");
      setHealth(null);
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
    loadHealth(isActive);
  }, 0);

  const interval = setInterval(() => {
    loadHealth(isActive);
  }, 5000);

  return () => {
    active = false;
    clearTimeout(initialTimeout);
    clearInterval(interval);
  };
}, [loadHealth]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">
            Gateway Monitoring
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Monitor your API Gateway and Redis infrastructure.
          </p>
        </div>

        <button
          onClick={loadHealth}
          className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white hover:bg-white/10"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {loading && !health && !error && (
        <p className="text-sm text-slate-400">
          Checking infrastructure health...
        </p>
      )}

      {error && (
        <div className="flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
          <AlertCircle size={20} />
          {error}
        </div>
      )}

      {health && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatusCard
              title="API Gateway"
              value={health.gateway === "online" ? "Online" : "Offline"}
              description={`Overall status: ${health.status}`}
              icon={Server}
              healthy={health.gateway === "online"}
            />

            <StatusCard
              title="Redis"
              value={health.redis?.status || "Unknown"}
              description="Redis connection status"
              icon={Database}
              healthy={health.redis?.status === "connected"}
            />

            <StatusCard
              title="Redis Latency"
              value={
                health.redis?.latency_ms != null
                  ? `${health.redis.latency_ms} ms`
                  : "Unavailable"
              }
              description="Redis PING response time"
              icon={Activity}
              healthy={health.redis?.status === "connected"}
            />

            <StatusCard
              title="Gateway Uptime"
              value={`${Math.floor((health.uptime_seconds || 0) / 60)}m ${Math.floor((health.uptime_seconds || 0) % 60)}s`}
              description="Time since Gateway startup"
              icon={Clock}
              healthy={health.status === "healthy"}
            />
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-6">
            <h2 className="text-lg font-semibold text-white">
              Gateway Configuration
            </h2>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <div>
                <p className="text-sm text-slate-400">
                  Active Algorithm
                </p>
                <p className="mt-2 font-medium text-orange-400">
                  {health.rate_limit_algorithm}
                </p>
              </div>

              <div>
                <p className="text-sm text-slate-400">
                  Rate Limit
                </p>
                <p className="mt-2 font-medium text-white">
                  {health.rate_limit_limit} requests
                </p>
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-500">
            Health information refreshes automatically every 5 seconds.
          </p>
        </>
      )}
    </div>
  );
}
