
import asyncio
import httpx
import time

GATEWAY_URL = "http://127.0.0.1:8002"
TEST_COUNTS = [20, 50, 100]


async def send_request(client, request_id):
    try:
        response = await client.get(
            f"{GATEWAY_URL}/api/hello"
        )

        return {
            "request_id": request_id,
            "status": response.status_code
        }

    except httpx.RequestError as error:
        return {
            "request_id": request_id,
            "status": "ERROR",
            "message": str(error)
        }


async def run_concurrency_test(total_requests):

    print(f"\n{'=' * 45}")
    print(f"Concurrent Requests: {total_requests}")
    print(f"{'=' * 45}")

    async with httpx.AsyncClient(
        timeout=15.0,
        limits=httpx.Limits(
            max_connections=total_requests,
            max_keepalive_connections=total_requests
        )
    ) as client:

        start_time = time.perf_counter()

        tasks = [
            send_request(client, i)
            for i in range(1, total_requests + 1)
        ]

        results = await asyncio.gather(*tasks)

        elapsed = time.perf_counter() - start_time

    allowed = sum(
        1 for result in results
        if result["status"] == 200
    )

    blocked = sum(
        1 for result in results
        if result["status"] == 429
    )

    errors = total_requests - allowed - blocked

    print(f"Total Requests : {total_requests}")
    print(f"Allowed        : {allowed}")
    print(f"Blocked        : {blocked}")
    print(f"Errors         : {errors}")
    print(f"Time Taken     : {elapsed:.4f} seconds")

    print(
        "Requests/sec   : "
        f"{total_requests / elapsed:.2f}"
    )

    if allowed == 5 and blocked == total_requests - 5 and errors == 0:
        print("RESULT: PASSED")
    else:
        print("RESULT: CHECK REQUIRED")


async def main():

    print("DISTRIBUTED RATE LIMITER")
    print("CONCURRENT REQUEST TESTING")

    for total in TEST_COUNTS:

        # Allow the previous sliding window to expire.
        await asyncio.sleep(11)

        await run_concurrency_test(total)


if __name__ == "__main__":
    asyncio.run(main())
