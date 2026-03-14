from django.core.management.base import BaseCommand
from orchestrator.models import Workspace, Workflow, TaskDefinition, WorkspaceMembership
from django.contrib.auth.models import User
from rest_framework.authtoken.models import Token

class Command(BaseCommand):
    help = 'Seed the database with initial demo data'

    def handle(self, *args, **kwargs):
        self.stdout.write("Seeding database...")

        # Create Workspace
        workspace, created = Workspace.objects.get_or_create(
            name="Demo Workspace"
        )
        if created:
            self.stdout.write(f"Created workspace: {workspace.name}")
        else:
            self.stdout.write(f"Workspace {workspace.name} already exists.")

        # Create Admin User
        user, u_created = User.objects.get_or_create(username="admin")
        if u_created:
            user.set_password("admin")
            user.is_staff = True
            user.is_superuser = True
            user.save()
            self.stdout.write("Created superuser: admin (password: admin)")
        else:
            self.stdout.write("User admin already exists.")

        # Ensure Token
        Token.objects.get_or_create(user=user)

        # Ensure Membership
        WorkspaceMembership.objects.get_or_create(
            user=user,
            workspace=workspace,
            defaults={"role": "admin"}
        )

        # Create Workflow
        workflow, w_created = Workflow.objects.get_or_create(
            workspace=workspace,
            title="Data Extraction Pipeline",
            defaults={"description": "Demo pipeline that executes real Python scripts to extract, transform, and load data."}
        )
        if w_created:
            self.stdout.write(f"Created workflow: {workflow.title}")
        else:
            self.stdout.write(f"Workflow {workflow.title} already exists.")

        # Create Task Definitions (forming a DAG with script references)
        tasks = [
            {
                "task_key": "extract",
                "name": "Extract Contacts",
                "description": "Reads contacts from CRM workspace",
                "dependencies": [],
                "parameters": {
                    "script": "extract_contacts.py",
                    "source_type": "crm_contacts",
                    "source_config": {"entity": "contacts"}
                },
                "max_retries": 0,
            },
            {
                "task_key": "transform_normalize",
                "name": "Normalize Contacts",
                "description": "Cleans and normalizes email/names",
                "dependencies": ["extract"],
                "parameters": {"script": "transform_normalize_contacts.py"},
                "max_retries": 1,
                "retry_delay_seconds": 3,
            },
            {
                "task_key": "transform_score",
                "name": "Score Contacts",
                "description": "Computes or refreshes score-related fields",
                "dependencies": ["extract"],
                "parameters": {"script": "transform_score_contacts.py"},
                "max_retries": 0,
            },
            {
                "task_key": "load",
                "name": "Load Processed Contacts",
                "description": "Writes a summarized result artifact",
                "dependencies": ["transform_normalize", "transform_score"],
                "parameters": {"script": "load_processed_contacts.py"},
                "max_retries": 0,
            },
            {
                "task_key": "notify",
                "name": "Send Notification",
                "description": "Sends Slack notification on success",
                "dependencies": ["load"],
                "parameters": {"script": "notify_completion.py"},
                "max_retries": 0,
            },
        ]

        for task_data in tasks:
            task, t_created = TaskDefinition.objects.update_or_create(
                workflow=workflow,
                task_key=task_data["task_key"],
                defaults={
                    "name": task_data["name"],
                    "description": task_data["description"],
                    "dependencies": task_data["dependencies"],
                    "parameters": task_data["parameters"],
                    "max_retries": task_data.get("max_retries", 0),
                    "retry_delay_seconds": task_data.get("retry_delay_seconds", 5),
                }
            )
            if t_created:
                self.stdout.write(f"  - Created task: {task.task_key}")
            else:
                self.stdout.write(f"  - Updated task: {task.task_key}")
        
        self.stdout.write(self.style.SUCCESS("Database seeded successfully."))
