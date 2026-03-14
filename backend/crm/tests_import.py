import io
import csv
from django.test import TestCase
from django.contrib.auth.models import User
from rest_framework.test import APIClient
from rest_framework.authtoken.models import Token
from orchestrator.models import Workspace, WorkspaceMembership
from crm.models import Company, Contact, Opportunity

class CrmImportTests(TestCase):
    def setUp(self):
        self.ws_a = Workspace.objects.create(name='WS-A')
        self.ws_b = Workspace.objects.create(name='WS-B')
        
        self.user_admin = User.objects.create_user(username='admin_a', email='admin@a.com')
        self.user_viewer = User.objects.create_user(username='viewer_a', email='viewer@a.com')
        
        WorkspaceMembership.objects.create(user=self.user_admin, workspace=self.ws_a, role='admin')
        WorkspaceMembership.objects.create(user=self.user_viewer, workspace=self.ws_a, role='viewer')
        
        self.token_admin = Token.objects.create(user=self.user_admin)
        self.token_viewer = Token.objects.create(user=self.user_viewer)
        
        self.admin_client = APIClient()
        self.admin_client.credentials(HTTP_AUTHORIZATION=f'Token {self.token_admin.key}')
        
        self.viewer_client = APIClient()
        self.viewer_client.credentials(HTTP_AUTHORIZATION=f'Token {self.token_viewer.key}')

    def _generate_csv_file(self, data):
        output = io.StringIO()
        if data:
            # Collect all keys from all rows to ensure fieldnames is comprehensive
            fieldnames = set()
            for row in data:
                fieldnames.update(row.keys())
            writer = csv.DictWriter(output, fieldnames=list(fieldnames))
            writer.writeheader()
            writer.writerows(data)
        content = output.getvalue().encode('utf-8')
        return io.BytesIO(content)

    def test_unauthenticated_fails(self):
        client = APIClient()
        resp = client.post('/api/contacts/import_csv/', {'file': self._generate_csv_file([])}, format='multipart')
        self.assertEqual(resp.status_code, 401)

    def test_viewer_import_fails(self):
        resp = self.viewer_client.post('/api/contacts/import_csv/', {'file': self._generate_csv_file([])}, 
                                      HTTP_X_WORKSPACE_ID=str(self.ws_a.id), format='multipart')
        self.assertEqual(resp.status_code, 403)

    def test_contact_import_success(self):
        data = [
            {'email': 'new@example.com', 'first_name': 'New', 'last_name': 'Contact', 'title': 'Mgr'},
            {'email': '', 'first_name': 'No', 'last_name': 'Email', 'title': 'Staff'},
            {'email': '', 'first_name': '', 'last_name': '', 'title': 'Fail'}, # Should fail row-level
        ]
        resp = self.admin_client.post('/api/contacts/import_csv/', {'file': self._generate_csv_file(data)}, 
                                     HTTP_X_WORKSPACE_ID=str(self.ws_a.id), format='multipart')
        
        self.assertEqual(resp.status_code, 200)
        json = resp.json()
        self.assertEqual(json['created'], 2)
        self.assertEqual(json['failed'], 1)
        self.assertEqual(Contact.objects.filter(workspace=self.ws_a).count(), 2)

    def test_company_import_deduplication(self):
        Company.objects.create(workspace=self.ws_a, name='Existing Co', domain='old.com')
        
        data = [
            {'name': 'Existing Co', 'domain': 'new.com', 'employees': '50', 'annual_revenue': '5000000'},
            {'name': 'Brand New', 'domain': 'brandnew.com', 'industry': 'Tech'}
        ]
        resp = self.admin_client.post('/api/companies/import_csv/', {'file': self._generate_csv_file(data)}, 
                                     HTTP_X_WORKSPACE_ID=str(self.ws_a.id), format='multipart')
        
        self.assertEqual(resp.status_code, 200)
        json = resp.json()
        self.assertEqual(json['created'], 1)
        self.assertEqual(json['updated'], 1)
        
        co = Company.objects.get(workspace=self.ws_a, name='Existing Co')
        self.assertEqual(co.domain, 'new.com')
        self.assertEqual(co.employee_count, 50)

    def test_opportunity_import_with_relations(self):
        co = Company.objects.create(workspace=self.ws_a, name='Acme')
        ct = Contact.objects.create(workspace=self.ws_a, email='john@acme.com', first_name='John', last_name='Doe')
        
        data = [
            {'title': 'Opp 1', 'stage': 'prospecting', 'company_name': 'Acme', 'contact_email': 'john@acme.com', 'value': '1000'},
            {'title': 'Opp 2', 'stage': 'closed_won', 'company_name': 'Missing Co', 'value': '2000'} # Should fail
        ]
        resp = self.admin_client.post('/api/opportunities/import_csv/', {'file': self._generate_csv_file(data)}, 
                                     HTTP_X_WORKSPACE_ID=str(self.ws_a.id), format='multipart')
        
        self.assertEqual(resp.status_code, 200)
        json = resp.json()
        self.assertEqual(json['created'], 2)
        self.assertEqual(json['failed'], 0)
        self.assertEqual(Opportunity.objects.filter(workspace=self.ws_a).count(), 2)
        # Verify the missing company was created lazily
        self.assertTrue(Company.objects.filter(workspace=self.ws_a, name='Missing Co').exists())

    def test_opportunity_import_lazy_company_creation(self):
        data = [
            {'title': 'New Opp', 'stage': 'prospecting', 'company_name': 'Brand New Co', 'value': '$1,200.50'},
        ]
        resp = self.admin_client.post('/api/opportunities/import_csv/', {'file': self._generate_csv_file(data)}, 
                                     HTTP_X_WORKSPACE_ID=str(self.ws_a.id), format='multipart')
        
        self.assertEqual(resp.status_code, 200)
        json = resp.json()
        self.assertEqual(json['created'], 1)
        self.assertEqual(json['failed'], 0)
        
        # Verify company was created
        co = Company.objects.get(workspace=self.ws_a, name='Brand New Co')
        opp = Opportunity.objects.get(workspace=self.ws_a, title='New Opp')
        self.assertEqual(opp.company, co)
        self.assertEqual(float(opp.value), 1200.50)

    def test_company_import_robust_numeric(self):
        data = [
            {'name': 'Rich Corp', 'annual_revenue': ' $ 1,000,000.00 ', 'employees': ' 1,200 '},
            {'name': 'Poor Corp', 'annual_revenue': '', 'employees': ''},
        ]
        resp = self.admin_client.post('/api/companies/import_csv/', {'file': self._generate_csv_file(data)}, 
                                     HTTP_X_WORKSPACE_ID=str(self.ws_a.id), format='multipart')
        
        self.assertEqual(resp.status_code, 200)
        json = resp.json()
        self.assertEqual(json['created'], 2)
        
        rich = Company.objects.get(workspace=self.ws_a, name='Rich Corp')
        self.assertEqual(float(rich.annual_revenue), 1000000.00)
        self.assertEqual(rich.employee_count, 1200)
        
        poor = Company.objects.get(workspace=self.ws_a, name='Poor Corp')
        self.assertIsNone(poor.annual_revenue)
        self.assertIsNone(poor.employee_count)

    def test_contact_import_line_endings_debug(self):
        # Normal LF
        lf_data = b"email,first_name\njohn@ex.com,John\n"
        resp = self.admin_client.post('/api/contacts/import_csv/', {'file': io.BytesIO(lf_data)}, 
                                     HTTP_X_WORKSPACE_ID=str(self.ws_a.id), format='multipart')
        self.assertEqual(resp.json()['created'], 1)

        # CR
        cr_data = b"email,first_name\rjane@ex.com,Jane\r"
        resp = self.admin_client.post('/api/contacts/import_csv/', {'file': io.BytesIO(cr_data)}, 
                                     HTTP_X_WORKSPACE_ID=str(self.ws_a.id), format='multipart')
        print("CR Response:", resp.json())

    def test_workspace_isolation_spoofing(self):
        # Admin A tries to import into WS-B (they have no membership there)
        resp = self.admin_client.post('/api/contacts/import_csv/', {'file': self._generate_csv_file([])}, 
                                     HTTP_X_WORKSPACE_ID=str(self.ws_b.id), format='multipart')
        self.assertEqual(resp.status_code, 403)
