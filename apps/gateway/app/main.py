
from contextlib import asynccontextmanager
from uuid import uuid4
import os

import httpx
from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import Response


BACKEND_URL = os.getenv(
    "BACKEND_URL",
    "http://127.0.0.1:8001"
)

# Headers that should not be forwarded directly.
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


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create one reusable async HTTP client.
    app.state.http_client = httpx.AsyncClient(
        timeout=httpx.Timeout(10.0)
    )

    yield

    # Close the client when the application stops.
    await app.state.http_client.aclose()


app = FastAPI(
    title="Distributed Rate Limiter - API Gateway",
    description="Gateway for managing incoming API traffic",
    version="1.0.0",
    lifespan=lifespan
)


@app.get("/health")
async def gateway_health():
    return {
        "status": "healthy",
        "service": "api-gateway"
    }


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

    # Generate a unique ID for each incoming request.
    request_id = str(uuid4())

    # Construct the backend destination URL.
    target_url = f"{BACKEND_URL.rstrip('/')}/{path}"

    if request.url.query:
        target_url += f"?{request.url.query}"

    # Copy headers except hop-by-hop and host headers.
    headers = {
        key: value
        for key, value in request.headers.items()
        if key.lower() not in HOP_BY_HOP_HEADERS
        and key.lower() not in {"host", "content-length"}
    }

    # Add request tracing information.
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

    # Read the incoming request body.
    body = await request.body()

    try:
        # Forward the request to the backend.
        client = request.app.state.http_client

        upstream_response = await client.request(
            method=request.method,
            url=target_url,
            headers=headers,
            content=body
        )

        # Remove headers that should not be copied.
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

        # Return the backend response to the client.
        return Response(
            content=upstream_response.content,
            status_code=upstream_response.status_code,
            headers=response_headers
        )

    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="Backend request timed out"
        )

    except httpx.RequestError:
        raise HTTPException(
            status_code=502,
            detail="Backend service is unavailable"
        )
