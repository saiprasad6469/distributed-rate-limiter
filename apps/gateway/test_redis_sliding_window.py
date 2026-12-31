
import asyncio
import redis.asyncio as redis

from apps.gateway.app.redis_sliding_window import (
    RedisSlidingWindow
)


async def main():

    client = redis.Redis.from_url(
        "redis://localhost:6379/0",
        decode_responses=True
    )

    limiter = RedisSlidingWindow(
        redis_client=client,
        max_requests=5,
        window_seconds=10
    )

    client_id = "redis-sliding-window-test"

    client_hash = __import__("hashlib").sha256(
        client_id.encode("utf-8")
    ).hexdigest()

    key = f"rate_limit:sliding_window:{client_hash}"

    await client.delete(key)

    print("\n--- Redis Sliding Window Test ---\n")

    # Send six consecutive requests.
    for i in range(1, 7):

        allowed, remaining, retry_after = (
            await limiter.allow_request(client_id)
        )

        print(
            f"Request {i}: "
            f"Allowed={allowed}, "
            f"Remaining={remaining}, "
            f"Retry After={retry_after:.2f}s"
        )
        
    # Inspect Redis sorted-set state.
    print("\n--- Redis State Inspection ---")

    print("Key exists:", await client.exists(key))
    print("Key type:", await client.type(key))
    print("Request count:", await client.zcard(key))

    print(
        "Stored requests:",
        await client.zrange(
            key,
            0,
            -1,
            withscores=True
        )
    )

    print("Key TTL:", await client.ttl(key))
    # Wait until the oldest request expires.
    print("\n--- Waiting for window expiration ---")

    await asyncio.sleep(10.2)

    allowed, remaining, retry_after = (
        await limiter.allow_request(client_id)
    )

    print(
        f"After expiration: "
        f"Allowed={allowed}, "
        f"Remaining={remaining}, "
        f"Retry After={retry_after:.2f}s"
    )

    await client.aclose()


if __name__ == "__main__":
    asyncio.run(main())
