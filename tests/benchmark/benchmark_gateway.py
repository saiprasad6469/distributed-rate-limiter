import argparse
import asyncio
import json
import math
import statistics
import time

import httpx


GATEWAY_URL = "http://127.0.0.1:8002"
DEFAULT_REQUESTS = 200
DEFAULT_CONCURRENCY = 20


def percentile(values, percent):
    """Calculate a nearest-rank percentile."""
    if not values:
        return 0.0

    ordered = sorted(values)
    index = max(0, math.ceil(percent / 100 * len(ordered)) - 1)

    return round(ordered[index], 2)


def average(values):
    """Calculate average safely."""
    return round(statistics.mean(values), 2) if values else 0.0


async def run_benchmark(algorithm, total_requests, concurrency):

    semaphore = asyncio.Semaphore(concurrency)

    limits = httpx.Limits(
        max_connections=concurrency,
        max_keepalive_connections=concurrency
    )

    async with httpx.AsyncClient(
        timeout=15.0,
        limits=limits
    ) as client:

        # Save the existing gateway configuration.
        response = await client.get(f"{GATEWAY_URL}/config")
        response.raise_for_status()

        original_config = response.json()["config"]

        # Temporarily increase limits to measure algorithm overhead.
        benchmark_config = {
            "algorithm": algorithm,
            "bucket_capacity": 10000,
            "refill_rate": 10000,
            "max_requests": 10000,
            "window_seconds": 10
        }

        try:
            config_response = await client.put(
                f"{GATEWAY_URL}/config",
                json=benchmark_config
            )
            config_response.raise_for_status()

            # Warm-up requests are excluded from measurements.
            for _ in range(5):
                warmup = await client.get(
                    f"{GATEWAY_URL}/api/hello"
                )

                if warmup.status_code != 200:
                    raise RuntimeError(
                        f"Warm-up failed: HTTP {warmup.status_code}"
                    )

            # Performance measurement collections.
            semaphore_waits = []
            latencies = []
            task_latencies = []
            status_codes = []

            exceptions = 0

            async def send_request():
                nonlocal exceptions

                task_start = time.perf_counter()

                async with semaphore:

                    acquired_time = time.perf_counter()

                    # 1. Semaphore waiting time.
                    semaphore_waits.append(
                        (acquired_time - task_start) * 1000
                    )

                    request_start = time.perf_counter()

                    try:
                        result = await client.get(
                            f"{GATEWAY_URL}/api/hello"
                        )

                        status_codes.append(result.status_code)

                    except httpx.HTTPError:
                        exceptions += 1

                    finally:
                        completed_time = time.perf_counter()

                        # 2. HTTPX request duration.
                        latencies.append(
                            (completed_time - request_start) * 1000
                        )

                        # 3. Total task duration.
                        semaphore_wait = (
                            acquired_time - task_start
                        )

                        request_duration = (
                            completed_time - request_start
                        )

                        task_latencies.append(
                            (semaphore_wait + request_duration) * 1000
                        )

            # Start benchmark.
            benchmark_start = time.perf_counter()

            await asyncio.gather(
                *[
                    send_request()
                    for _ in range(total_requests)
                ]
            )

            total_time = time.perf_counter() - benchmark_start

            # Calculate request statistics.
            successful = sum(
                200 <= status < 300
                for status in status_codes
            )

            blocked = status_codes.count(429)

            other_errors = sum(
                status >= 400 and status != 429
                for status in status_codes
            )

            results = {
                "algorithm": algorithm,
                "total_requests": total_requests,
                "concurrency": concurrency,

                "duration_seconds": round(total_time, 3),

                "requests_per_second": round(
                    total_requests / total_time, 2
                ) if total_time else 0,

                "successful_requests": successful,
                "rate_limited_requests": blocked,
                "other_http_errors": other_errors,
                "exceptions": exceptions,

                # HTTPX request duration.
                "latency_ms": {
                    "average": average(latencies),
                    "minimum": round(min(latencies), 2)
                    if latencies else 0,
                    "maximum": round(max(latencies), 2)
                    if latencies else 0,
                    "p50": percentile(latencies, 50),
                    "p95": percentile(latencies, 95),
                    "p99": percentile(latencies, 99)
                },

                # Time waiting for the semaphore.
                "semaphore_wait_ms": {
                    "average": average(semaphore_waits),
                    "p95": percentile(semaphore_waits, 95),
                    "p99": percentile(semaphore_waits, 99)
                },

                # Total task duration.
                "total_task_ms": {
                    "average": average(task_latencies),
                    "p95": percentile(task_latencies, 95),
                    "p99": percentile(task_latencies, 99)
                }
            }

            print("\n========== BENCHMARK RESULTS ==========")
            print(json.dumps(results, indent=4))

        finally:
            # Restore the original gateway configuration.
            restore_response = await client.put(
                f"{GATEWAY_URL}/config",
                json=original_config
            )

            restore_response.raise_for_status()

            print("\nOriginal gateway configuration restored.")


if __name__ == "__main__":

    parser = argparse.ArgumentParser(
        description="Distributed Rate Limiter Benchmark"
    )

    parser.add_argument(
        "--algorithm",
        choices=["token_bucket", "sliding_window"],
        default="token_bucket"
    )

    parser.add_argument(
        "--requests",
        type=int,
        default=DEFAULT_REQUESTS
    )

    parser.add_argument(
        "--concurrency",
        type=int,
        default=DEFAULT_CONCURRENCY
    )

    args = parser.parse_args()

    if args.requests <= 0 or args.concurrency <= 0:
        parser.error("Requests and concurrency must be positive.")

    asyncio.run(
        run_benchmark(
            args.algorithm,
            args.requests,
            args.concurrency
        )
    )
