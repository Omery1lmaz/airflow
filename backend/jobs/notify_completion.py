import os
import json

import sys

workspace_id = os.environ.get('WORKSPACE_ID')
if not workspace_id:
    print("WORKSPACE_ID not provided.")
    sys.exit(1)

print(f"Sending notification for workspace {workspace_id}...")

# Assuming previous steps pass a count, or we default to a generic success for demo
records_processed = os.environ.get('RECORDS_PROCESSED', 117)

output = {
    '__task_output__': {
        'action': 'Notify',
        'message': 'Workflow completed successfully',
        'records_processed': int(records_processed),
        'channel': '#data-ops',
        'workspace_id': str(workspace_id),
    }
}
print(json.dumps(output))
