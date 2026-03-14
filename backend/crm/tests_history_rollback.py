import io
import csv
from django.test import TestCase
from django.contrib.auth.models import User
from rest_framework.test import APIClient
from rest_framework.authtoken.models import Token
from orchestrator.models import Workspace, WorkspaceMembership
from crm.models import Company, Contact, Opportunity, ImportBatch

class CrmHistoryRollbackTests(TestCase):
    def setUp(self):
        self.ws_a = Workspace.objects.create(name='WS-A')
        self.ws_b = Workspace.objects.create(name='WS-B')
        
        self.user_admin = User.objects.create_user(username='admin_a', email='admin@a.com')
        self.user_viewer = User.objects.create_user(username='viewer_a', email='viewer@a.com')
        self.user_admin_b = User.objects.create_user(username='admin_b', email='admin@b.com')
        
        WorkspaceMembership.objects.create(user=self.user_admin, workspace=self.ws_a, role='admin')
        WorkspaceMembership.objects.create(user=self.user_viewer, workspace=self.ws_a, role='viewer')
        WorkspaceMembership.objects.create(user=self.user_admin_b, workspace=self.ws_b, role='admin')
        
        self.token_admin = Token.objects.create(user=self.user_admin)
        self.token_viewer = Token.objects.create(user=self.user_viewer)
        self.token_admin_b = Token.objects.create(user=self.user_admin_b)
        
        self.admin_client = APIClient()
        self.admin_client.credentials(HTTP_AUTHORIZATION=f'Token {self.token_admin.key}')
        
        self.viewer_client = APIClient()
        self.viewer_client.credentials(HTTP_AUTHORIZATION=f'Token {self.token_viewer.key}')

        self.admin_b_client = APIClient()
        self.admin_b_client.credentials(HTTP_AUTHORIZATION=f'Token {self.token_admin_b.key}')

    def _generate_csv_file(self, data):
        output = io.StringIO()
        if data:
            fieldnames = set()
            for row in data:
                fieldnames.update(row.keys())
            writer = csv.DictWriter(output, fieldnames=list(fieldnames))
            writer.writeheader()
            writer.writerows(data)
        content = output.getvalue().encode('utf-8')
        return io.BytesIO(content)

    def test_import_creates_history_record(self):
        data = [
            {'email': 'h1@ex.com', 'first_name': 'H1', 'last_name': 'Test'},
            {'email': 'h2@ex.com', 'first_name': 'H2', 'last_name': 'Test'},
        ]
        resp = self.admin_client.post('/api/contacts/import_csv/', {'file': self._generate_csv_file(data)}, 
                                     HTTP_X_WORKSPACE_ID=str(self.ws_a.id), format='multipart')
        self.assertEqual(resp.status_code, 200)
        batch_id = resp.json()['batch_id']
        
        batch = ImportBatch.objects.get(id=batch_id)
        self.assertEqual(batch.workspace, self.ws_a)
        self.assertEqual(batch.entity_type, 'contact')
        self.assertEqual(batch.summary['created'], 2)
        self.assertEqual(len(batch.created_ids), 2)
        self.assertEqual(batch.status, 'completed')

    def test_rollback_deletes_only_created_records(self):
        # 1. Create one existing record
        Contact.objects.create(workspace=self.ws_a, email='existing@ex.com', first_name='Old', last_name='User')
        
        # 2. Import 2 new, 1 update
        data = [
            {'email': 'new1@ex.com', 'first_name': 'N1', 'last_name': 'T'},
            {'email': 'new2@ex.com', 'first_name': 'N2', 'last_name': 'T'},
            {'email': 'existing@ex.com', 'first_name': 'Updated', 'last_name': 'User'},
        ]
        resp = self.admin_client.post('/api/contacts/import_csv/', {'file': self._generate_csv_file(data)}, 
                                     HTTP_X_WORKSPACE_ID=str(self.ws_a.id), format='multipart')
        self.assertEqual(resp.status_code, 200)
        batch_id = resp.json()['batch_id']
        
        self.assertEqual(Contact.objects.filter(workspace=self.ws_a).count(), 3)
        
        # 3. Rollback
        rollback_resp = self.admin_client.post(f'/api/import-batches/{batch_id}/rollback/', 
                                               HTTP_X_WORKSPACE_ID=str(self.ws_a.id))
        self.assertEqual(rollback_resp.status_code, 200)
        self.assertEqual(rollback_resp.json()['deleted'], 2)
        
        # 4. Verify results
        self.assertEqual(Contact.objects.filter(workspace=self.ws_a).count(), 1)
        existing = Contact.objects.get(workspace=self.ws_a, email='existing@ex.com')
        self.assertEqual(existing.first_name, 'Updated') # Not rolled back
        
        batch = ImportBatch.objects.get(id=batch_id)
        self.assertEqual(batch.status, 'rolled_back')

    def test_viewer_cannot_rollback(self):
        data = [{'email': 'v1@ex.com', 'first_name': 'V1', 'last_name': 'T'}]
        resp = self.admin_client.post('/api/contacts/import_csv/', {'file': self._generate_csv_file(data)}, 
                                     HTTP_X_WORKSPACE_ID=str(self.ws_a.id), format='multipart')
        batch_id = resp.json()['batch_id']
        
        rollback_resp = self.viewer_client.post(f'/api/import-batches/{batch_id}/rollback/', 
                                                HTTP_X_WORKSPACE_ID=str(self.ws_a.id))
        self.assertEqual(rollback_resp.status_code, 403)
        self.assertEqual(ImportBatch.objects.get(id=batch_id).status, 'completed')

    def test_cross_workspace_rollback_blocked(self):
        # Admin A creates a batch in WS-A
        data = [{'email': 'x1@ex.com', 'first_name': 'X1', 'last_name': 'T'}]
        resp = self.admin_client.post('/api/contacts/import_csv/', {'file': self._generate_csv_file(data)}, 
                                     HTTP_X_WORKSPACE_ID=str(self.ws_a.id), format='multipart')
        batch_id = resp.json()['batch_id']
        
        # Admin B tries to rollback Admin A's batch (blocked by get_queryset or IsWorkspaceMember)
        rollback_resp = self.admin_b_client.post(f'/api/import-batches/{batch_id}/rollback/', 
                                                 HTTP_X_WORKSPACE_ID=str(self.ws_b.id))
        
        # Depending on implementation, might be 404 (not in current admin's queryset) or 403
        self.assertTrue(rollback_resp.status_code in [403, 404])
        self.assertEqual(ImportBatch.objects.get(id=batch_id).status, 'completed')

    def test_double_rollback_fails(self):
        data = [{'email': 'd1@ex.com', 'first_name': 'D1', 'last_name': 'T'}]
        resp = self.admin_client.post('/api/contacts/import_csv/', {'file': self._generate_csv_file(data)}, 
                                     HTTP_X_WORKSPACE_ID=str(self.ws_a.id), format='multipart')
        batch_id = resp.json()['batch_id']
        
        # First rollback
        self.admin_client.post(f'/api/import-batches/{batch_id}/rollback/', HTTP_X_WORKSPACE_ID=str(self.ws_a.id))
        
        # Second rollback
        resp2 = self.admin_client.post(f'/api/import-batches/{batch_id}/rollback/', HTTP_X_WORKSPACE_ID=str(self.ws_a.id))
        self.assertEqual(resp2.status_code, 400)
        self.assertIn("already rolled back", resp2.json()['error'])
