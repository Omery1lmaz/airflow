"""
In-memory metrics registry for demo-grade observability.

Thread-safe counters and basic timing summaries.
Replace with Prometheus client or StatsD in production.
"""

import threading
import time
from collections import defaultdict


class MetricsRegistry:
    """Thread-safe in-memory counters and timing summaries."""

    def __init__(self):
        self._lock = threading.Lock()
        self._counters = defaultdict(int)
        self._timings = defaultdict(list)  # metric_name -> list of durations (ms)
        self._timing_max_samples = 1000  # Bounded per metric

    def increment(self, name, amount=1):
        """Increment a counter."""
        with self._lock:
            self._counters[name] += amount

    def record_timing(self, name, duration_ms):
        """Record a timing sample (ms)."""
        with self._lock:
            samples = self._timings[name]
            samples.append(duration_ms)
            # Keep bounded
            if len(samples) > self._timing_max_samples:
                self._timings[name] = samples[-self._timing_max_samples:]

    def get_counters(self):
        """Return snapshot of all counters."""
        with self._lock:
            return dict(self._counters)

    def get_timings_summary(self):
        """Return summary stats for each timing metric."""
        with self._lock:
            result = {}
            for name, samples in self._timings.items():
                if not samples:
                    continue
                sorted_s = sorted(samples)
                n = len(sorted_s)
                result[name] = {
                    'count': n,
                    'min_ms': round(sorted_s[0], 2),
                    'max_ms': round(sorted_s[-1], 2),
                    'avg_ms': round(sum(sorted_s) / n, 2),
                    'p50_ms': round(sorted_s[n // 2], 2),
                    'p95_ms': round(sorted_s[int(n * 0.95)], 2) if n >= 20 else None,
                    'p99_ms': round(sorted_s[int(n * 0.99)], 2) if n >= 100 else None,
                }
            return result

    def snapshot(self):
        """Return full metrics snapshot."""
        return {
            'counters': self.get_counters(),
            'timings': self.get_timings_summary(),
        }

    def reset(self):
        """Reset all metrics (useful for testing)."""
        with self._lock:
            self._counters.clear()
            self._timings.clear()


# Singleton instance
metrics = MetricsRegistry()


# ---- Convenience helpers ----

class Timer:
    """Context manager for recording timing."""

    def __init__(self, metric_name):
        self.metric_name = metric_name
        self.start = None

    def __enter__(self):
        self.start = time.monotonic()
        return self

    def __exit__(self, *args):
        duration_ms = (time.monotonic() - self.start) * 1000
        metrics.record_timing(self.metric_name, duration_ms)
