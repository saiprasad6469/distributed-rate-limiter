
from collections import deque
from time import monotonic


class GatewayMetrics:
    def __init__(self):
        self.total_requests = 0
        self.allowed_requests = 0
        self.blocked_requests = 0

        self.successful_backend_requests = 0
        self.failed_backend_requests = 0
        self.client_error_backend_responses = 0

        self.request_timestamps = deque()

    def record_request(self):
        now = monotonic()

        self.total_requests += 1
        self.request_timestamps.append(now)

        self._cleanup_old_requests(now)

    def record_allowed(self):
        self.allowed_requests += 1

    def record_blocked(self):
        self.blocked_requests += 1

    def record_backend_response(self, status_code):
        if status_code < 400:
            self.successful_backend_requests += 1

        elif status_code < 500:
            self.client_error_backend_responses += 1

        else:
            self.failed_backend_requests += 1

    def record_backend_error(self):
        self.failed_backend_requests += 1

    def _cleanup_old_requests(self, now):
        while (
            self.request_timestamps
            and now - self.request_timestamps[0] >= 1
        ):
            self.request_timestamps.popleft()

    def get_metrics(self):
        now = monotonic()
        self._cleanup_old_requests(now)

        total = self.total_requests

        allowed_percentage = (
            round(self.allowed_requests / total * 100, 2)
            if total else 0
        )

        blocked_percentage = (
            round(self.blocked_requests / total * 100, 2)
            if total else 0
        )

        return {
            "total_requests": total,
            "allowed_requests": self.allowed_requests,
            "blocked_requests": self.blocked_requests,

            "successful_backend_requests":
                self.successful_backend_requests,

            "failed_backend_requests":
                self.failed_backend_requests,

            "client_error_backend_responses":
                self.client_error_backend_responses,

            "requests_per_second":
                len(self.request_timestamps),

            "allowed_percentage": allowed_percentage,
            "blocked_percentage": blocked_percentage,
        }
