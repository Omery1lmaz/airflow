from django.core.management.base import BaseCommand
from django.utils import timezone
from datetime import timedelta
from decimal import Decimal
from orchestrator.models import Workspace
from crm.models import Company, Contact, Opportunity


class Command(BaseCommand):
    help = 'Seed CRM data for demo scoring scenarios'

    def handle(self, *args, **options):
        workspace, _ = Workspace.objects.get_or_create(name='Demo Workspace')
        now = timezone.now()

        # ── Companies ──
        acme, _ = Company.objects.get_or_create(
            workspace=workspace, name='Acme Corp',
            defaults={'domain': 'acme.com', 'industry': 'Technology', 'employee_count': 500,
                      'annual_revenue': Decimal('5000000'), 'last_activity_at': now - timedelta(days=2)}
        )
        globex, _ = Company.objects.get_or_create(
            workspace=workspace, name='Globex Inc',
            defaults={'domain': 'globex.io', 'industry': 'Finance', 'employee_count': 50,
                      'annual_revenue': Decimal('200000'), 'last_activity_at': now - timedelta(days=90)}
        )
        stark, _ = Company.objects.get_or_create(
            workspace=workspace, name='Stark Industries',
            defaults={'domain': 'stark.tech', 'industry': 'Defense', 'employee_count': 10000,
                      'annual_revenue': Decimal('50000000'), 'last_activity_at': now - timedelta(hours=6)}
        )

        # ── Contacts (high engagement) ──
        Contact.objects.get_or_create(
            workspace=workspace, email='alice@acme.com',
            defaults={'first_name': 'Alice', 'last_name': 'Johnson', 'title': 'VP Sales',
                      'company': acme, 'email_count_30d': 10, 'open_count_30d': 8,
                      'reply_count_30d': 4, 'last_email_opened_at': now - timedelta(days=1),
                      'last_replied_at': now - timedelta(days=3)}
        )
        # (medium engagement)
        Contact.objects.get_or_create(
            workspace=workspace, email='bob@globex.io',
            defaults={'first_name': 'Bob', 'last_name': 'Smith', 'title': 'Manager',
                      'company': globex, 'email_count_30d': 5, 'open_count_30d': 2,
                      'reply_count_30d': 0}
        )
        # (bounced / unsubscribed)
        Contact.objects.get_or_create(
            workspace=workspace, email='carol@unknown.com',
            defaults={'first_name': 'Carol', 'last_name': 'Williams', 'title': 'CEO',
                      'company': None, 'email_count_30d': 3, 'bounce_count': 2,
                      'unsubscribed': True}
        )
        # (no data)
        Contact.objects.get_or_create(
            workspace=workspace, email='dave@stark.tech',
            defaults={'first_name': 'Dave', 'last_name': 'Lee', 'title': 'Engineer',
                      'company': stark}
        )

        # ── Opportunities ──
        Opportunity.objects.get_or_create(
            workspace=workspace, title='Acme Enterprise Deal',
            defaults={'company': acme, 'value': Decimal('75000'), 'stage': 'negotiation',
                      'close_date': (now + timedelta(days=10)).date()}
        )
        Opportunity.objects.get_or_create(
            workspace=workspace, title='Globex Pilot',
            defaults={'company': globex, 'value': Decimal('5000'), 'stage': 'prospecting'}
        )
        Opportunity.objects.get_or_create(
            workspace=workspace, title='Stark Defense Contract',
            defaults={'company': stark, 'value': Decimal('200000'), 'stage': 'proposal',
                      'close_date': (now + timedelta(days=45)).date()}
        )
        Opportunity.objects.get_or_create(
            workspace=workspace, title='Lost Deal Example',
            defaults={'company': globex, 'value': Decimal('15000'), 'stage': 'closed_lost',
                      'close_date': (now - timedelta(days=30)).date()}
        )

        self.stdout.write(self.style.SUCCESS('CRM seed data created successfully.'))
