# Benchmark Report: Token Bucket vs Sliding Window

## Objective

Compare the performance of the Redis-backed Token Bucket and Sliding Window implementations under the same workload.

## Test Configuration

| Parameter | Value |
|---|---:|
| Requests per run | 500 |
| Concurrency | 50 |
| Runs per algorithm | 3 |
| Total measured requests | 3,000 |
| Benchmark endpoint | `/api/hello` |
| Gateway | `http://127.0.0.1:8002` |

The benchmark temporarily sets high rate-limit values so that requests are not rejected by the normal application limit. This helps measure the overhead of the algorithms under the selected workload.

Five warm-up requests are excluded from the measurements.

The benchmark records HTTPX request latency, semaphore waiting time, total task duration, throughput, response status codes, and exceptions.

## Recorded Results

### Token Bucket

| Run | Throughput (req/s) | Average latency (ms) | P95 (ms) | P99 (ms) |
|---|---:|---:|---:|---:|
| 1 | 131.16 | 359.36 | 997.71 | 1388.48 |
| 2 | 120.69 | 385.69 | 992.65 | 1591.57 |
| 3 | 119.29 | 396.12 | 1009.91 | 1641.55 |
| **Average** | **123.71** | **380.39** | **1000.09** | **1540.53** |

### Sliding Window

| Run | Throughput (req/s) | Average latency (ms) | P95 (ms) | P99 (ms) |
|---|---:|---:|---:|---:|
| 1 | 71.34 | 660.23 | 2006.54 | 2852.97 |
| 2 | 111.23 | 423.24 | 1212.83 | 1711.02 |
| 3 | 123.10 | 383.09 | 1057.45 | 1438.14 |
| **Average** | **101.89** | **488.85** | **1425.61** | **2000.71** |

## Comparison

| Metric | Token Bucket | Sliding Window |
|---|---:|---:|
| Average throughput | 123.71 req/s | 101.89 req/s |
| Average HTTP latency | 380.39 ms | 488.85 ms |
| Average P95 latency | 1000.09 ms | 1425.61 ms |
| Average P99 latency | 1540.53 ms | 2000.71 ms |

In these three runs, Token Bucket achieved approximately 21.4% higher average throughput than Sliding Window.

It also recorded lower average HTTP latency, P95 latency, and P99 latency.

## Interpretation

For this particular workload, Token Bucket performed better on the measured throughput and latency metrics.

Sliding Window had more variation between runs. Its first run was noticeably slower than its second and third runs.

These results should not be interpreted as a universal performance ranking. They are specific to the tested machine, local Redis setup, gateway implementation, HTTP client, and workload.

## Measurement Notes

- HTTP latency is measured around the HTTPX request.
- Semaphore waiting time is measured separately.
- Total task duration includes semaphore waiting and HTTP request duration.
- Throughput is calculated from total measured requests divided by benchmark duration.
- All six runs recorded 500 successful requests.
- All six runs recorded zero rate-limited requests, other HTTP errors, and exceptions.
- The benchmark script restores the gateway's original configuration after each run.

## Raw Results

The individual benchmark outputs are retained in:

`tests/benchmark/results/`

Files:

- `token_bucket_50.txt`
- `token_bucket_50_run2.txt`
- `token_bucket_50_run3.txt`
- `sliding_window_50.txt`
- `sliding_window_50_run2.txt`
- `sliding_window_50_run3.txt`


