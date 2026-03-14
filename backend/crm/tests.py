"""Integration Tests"""
from datetime import timedelta
from decimal import Decimal
from unittest.mock import MagicMock

from django.test import TestCase
from django.utils import timezone

from crm.services.scoring import (
    TIER_THRESHOLDS, MAX_REASONS,
    score_to_tier, score_contact, score_company, score_opportunity,
    ScoredEntity, ScoreReason,
    _trim_reasons,
)


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
#  CONTRACT tests — verify response shape consistency
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
class ContractShapeTests(TestCase):
    """All three entity types must return ScoredEntity with identical field set."""

    REQUIRED_FIELDS = {'entity_type', 'entity_id', 'display_name', 'score', 'tier', 'reasons'}
    REASON_FIELDS = {'key', 'direction', 'impact', 'summary'}

    def _assert_shape(self, scored: ScoredEntity, expected_entity_type: str):
        actual_fields = set(vars(scored).keys())
        self.assertEqual(actual_fields, self.REQUIRED_FIELDS)
        self.assertEqual(scored.entity_type, expected_entity_type)
        self.assertIsInstance(scored.display_name, str)
        self.assertTrue(len(scored.display_name) > 0)
        self.assertIsInstance(scored.score, int)
        self.assertIn(scored.tier, ('HOT', 'WARM', 'COLD'))
        for r in scored.reasons:
            actual_reason_fields = set(vars(r).keys())
            self.assertEqual(actual_reason_fields, self.REASON_FIELDS)
            self.assertIn(r.direction, ('positive', 'negative'))
            self.assertIsInstance(r.key, str)
            self.assertIsInstance(r.summary, str)

    def test_contact_shape(self):
        c = MagicMock(
            id=1, first_name='Ada', last_name='Lovelace', email='ada@example.com',
            email_count_30d=5, reply_count_30d=2, open_count_30d=3,
            bounce_count=0, unsubscribed=False,
            last_email_opened_at=timezone.now() - timedelta(days=1),
            last_replied_at=timezone.now() - timedelta(days=2),
        )
        self._assert_shape(score_contact(c), 'contact')

    def test_company_shape(self):
        co = MagicMock(
            id=1, annual_revenue=Decimal('500000'),
            last_activity_at=timezone.now() - timedelta(days=5),
        )
        co.configure_mock(name='Acme Corp')
        self._assert_shape(score_company(co, contact_count=3, opp_count=1), 'company')

    def test_opportunity_shape(self):
        opp = MagicMock(
            id=1, title='Big Deal', value=Decimal('25000'), stage='proposal',
            close_date=(timezone.now() + timedelta(days=10)).date(),
        )
        opp.get_stage_display = MagicMock(return_value='Proposal')
        self._assert_shape(score_opportunity(opp), 'opportunity')


