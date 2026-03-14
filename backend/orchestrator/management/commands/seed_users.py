from django.core.management.base import BaseCommand
from django.contrib.auth.models import User
from orchestrator.models import Workspace, WorkspaceMembership

class Command(BaseCommand):
    help = 'Seeds initial users and workspace bindings for RBAC demo.'

    def handle(self, *args, **options):
        # Create Demo Workspace
        workspace, _ = Workspace.objects.get_or_create(name='Demo Workspace')

        # Create Admin
        admin_user, created = User.objects.get_or_create(username='admin', defaults={'email': 'admin@example.com'})
        if created:
            admin_user.set_password('adminpass')
            admin_user.is_superuser = True
            admin_user.save()
            WorkspaceMembership.objects.create(user=admin_user, workspace=workspace, role='admin')
            self.stdout.write(self.style.SUCCESS('Created Admin user (admin/adminpass)'))

        # Create Operator
        operator_user, created = User.objects.get_or_create(username='operator', defaults={'email': 'operator@example.com'})
        if created:
            operator_user.set_password('operatorpass')
            operator_user.save()
            WorkspaceMembership.objects.create(user=operator_user, workspace=workspace, role='operator')
            self.stdout.write(self.style.SUCCESS('Created Operator user (operator/operatorpass)'))

        # Create Viewer
        viewer_user, created = User.objects.get_or_create(username='viewer', defaults={'email': 'viewer@example.com'})
        if created:
            viewer_user.set_password('viewerpass')
            viewer_user.save()
            WorkspaceMembership.objects.create(user=viewer_user, workspace=workspace, role='viewer')
            self.stdout.write(self.style.SUCCESS('Created Viewer user (viewer/viewerpass)'))

        # Create Outside User (No workspace)
        outside_user, created = User.objects.get_or_create(username='outsider', defaults={'email': 'outsider@example.com'})
        if created:
            outside_user.set_password('outsiderpass')
            outside_user.save()
            self.stdout.write(self.style.SUCCESS('Created Outsider user (outsider/outsiderpass)'))

        self.stdout.write(self.style.SUCCESS('Seeding complete!'))
