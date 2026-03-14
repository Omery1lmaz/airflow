import os
import sys
import json
import django

def run(workspace_id):
    from crm.models import Contact
    contacts = Contact.objects.filter(workspace_id=workspace_id)
    count = contacts.count()

    print(f"Starting contact extraction for workspace {workspace_id}...")
    print(f"Found {count} contacts.")

    output = {
        '__task_output__': {
            'action': 'Extract',
            'record_count': count,
            'source': os.environ.get('SOURCE_TYPE', 'crm_contacts'),
            'workspace_id': str(workspace_id),
        }
    }
    print(json.dumps(output))
    
    if count == 0:
        sys.exit(0)

if __name__ == '__main__':
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    sys.path.append(base_dir)
    os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
    django.setup()

    workspace_id = os.environ.get('WORKSPACE_ID')
    if not workspace_id:
        print("WORKSPACE_ID not provided.")
        sys.exit(1)

    run(workspace_id)