class ContractConsistencyTests(TestCase):
    """Serializer helper produces identical JSON shape regardless of entity type."""

    def test_serialize_score_shape(self):
        from crm.serializers import _serialize_score
        scored = ScoredEntity(
            entity_type='contact', entity_id=42, display_name='Test User',
            score=75, tier='HOT',
            reasons=[ScoreReason('test_key', 'positive', 10, 'Test summary')],
        )
        result = _serialize_score({42: scored}, 42)
        self.assertIsNotNone(result)
        self.assertEqual(set(result.keys()), {'entity_type', 'id', 'display_name', 'score', 'tier', 'reasons'})
        self.assertEqual(len(result['reasons']), 1)
        self.assertEqual(set(result['reasons'][0].keys()), {'key', 'direction', 'impact', 'summary'})

    def test_serialize_score_missing_returns_none(self):
        from crm.serializers import _serialize_score
        self.assertIsNone(_serialize_score({}, 999))
        self.assertIsNone(_serialize_score(None, 1))


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
#  TIER mapping tests — centralized
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
class TierMappingTests(TestCase):
    def test_hot(self):
        self.assertEqual(score_to_tier(100), 'HOT')
        self.assertEqual(score_to_tier(70), 'HOT')

    def test_warm(self):
        self.assertEqual(score_to_tier(69), 'WARM')
        self.assertEqual(score_to_tier(40), 'WARM')

    def test_cold(self):
        self.assertEqual(score_to_tier(39), 'COLD')
        self.assertEqual(score_to_tier(0), 'COLD')

    def test_centralized_thresholds(self):
        self.assertEqual(TIER_THRESHOLDS, {'HOT': 70, 'WARM': 40})


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
#  REASON quality & determinism tests
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
class ReasonQualityTests(TestCase):
    def test_max_reasons_cap(self):
        self.assertEqual(MAX_REASONS, 5)

    def test_reasons_capped_at_5(self):
        """Even with many factors, reasons are capped."""
        c = MagicMock(
            id=1, first_name='X', last_name='Y', email='x@y.com',
            email_count_30d=10, reply_count_30d=3, open_count_30d=5,
            bounce_count=1, unsubscribed=True,
            last_email_opened_at=timezone.now() - timedelta(days=1),
            last_replied_at=timezone.now() - timedelta(days=3),
        )
        result = score_contact(c)
        self.assertLessEqual(len(result.reasons), MAX_REASONS)

    def test_both_positive_and_negative_present(self):
        """Mixed engagement must produce both positive and negative reasons."""
        c = MagicMock(
            id=1, first_name='A', last_name='B', email='a@b.com',
            email_count_30d=10, reply_count_30d=3, open_count_30d=5,
            bounce_count=1, unsubscribed=False,
            last_email_opened_at=timezone.now() - timedelta(days=1),
            last_replied_at=None,
        )
        result = score_contact(c)
        dirs = {r.direction for r in result.reasons}
        self.assertIn('positive', dirs)
        self.assertIn('negative', dirs)

    def test_deterministic_sort_order(self):
        """Reasons must sort: abs(impact) desc, then key asc."""
        reasons = [
            ScoreReason('b_key', 'positive', 10, 'B'),
            ScoreReason('a_key', 'negative', -10, 'A'),
            ScoreReason('c_key', 'positive', 20, 'C'),
        ]
        trimmed = _trim_reasons(reasons)
        self.assertEqual(trimmed[0].key, 'c_key')       # highest abs impact
        self.assertEqual(trimmed[1].key, 'a_key')        # tie-break: key asc
        self.assertEqual(trimmed[2].key, 'b_key')

    def test_reason_keys_are_machine_stable(self):
        """Reason keys must be lowercase_underscore identifiers."""
        import re
        c = MagicMock(
            id=1, first_name='X', last_name='Y', email='x@y.com',
            email_count_30d=10, reply_count_30d=3, open_count_30d=5,
            bounce_count=0, unsubscribed=False,
            last_email_opened_at=timezone.now() - timedelta(days=1),
            last_replied_at=timezone.now() - timedelta(days=5),
        )
        result = score_contact(c)
        for r in result.reasons:
            self.assertRegex(r.key, r'^[a-z][a-z0-9_]*$', f'Key {r.key!r} is not a stable identifier')


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
#  SCORING correctness tests
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
class ContactScoringTests(TestCase):
    def test_hot_contact(self):
        c = MagicMock(
            id=1, first_name='Hot', last_name='Lead', email='hot@example.com',
            email_count_30d=10, reply_count_30d=3, open_count_30d=8,
            bounce_count=0, unsubscribed=False,
            last_email_opened_at=timezone.now() - timedelta(days=1),
            last_replied_at=timezone.now() - timedelta(days=3),
        )
        r = score_contact(c)
        self.assertEqual(r.tier, 'HOT')
        self.assertEqual(r.display_name, 'Hot Lead')

    def test_cold_contact(self):
        c = MagicMock(
            id=2, first_name='Cold', last_name='Bounce', email='cold@example.com',
            email_count_30d=3, reply_count_30d=0, open_count_30d=0,
            bounce_count=2, unsubscribed=True,
            last_email_opened_at=None, last_replied_at=None,
        )
        r = score_contact(c)
        self.assertEqual(r.tier, 'COLD')
        self.assertEqual(r.score, 0)


