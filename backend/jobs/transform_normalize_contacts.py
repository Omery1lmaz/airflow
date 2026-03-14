import os
import sys
import json
import django

def run(workspace_id):
    from crm.models import Contact
    contacts = Contact.objects.filter(workspace_id=workspace_id)
    total = contacts.count()
    normalized_count = 0
    skipped_count = 0

    print(f"Starting contact normalization for workspace {workspace_id}...")

    if total == 0:
        print("No contacts found — nothing to normalize.")
    else:
        for contact in contacts:
            changed = False
            if contact.first_name and contact.first_name != contact.first_name.strip():
                contact.first_name = contact.first_name.strip()
                changed = True
            if contact.last_name and contact.last_name != contact.last_name.strip():
                contact.last_name = contact.last_name.strip()
                changed = True
            if contact.email and contact.email != contact.email.lower().strip():
                contact.email = contact.email.lower().strip()
                changed = True

            if changed:
                contact.save(update_fields=['first_name', 'last_name', 'email'])
                normalized_count += 1
            else:
                skipped_count += 1

    output = {
        '__task_output__': {
            'action': 'Normalize',
            'processed_count': total,
            'normalized_count': normalized_count,
            'skipped_count': skipped_count,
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
