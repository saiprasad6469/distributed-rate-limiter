
import asyncio
import pytest

from apps.gateway.app.limiter import TokenBucket


@pytest.mark.asyncio
async def test_requests_within_capacity_are_allowed():
    limiter = TokenBucket(capacity=5, refill_rate=1.0)

    for _ in range(5):
        allowed, remaining, retry_after = (
            await limiter.allow_request("client-1")
        )
        assert allowed is True

    assert remaining == 0


@pytest.mark.asyncio
async def test_request_beyond_capacity_is_rejected():
    limiter = TokenBucket(capacity=5, refill_rate=1.0)

    for _ in range(5):
        await limiter.allow_request("client-1")

    allowed, remaining, retry_after = (
        await limiter.allow_request("client-1")
    )

    assert allowed is False
    assert remaining == 0
    assert retry_after > 0


@pytest.mark.asyncio
async def test_tokens_refill_over_time():
    limiter = TokenBucket(capacity=1, refill_rate=10.0)

    await limiter.allow_request("client-1")

    await asyncio.sleep(0.15)

    allowed, remaining, retry_after = (
        await limiter.allow_request("client-1")
    )

    assert allowed is True


@pytest.mark.asyncio
async def test_different_clients_have_separate_buckets():
    limiter = TokenBucket(capacity=1, refill_rate=1.0)

    first, _, _ = await limiter.allow_request("client-1")
    second, _, _ = await limiter.allow_request("client-2")

    assert first is True
    assert second is True


@pytest.mark.asyncio
async def test_concurrent_requests_respect_capacity():
    limiter = TokenBucket(capacity=5, refill_rate=1.0)

    results = await asyncio.gather(
        *[
            limiter.allow_request("client-1")
            for _ in range(20)
        ]
    )

    allowed_count = sum(
        1 for result in results if result[0]
    )

    assert allowed_count == 5


from apps.gateway.app.limiter import SlidingWindowLog


@pytest.mark.asyncio
async def test_sliding_window_allows_requests_within_limit():
    limiter = SlidingWindowLog(
        max_requests=5,
        window_seconds=10
    )

    for _ in range(5):
        allowed, remaining, retry_after = (
            await limiter.allow_request("client-1")
        )
        assert allowed is True

    assert remaining == 0


@pytest.mark.asyncio
async def test_sliding_window_rejects_excess_requests():
    limiter = SlidingWindowLog(
        max_requests=2,
        window_seconds=10
    )

    await limiter.allow_request("client-1")
    await limiter.allow_request("client-1")

    allowed, remaining, retry_after = (
        await limiter.allow_request("client-1")
    )

    assert allowed is False
    assert remaining == 0
    assert retry_after > 0


@pytest.mark.asyncio
async def test_sliding_window_expires_old_requests():
    limiter = SlidingWindowLog(
        max_requests=1,
        window_seconds=0.2
    )

    await limiter.allow_request("client-1")

    await asyncio.sleep(0.25)

    allowed, remaining, retry_after = (
        await limiter.allow_request("client-1")
    )

    assert allowed is True


@pytest.mark.asyncio
async def test_sliding_window_separates_clients():
    limiter = SlidingWindowLog(
        max_requests=1,
        window_seconds=10
    )

    first, _, _ = await limiter.allow_request("client-1")
    second, _, _ = await limiter.allow_request("client-2")

    assert first is True
    assert second is True


@pytest.mark.asyncio
async def test_sliding_window_concurrent_requests():
    limiter = SlidingWindowLog(
        max_requests=5,
        window_seconds=10
    )

    results = await asyncio.gather(
        *[
            limiter.allow_request("client-1")
            for _ in range(20)
        ]
    )

    allowed_count = sum(
        1 for result in results if result[0]
    )

    assert allowed_count == 5
