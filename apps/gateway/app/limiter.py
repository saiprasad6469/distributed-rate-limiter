
import asyncio
import time
from collections import defaultdict, deque

class TokenBucket:
    def __init__(self, capacity: int, refill_rate: float):
        self.capacity = capacity
        self.refill_rate = refill_rate

        # Each client gets its own bucket.
        self.buckets = {}

        # Protect shared bucket state from concurrent requests.
        self.lock = asyncio.Lock()

    async def allow_request(self, client_id: str):
        async with self.lock:

            current_time = time.monotonic()

            # Create a new bucket for an unknown client.
            if client_id not in self.buckets:
                self.buckets[client_id] = {
                    "tokens": float(self.capacity),
                    "last_refill": current_time
                }

            bucket = self.buckets[client_id]

            # Calculate elapsed time.
            elapsed_time = current_time - bucket["last_refill"]

            # Refill tokens based on elapsed time.
            new_tokens = elapsed_time * self.refill_rate

            bucket["tokens"] = min(
                self.capacity,
                bucket["tokens"] + new_tokens
            )

            bucket["last_refill"] = current_time

            # Check whether a token is available.
            if bucket["tokens"] >= 1:

                bucket["tokens"] -= 1

                return True, int(bucket["tokens"]), 0

            # Calculate how long until the next token.
            retry_after = (
                1 - bucket["tokens"]
            ) / self.refill_rate

            return False, 0, retry_after



class SlidingWindowLog:
    def __init__(self, max_requests: int, window_seconds: float):
        self.max_requests = max_requests
        self.window_seconds = window_seconds

        self.requests = defaultdict(deque)
        self.lock = asyncio.Lock()

    async def allow_request(self, client_id: str):
        async with self.lock:
            current_time = time.monotonic()

            client_requests = self.requests[client_id]

            # Remove requests outside the current time window.
            window_start = current_time - self.window_seconds

            while (
                client_requests
                and client_requests[0] <= window_start
            ):
                client_requests.popleft()

            # Check whether the client exceeded the limit.
            if len(client_requests) >= self.max_requests:
                retry_after = (
                    client_requests[0]
                    + self.window_seconds
                    - current_time
                )

                return False, 0, max(0, retry_after)

            # Record the new accepted request.
            client_requests.append(current_time)

            remaining = self.max_requests - len(client_requests)

            return True, remaining, 0
