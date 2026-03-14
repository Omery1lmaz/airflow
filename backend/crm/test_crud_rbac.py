from django.test import TestCase
from django.contrib.auth.models import User
from rest_framework.test import APIClient
from rest_framework.authtoken.models import Token
from orchestrator.models import Workspace, WorkspaceMembership
from crm.models import Company, Contact, Opportunity

def _make_user(username, workspace, role):
    user = User.objects.create_user(username=username, password='pass')
    WorkspaceMembership.objects.create(user=user, workspace=workspace, role=role)
    token = Token.objects.create(user=user)
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f'Token {token.key}')
    return user, token, client

class CrmCrudRBACTests(TestCase):
    def setUp(self):
        self.ws_a = Workspace.objects.create(name='WS-A')
        self.ws_b = Workspace.objects.create(name='WS-B')

        # Admin in WS-A
        self.admin_a_user, _, self.admin_a = _make_user('admin_a', self.ws_a, 'admin')
        # Operator in WS-A
        self.op_a_user, _, self.op_a = _make_user('op_a', self.ws_a, 'operator')
        # Viewer in WS-A
        self.viewer_a_user, _, self.viewer_a = _make_user('viewer_a', self.ws_a, 'viewer')

        # Seed data in WS-A
        self.co_a = Company.objects.create(workspace=self.ws_a, name='Co-A')
        self.ct_a = Contact.objects.create(workspace=self.ws_a, first_name='John', last_name='Doe', email='john@a.com', company=self.co_a)
        self.opp_a = Opportunity.objects.create(workspace=self.ws_a, title='Opp-A', stage='prospecting', value=1000, company=self.co_a, contact=self.ct_a)

        # Seed data in WS-B
        self.co_b = Company.objects.create(workspace=self.ws_b, name='Co-B')

    # --- 1. Authenticaton (401) ---
    def test_unauthenticated_fails(self):
        client = APIClient()
        resp = client.post('/api/contacts/', {}, format='json')
        self.assertEqual(resp.status_code, 401)

    # --- 2. RBAC (403 for viewer) ---
    def test_viewer_cannot_create_contact(self):
        resp = self.viewer_a.post('/api/contacts/', {'first_name': 'Fail'}, format='json', HTTP_X_WORKSPACE_ID=str(self.ws_a.id))
        self.assertEqual(resp.status_code, 403)

    def test_viewer_cannot_patch_contact(self):
        resp = self.viewer_a.patch(f'/api/contacts/{self.ct_a.id}/', {'first_name': 'Changed'}, format='json', HTTP_X_WORKSPACE_ID=str(self.ws_a.id))
        self.assertEqual(resp.status_code, 403)

    # --- 3. Operator/Admin Success ---
    def test_operator_can_create_contact(self):
        resp = self.op_a.post('/api/contacts/', {
            'first_name': 'New',
            'last_name': 'Contact',
            'email': 'new@a.com'
        }, format='json', HTTP_X_WORKSPACE_ID=str(self.ws_a.id))
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(Contact.objects.filter(workspace=self.ws_a, email='new@a.com').count(), 1)

    def test_admin_can_patch_opportunity(self):
        resp = self.admin_a.patch(f'/api/opportunities/{self.opp_a.id}/', {
            'value': 5000
        }, format='json', HTTP_X_WORKSPACE_ID=str(self.ws_a.id))
        self.assertEqual(resp.status_code, 200)
        self.opp_a.refresh_from_db()
        self.assertEqual(self.opp_a.value, 5000)

    # --- 4. Workspace Isolation ---
    def test_cross_workspace_patch_fails(self):
        """User A cannot patch Record B even if they know the ID and spoof header."""
        # Create a record in WS-B
        ct_b = Contact.objects.create(workspace=self.ws_b, first_name='Secret', last_name='Agent', email='secret@b.com')
        
        # Admin A tries to patch B's contact using B's workspace ID (which they shouldn't have access to)
        resp = self.admin_a.patch(f'/api/contacts/{ct_b.id}/', {'first_name': 'Hacked'}, format='json', HTTP_X_WORKSPACE_ID=str(self.ws_b.id))
        self.assertEqual(resp.status_code, 403) # IsWorkspaceMember should catch this

        # Admin A tries to patch B's contact using A's workspace ID
        resp = self.admin_a.patch(f'/api/contacts/{ct_b.id}/', {'first_name': 'Hacked'}, format='json', HTTP_X_WORKSPACE_ID=str(self.ws_a.id))
        self.assertEqual(resp.status_code, 404) # get_queryset() should hide it

    # --- 5. Validation Rules ---
    def test_contact_validation(self):
        # Missing both email and name
        resp = self.admin_a.post('/api/contacts/', {}, format='json', HTTP_X_WORKSPACE_ID=str(self.ws_a.id))
        self.assertEqual(resp.status_code, 400)
        
        # Only email - OK
        resp = self.admin_a.post('/api/contacts/', {'email': 'only@a.com'}, format='json', HTTP_X_WORKSPACE_ID=str(self.ws_a.id))
        self.assertEqual(resp.status_code, 201)

        # Only names - OK
        resp = self.admin_a.post('/api/contacts/', {'first_name': 'Just', 'last_name': 'Names'}, format='json', HTTP_X_WORKSPACE_ID=str(self.ws_a.id))
        self.assertEqual(resp.status_code, 201)

    def test_opportunity_validation(self):
        # Missing title/stage
        resp = self.admin_a.post('/api/opportunities/', {'value': 100}, format='json', HTTP_X_WORKSPACE_ID=str(self.ws_a.id))
        self.assertEqual(resp.status_code, 400)

    def test_cross_workspace_relation_validation(self):
        """Opportunity in WS-A cannot link to Company in WS-B."""
        resp = self.admin_a.post('/api/opportunities/', {
            'title': 'Illegal Opp',
            'stage': 'prospecting',
            'company': self.co_b.id # Co-B is in WS-B
        }, format='json', HTTP_X_WORKSPACE_ID=str(self.ws_a.id))
        self.assertEqual(resp.status_code, 400)
        self.assertIn('company', resp.json())

    # --- 6. Export RBAC ---
    def test_export_csv_rbac(self):
        # Viewer fails
        resp = self.viewer_a.get('/api/contacts/export_csv/', HTTP_X_WORKSPACE_ID=str(self.ws_a.id))
        self.assertEqual(resp.status_code, 403)

        # Operator succeeds
        resp = self.op_a.get('/api/contacts/export_csv/', HTTP_X_WORKSPACE_ID=str(self.ws_a.id))
        self.assertEqual(resp.status_code, 200)
