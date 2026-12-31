
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchGatewayRequests } from "../services/api";

function useGatewayRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const requestInProgress = useRef(false);

  const loadRequests = useCallback(async (isActive = () => true) => {
    if (requestInProgress.current) return;

    requestInProgress.current = true;

    try {
      const data = await fetchGatewayRequests(100);

      if (!isActive()) return;

      setRequests(data.events || []);
      setError(null);
      setLastUpdated(new Date());
    } catch (err) {
      if (isActive()) {
        setError(err.message);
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
      loadRequests(isActive);
    }, 0);

    const interval = setInterval(() => {
      loadRequests(isActive);
    }, 2000);

    return () => {
      active = false;
      clearTimeout(initialTimeout);
      clearInterval(interval);
    };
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