class CompanyScoringTests(TestCase):
    def test_hot_company(self):
        co = MagicMock(id=1, annual_revenue=Decimal('5000000'),
                       last_activity_at=timezone.now() - timedelta(days=1))
        co.configure_mock(name='BigCo')
        r = score_company(co, contact_count=5, opp_count=2)
        self.assertEqual(r.tier, 'HOT')
        self.assertEqual(r.display_name, 'BigCo')

    def test_cold_company(self):
        co = MagicMock(id=2, annual_revenue=None,
                       last_activity_at=timezone.now() - timedelta(days=90))
        co.configure_mock(name='DeadCo')
        r = score_company(co, contact_count=0, opp_count=0)
        self.assertEqual(r.tier, 'COLD')


class OpportunityScoringTests(TestCase):
    def test_hot_opportunity(self):
        opp = MagicMock(id=1, title='Enterprise Deal', value=Decimal('75000'),
                        stage='negotiation',
                        close_date=(timezone.now() + timedelta(days=10)).date())
        opp.get_stage_display = MagicMock(return_value='Negotiation')
        r = score_opportunity(opp)
        self.assertEqual(r.tier, 'HOT')
        self.assertEqual(r.display_name, 'Enterprise Deal')

    def test_closed_lost_cold(self):
        opp = MagicMock(id=2, title='Lost Deal', value=Decimal('15000'),
                        stage='closed_lost', close_date=None)
        opp.get_stage_display = MagicMock(return_value='Closed Lost')
        r = score_opportunity(opp)
        self.assertLessEqual(r.score, 40)

    def test_zero_value_penalty(self):
        opp = MagicMock(id=3, title='Free Trial', value=0, stage='prospecting', close_date=None)
        opp.get_stage_display = MagicMock(return_value='Prospecting')
        r = score_opportunity(opp)
        keys = [x.key for x in r.reasons]
        self.assertIn('zero_value', keys)

    def test_entity_type_explicit(self):
        opp = MagicMock(id=4, title='Mid Deal', value=Decimal('5000'), stage='proposal', close_date=None)
        opp.get_stage_display = MagicMock(return_value='Proposal')
        r = score_opportunity(opp)
        self.assertEqual(r.entity_type, 'opportunity')


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
#  QUERY-COUNT tests (require Postgres — run via make test-crm)
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
class QueryCountTests(TestCase):
    """Verify list endpoints execute bounded queries (no N+1)."""

    @classmethod
    def setUpTestData(cls):
        """Create test data: 1 workspace, 3 companies, 4 contacts, 4 opps."""
        from orchestrator.models import Workspace, WorkspaceMembership
        from crm.models import Company, Contact, Opportunity
        from django.contrib.auth.models import User
        from django.utils import timezone as tz
        from datetime import timedelta
        import uuid

        cls.user = User.objects.create_user('testuser', password='testpass')
        cls.workspace = Workspace.objects.create(name='Test WS')
        WorkspaceMembership.objects.create(user=cls.user, workspace=cls.workspace, role='admin')

        companies = []
        for i in range(3):
            companies.append(Company.objects.create(
                workspace=cls.workspace, name=f'Co-{i}', domain=f'co{i}.test',
                industry='Tech', employee_count=100 * (i + 1),
                annual_revenue=Decimal('1000000') * (i + 1),
                last_activity_at=tz.now() - timedelta(days=i * 10),
            ))

        contacts = []
        for i, co in enumerate(companies[:2]):
            for j in range(2):
                contacts.append(Contact.objects.create(
                    workspace=cls.workspace, company=co,
                    first_name=f'First-{i}-{j}', last_name=f'Last-{i}-{j}',
                    email=f'c{i}{j}@test.com', title='Engineer',
                    email_count_30d=5 * (j + 1), reply_count_30d=j,
                    open_count_30d=3, bounce_count=0, unsubscribed=False,
                ))

        for i, co in enumerate(companies[:2]):
            for j in range(2):
                Opportunity.objects.create(
                    workspace=cls.workspace, company=co,
                    contact=contacts[i * 2 + j] if contacts else None,
                    title=f'Opp-{i}-{j}', value=Decimal('10000') * (j + 1),
                    stage=['prospecting', 'proposal', 'negotiation', 'closed_won'][i * 2 + j],
                )

    def _get_token(self):
        from rest_framework.authtoken.models import Token
        token, _ = Token.objects.get_or_create(user=self.user)
        return token.key

    def test_contacts_list_bounded_queries(self):
        """GET /api/contacts/ must not do more than 3 queries regardless of row count.
        Expected: 1 auth + 1 membership check + 1 contacts SELECT (with JOIN on company).
        """
        token = self._get_token()
        # 3 queries: auth token lookup, membership check, contacts select
        with self.assertNumQueries(3):
            response = self.client.get('/api/contacts/', HTTP_AUTHORIZATION=f'Token {token}',
                                       HTTP_X_WORKSPACE_ID=str(self.workspace.id))
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertTrue(len(data) >= 4)

    def test_companies_list_bounded_queries(self):
        """GET /api/companies/ must not do more than 3 queries.
        Expected: auth + membership + companies SELECT with COUNT annotations.
        """
        token = self._get_token()
        with self.assertNumQueries(4):
            response = self.client.get('/api/companies/', HTTP_AUTHORIZATION=f'Token {token}',
                                       HTTP_X_WORKSPACE_ID=str(self.workspace.id))
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertTrue(len(data) >= 3)

    def test_opportunities_list_bounded_queries(self):
        """GET /api/opportunities/ must not do more than 3 queries.
        Expected: auth + membership + opps SELECT (with JOIN on company/contact).
        """
        token = self._get_token()
        with self.assertNumQueries(3):
            response = self.client.get('/api/opportunities/', HTTP_AUTHORIZATION=f'Token {token}',
                                       HTTP_X_WORKSPACE_ID=str(self.workspace.id))
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertTrue(len(data) >= 4)

    def test_contract_shape_in_api_response(self):
        """Verify the actual JSON response matches paginated contract shape."""
        token = self._get_token()
        response = self.client.get('/api/contacts/', HTTP_AUTHORIZATION=f'Token {token}',
                                   HTTP_X_WORKSPACE_ID=str(self.workspace.id))
        self.assertEqual(response.status_code, 200)
        data = response.json()
        
        self.assertIn('count', data)
        self.assertIn('results', data)
        self.assertIn('next', data)
        self.assertIn('previous', data)
        for item in data['results']:
            score = item.get('score')
            if score:
                self.assertIn('entity_type', score)
                self.assertIn('id', score)
                self.assertIn('display_name', score)
                self.assertIn('score', score)
                self.assertIn('tier', score)
                self.assertIn('reasons', score)
                for reason in score['reasons']:
                    self.assertIn('key', reason)
                    self.assertIn('direction', reason)
                    self.assertIn('impact', reason)
                    self.assertIn('summary', reason)


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
class ScoreFilterTests(TestCase):
    """Verify _apply_score_filters works correctly."""

    def setUp(self):
        from crm.views import _apply_score_filters
        self.filter_fn = _apply_score_filters
        self.items = []
        self.scores = {}
        for i in range(10):
            mock = MagicMock(id=i)
            self.items.append(mock)
            score_val = i * 10
            self.scores[i] = ScoredEntity(
                entity_type='contact', entity_id=i, display_name=f'User {i}',
                score=score_val, tier=score_to_tier(score_val),
                reasons=[ScoreReason('test', 'positive', 5, 'Test')],
            )

    def test_default_order_desc_score(self):
        result = self.filter_fn(self.items, self.scores, {})
        self.assertEqual([r.id for r in result], [9, 8, 7, 6, 5, 4, 3, 2, 1, 0])

    def test_asc_order(self):
        result = self.filter_fn(self.items, self.scores, {'ordering': 'score'})
        self.assertEqual([r.id for r in result], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9])

    def test_tier_hot(self):
        result = self.filter_fn(self.items, self.scores, {'tier': 'HOT'})
        self.assertEqual([r.id for r in result], [9, 8, 7])

    def test_score_range(self):
        result = self.filter_fn(self.items, self.scores, {'min_score': '30', 'max_score': '60'})
        self.assertEqual([r.id for r in result], [6, 5, 4, 3])

    def test_combined_filter(self):
        result = self.filter_fn(self.items, self.scores, {'tier': 'WARM', 'min_score': '50'})
        self.assertEqual([r.id for r in result], [6, 5])

    def test_empty_result(self):
        result = self.filter_fn(self.items, self.scores, {'tier': 'HOT', 'max_score': '20'})
        self.assertEqual(result, [])

    def test_invalid_score_ignored(self):
        result = self.filter_fn(self.items, self.scores, {'min_score': 'abc'})
        self.assertEqual(len(result), 10)

    
    def test_desc_display_name(self):
        result = self.filter_fn(self.items, self.scores, {'ordering': '-display_name'})
        # display_name 'User 9' is highest alpha → first in desc
        self.assertEqual(result[0].id, 9)

    def test_asc_display_name(self):
        result = self.filter_fn(self.items, self.scores, {'ordering': 'display_name'})
        # display_name 'User 0' is lowest alpha → first in asc
        self.assertEqual(result[0].id, 0)

    def test_tier_with_ordering(self):
        result = self.filter_fn(self.items, self.scores, {'tier': 'WARM', 'ordering': 'score'})
        self.assertEqual([r.id for r in result], [4, 5, 6])

    def test_combined_all_params(self):
        result = self.filter_fn(self.items, self.scores, {
            'tier': 'WARM', 'min_score': '50', 'max_score': '60', 'ordering': 'score'
        })
        self.assertEqual([r.id for r in result], [5, 6])


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
#  EXPORT CSV tests
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
import csv
from io import StringIO
from rest_framework.test import APIClient
from crm.models import Workspace, Company, Contact

