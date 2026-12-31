
import { useEffect, useState } from "react";
import {
  Settings2,
  Save,
  Info,
  LoaderCircle,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

import {
  fetchGatewayConfig,
  updateGatewayConfig,
} from "../services/api";

const DEFAULT_CONFIG = {
  algorithm: "token_bucket",
  bucketCapacity: 5,
  refillRate: 1,
  maxRequests: 5,
  windowSeconds: 10,
};

export default function Settings() {
  const [config, setConfig] = useState(DEFAULT_CONFIG);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  // Load actual configuration from FastAPI.
  useEffect(() => {
    let mounted = true;

    async function loadConfig() {
      try {
        setLoading(true);
        setError("");

        const data = await fetchGatewayConfig();

        if (!mounted) return;

        setConfig({
          algorithm: data.algorithm,
          bucketCapacity: data.bucket_capacity,
          refillRate: data.refill_rate,
          maxRequests: data.max_requests,
          windowSeconds: data.window_seconds,
        });
      } catch (err) {
        if (mounted) {
          setError(err.message);
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    loadConfig();

    return () => {
      mounted = false;
    };
  }, []);

  const updateConfig = (field, value) => {
    setConfig((previous) => ({
      ...previous,
      [field]: value,
    }));

    setSaved(false);
    setError("");
  };

  // Save configuration to FastAPI.
  const handleSubmit = async (event) => {
    event.preventDefault();

    const values = [
      config.bucketCapacity,
      config.refillRate,
      config.maxRequests,
      config.windowSeconds,
    ];

    if (
      values.some(
        (value) => !Number.isFinite(value) || value <= 0
      )
    ) {
      setError("All configuration values must be positive numbers.");
      return;
    }

    try {
      setSaving(true);
      setSaved(false);
      setError("");

      const payload = {
        algorithm: config.algorithm,
        bucket_capacity: config.bucketCapacity,
        refill_rate: config.refillRate,
        max_requests: config.maxRequests,
        window_seconds: config.windowSeconds,
      };

      const response = await updateGatewayConfig(payload);

      const data = response.config;

      setConfig({
        algorithm: data.algorithm,
        bucketCapacity: data.bucket_capacity,
        refillRate: data.refill_rate,
        maxRequests: data.max_requests,
        windowSeconds: data.window_seconds,
      });

      setSaved(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "mt-2 w-full rounded-lg border border-white/10 bg-slate-900 px-4 py-3 text-sm text-white outline-none transition focus:border-orange-400";

  if (loading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center gap-3 text-slate-400">
        <LoaderCircle className="animate-spin text-orange-400" />
        Loading gateway configuration...
      </div>
    );
  }

  return (
    <div className="space-y-8">

      {/* Heading */}
      <div>
        <div className="flex items-center gap-3">
          <Settings2 className="text-orange-400" size={25} />

          <h1 className="text-2xl font-bold text-white">
            Algorithm Configuration
          </h1>
        </div>

        <p className="mt-2 text-sm text-slate-400">
          Configure the active Redis-backed rate limiter.
        </p>
      </div>

      {/* Configuration form */}
      <form onSubmit={handleSubmit} className="space-y-6">

        {/* Algorithm Selection */}
        <section className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-6">

          <h2 className="text-lg font-semibold text-white">
            Select Algorithm
          </h2>

          <p className="mt-1 text-sm text-slate-400">
            Choose how incoming API requests should be controlled.
          </p>

          <select
            value={config.algorithm}
            onChange={(event) =>
              updateConfig("algorithm", event.target.value)
            }
            className={inputClass}
            disabled={saving}
          >
            <option value="token_bucket">
              Token Bucket
            </option>

            <option value="sliding_window">
              Sliding Window Log
            </option>
          </select>

          <div className="mt-4 rounded-lg border border-orange-400/20 bg-orange-400/5 p-4">

            <div className="flex items-start gap-3">
              <Info
                className="mt-1 shrink-0 text-orange-400"
                size={18}
              />

              <p className="text-sm text-slate-300">
                {config.algorithm === "token_bucket"
                  ? "Token Bucket supports controlled bursts using a refillable token capacity."
                  : "Sliding Window Log tracks request timestamps to enforce an accurate rolling time window."}
              </p>
            </div>

          </div>
        </section>

        {/* Token Bucket Configuration */}
        {config.algorithm === "token_bucket" && (
          <section className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-6">

            <h2 className="text-lg font-semibold text-white">
              Token Bucket Parameters
            </h2>

            <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">

              <div>
                <label className="text-sm text-slate-300">
                  Bucket Capacity
                </label>

                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={config.bucketCapacity}
                  disabled={saving}
                  onChange={(e) =>
                    updateConfig(
                      "bucketCapacity",
                      e.target.value === ""
                        ? ""
                        : Number(e.target.value)
                    )
                  }
                  className={inputClass}
                />

                <p className="mt-1 text-xs text-slate-500">
                  Maximum number of stored tokens.
                </p>
              </div>

              <div>
                <label className="text-sm text-slate-300">
                  Refill Rate (tokens/second)
                </label>

                <input
                  type="number"
                  min="0.01"
                  step="0.1"
                  required
                  value={config.refillRate}
                  disabled={saving}
                  onChange={(e) =>
                    updateConfig(
                      "refillRate",
                      e.target.value === ""
                        ? ""
                        : Number(e.target.value)
                    )
                  }
                  className={inputClass}
                />

                <p className="mt-1 text-xs text-slate-500">
                  Number of tokens generated per second.
                </p>
              </div>

            </div>
          </section>
        )}

        {/* Sliding Window Configuration */}
        {config.algorithm === "sliding_window" && (
          <section className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-6">

            <h2 className="text-lg font-semibold text-white">
              Sliding Window Parameters
            </h2>

            <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">

              <div>
                <label className="text-sm text-slate-300">
                  Maximum Requests
                </label>

                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={config.maxRequests}
                  disabled={saving}
                  onChange={(e) =>
                    updateConfig(
                      "maxRequests",
                      e.target.value === ""
                        ? ""
                        : Number(e.target.value)
                    )
                  }
                  className={inputClass}
                />

                <p className="mt-1 text-xs text-slate-500">
                  Maximum allowed requests within the window.
                </p>
              </div>

              <div>
                <label className="text-sm text-slate-300">
                  Window Duration (seconds)
                </label>

                <input
                  type="number"
                  min="0.01"
                  step="0.1"
                  required
                  value={config.windowSeconds}
                  disabled={saving}
                  onChange={(e) =>
                    updateConfig(
                      "windowSeconds",
                      e.target.value === ""
                        ? ""
                        : Number(e.target.value)
                    )
                  }
                  className={inputClass}
                />

                <p className="mt-1 text-xs text-slate-500">
                  Rolling time window duration.
                </p>
              </div>

            </div>
          </section>
        )}

        {/* Error Message */}
        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4">

            <AlertCircle
              className="shrink-0 text-red-400"
              size={20}
            />

            <p className="text-sm text-red-300">
              {error}
            </p>

          </div>
        )}

        {/* Success Message */}
        {saved && (
          <div className="flex items-center gap-3 rounded-xl border border-green-500/20 bg-green-500/10 p-4">

            <CheckCircle2
              className="text-green-400"
              size={20}
            />

            <p className="text-sm text-green-300">
              Configuration successfully updated in the Gateway!
            </p>

          </div>
        )}

        {/* Save Configuration */}
        <div className="flex flex-wrap items-center gap-4">

          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 rounded-lg bg-orange-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? (
              <LoaderCircle size={17} className="animate-spin" />
            ) : (
              <Save size={17} />
            )}

            {saving ? "Saving..." : "Save Configuration"}
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={async () => {
              try {
                setError("");
                setSaved(false);
                setLoading(true);

                const data = await fetchGatewayConfig();

                setConfig({
                  algorithm: data.algorithm,
                  bucketCapacity: data.bucket_capacity,
                  refillRate: data.refill_rate,
                  maxRequests: data.max_requests,
                  windowSeconds: data.window_seconds,
                });
              } catch (err) {
                setError(err.message);
              } finally {
                setLoading(false);
              }
            }}
            className="flex items-center gap-2 rounded-lg border border-white/10 px-5 py-3 text-sm font-medium text-slate-300 transition hover:bg-white/5 disabled:opacity-50"
          >
            <RefreshCw size={17} />
            Reload Configuration
          </button>

        </div>

      </form>
    </div>
  );
}
