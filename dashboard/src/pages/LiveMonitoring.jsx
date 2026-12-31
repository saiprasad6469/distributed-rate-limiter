
import { useMemo, useState } from "react";
import {
  Activity,
  RefreshCw,
  Search,
  ShieldCheck,
  ShieldAlert,
  Clock,
  Copy,
  X,
  Check,
} from "lucide-react";

import useGatewayRequests from "../hooks/useGatewayRequests";

function LiveMonitoring() {
  const {
    requests,
    loading,
    error,
    lastUpdated,
    refreshRequests,
  } = useGatewayRequests();

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [copied, setCopied] = useState(false);

  const filteredRequests = useMemo(() => {
    return requests.filter((request) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        request.path?.toLowerCase().includes(searchText) ||
        request.method?.toLowerCase().includes(searchText) ||
        request.request_id?.toLowerCase().includes(searchText);

      const matchesFilter =
        filter === "ALL" || request.decision === filter;

      return matchesSearch && matchesFilter;
    });
  }, [requests, search, filter]);

  const allowedCount = requests.filter(
    (request) => request.decision === "ALLOWED"
  ).length;

  const blockedCount = requests.filter(
    (request) => request.decision === "BLOCKED"
  ).length;

  const averageLatency = requests.length
    ? (
        requests.reduce(
          (sum, request) => sum + (request.duration_ms || 0),
          0
        ) / requests.length
      ).toFixed(2)
    : "0.00";

  const formatTime = (timestamp) => {
    if (!timestamp) return "N/A";
    return new Date(timestamp).toLocaleString();
  };

  const statusColor = (status) => {
    if (status >= 500) return "text-red-400 bg-red-500/10";
    if (status === 429) return "text-orange-400 bg-orange-500/10";
    if (status >= 200 && status < 300)
      return "text-emerald-400 bg-emerald-500/10";

    return "text-slate-400 bg-slate-500/10";
  };

  const copyRequestId = async () => {
    if (!selectedRequest?.request_id) return;

    try {
      await navigator.clipboard.writeText(selectedRequest.request_id);
      setCopied(true);

      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Unable to copy request ID:", err);
    }
  };

  return (
    <div className="space-y-6">

      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Live Request Monitoring
          </h1>

          <p className="mt-1 text-sm text-slate-400">
            Monitor incoming API traffic and rate-limit decisions.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-sm text-emerald-400">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
            Auto refresh: 2s
          </div>

          <button
            onClick={refreshRequests}
            className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm text-white transition hover:bg-white/10"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
          Unable to fetch requests: {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Total Requests"
          value={requests.length}
          icon={<Activity size={20} />}
          color="text-blue-400"
        />

        <SummaryCard
          title="Allowed"
          value={allowedCount}
          icon={<ShieldCheck size={20} />}
          color="text-emerald-400"
        />

        <SummaryCard
          title="Blocked"
          value={blockedCount}
          icon={<ShieldAlert size={20} />}
          color="text-orange-400"
        />

        <SummaryCard
          title="Average Latency"
          value={`${averageLatency} ms`}
          icon={<Clock size={20} />}
          color="text-purple-400"
        />
      </div>

      {/* Request Table */}
      <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.03]">

        <div className="flex flex-col gap-4 border-b border-white/[0.08] p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-semibold text-white">
              Recent API Requests
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Click any request to inspect its details.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
              />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search endpoint or method..."
                className="w-full rounded-lg border border-white/10 bg-[#080D18] py-2 pl-9 pr-3 text-sm text-white outline-none focus:border-orange-400 sm:w-64"
              />
            </div>

            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="rounded-lg border border-white/10 bg-[#080D18] px-3 py-2 text-sm text-white outline-none"
            >
              <option value="ALL">All Requests</option>
              <option value="ALLOWED">Allowed</option>
              <option value="BLOCKED">Blocked</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[950px] text-left">

            <thead className="bg-white/[0.02] text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-4">Request</th>
                <th className="px-5 py-4">Method</th>
                <th className="px-5 py-4">Endpoint</th>
                <th className="px-5 py-4">Decision</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Latency</th>
                <th className="px-5 py-4">Algorithm</th>
                <th className="px-5 py-4">Time</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-white/[0.05]">

              {loading && requests.length === 0 && (
                <tr>
                  <td
                    colSpan="8"
                    className="px-5 py-12 text-center text-slate-400"
                  >
                    Loading request history...
                  </td>
                </tr>
              )}

              {!loading && filteredRequests.length === 0 && (
                <tr>
                  <td
                    colSpan="8"
                    className="px-5 py-12 text-center text-slate-500"
                  >
                    No matching requests found.
                  </td>
                </tr>
              )}

              {filteredRequests.map((request) => (
                <tr
                  key={request.request_id}
                  onClick={() => {
                    setSelectedRequest(request);
                    setCopied(false);
                  }}
                  className="cursor-pointer transition hover:bg-white/[0.05]"
                  title="Click to view request details"
                >
                  <td className="px-5 py-4 font-mono text-xs text-slate-400">
                    {request.request_id?.slice(0, 8) || "N/A"}
                  </td>

                  <td className="px-5 py-4">
                    <span className="rounded-md bg-blue-500/10 px-2 py-1 text-xs font-semibold text-blue-400">
                      {request.method || "N/A"}
                    </span>
                  </td>

                  <td className="max-w-48 truncate px-5 py-4 text-sm text-white">
                    {request.path || "N/A"}
                  </td>

                  <td className="px-5 py-4">
                    <span
                      className={`text-xs font-semibold ${
                        request.decision === "BLOCKED"
                          ? "text-orange-400"
                          : "text-emerald-400"
                      }`}
                    >
                      {request.decision || "N/A"}
                    </span>
                  </td>

                  <td className="px-5 py-4">
                    <span
                      className={`rounded-md px-2 py-1 text-xs font-semibold ${statusColor(
                        request.status_code
                      )}`}
                    >
                      {request.status_code ?? "N/A"}
                    </span>
                  </td>

                  <td className="px-5 py-4 text-sm text-slate-300">
                    {request.duration_ms ?? 0} ms
                  </td>

                  <td className="px-5 py-4 text-xs text-slate-400">
                    {request.algorithm?.replace("_", " ") || "N/A"}
                  </td>

                  <td className="px-5 py-4 text-xs text-slate-400">
                    {formatTime(request.timestamp)}
                  </td>
                </tr>
              ))}

            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-2 border-t border-white/[0.08] px-5 py-4 text-xs text-slate-500 sm:flex-row sm:justify-between">
          <span>
            Displaying {filteredRequests.length} of {requests.length} events
          </span>

          <span>
            Last updated:{" "}
            {lastUpdated
              ? lastUpdated.toLocaleTimeString()
              : "Waiting..."}
          </span>
        </div>
      </div>

      {/* Request Details Modal */}
      {selectedRequest && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setSelectedRequest(null)}
        >
          <div
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-white/10 bg-[#0B1220] shadow-2xl shadow-black/50"
            onClick={(e) => e.stopPropagation()}
          >

            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-white/10 p-5">
              <div>
                <h2 className="text-lg font-bold text-white">
                  Request Details
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  Detailed gateway request information
                </p>
              </div>

              <button
                onClick={() => setSelectedRequest(null)}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
                aria-label="Close request details"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Content */}
            <div className="space-y-5 p-5">

              {/* Request ID */}
              <div className="rounded-xl border border-orange-400/20 bg-orange-400/[0.05] p-4">
                <p className="text-xs text-slate-500">
                  Request ID
                </p>

                <div className="mt-2 flex items-center justify-between gap-3">
                  <p className="break-all font-mono text-sm text-orange-300">
                    {selectedRequest.request_id || "N/A"}
                  </p>

                  <button
                    onClick={copyRequestId}
                    className="flex shrink-0 items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white transition hover:bg-white/10"
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>

              {/* Request Information */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <DetailItem
                  label="HTTP Method"
                  value={selectedRequest.method}
                />

                <DetailItem
                  label="Endpoint"
                  value={selectedRequest.path}
                />

                <DetailItem
                  label="Decision"
                  value={selectedRequest.decision}
                  highlight={
                    selectedRequest.decision === "BLOCKED"
                      ? "text-orange-400"
                      : "text-emerald-400"
                  }
                />

                <DetailItem
                  label="HTTP Status"
                  value={selectedRequest.status_code}
                  highlight={
                    selectedRequest.status_code === 429
                      ? "text-orange-400"
                      : selectedRequest.status_code >= 500
                      ? "text-red-400"
                      : "text-emerald-400"
                  }
                />

                <DetailItem
                  label="Algorithm"
                  value={selectedRequest.algorithm?.replace("_", " ")}
                />

                <DetailItem
                  label="Latency"
                  value={`${selectedRequest.duration_ms ?? 0} ms`}
                />

                <DetailItem
                  label="Remaining Requests"
                  value={selectedRequest.remaining ?? "N/A"}
                />

                <DetailItem
                  label="Retry After"
                  value={
                    selectedRequest.retry_after != null
                      ? `${selectedRequest.retry_after} seconds`
                      : "N/A"
                  }
                />
              </div>

              {/* Timestamp */}
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
                <div className="flex items-center gap-2 text-slate-500">
                  <Clock size={15} />
                  <p className="text-xs">Request Timestamp</p>
                </div>

                <p className="mt-2 text-sm text-white">
                  {formatTime(selectedRequest.timestamp)}
                </p>
              </div>

              {/* Footer */}
              <div className="flex justify-end border-t border-white/10 pt-4">
                <button
                  onClick={() => setSelectedRequest(null)}
                  className="rounded-lg bg-orange-500 px-5 py-2 text-sm font-semibold text-white transition hover:bg-orange-600"
                >
                  Close Details
                </button>
              </div>

            </div>
          </div>
        </div>
      )}

    </div>
  );
}

function SummaryCard({ title, value, icon, color }) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{title}</p>
        <span className={color}>{icon}</span>
      </div>

      <h3 className="mt-4 text-2xl font-bold text-white">
        {value}
      </h3>
    </div>
  );
}

function DetailItem({ label, value, highlight = "text-white" }) {
  return (
    <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
      <p className="text-xs text-slate-500">
        {label}
      </p>

      <p className={`mt-2 break-words text-sm font-medium ${highlight}`}>
        {value ?? "N/A"}
      </p>
    </div>
  );
}

export default LiveMonitoring;
