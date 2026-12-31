# Distributed Rate Limiter & API Gateway

A Redis-backed API Gateway that controls incoming API traffic using atomic rate-limiting algorithms, proxies requests to a backend service, and provides a real-time monitoring dashboard.

## Overview

This project implements a distributed rate-limiting layer between clients and a backend API.

It supports two rate-limiting algorithms:

- **Token Bucket** — controls request rates using a token replenishment mechanism.
- **Sliding Window** — tracks request timestamps within a rolling time window.

Redis Lua scripts execute each rate-limit operation atomically. The gateway also exposes operational metrics, request history, error monitoring, and runtime configuration.

## Architecture

```mermaid
flowchart TD
    Client[API Client] --> Gateway[FastAPI API Gateway]
    Dashboard[React Monitoring Dashboard] --> Gateway
    Gateway --> Limiter[Rate Limiter]
    Limiter --> Redis[(Redis)]
    Gateway --> Backend[FastAPI Backend]
    Backend --> Gateway
    Gateway --> Client
```

See [Architecture Documentation](docs/architecture.md).

## Features

- Redis-backed distributed rate limiting.
- Token Bucket and Sliding Window algorithms.
- Atomic Redis Lua script execution.
- Client-specific rate-limit tracking.
- API request proxying to a backend service.
- Configurable rate-limiting algorithm and parameters.
- Gateway health monitoring.
- Request metrics and request history.
- Error event monitoring.
- Backend and Redis failure handling.
- React-based monitoring dashboard.
- Benchmark comparison between rate-limiting algorithms.

## Technology Stack

| Layer | Technologies |
|---|---|
| Backend | Python, FastAPI |
| API Gateway | Python, FastAPI, HTTPX |
| Rate Limiting | Redis, Lua |
| Dashboard | React, Vite |
| Styling | Tailwind CSS |
| Charts | Recharts |
| Icons | Lucide React |
| Testing | Pytest, asyncio, HTTPX |
| Infrastructure | Docker, Redis |

## Project Structure

```text
distributed-rate-limiter/
│
├── apps/
│   ├── backend/
│   │   ├── app/
│   │   │   └── main.py
│   │   └── requirements.txt
│   │
│   └── gateway/
│       ├── app/
│       │   ├── main.py
│       │   ├── limiter.py
│       │   ├── redis_client.py
│       │   ├── redis_limiter.py
│       │   ├── redis_sliding_window.py
│       │   ├── metrics.py
│       │   ├── request_events.py
│       │   └── error_events.py
│       └── requirements.txt
│
├── dashboard/
│   ├── src/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── pages/
│   │   └── services/
│   ├── package.json
│   └── .env.example
│
├── docs/
│   ├── architecture.md
│   └── benchmark-report.md
│
├── tests/
│   ├── benchmark/
│   │   ├── benchmark_gateway.py
│   │   └── results/
│   ├── concurrency/
│   └── gateway/
│
├── .gitignore
└── README.md
```

## Prerequisites

- Python 3.11+
- Node.js 20.19+ or 22.12+
- npm
- Docker Desktop
- Git

## Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/saiprasad6469/distributed-rate-limiter.git
cd distributed-rate-limiter
```

### 2. Create and activate the Python environment

Windows PowerShell:

```powershell
py -3.11 -m venv .venv
..venv\Scripts\Activate.ps1
```

### 3. Install Python dependencies

```powershell
pip install -r apps/backend/requirements.txt
pip install -r apps/gateway/requirements.txt
pip install pytest pytest-asyncio
```

### 4. Start Redis

If you already created the project container:

```powershell
docker start rate-limiter-redis
```

For a fresh installation:

```powershell
docker run -d --name rate-limiter-redis -p 6379:6379 redis:7-alpine
```

Verify the connection:

```powershell
docker exec rate-limiter-redis redis-cli PING
```

Expected response:

```text
PONG
```

### 5. Start the backend

Open a terminal at the repository root:

```powershell
python -m uvicorn app.main:app --reload --port 8001 --app-dir apps/backend
```

Backend URL:

```text
http://127.0.0.1:8001
```

### 6. Start the API Gateway

Open another terminal at the repository root and activate the virtual environment.

```powershell
python -m uvicorn app.main:app --reload --port 8002 --app-dir apps/gateway
```

Gateway URL:

```text
http://127.0.0.1:8002
```

### 7. Configure the dashboard

Open a third terminal:

```powershell
cd dashboard
Copy-Item .env.example .env
npm install
npm run dev
```

Dashboard URL:

```text
http://localhost:5173
```

The dashboard uses `VITE_API_BASE_URL` to identify the gateway. Its default fallback is `http://127.0.0.1:8002`.

