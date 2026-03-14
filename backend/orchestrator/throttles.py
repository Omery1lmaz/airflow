"""
Simple per-workflow-run restart throttle.

Uses Django's cache framework for counting (defaults to LocMemCache in dev,
replace with Redis cache for production).

Returns deterministic JSON error:
    { "code": "RATE_LIMITED", "message": "...", "retry_after_seconds": 60 }
"""

from django.conf import settings
from django.core.cache import cache
from rest_framework.response import Response
from rest_framework import status


def get_restart_throttle_key(workflow_run_id):
    """Cache key for restart throttle per workflow_run."""
    return f"restart_throttle:{workflow_run_id}"


def check_restart_throttle(workflow_run_id):
    """Check if the restart rate limit has been exceeded.

    Returns:
        None if allowed, or a Response object if rate-limited.
    """
    limit = getattr(settings, 'RESTART_RATE_LIMIT_PER_MINUTE', 5)
    key = get_restart_throttle_key(workflow_run_id)

    current = cache.get(key, 0)
    if current >= limit:
        from .metrics import metrics
        metrics.increment('rate_limited_total')
        return Response(
            {
                "code": "RATE_LIMITED",
                "message": f"Restart rate limit exceeded ({limit}/min). Please wait before retrying.",
                "retry_after_seconds": 60
            },
            status=status.HTTP_429_TOO_MANY_REQUESTS
        )

    # Increment counter with 60s TTL
    if current == 0:
        cache.set(key, 1, timeout=60)
    else:
        cache.incr(key)

    return None