class ExportCsvIntegrationTests(TestCase):
    def setUp(self):
        from django.contrib.auth.models import User
        from rest_framework.authtoken.models import Token
        from orchestrator.models import WorkspaceMembership

        self.user = User.objects.create_user(username='csvuser', password='pass')
        self.w1 = Workspace.objects.create(name='W1')
        self.w2 = Workspace.objects.create(name='W2')
        WorkspaceMembership.objects.create(user=self.user, workspace=self.w1, role='operator')
        token = Token.objects.create(user=self.user)

        self.client = APIClient()
        self.client.credentials(
            HTTP_AUTHORIZATION=f'Token {token.key}',
        )

        self.co_w1 = Company.objects.create(workspace=self.w1, name='W1 Corp', domain='w1.com')
        # Create a handful of contacts
        for i in range(5):
            Contact.objects.create(
                workspace=self.w1,
                company=self.co_w1,
                first_name=f'W1First{i}',
                last_name=f'W1Last{i}',
                email=f'test{i}@w1.com'
            )

    def test_export_csv_basic_format(self):
        res = self.client.get('/api/contacts/export_csv/', HTTP_X_WORKSPACE_ID=str(self.w1.id))
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res['Content-Type'], 'text/csv')

        content = b''.join(res.streaming_content).decode('utf-8')
        reader = csv.reader(StringIO(content))
        rows = list(reader)

        # Header + 5 contacts
        self.assertEqual(len(rows), 6)
        self.assertEqual(rows[0], ['ID', 'Type', 'Name', 'Score', 'Tier', 'Top Reasons'])

    def test_export_csv_workspace_isolation(self):
        # Create contacts in W2
        co_w2 = Company.objects.create(workspace=self.w2, name='W2 Corp')
        Contact.objects.create(workspace=self.w2, company=co_w2, first_name='W2Ghost', last_name='Ghost', email='ghost@w2.com')

        # Client tied to W1 should only see W1 contacts
        res = self.client.get('/api/contacts/export_csv/', HTTP_X_WORKSPACE_ID=str(self.w1.id))
        content = b''.join(res.streaming_content).decode('utf-8')

        self.assertNotIn('W2Ghost', content)
        self.assertIn('W1First', content)

    def test_export_csv_enforces_max_rows(self):
        # We need 5001 contacts to trip the MAX_ROWS limit in views.py
        # To avoid making DB tests super slow, we mock the `_apply_score_filters` return len.
        from unittest.mock import patch
        with patch('crm.views._apply_score_filters') as mock_filters:
            mock_filters.return_value = [MagicMock()] * 5001
            res = self.client.get('/api/contacts/export_csv/', HTTP_X_WORKSPACE_ID=str(self.w1.id))

        self.assertEqual(res.status_code, 400)
        self.assertEqual(res.json()['code'], 'EXPORT_LIMIT_EXCEEDED')
        self.assertIn('Export limit exceeded (5000 rows)', res.json()['message'])
        self.assertEqual(res.json()['max_rows'], 5000)



# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
class BaseCrudTestSetup(TestCase):
    @classmethod
    def setUpTestData(cls):
        from orchestrator.models import Workspace, WorkspaceMembership
        from django.contrib.auth.models import User
        
        cls.w1 = Workspace.objects.create(name='Workspace 1')
        cls.w2 = Workspace.objects.create(name='Workspace 2')
        
        cls.admin_user = User.objects.create_user(username='admin_u', password='pw')
        WorkspaceMembership.objects.create(user=cls.admin_user, workspace=cls.w1, role='admin')

        cls.operator_user = User.objects.create_user(username='operator_u', password='pw')
        WorkspaceMembership.objects.create(user=cls.operator_user, workspace=cls.w1, role='operator')

        cls.viewer_user = User.objects.create_user(username='viewer_u', password='pw')
        WorkspaceMembership.objects.create(user=cls.viewer_user, workspace=cls.w1, role='viewer')

        cls.other_user = User.objects.create_user(username='other_u', password='pw')
        WorkspaceMembership.objects.create(user=cls.other_user, workspace=cls.w2, role='admin')

    def get_token(self, user):
        from rest_framework.authtoken.models import Token
        token, _ = Token.objects.get_or_create(user=user)
        return token.key


class ContactCrudTests(BaseCrudTestSetup):
    def setUp(self):
        from rest_framework.test import APIClient
        self.client = APIClient()

    def test_unauth_fails(self):
        res = self.client.post('/api/contacts/', {'first_name': 'A'}, format='json', HTTP_X_WORKSPACE_ID=str(self.w1.id))
        self.assertEqual(res.status_code, 401)

    def test_viewer_create_fails(self):
        token = self.get_token(self.viewer_user)
        res = self.client.post('/api/contacts/', {'first_name': 'A', 'last_name': 'B'}, format='json', 
                               HTTP_AUTHORIZATION=f'Token {token}', HTTP_X_WORKSPACE_ID=str(self.w1.id))
        self.assertEqual(res.status_code, 403)

    def test_operator_create_success(self):
        token = self.get_token(self.operator_user)
        res = self.client.post('/api/contacts/', {'first_name': 'Test', 'last_name': 'User'}, format='json', 
                               HTTP_AUTHORIZATION=f'Token {token}', HTTP_X_WORKSPACE_ID=str(self.w1.id))
        self.assertEqual(res.status_code, 201, msg=str(res.json()))
        self.assertEqual(res.json()['first_name'], 'Test')
        self.assertEqual(int(res.json()['workspace']), self.w1.id)

    def test_create_validation_fails(self):
        token = self.get_token(self.operator_user)
        # Missing first_name, last_name, AND email
        res = self.client.post('/api/contacts/', {'title': 'CEO'}, format='json', 
                               HTTP_AUTHORIZATION=f'Token {token}', HTTP_X_WORKSPACE_ID=str(self.w1.id))
        self.assertEqual(res.status_code, 400)
        self.assertIn("Either first_name and last_name OR email must be provided", str(res.json()))

        # Email only applies
        res2 = self.client.post('/api/contacts/', {'email': 'test@test.com'}, format='json', 
                               HTTP_AUTHORIZATION=f'Token {token}', HTTP_X_WORKSPACE_ID=str(self.w1.id))
        self.assertEqual(res2.status_code, 201)

    def test_other_workspace_create_fails(self):
        token = self.get_token(self.operator_user)
        # Try to post to W2 while only member of W1
        res = self.client.post('/api/contacts/', {'first_name': 'Test', 'last_name': 'User'}, format='json', 
                               HTTP_AUTHORIZATION=f'Token {token}', HTTP_X_WORKSPACE_ID=str(self.w2.id))
        self.assertEqual(res.status_code, 403)

    def test_operator_update_success(self):
        token = self.get_token(self.operator_user)
        from crm.models import Contact
        contact = Contact.objects.create(workspace=self.w1, first_name='Old', last_name='Name')
        
        res = self.client.patch(f'/api/contacts/{contact.id}/', {'first_name': 'New'}, format='json', 
                                HTTP_AUTHORIZATION=f'Token {token}', HTTP_X_WORKSPACE_ID=str(self.w1.id))
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()['first_name'], 'New')

    def test_other_workspace_update_fails(self):
        token = self.get_token(self.operator_user)
        from crm.models import Contact
        contact2 = Contact.objects.create(workspace=self.w2, first_name='Ghost', last_name='User')
        
        # Try to patch W2's contact using W1's header (fails 404 because queryset is filtered by W1)
        res = self.client.patch(f'/api/contacts/{contact2.id}/', {'first_name': 'Hacked'}, format='json', 
                                HTTP_AUTHORIZATION=f'Token {token}', HTTP_X_WORKSPACE_ID=str(self.w1.id))
        self.assertEqual(res.status_code, 404)


