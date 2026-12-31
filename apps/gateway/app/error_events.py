
from collections import deque
from datetime import datetime, timezone


class ErrorEventStore:
    """
    Stores recent Gateway and backend HTTP errors.
    History resets when the Gateway restarts.
    """

    def __init__(self, max_events=200):
        self.events = deque(maxlen=max_events)

    def record(
        self,
        request_id,
        method,
        path,
        status_code,
        error_type,
        message,
        duration_ms=0,
    ):
        event = {
            "request_id": request_id,
            "timestamp": datetime.now(
                timezone.utc
            ).isoformat(),
            "method": method,
            "path": path,
            "status_code": status_code,
            "error_type": error_type,
            "message": message,
            "duration_ms": round(duration_ms, 2),
        }

        self.events.appendleft(event)

    def get_recent(self, limit=50):
        limit = max(1, min(limit, 200))
        return list(self.events)[:limit]

    def get_count(self):
        return len(self.events)
