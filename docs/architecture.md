# Architecture

## System Overview

The application consists of three main components:

1. React monitoring dashboard.
2. FastAPI API Gateway.
3. FastAPI backend service.

Redis provides shared state for distributed rate limiting.

## Request Flow

```mermaid
sequenceDiagram
    participant Client
    participant Gateway
    participant Redis
    participant Backend

    Client->>Gateway: API request
    Gateway->>Redis: Execute rate-limit Lua script
    Redis-->>Gateway: Allowed / Rejected

    alt Request allowed
        Gateway->>Backend: Forward request
        Backend-->>Gateway: Backend response
        Gateway-->>Client: API response
    else Request rejected
        Gateway-->>Client: HTTP 429
    end
```

## Components

### API Gateway

The gateway is responsible for:

- Receiving incoming API requests.
- Applying rate limits.
- Forwarding permitted requests.
- Handling backend failures.
- Tracking request metrics and events.
- Exposing health and configuration endpoints.

### Redis

Redis stores client-specific rate-limit state.

The implementation uses Redis Lua scripts to perform each algorithm's state updates atomically.

Token Bucket keys use the prefix:

`rate_limit:token_bucket:`

Sliding Window keys use the prefix:

`rate_limit:sliding_window:`

Client identifiers are hashed before being used in Redis keys.

### Token Bucket

Each client has a bucket with a configurable capacity.

Requests consume tokens. Tokens are replenished according to the configured refill rate.

### Sliding Window

Each client has a sorted set of request timestamps.

Expired timestamps are removed before the request count is checked. A request is accepted only when the number of requests in the current window is below the configured limit.

### Backend

The backend provides example endpoints and acts as the upstream service for gateway proxy requests.

### Dashboard

The React dashboard communicates with the gateway to display:

- Gateway health.
- Request metrics.
- Traffic information.
- Rate-limiter configuration.
- Request history.
- Error events.
- Benchmark comparisons.

## Failure Handling

The gateway checks Redis connectivity during startup and closes its Redis and HTTP clients during shutdown.

Redis errors are handled by the gateway. Backend connectivity and HTTP failures are also tracked.

The gateway exposes health information to help identify dependency failures.

## Development Ports

| Component | Port |
|---|---:|
| Dashboard | 5173 |
| Backend | 8001 |
| API Gateway | 8002 |
| Redis | 6379 |


