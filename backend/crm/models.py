from django.db import models
from orchestrator.models import Workspace


class Company(models.Model):
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='companies')
    name = models.CharField(max_length=255)
    domain = models.CharField(max_length=255, blank=True)
    industry = models.CharField(max_length=100, blank=True)
    employee_count = models.IntegerField(null=True, blank=True)
    annual_revenue = models.DecimalField(max_digits=15, decimal_places=2, null=True, blank=True)
    last_activity_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = 'companies'

    def __str__(self):
        return self.name


class Contact(models.Model):
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='contacts')
    company = models.ForeignKey(Company, on_delete=models.SET_NULL, null=True, blank=True, related_name='contacts')
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    email = models.EmailField()
    title = models.CharField(max_length=150, blank=True)

    # Engagement signals
    last_email_opened_at = models.DateTimeField(null=True, blank=True)
    last_replied_at = models.DateTimeField(null=True, blank=True)
    email_count_30d = models.IntegerField(default=0, help_text='Emails sent in last 30 days')
    open_count_30d = models.IntegerField(default=0, help_text='Email opens in last 30 days')
    reply_count_30d = models.IntegerField(default=0, help_text='Replies received in last 30 days')
    bounce_count = models.IntegerField(default=0)
    unsubscribed = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.first_name} {self.last_name}"

    @property
    def full_name(self):
        return f"{self.first_name} {self.last_name}"


class Opportunity(models.Model):
    STAGE_CHOICES = [
        ('prospecting', 'Prospecting'),
        ('qualification', 'Qualification'),
        ('proposal', 'Proposal'),
        ('negotiation', 'Negotiation'),
        ('closed_won', 'Closed Won'),
        ('closed_lost', 'Closed Lost'),
    ]
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='opportunities')
    company = models.ForeignKey(Company, on_delete=models.SET_NULL, null=True, blank=True, related_name='opportunities')
    contact = models.ForeignKey(Contact, on_delete=models.SET_NULL, null=True, blank=True, related_name='opportunities')
    title = models.CharField(max_length=255)
    value = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    stage = models.CharField(max_length=20, choices=STAGE_CHOICES, default='prospecting')
    close_date = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = 'opportunities'

    def __str__(self):
        return f"{self.title} ({self.stage})"


class ImportBatch(models.Model):
    ENTITY_TYPE_CHOICES = [
        ('contact', 'Contact'),
        ('company', 'Company'),
        ('opportunity', 'Opportunity'),
    ]
    STATUS_CHOICES = [
        ('completed', 'Completed'),
        ('rolled_back', 'Rolled Back'),
    ]

    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='import_batches')
    entity_type = models.CharField(max_length=20, choices=ENTITY_TYPE_CHOICES)
    file_name = models.CharField(max_length=255, blank=True, null=True)
    created_by = models.ForeignKey('auth.User', on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='completed')
    
    # Audit summary
    summary = models.JSONField(default=dict)
    failures = models.JSONField(default=list)
    
    # Tracked records for rollback
    # Store as list of IDs: [1, 2, 3]
    created_ids = models.JSONField(default=list)
    updated_ids = models.JSONField(default=list)

    class Meta:
        ordering = ['-created_at']
        verbose_name_plural = 'import batches'

    def __str__(self):
        return f"{self.entity_type} import ({self.created_at.strftime('%Y-%m-%d %H:%M')})"

