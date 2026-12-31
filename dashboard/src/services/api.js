
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8002";

export async function fetchGatewayHealth() {
  const response = await fetch(`${API_BASE_URL}/health`);

  if (!response.ok) {
    throw new Error(`Gateway health check failed: ${response.status}`);
  }

  return response.json();
}

export async function fetchGatewayMetrics() {
  const response = await fetch(`${API_BASE_URL}/metrics`);

  if (!response.ok) {
    throw new Error(
      `Gateway metrics request failed: ${response.status}`
    );
  }

  return response.json();
}

export async function fetchGatewayRequests(limit = 100) {
  const response = await fetch(
    `${API_BASE_URL}/requests?limit=${limit}`
  );

  if (!response.ok) {
    throw new Error(
      `Gateway requests failed: ${response.status}`
    );
  }

  return response.json();
}


export async function fetchGatewayConfig() {
  const response = await fetch(`${API_BASE_URL}/config`);

  if (!response.ok) {
    throw new Error(
      `Configuration fetch failed: ${response.status}`
    );
  }

  const data = await response.json();
  return data.config;
}

export async function updateGatewayConfig(config) {
  const response = await fetch(`${API_BASE_URL}/config`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(config),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.detail || `Configuration update failed: ${response.status}`
    );
  }

  return data;
}

export async function fetchGatewayErrors(limit = 100) {
  const response = await fetch(
    `${API_BASE_URL}/errors?limit=${limit}`
  );

  if (!response.ok) {
    throw new Error(
      `Gateway errors request failed: ${response.status}`
    );
  }

  return response.json();
}