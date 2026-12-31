import { useEffect, useRef, useState } from "react";
import { fetchGatewayMetrics } from "../services/api";

export default function useGatewayMetrics() {
  const [metrics, setMetrics] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [gatewayInfo, setGatewayInfo] = useState(null);

  const previousCounts = useRef(null);

  useEffect(() => {
    let isMounted = true;

    const loadMetrics = async () => {
      try {
        const data = await fetchGatewayMetrics();

        if (!isMounted) return;

        const current = data.metrics;
        setGatewayInfo({
        service: data.service,
        algorithm: data.rate_limit_algorithm,
        uptime: data.uptime_seconds,
        status: data.status,
        });

        const previous = previousCounts.current;

        const allowedDelta = previous
          ? Math.max(
              0,
              current.allowed_requests - previous.allowed_requests
            )
          : 0;

        const blockedDelta = previous
          ? Math.max(
              0,
              current.blocked_requests - previous.blocked_requests
            )
          : 0;

        previousCounts.current = {
          allowed_requests: current.allowed_requests,
          blocked_requests: current.blocked_requests,
        };

        setMetrics(current);

        setHistory((oldHistory) => [
          ...oldHistory,
          {
            time: new Date().toLocaleTimeString("en-IN", {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            }),
            allowed: allowedDelta,
            blocked: blockedDelta,
          },
        ].slice(-20));

        setError(null);
      } catch (err) {
        if (isMounted) {
          setError(err.message);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadMetrics();

    const interval = setInterval(loadMetrics, 2000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  return {
  metrics,
  history,
  gatewayInfo,
  loading,
  error,
};
}