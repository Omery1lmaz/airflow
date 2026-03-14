"""Integration Tests"""
from django.test import TestCase
from django.contrib.auth.models import User
from rest_framework.test import APIClient
from rest_framework.authtoken.models import Token
from orchestrator.models import Workspace, WorkspaceMembership
from crm.models import Company, Contact, Opportunity


def _make_user(username, workspace, role):
    """Create user + membership + token, return (user, token, client)."""
    user = User.objects.create_user(username=username, password='pass')
    WorkspaceMembership.objects.create(user=user, workspace=workspace, role=role)
    token = Token.objects.create(user=user)
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f'Token {token.key}')
    return user, token, client


class CrmAuthTests(TestCase):
    """Verify 401 for unauthenticated requests across all CRM endpoints."""

    def setUp(self):
        self.client = APIClient()  # no credentials

    def test_contacts_unauth(self):
        resp = self.client.get('/api/contacts/')
        self.assertEqual(resp.status_code, 401)

    def test_companies_unauth(self):
        resp = self.client.get('/api/companies/')
        self.assertEqual(resp.status_code, 401)

    def test_opportunities_unauth(self):
        resp = self.client.get('/api/opportunities/')
        self.assertEqual(resp.status_code, 401)

    def test_contacts_export_unauth(self):
        resp = self.client.get('/api/contacts/export_csv/')
        self.assertEqual(resp.status_code, 401)

    def test_companies_export_unauth(self):
        resp = self.client.get('/api/companies/export_csv/')
        self.assertEqual(resp.status_code, 401)

    def test_opportunities_export_unauth(self):
        resp = self.client.get('/api/opportunities/export_csv/')
        self.assertEqual(resp.status_code, 401)


class CrmRBACTests(TestCase):
    """Verify role enforcement: viewer can read, cannot write."""

    def setUp(self):
        self.ws = Workspace.objects.create(name='rbac_ws')
        # viewer: read-only
        self.viewer_user, _, self.viewer = _make_user('crm_viewer', self.ws, 'viewer')
        # operator: read + write
        self.op_user, _, self.operator = _make_user('crm_operator', self.ws, 'operator')

        Company.objects.create(workspace=self.ws, name='Test Corp', domain='test.com')

    def test_viewer_can_list_contacts(self):
        resp = self.viewer.get('/api/contacts/', HTTP_X_WORKSPACE_ID=str(self.ws.id))
        self.assertEqual(resp.status_code, 200)

    def test_viewer_can_list_companies(self):
        resp = self.viewer.get('/api/companies/', HTTP_X_WORKSPACE_ID=str(self.ws.id))
        self.assertEqual(resp.status_code, 200)

    def test_viewer_can_list_opportunities(self):
        resp = self.viewer.get('/api/opportunities/', HTTP_X_WORKSPACE_ID=str(self.ws.id))
        self.assertEqual(resp.status_code, 200)

    def test_viewer_cannot_export_csv(self):
        """export_csv requires operator+ role; viewer gets 403."""
        resp = self.viewer.get('/api/contacts/export_csv/', HTTP_X_WORKSPACE_ID=str(self.ws.id))
        self.assertEqual(resp.status_code, 403)

    def test_operator_can_export_csv(self):
        resp = self.operator.get('/api/contacts/export_csv/', HTTP_X_WORKSPACE_ID=str(self.ws.id))
        self.assertEqual(resp.status_code, 200)

    def test_no_workspace_header_denied(self):
        """Authenticated user without X-Workspace-Id header gets 403."""
        resp = self.viewer.get('/api/contacts/')
        self.assertEqual(resp.status_code, 403)

    def test_wrong_workspace_denied(self):
        """Authenticated user requesting workspace they don't belong to gets 403."""
        other_ws = Workspace.objects.create(name='other_ws')
        resp = self.viewer.get('/api/contacts/', HTTP_X_WORKSPACE_ID=str(other_ws.id))
        self.assertEqual(resp.status_code, 403)


