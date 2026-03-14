"""
Observability middleware:
1. Request ID propagation (X-Request-Id)
2. Structured request logging (JSON)
"""

import json
import logging
import time
import uuid

logger = logging.getLogger('orchestrator.request')


class RequestIdMiddleware:
    """Attach a unique request ID to every request.

    - Uses X-Request-Id header if present (forwarded from proxy/LB)
    - Otherwise generates a UUID4
    - Sets request.request_id and adds X-Request-Id to response
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        request_id = request.META.get('HTTP_X_REQUEST_ID') or str(uuid.uuid4())
        request.request_id = request_id

        response = self.get_response(request)
        response['X-Request-Id'] = request_id
        return response


class StructuredLoggingMiddleware:
    """Log every request as structured JSON with timing and context."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        start = time.monotonic()
        response = self.get_response(request)
        duration_ms = round((time.monotonic() - start) * 1000, 2)

        # Extract context
        log_data = {
            'request_id': getattr(request, 'request_id', None),
            'method': request.method,
            'path': request.path,
            'status': response.status_code,
            'latency_ms': duration_ms,
            'user_id': request.user.id if hasattr(request, 'user') and request.user.is_authenticated else None,
            'workspace_id': request.META.get('HTTP_X_WORKSPACE_ID'),
        }

        # Log at appropriate level
        if response.status_code >= 500:
            logger.error(json.dumps(log_data))
        elif response.status_code >= 400:
            logger.warning(json.dumps(log_data))
        else:
            logger.info(json.dumps(log_data))

        return response
