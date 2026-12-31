
from contextlib import asynccontextmanager
from uuid import uuid4
import os
import time
import math

import httpx

from pydantic import BaseModel, Field, field_validator
from typing import Literal

from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response, JSONResponse

from redis.exceptions import RedisError

from app.redis_limiter import RedisTokenBucket
from app.redis_sliding_window import RedisSlidingWindow
from app.redis_client import (
    create_redis_client,
    close_redis_client
)

from app.metrics import GatewayMetrics
from app.request_events import RequestEventStore
from app.error_events import ErrorEventStore


# --------------------------------------------------
# ENVIRONMENT CONFIGURATION
# --------------------------------------------------

BACKEND_URL = os.getenv(
    "BACKEND_URL",
    "http://127.0.0.1:8001"
)

RATE_LIMIT_ALGORITHM = os.getenv(
    "RATE_LIMIT_ALGORITHM",
    "token_bucket"
).lower()


# --------------------------------------------------
# HTTP HEADERS
# --------------------------------------------------

HOP_BY_HOP_HEADERS = {
    "connection",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "te",
    "trailers",
    "transfer-encoding",
    "upgrade",
}


# --------------------------------------------------
# RATE LIMITER CONFIGURATION
# --------------------------------------------------

class RateLimiterConfig(BaseModel):

    algorithm: Literal[
        "token_bucket",
        "sliding_window"
    ]

    bucket_capacity: int = Field(gt=0)
    refill_rate: float = Field(gt=0)

    max_requests: int = Field(gt=0)
    window_seconds: float = Field(gt=0)

    @field_validator("refill_rate", "window_seconds")
    @classmethod
    def validate_finite_values(cls, value):

        if not math.isfinite(value):
            raise ValueError("Value must be finite")

        return value


# --------------------------------------------------
# RATE LIMITER FACTORY
# --------------------------------------------------

def create_rate_limiter(redis_client, config):

    if config["algorithm"] == "token_bucket":

        return RedisTokenBucket(
            redis_client=redis_client,
            capacity=config["bucket_capacity"],
            refill_rate=config["refill_rate"]
        )

    if config["algorithm"] == "sliding_window":

        return RedisSlidingWindow(
            redis_client=redis_client,
            max_requests=config["max_requests"],
            window_seconds=config["window_seconds"]
        )

    raise ValueError("Unsupported rate limiting algorithm")


# --------------------------------------------------
# APPLICATION LIFESPAN
# --------------------------------------------------

@asynccontextmanager
async def lifespan(app: FastAPI):

    # Initialize HTTP client.
    app.state.http_client = httpx.AsyncClient(
        timeout=httpx.Timeout(10.0)
    )

    app.state.started_at = time.time()

    # Initialize monitoring stores.
    app.state.metrics = GatewayMetrics()
    app.state.request_events = RequestEventStore()
    app.state.error_events = ErrorEventStore()

    app.state.redis = None

    try:

        # Initialize Redis connection.
        app.state.redis = await create_redis_client()

        # Initial Gateway configuration.
        initial_config = {
            "algorithm": RATE_LIMIT_ALGORITHM,
            "bucket_capacity": 5,
            "refill_rate": 1.0,
            "max_requests": 5,
            "window_seconds": 10.0,
        }

        app.state.rate_limit_config = initial_config

        # Initialize selected rate limiter.
        app.state.rate_limiter = create_rate_limiter(
            app.state.redis,
            initial_config
        )

        app.state.rate_limit_algorithm = (
            initial_config["algorithm"]
        )

        app.state.rate_limit_limit = (
            initial_config["bucket_capacity"]
            if initial_config["algorithm"] == "token_bucket"
            else initial_config["max_requests"]
        )

        print(
            f"Redis rate limiter initialized: "
            f"{app.state.rate_limit_algorithm}"
        )

        yield

    finally:

        # Close Redis connection.
        if app.state.redis:

            await close_redis_client(app.state.redis)

        # Close HTTP client.
        await app.state.http_client.aclose()

        print("API Gateway shut down successfully")


