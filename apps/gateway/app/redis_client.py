
import os
import redis.asyncio as redis


REDIS_URL = os.getenv(
    "REDIS_URL",
    "redis://localhost:6379/0"
)


async def create_redis_client():
    """
    Create and verify an asynchronous Redis connection.
    """

    client = redis.Redis.from_url(
        REDIS_URL,
        decode_responses=True
    )

    try:
        await client.ping()
        print("Redis connection established successfully")

        return client

    except redis.RedisError:
        await client.aclose()
        raise


async def close_redis_client(client):
    """
    Close the Redis connection gracefully.
    """

    if client:
        await client.aclose()
        print("Redis connection closed")