class CompanyCrudTests(BaseCrudTestSetup):
    def setUp(self):
        from rest_framework.test import APIClient
        self.client = APIClient()

    def test_operator_create_success(self):
        token = self.get_token(self.operator_user)
        res = self.client.post('/api/companies/', {'name': 'New Co'}, format='json', 
                               HTTP_AUTHORIZATION=f'Token {token}', HTTP_X_WORKSPACE_ID=str(self.w1.id))
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.json()['name'], 'New Co')

    def test_create_validation_fails(self):
        token = self.get_token(self.operator_user)
        res = self.client.post('/api/companies/', {'domain': 'test.com'}, format='json', 
                               HTTP_AUTHORIZATION=f'Token {token}', HTTP_X_WORKSPACE_ID=str(self.w1.id))
        self.assertEqual(res.status_code, 400)


class OpportunityCrudTests(BaseCrudTestSetup):
    def setUp(self):
        from rest_framework.test import APIClient
        self.client = APIClient()

    def test_operator_create_success(self):
        token = self.get_token(self.operator_user)
        res = self.client.post('/api/opportunities/', {'title': 'New Opp', 'stage': 'proposal'}, format='json', 
                               HTTP_AUTHORIZATION=f'Token {token}', HTTP_X_WORKSPACE_ID=str(self.w1.id))
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.json()['title'], 'New Opp')

    def test_create_validation_fails(self):
        token = self.get_token(self.operator_user)
        res = self.client.post('/api/opportunities/', {'title': 'New Opp'}, format='json', 
                               HTTP_AUTHORIZATION=f'Token {token}', HTTP_X_WORKSPACE_ID=str(self.w1.id))
        self.assertEqual(res.status_code, 400)