# --------------------------------------------------
# FASTAPI APPLICATION
# --------------------------------------------------

app = FastAPI(
    title="Distributed Rate Limiter - API Gateway",
    description="Gateway for managing incoming API traffic",
    version="1.0.0",
    lifespan=lifespan
)


# --------------------------------------------------
# CORS CONFIGURATION
# --------------------------------------------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------------------------
# HEALTH CHECK API
# --------------------------------------------------

@app.get("/health")
async def gateway_health(request: Request):

    redis_status = "disconnected"
    redis_latency_ms = None

    try:

        start_time = time.perf_counter()

        await request.app.state.redis.ping()

        redis_latency_ms = round(
            (time.perf_counter() - start_time) * 1000,
            2
        )

        redis_status = "connected"

    except (RedisError, AttributeError, TypeError):

        redis_status = "disconnected"

    uptime_seconds = round(
        time.time() - request.app.state.started_at,
        2
    )

    gateway_status = (
        "healthy"
        if redis_status == "connected"
        else "degraded"
    )

    return {
        "status": gateway_status,
        "service": "api-gateway",
        "gateway": "online",
        "redis": {
            "status": redis_status,
            "latency_ms": redis_latency_ms
        },
        "uptime_seconds": uptime_seconds,
        "rate_limit_algorithm": (
            request.app.state.rate_limit_algorithm
        ),
        "rate_limit_limit": (
            request.app.state.rate_limit_limit
        )
    }


# --------------------------------------------------
# GET RATE LIMITER CONFIGURATION
# --------------------------------------------------

@app.get("/config")
async def get_configuration(request: Request):

    return {
        "status": "success",
        "config": request.app.state.rate_limit_config
    }


# --------------------------------------------------
# UPDATE RATE LIMITER CONFIGURATION
# --------------------------------------------------

@app.put("/config")
async def update_configuration(
    config: RateLimiterConfig,
    request: Request
):

    new_config = config.model_dump()

    try:

        # Build new limiter before replacing active limiter.
        new_limiter = create_rate_limiter(
            request.app.state.redis,
            new_config
        )

        request.app.state.rate_limiter = new_limiter

        request.app.state.rate_limit_config = new_config

        request.app.state.rate_limit_algorithm = (
            new_config["algorithm"]
        )

        request.app.state.rate_limit_limit = (
            new_config["bucket_capacity"]
            if new_config["algorithm"] == "token_bucket"
            else new_config["max_requests"]
        )

        return {
            "status": "success",
            "message": "Rate limiter configuration updated",
            "config": new_config
        }

    except (ValueError, TypeError) as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )


# --------------------------------------------------
# GATEWAY METRICS API
# --------------------------------------------------

@app.get("/metrics")
async def gateway_metrics(request: Request):

    metrics = request.app.state.metrics.get_metrics()

    latency = (
        request.app.state.request_events.get_latency_metrics()
    )

    error_count = (
        request.app.state.error_events.get_count()
    )

    return {
        "status": "success",
        "service": "api-gateway",

        "rate_limit_algorithm": (
            request.app.state.rate_limit_algorithm
        ),

        "uptime_seconds": round(
            time.time() - request.app.state.started_at,
            2
        ),

        "metrics": metrics,

        "latency": latency,

        "error_count": error_count
    }


# --------------------------------------------------
# RECENT REQUESTS API
# --------------------------------------------------

@app.get("/requests")
async def get_recent_requests(
    request: Request,
    limit: int = 50
):

    events = request.app.state.request_events.get_recent(
        limit
    )

    return {
        "status": "success",
        "count": len(events),
        "events": events
    }


# --------------------------------------------------
# ERROR MONITORING API
# --------------------------------------------------

