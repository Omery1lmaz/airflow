from django.test import TestCase
from django.contrib.auth.models import User
from rest_framework.test import APIClient
from rest_framework.authtoken.models import Token
from orchestrator.models import Workspace, WorkspaceMembership

class UserManagementTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        
        # Superadmin
        self.admin_user = User.objects.create_user(username='admin', password='password')
        self.admin_token, _ = Token.objects.get_or_create(user=self.admin_user)
        
        # Viewer in Workspace 1
        self.viewer_user = User.objects.create_user(username='viewer', password='password')
        self.viewer_token, _ = Token.objects.get_or_create(user=self.viewer_user)
        
        # Workspace 1 & 2
        self.ws1 = Workspace.objects.create(name='Workspace 1')
        self.ws2 = Workspace.objects.create(name='Workspace 2')
        
        # Memberships WS1
        WorkspaceMembership.objects.create(user=self.admin_user, workspace=self.ws1, role='admin', is_active=True)
        WorkspaceMembership.objects.create(user=self.viewer_user, workspace=self.ws1, role='viewer', is_active=True)
        
        # Ensure tests don't break if superadmin relies on explicitly being added
        # WorkspaceMembership.objects.create(...)

    def test_list_users_as_admin(self):
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + self.admin_token.key, HTTP_X_WORKSPACE_ID=str(self.ws1.id))
        response = self.client.get('/api/users/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data['results']), 2)

    def test_list_users_as_viewer_rejected(self):
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + self.viewer_token.key, HTTP_X_WORKSPACE_ID=str(self.ws1.id))
        response = self.client.get('/api/users/')
        self.assertEqual(response.status_code, 403)

    def test_list_users_wrong_workspace_rejected(self):
        # Admin in ws1, but tries to list in ws2
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + self.admin_token.key, HTTP_X_WORKSPACE_ID=str(self.ws2.id))
        response = self.client.get('/api/users/')
        self.assertEqual(response.status_code, 403)

    def test_create_user(self):
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + self.admin_token.key, HTTP_X_WORKSPACE_ID=str(self.ws1.id))
        payload = {'email': 'new@test.com', 'role': 'operator', 'first_name': 'New', 'last_name': 'Guy'}
        response = self.client.post('/api/users/', payload, format='json')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['user']['email'], 'new@test.com')
        self.assertEqual(response.data['role'], 'operator')
        self.assertTrue(response.data['is_active'])
        self.assertIsNotNone(response.data['token'])

    def test_change_role(self):
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + self.admin_token.key, HTTP_X_WORKSPACE_ID=str(self.ws1.id))
        payload = {'role': 'operator', 'is_active': False}
        response = self.client.patch(f'/api/users/{self.viewer_user.id}/membership/', payload, format='json')
        self.assertEqual(response.status_code, 200)
        
        m = WorkspaceMembership.objects.get(user=self.viewer_user, workspace=self.ws1)
        self.assertEqual(m.role, 'operator')
        self.assertFalse(m.is_active)

    def test_deactivate_last_admin_prevented(self):
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + self.admin_token.key, HTTP_X_WORKSPACE_ID=str(self.ws1.id))
        response = self.client.post(f'/api/users/{self.admin_user.id}/deactivate/')
        self.assertEqual(response.status_code, 400)
        self.assertIn('Cannot deactivate the last active admin', response.data['error'])


class SubscriptionTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.admin_user = User.objects.create_user(username='sub_admin', password='password')
        self.admin_token, _ = Token.objects.get_or_create(user=self.admin_user)

        self.viewer_user = User.objects.create_user(username='sub_viewer', password='password')
        self.viewer_token, _ = Token.objects.get_or_create(user=self.viewer_user)

        self.ws = Workspace.objects.create(name='Sub Workspace')

        WorkspaceMembership.objects.create(user=self.admin_user, workspace=self.ws, role='admin', is_active=True)
        WorkspaceMembership.objects.create(user=self.viewer_user, workspace=self.ws, role='viewer', is_active=True)

    def test_get_subscription_as_admin(self):
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + self.admin_token.key, HTTP_X_WORKSPACE_ID=str(self.ws.id))
        response = self.client.get('/api/subscription/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['plan'], 'free')
        self.assertEqual(response.data['status'], 'inactive')

    def test_get_subscription_as_viewer_rejected(self):
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + self.viewer_token.key, HTTP_X_WORKSPACE_ID=str(self.ws.id))
        response = self.client.get('/api/subscription/')
        self.assertEqual(response.status_code, 403)

    def test_activate_subscription_valid_card(self):
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + self.admin_token.key, HTTP_X_WORKSPACE_ID=str(self.ws.id))
        payload = {'card_number': '4242 4242 4242 4242', 'plan': 'pro'}
        response = self.client.post('/api/subscription/', payload, format='json')
        self.assertEqual(response.status_code, 200)
        self.assertIn('activated', response.data['message'])

    def test_activate_subscription_invalid_card(self):
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + self.admin_token.key, HTTP_X_WORKSPACE_ID=str(self.ws.id))
        payload = {'card_number': '1234 5678 9012 3456', 'plan': 'pro'}
        response = self.client.post('/api/subscription/', payload, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertIn('declined', response.data['error'])

    def test_activate_subscription_as_viewer_rejected(self):
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + self.viewer_token.key, HTTP_X_WORKSPACE_ID=str(self.ws.id))
        payload = {'card_number': '4242 4242 4242 4242', 'plan': 'pro'}
        response = self.client.post('/api/subscription/', payload, format='json')
        self.assertEqual(response.status_code, 403)

    def test_subscription_persists_after_activation(self):
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + self.admin_token.key, HTTP_X_WORKSPACE_ID=str(self.ws.id))
        self.client.post('/api/subscription/', {'card_number': '4242 4242 4242 4242', 'plan': 'enterprise'}, format='json')
        response = self.client.get('/api/subscription/')
        self.assertEqual(response.data['plan'], 'enterprise')
        self.assertEqual(response.data['status'], 'active')
        self.assertEqual(response.data['payment_last4'], '4242')
