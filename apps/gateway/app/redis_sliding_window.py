
import hashlib
import math
import uuid


SLIDING_WINDOW_SCRIPT = """
local max_requests = tonumber(ARGV[1])
local window_us = tonumber(ARGV[2])
local ttl = tonumber(ARGV[3])
local request_id = ARGV[4]

-- Get current time from Redis in microseconds.
local redis_time = redis.call("TIME")

local now = tonumber(redis_time[1]) * 1000000
    + tonumber(redis_time[2])

-- Calculate the beginning of the sliding window.
local window_start = now - window_us

-- Remove requests outside the current window.
redis.call(
    "ZREMRANGEBYSCORE",
    KEYS[1],
    "-inf",
    window_start
)

-- Count requests remaining in the window.
local request_count = redis.call("ZCARD", KEYS[1])

local allowed = 0
local remaining = 0
local retry_after = 0

-- Check whether the request can be accepted.
if request_count < max_requests then

    -- Record the new request.
    redis.call(
        "ZADD",
        KEYS[1],
        now,
        request_id
    )

    allowed = 1

    request_count = request_count + 1
    remaining = max_requests - request_count

else

    -- Find the oldest request.
    local oldest = redis.call(
        "ZRANGE",
        KEYS[1],
        0,
        0,
        "WITHSCORES"
    )

    if #oldest > 0 then
        local oldest_timestamp = tonumber(oldest[2])

        retry_after = (
            oldest_timestamp + window_us - now
        ) / 1000000
    end
end

-- Expire inactive client data.
redis.call("EXPIRE", KEYS[1], ttl)

return {
    allowed,
    remaining,
    string.format("%.6f", retry_after)
}
"""


class RedisSlidingWindow:

    def __init__(
        self,
        redis_client,
        max_requests: int,
        window_seconds: float
    ):

        if max_requests <= 0:
            raise ValueError("Maximum requests must be positive")

        if not math.isfinite(window_seconds) or window_seconds <= 0:
            raise ValueError("Window duration must be positive and finite")

        self.redis = redis_client
        self.max_requests = max_requests
        self.window_seconds = window_seconds

        # Convert seconds into microseconds.
        self.window_us = round(window_seconds * 1_000_000)

        # Remove inactive client data automatically.
        self.ttl = max(
            1,
            math.ceil(window_seconds * 2)
        )

    async def allow_request(self, client_id: str):

        # Hash client IDs for predictable Redis keys.
        client_hash = hashlib.sha256(
            client_id.encode("utf-8")
        ).hexdigest()

        redis_key = (
            f"rate_limit:sliding_window:{client_hash}"
        )

        # Generate a unique ID for every request.
        request_id = uuid.uuid4().hex

        # Execute the complete operation atomically.
        result = await self.redis.eval(
            SLIDING_WINDOW_SCRIPT,
            1,
            redis_key,
            self.max_requests,
            self.window_us,
            self.ttl,
            request_id
        )

        allowed = bool(int(result[0]))
        remaining = int(result[1])
        retry_after = float(result[2])

        return allowed, remaining, retry_after
    