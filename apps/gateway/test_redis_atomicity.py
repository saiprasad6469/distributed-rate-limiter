
import asyncio
import hashlib

import redis.asyncio as redis

from apps.gateway.app.redis_limiter import RedisTokenBucket
from apps.gateway.app.redis_sliding_window import RedisSlidingWindow


async def run_algorithm_test(name, limiter, client, client_id, key):

    await client.delete(key)

    print(f"\n--- {name} Concurrency Test ---")

    # Send 20 requests simultaneously.
    results = await asyncio.gather(
        *[
            limiter.allow_request(client_id)
            for _ in range(20)
        ]
    )

    allowed_count = sum(
        1 for result in results if result[0]
    )

    denied_count = len(results) - allowed_count

    print(f"Total requests: {len(results)}")
    print(f"Allowed requests: {allowed_count}")
    print(f"Denied requests: {denied_count}")

    if allowed_count != 5:
        raise AssertionError(
            f"{name}: Expected 5 allowed requests, "
            f"but got {allowed_count}"
        )

    print(f"{name}: ATOMICITY TEST PASSED")


async def main():

    client = redis.Redis.from_url(
        "redis://localhost:6379/0",
        decode_responses=True
    )

    try:

        client_id = "atomicity-concurrency-test"

        client_hash = hashlib.sha256(
            client_id.encode("utf-8")
        ).hexdigest()

        # Test Redis Token Bucket.
        token_limiter = RedisTokenBucket(
            redis_client=client,
            capacity=5,
            refill_rate=1.0
        )

        token_key = (
            f"rate_limit:token_bucket:{client_hash}"
        )

        await run_algorithm_test(
            "Redis Token Bucket",
            token_limiter,
            client,
            client_id,
            token_key
        )

        # Test Redis Sliding Window.
        sliding_limiter = RedisSlidingWindow(
            redis_client=client,
            max_requests=5,
            window_seconds=10
        )

        sliding_key = (
            f"rate_limit:sliding_window:{client_hash}"
        )

        await run_algorithm_test(
            "Redis Sliding Window",
            sliding_limiter,
            client,
            client_id,
            sliding_key
        )

        print("\nAll atomicity tests passed!")

    finally:

        await client.aclose()


if __name__ == "__main__":
    asyncio.run(main())
