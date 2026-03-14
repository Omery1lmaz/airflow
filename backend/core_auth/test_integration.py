from django.test import TestCase
from django.contrib.auth.models import User
from rest_framework.test import APIClient
from orchestrator.models import Workspace

class AuthIntegrationTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_register_creates_all_fields_and_workspace(self):
        resp = self.client.post('/api/auth/register/', {
            'username': 'bobsmith',
            'password': 'Password123!',
            'email': 'bob@smith.com',
            'first_name': 'Bob',
            'last_name': 'Smith',
            'workspace_name': 'Bob Inc.'
        }, format='json')
        
        self.assertEqual(resp.status_code, 201)
        self.assertIn('token', resp.data)

        # Check user
        user = User.objects.get(username='bobsmith')
        self.assertEqual(user.email, 'bob@smith.com')
        self.assertEqual(user.first_name, 'Bob')
        self.assertEqual(user.last_name, 'Smith')

        # Check workspace creation
        ws = Workspace.objects.filter(name='Bob Inc.').first()
        self.assertIsNotNone(ws)
        self.assertTrue(ws.workspacemembership_set.filter(user=user, role='admin').exists())

    def test_login_with_email(self):
        # Create user
        user = User.objects.create_user(
            username='janedoe',
            password='Password123!',
            email='jane@doe.com',
        )

        # Attempt to login with email
        resp = self.client.post('/api/auth/login/', {
            'username': 'jane@doe.com',
            'password': 'Password123!'
        }, format='json')

        self.assertEqual(resp.status_code, 200)
        self.assertIn('token', resp.data)
        self.assertEqual(resp.data['user']['username'], 'janedoe')

    def test_login_with_username_still_works(self):
        # Create user
        user = User.objects.create_user(
            username='janedoe2',
            password='Password123!',
            email='jane2@doe.com',
        )

        # Attempt to login with username
        resp = self.client.post('/api/auth/login/', {
            'username': 'janedoe2',
            'password': 'Password123!'
        }, format='json')

        self.assertEqual(resp.status_code, 200)
        self.assertIn('token', resp.data)

    def test_register_enforces_unique_email(self):
        User.objects.create_user(
            username='existing',
            password='123',
            email='used@email.com'
        )

        resp = self.client.post('/api/auth/register/', {
            'username': 'newuser',
            'password': '123',
            'email': 'used@email.com'
        }, format='json')

        self.assertEqual(resp.status_code, 400)
        self.assertIn('Email already exists', str(resp.data))
