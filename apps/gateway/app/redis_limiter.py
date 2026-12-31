
import hashlib
import math


TOKEN_BUCKET_SCRIPT = """
local capacity = tonumber(ARGV[1])
local refill_rate = tonumber(ARGV[2])
local ttl = tonumber(ARGV[3])

-- Get the current time from Redis.
local redis_time = redis.call("TIME")

local now = tonumber(redis_time[1])
    + tonumber(redis_time[2]) / 1000000

-- Read existing bucket state.
local bucket = redis.call(
    "HMGET",
    KEYS[1],
    "tokens",
    "last_refill"
)

local tokens = tonumber(bucket[1])
local last_refill = tonumber(bucket[2])

-- Initialize a new client's bucket.
if tokens == nil then
    tokens = capacity
    last_refill = now
end

-- Calculate elapsed time.
local elapsed = math.max(0, now - last_refill)

-- Refill available tokens.
tokens = math.min(
    capacity,
    tokens + (elapsed * refill_rate)
)

local allowed = 0
local retry_after = 0

-- Check and consume a token.
if tokens >= 1 then
    tokens = tokens - 1
    allowed = 1
else
    retry_after = (1 - tokens) / refill_rate
end

-- Save updated bucket state.
redis.call(
    "HSET",
    KEYS[1],
    "tokens", tokens,
    "last_refill", now
)

-- Expire inactive client buckets.
redis.call("EXPIRE", KEYS[1], ttl)

return {
    allowed,
    math.floor(tokens),
    string.format("%.6f", retry_after)
}
"""


class RedisTokenBucket:

    def __init__(
        self,
        redis_client,
        capacity: int,
        refill_rate: float
    ):

        if capacity <= 0:
            raise ValueError("Capacity must be positive")

        if refill_rate <= 0:
            raise ValueError("Refill rate must be positive")

        self.redis = redis_client
        self.capacity = capacity
        self.refill_rate = refill_rate

        # Keep inactive buckets only until they can
        # reasonably refill and remain unused.
        self.ttl = max(
            60,
            math.ceil(capacity / refill_rate) * 2
        )

    async def allow_request(self, client_id: str):

        # Hash client IDs to create predictable Redis keys.
        client_hash = hashlib.sha256(
            client_id.encode("utf-8")
        ).hexdigest()

        redis_key = f"rate_limit:token_bucket:{client_hash}"

        # Execute the complete operation atomically.
        result = await self.redis.eval(
            TOKEN_BUCKET_SCRIPT,
            1,
            redis_key,
            self.capacity,
            self.refill_rate,
            self.ttl
        )

        allowed = bool(int(result[0]))
        remaining = int(result[1])
        retry_after = float(result[2])

        return allowed, remaining, retry_after
