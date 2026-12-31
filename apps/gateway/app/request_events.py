from collections import deque
from datetime import datetime, timezone


class RequestEventStore:
    """
    Stores recent Gateway request events in memory.
    History resets when the Gateway restarts.
    """

    def __init__(self, max_events: int = 500):
        self.events = deque(maxlen=max_events)

    def record(
        self,
        request_id: str,
        method: str,
        path: str,
        decision: str,
        algorithm: str,
        status_code: int | None = None,
        duration_ms: float = 0,
        remaining: int | None = None,
        retry_after: float | None = None,
    ):
        event = {
            "request_id": request_id,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "method": method,
            "path": path,
            "decision": decision,
            "algorithm": algorithm,
            "status_code": status_code,
            "duration_ms": round(duration_ms, 2),
            "remaining": remaining,
            "retry_after": (
                round(retry_after, 2)
                if retry_after is not None else None
            ),
        }

        self.events.appendleft(event)

    def get_recent(self, limit: int = 50):
        limit = max(1, min(limit, 500))
        return list(self.events)[:limit]

    
    def get_latency_metrics(self):
        durations = [
            event["duration_ms"]
            for event in self.events
        ]

        if not durations:
            return {
                "average_ms": 0,
                "minimum_ms": 0,
                "maximum_ms": 0,
                "sample_size": 0,
            }

        return {
            "average_ms": round(
                sum(durations) / len(durations), 2
            ),
            "minimum_ms": round(min(durations), 2),
            "maximum_ms": round(max(durations), 2),
            "sample_size": len(durations),
        }

