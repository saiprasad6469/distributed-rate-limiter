
from datetime import datetime, timezone
import asyncio

from fastapi import FastAPI, Request

app = FastAPI(
    title="Backend Service",
    description="Demo backend for Distributed Rate Limiter",
    version="1.0.0"
)


@app.get("/")
async def home():
    return {
        "message": "Backend service is running",
        "service": "backend"
    }


@app.get("/health")
async def health():
    return {
        "status": "healthy",
        "service": "backend"
    }


@app.get("/api/hello")
async def hello():
    return {
        "message": "Hello from the backend!",
        "service": "backend",
        "timestamp": datetime.now(timezone.utc).isoformat()
    }


@app.post("/api/echo")
async def echo(request: Request):
    data = await request.json()

    return {
        "message": "Request successfully processed",
        "received_data": data,
        "service": "backend"
    }


@app.get("/api/slow")
async def slow(seconds: float = 1):
    await asyncio.sleep(max(0, min(seconds, 5)))

    return {
        "message": "Slow request completed",
        "delay_seconds": seconds
    }
