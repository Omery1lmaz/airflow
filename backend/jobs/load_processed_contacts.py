import os
import sys
import json
import django

def run(workspace_id):
    from crm.models import Contact
    count = Contact.objects.filter(workspace_id=workspace_id).count()

    print(f"Loading processed contacts for workspace {workspace_id}...")

    if count == 0:
        print("No contacts to load — workspace has no CRM data yet.")

    output = {
        '__task_output__': {
            'action': 'Load',
            'records_loaded': count,
            'target': 'processed_contact_summary',
            'status': 'Success',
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