@app.get("/errors")
async def get_recent_errors(
    request: Request,
    limit: int = 50
):

    events = request.app.state.error_events.get_recent(
        limit
    )

    return {
        "status": "success",
        "count": len(events),
        "errors": events
    }


# --------------------------------------------------
# MAIN API GATEWAY PROXY
# --------------------------------------------------

@app.api_route(
    "/{path:path}",
    methods=[
        "GET",
        "POST",
        "PUT",
        "PATCH",
        "DELETE",
        "OPTIONS",
        "HEAD"
    ]
)
async def proxy_request(path: str, request: Request):

    # Generate unique request ID.
    request_id = str(uuid4())

    start_time = time.perf_counter()

    # Record incoming request.
    request.app.state.metrics.record_request()

    # Identify client.
    client_id = (
        request.client.host
        if request.client
        else "unknown"
    )

    # Capture active configuration.
    active_limiter = request.app.state.rate_limiter

    active_algorithm = (
        request.app.state.rate_limit_algorithm
    )

    active_limit = request.app.state.rate_limit_limit


    # Check rate limit.
    try:
        allowed, remaining, retry_after = (
            await active_limiter.allow_request(client_id)
        )

    except RedisError:

        duration_ms = (
            time.perf_counter() - start_time
        ) * 1000

        error_message = (
            "Rate limiting service is temporarily unavailable"
        )

        # Record the Redis failure.
        request.app.state.error_events.record(
            request_id=request_id,
            method=request.method,
            path=request.url.path,
            status_code=503,
            error_type="redis_unavailable",
            message=error_message,
            duration_ms=duration_ms,
        )

        # Record the failed gateway request.
        request.app.state.request_events.record(
            request_id=request_id,
            method=request.method,
            path=request.url.path,
            decision="ERROR",
            algorithm=active_algorithm,
            status_code=503,
            duration_ms=duration_ms,
            remaining=None,
            retry_after=None,
        )

        # Return HTTP 503.
        return JSONResponse(
            status_code=503,
            content={
                "detail": error_message,
                "request_id": request_id,
            },
        )



    # --------------------------------------------------
    # RATE LIMIT DECISION
    # --------------------------------------------------

    if allowed:

        request.app.state.metrics.record_allowed()

    else:

        request.app.state.metrics.record_blocked()

        request.app.state.request_events.record(
            request_id=request_id,
            method=request.method,
            path=f"/{path}",
            decision="BLOCKED",
            algorithm=active_algorithm,
            status_code=429,
            duration_ms=(
                time.perf_counter() - start_time
            ) * 1000,
            remaining=0,
            retry_after=retry_after,
        )

        # Return HTTP 429.
        # This is NOT recorded as a backend error.

        return JSONResponse(
            status_code=429,

            content={
                "detail": "Rate limit exceeded",
                "message": (
                    "Too many requests. Please try again later."
                )
            },

            headers={
                "X-Request-ID": request_id,

                "X-RateLimit-Limit": str(active_limit),

                "X-RateLimit-Algorithm": active_algorithm,

                "X-RateLimit-Remaining": "0",

                "Retry-After": str(
                    max(1, math.ceil(retry_after))
                )
            }
        )

    # --------------------------------------------------
    # BACKEND URL
    # --------------------------------------------------

    target_url = (
        f"{BACKEND_URL.rstrip('/')}/{path}"
    )

    if request.url.query:

        target_url += f"?{request.url.query}"

    # --------------------------------------------------
    # FORWARD REQUEST HEADERS
    # --------------------------------------------------

    headers = {
        key: value
        for key, value in request.headers.items()
        if key.lower() not in HOP_BY_HOP_HEADERS
        and key.lower() not in {
            "host",
            "content-length"
        }
    }

    client_ip = (
        request.headers.get("x-forwarded-for")
        or (
            request.client.host
            if request.client
            else "unknown"
        )
    )

    headers["X-Forwarded-For"] = client_ip

    headers["X-Request-ID"] = request_id

    body = await request.body()

    # --------------------------------------------------
    # BACKEND REQUEST PROCESSING
    # --------------------------------------------------

    try:

        client = request.app.state.http_client

        upstream_response = await client.request(
            method=request.method,
            url=target_url,
            headers=headers,
            content=body
        )

        backend_status = upstream_response.status_code

        duration_ms = (
            time.perf_counter() - start_time
        ) * 1000

        # Record backend response.
        request.app.state.metrics.record_backend_response(
            backend_status
        )

        # --------------------------------------------------
        # RECORD BACKEND HTTP ERRORS
        # --------------------------------------------------

        if backend_status >= 400:

            error_type = (
                "backend_server_error"
                if backend_status >= 500
                else "backend_client_error"
            )

            request.app.state.error_events.record(
                request_id=request_id,
                method=request.method,
                path=f"/{path}",
                status_code=backend_status,
                error_type=error_type,
                message=(
                    f"Backend returned HTTP {backend_status}"
                ),
                duration_ms=duration_ms,
            )

        # --------------------------------------------------
        # RECORD REQUEST EVENT
        # --------------------------------------------------

        request.app.state.request_events.record(
            request_id=request_id,
            method=request.method,
            path=f"/{path}",
            decision="ALLOWED",
            algorithm=active_algorithm,
            status_code=backend_status,
            duration_ms=duration_ms,
            remaining=remaining,
        )

        # --------------------------------------------------
        # FILTER RESPONSE HEADERS
        # --------------------------------------------------

        response_headers = {
            key: value
            for key, value in upstream_response.headers.items()
            if key.lower() not in HOP_BY_HOP_HEADERS
            and key.lower() not in {
                "content-length",
                "content-encoding"
            }
        }

        response_headers["X-Request-ID"] = request_id

        response_headers["X-RateLimit-Limit"] = str(
            active_limit
        )

        response_headers["X-RateLimit-Remaining"] = str(
            remaining
        )

        response_headers["X-RateLimit-Algorithm"] = (
            active_algorithm
        )

        # Return backend response.
        return Response(
            content=upstream_response.content,
            status_code=backend_status,
            headers=response_headers
        )

    # --------------------------------------------------
    # BACKEND TIMEOUT - HTTP 504
    # --------------------------------------------------

    except httpx.TimeoutException:

        duration_ms = (
            time.perf_counter() - start_time
        ) * 1000

        request.app.state.metrics.record_backend_error()

        request.app.state.error_events.record(
            request_id=request_id,
            method=request.method,
            path=f"/{path}",
            status_code=504,
            error_type="backend_timeout",
            message="Backend request timed out",
            duration_ms=duration_ms,
        )

        request.app.state.request_events.record(
            request_id=request_id,
            method=request.method,
            path=f"/{path}",
            decision="ALLOWED",
            algorithm=active_algorithm,
            status_code=504,
            duration_ms=duration_ms,
            remaining=remaining,
        )

        raise HTTPException(
            status_code=504,
            detail="Backend request timed out"
        )

    # --------------------------------------------------
    # BACKEND UNAVAILABLE - HTTP 502
    # --------------------------------------------------

    except httpx.RequestError:

        duration_ms = (
            time.perf_counter() - start_time
        ) * 1000

        request.app.state.metrics.record_backend_error()

        request.app.state.error_events.record(
            request_id=request_id,
            method=request.method,
            path=f"/{path}",
            status_code=502,
            error_type="backend_unavailable",
            message="Backend service is unavailable",
            duration_ms=duration_ms,
        )

        request.app.state.request_events.record(
            request_id=request_id,
            method=request.method,
            path=f"/{path}",
            decision="ALLOWED",
            algorithm=active_algorithm,
            status_code=502,
            duration_ms=duration_ms,
            remaining=remaining,
        )

        raise HTTPException(
            status_code=502,
            detail="Backend service is unavailable"
        )