## API Endpoints

### Gateway

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Gateway and Redis health |
| GET | `/config` | Current rate-limiter configuration |
| PUT | `/config` | Update rate-limiter configuration |
| GET | `/metrics` | Gateway metrics |
| GET | `/requests` | Recent request history |
| GET | `/errors` | Recent error events |
| ANY | `/api/*` | Proxy requests to the backend |

### Backend

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Backend welcome endpoint |
| GET | `/health` | Backend health |
| GET | `/api/hello` | Example API endpoint |
| POST | `/api/echo` | Echo request data |
| GET | `/api/slow` | Slow-response endpoint |

Interactive API documentation:

- Gateway: http://127.0.0.1:8002/docs
- Backend: http://127.0.0.1:8001/docs

## Rate Limiter Configuration

The initial gateway configuration is:

| Parameter | Default |
|---|---:|
| Algorithm | Token Bucket |
| Bucket capacity | 5 |
| Refill rate | 1 token/second |
| Maximum requests | 5 |
| Sliding window | 10 seconds |

The active algorithm can be changed through the gateway configuration endpoint.

Supported algorithm values:

- `token_bucket`
- `sliding_window`

## Testing

Run the local limiter tests:

```powershell
python -m pytest apps/gateway/test_redis_token_bucket.py -v
python -m pytest apps/gateway/test_redis_sliding_window.py -v
python -m pytest apps/gateway/test_redis_atomicity.py -v
python -m pytest tests/gateway/test_limiter.py -v
```

Run the concurrency test with the backend and gateway running:

```powershell
python tests/concurrency/test_concurrent_requests.py
```

## Benchmarking

The benchmark script measures gateway performance under concurrent requests.

Example:

```powershell
python tests/benchmark/benchmark_gateway.py --algorithm token_bucket --requests 500 --concurrency 50
```

```powershell
python tests/benchmark/benchmark_gateway.py --algorithm sliding_window --requests 500 --concurrency 50
```

The benchmark temporarily raises the rate limit to isolate algorithm overhead and restores the original gateway configuration afterward.

See [Benchmark Report](docs/benchmark-report.md) for the recorded results and methodology.

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `REDIS_URL` | `redis://localhost:6379/0` | Redis connection URL |
| `BACKEND_URL` | `http://127.0.0.1:8001` | Backend service URL |
| `RATE_LIMIT_ALGORITHM` | `token_bucket` | Initial rate-limiting algorithm |
| `VITE_API_BASE_URL` | `http://127.0.0.1:8002` | Dashboard gateway URL |

Do not commit `.env` files or credentials.

## Current Limitations

- Gateway metrics and request/error event history are maintained in application memory.
- The dashboard benchmark comparison represents recorded test runs, not a continuous production benchmark.
- Benchmark measurements depend on the local machine, Redis, network conditions, and concurrency configuration.
- The current setup is intended as a development and demonstration environment, not a production deployment configuration.

## Future Improvements

- Containerize the backend and gateway.
- Add Docker Compose orchestration.
- Add persistent metrics and distributed observability.
- Add automated CI testing.
- Add production deployment and load testing.

## Author

**Sai Prasad Andugule**

GitHub: [saiprasad6469](https://github.com/saiprasad6469)