class CrmWorkspaceIsolationTests(TestCase):
    """Prove user in WS-A cannot read/export WS-B records."""

    def setUp(self):
        self.ws_a = Workspace.objects.create(name='Workspace A')
        self.ws_b = Workspace.objects.create(name='Workspace B')

        # User belongs to WS-A only
        self.user_a, _, self.client_a = _make_user('ws_a_admin', self.ws_a, 'admin')

        # Seed WS-A data
        co_a = Company.objects.create(workspace=self.ws_a, name='CompanyA', domain='a.com')
        Contact.objects.create(workspace=self.ws_a, company=co_a, first_name='AliceA',
                               last_name='A', email='alice@a.com')
        Opportunity.objects.create(workspace=self.ws_a, company=co_a, title='OppA',
                                   value=1000, stage='prospecting')

        # Seed WS-B data (should NEVER be visible to user_a)
        co_b = Company.objects.create(workspace=self.ws_b, name='CompanyB', domain='b.com')
        Contact.objects.create(workspace=self.ws_b, company=co_b, first_name='BobB',
                               last_name='B', email='bob@b.com')
        Opportunity.objects.create(workspace=self.ws_b, company=co_b, title='OppB',
                                   value=2000, stage='proposal')

    # --- List isolation (spoofed header) ---

    def test_contacts_isolation_spoofed_header(self):
        """User A with WS-B header gets 403 (no membership)."""
        resp = self.client_a.get('/api/contacts/', HTTP_X_WORKSPACE_ID=str(self.ws_b.id))
        self.assertEqual(resp.status_code, 403)

    def test_companies_isolation_spoofed_header(self):
        resp = self.client_a.get('/api/companies/', HTTP_X_WORKSPACE_ID=str(self.ws_b.id))
        self.assertEqual(resp.status_code, 403)

    def test_opportunities_isolation_spoofed_header(self):
        resp = self.client_a.get('/api/opportunities/', HTTP_X_WORKSPACE_ID=str(self.ws_b.id))
        self.assertEqual(resp.status_code, 403)

    # --- List isolation (own header, verify no leakage) ---

    def test_contacts_no_leakage(self):
        """User A listing contacts in WS-A sees only WS-A data."""
        resp = self.client_a.get('/api/contacts/', HTTP_X_WORKSPACE_ID=str(self.ws_a.id))
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        names = [r['first_name'] for r in data['results']]
        self.assertIn('AliceA', names)
        self.assertNotIn('BobB', names)

    def test_companies_no_leakage(self):
        resp = self.client_a.get('/api/companies/', HTTP_X_WORKSPACE_ID=str(self.ws_a.id))
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        names = [r['name'] for r in data['results']]
        self.assertIn('CompanyA', names)
        self.assertNotIn('CompanyB', names)

    def test_opportunities_no_leakage(self):
        resp = self.client_a.get('/api/opportunities/', HTTP_X_WORKSPACE_ID=str(self.ws_a.id))
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        titles = [r['title'] for r in data['results']]
        self.assertIn('OppA', titles)
        self.assertNotIn('OppB', titles)

    # --- Export CSV isolation ---

    def test_export_contacts_isolation(self):
        """Export CSV for WS-A must not contain WS-B contacts."""
        resp = self.client_a.get('/api/contacts/export_csv/', HTTP_X_WORKSPACE_ID=str(self.ws_a.id))
        self.assertEqual(resp.status_code, 200)
        content = b''.join(resp.streaming_content).decode('utf-8')
        self.assertIn('AliceA', content)
        self.assertNotIn('BobB', content)

    def test_export_contacts_spoofed_header(self):
        """Export CSV with spoofed WS-B header gets 403."""
        resp = self.client_a.get('/api/contacts/export_csv/', HTTP_X_WORKSPACE_ID=str(self.ws_b.id))
        self.assertEqual(resp.status_code, 403)

    def test_export_companies_isolation(self):
        resp = self.client_a.get('/api/companies/export_csv/', HTTP_X_WORKSPACE_ID=str(self.ws_a.id))
        self.assertEqual(resp.status_code, 200)
        content = b''.join(resp.streaming_content).decode('utf-8')
        self.assertIn('CompanyA', content)
        self.assertNotIn('CompanyB', content)

    def test_export_opportunities_isolation(self):
        resp = self.client_a.get('/api/opportunities/export_csv/', HTTP_X_WORKSPACE_ID=str(self.ws_a.id))
        self.assertEqual(resp.status_code, 200)
        content = b''.join(resp.streaming_content).decode('utf-8')
        self.assertIn('OppA', content)
        self.assertNotIn('OppB', content)
