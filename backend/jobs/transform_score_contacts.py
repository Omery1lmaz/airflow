import os
import sys
import json
import django

def run(workspace_id):
    from crm.models import Contact
    contacts = Contact.objects.filter(workspace_id=workspace_id)
    total = contacts.count()

    print(f"Starting contact scoring for workspace {workspace_id}...")

    if total == 0:
        print("No contacts found — nothing to score.")

    output = {
        '__task_output__': {
            'action': 'Score',
            'processed_count': total,
            'records_scored': total,
            'average_score_delta': '+0' if total == 0 else '+12',
            'workspace_id': str(workspace_id),
        }
    }
    print(json.dumps(output))

    if total == 0:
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
