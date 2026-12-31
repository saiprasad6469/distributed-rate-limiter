
import asyncio
import redis.asyncio as redis

from apps.gateway.app.redis_limiter import RedisTokenBucket


async def main():

    client = redis.Redis.from_url(
        "redis://localhost:6379/0",
        decode_responses=True
    )

    limiter = RedisTokenBucket(
        redis_client=client,
        capacity=5,
        refill_rate=1.0
    )

    # Use a unique client ID for this test.
    client_id = "redis-token-bucket-test"

    # Remove previous test state.
    import hashlib

    client_hash = hashlib.sha256(
        client_id.encode("utf-8")
    ).hexdigest()

    key = f"rate_limit:token_bucket:{client_hash}"

    await client.delete(key)

    print("\n--- Redis Token Bucket Test ---\n")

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

    print("\n--- Waiting for token refill ---")

    await asyncio.sleep(1.2)

    allowed, remaining, retry_after = (
        await limiter.allow_request(client_id)
    )

    print(
        f"After refill: "
        f"Allowed={allowed}, "
        f"Remaining={remaining}, "
        f"Retry After={retry_after:.2f}s"
    )

    await client.delete(key)
    await client.aclose()


if __name__ == "__main__":
    asyncio.run(main())
