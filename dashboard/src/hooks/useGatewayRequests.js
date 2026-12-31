
import { useCallback, useEffect, useState } from "react";
import { fetchGatewayRequests } from "../services/api";

function useGatewayRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadRequests = useCallback(async () => {
    try {
      const data = await fetchGatewayRequests(100);

      setRequests(data.events || []);
      setError(null);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();

    const interval = setInterval(loadRequests, 2000);

    return () => clearInterval(interval);
  }, [loadRequests]);

  return {
    requests,
    loading,
    error,
    lastUpdated,
    refreshRequests: loadRequests,
  };
}

export default useGatewayRequests;
