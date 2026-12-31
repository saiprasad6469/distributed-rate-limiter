# Monitoring Dashboard

React-based monitoring interface for the Distributed Rate Limiter and API Gateway.

## Features

- Gateway health monitoring.
- Live request metrics.
- Traffic visualization.
- Rate-limiter configuration.
- Request history.
- Error monitoring.
- Token Bucket and Sliding Window benchmark comparison.

## Requirements

- Node.js 20.19+ or 22.12+
- npm
- Running API Gateway at port 8002.

## Setup

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Open http://localhost:5173.

## Environment

Set the gateway URL in `.env`:

```env
VITE_API_BASE_URL=http://127.0.0.1:8002
```

## Build

```powershell
npm run build
```

## Lint

```powershell
npm run lint
```


