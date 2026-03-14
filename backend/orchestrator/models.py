from django.db import models
from django.contrib.auth.models import User
from django.core.exceptions import ValidationError

class Workspace(models.Model):
    name = models.CharField(max_length=255)
    created_at = models.DateTimeField(auto_now_add=True)
    
    def __str__(self):
        return self.name

class WorkspaceMembership(models.Model):
    ROLE_CHOICES = [
        ('viewer', 'Viewer'),
        ('operator', 'Operator'),
        ('admin', 'Admin'),
    ]
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='viewer')
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('user', 'workspace')

    def __str__(self):
        return f"{self.user.username} - {self.workspace.name} ({self.role})"

class Workflow(models.Model):
    SCHEDULE_CHOICES = [
        ('manual', 'Manual'),
        ('cron', 'Cron'),
    ]
    STATUS_CHOICES = [
        ('draft', 'Draft'),
        ('published', 'Published'),
        ('archived', 'Archived'),
    ]
    workspace = models.ForeignKey(Workspace, on_delete=models.CASCADE, related_name='workflows')
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='draft')
    
    # Scheduling fields
    schedule_type = models.CharField(max_length=20, choices=SCHEDULE_CHOICES, default='manual')
    cron_expression = models.CharField(max_length=255, blank=True, null=True)
    is_paused = models.BooleanField(default=False)
    next_run_at = models.DateTimeField(null=True, blank=True)
    last_run_at = models.DateTimeField(null=True, blank=True)

    # Source metadata fields
    source_type = models.CharField(max_length=50, blank=True, null=True)
    source_description = models.CharField(max_length=255, blank=True, null=True)
    source_config = models.JSONField(default=dict, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    # Versioning metadata
    latest_version_number = models.PositiveIntegerField(default=0)
    last_published_at = models.DateTimeField(null=True, blank=True)
    last_published_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='published_workflows')

    def __str__(self):
        return self.title

class TaskDefinition(models.Model):
    workflow = models.ForeignKey(Workflow, on_delete=models.CASCADE, related_name='task_definitions')
    task_key = models.CharField(max_length=50)
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    dependencies = models.JSONField(default=list, blank=True)
    parameters = models.JSONField(default=dict, blank=True)
    max_retries = models.IntegerField(default=0)
    retry_delay_seconds = models.IntegerField(default=5)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['workflow', 'task_key'], name='unique_task_key_per_workflow')
        ]

    def clean(self):
        super().clean()
        if not isinstance(self.dependencies, list):
            raise ValidationError({'dependencies': 'Dependencies must be a list of task keys.'})
        
        # Self-dependency check
        if self.task_key in self.dependencies:
            raise ValidationError({'dependencies': 'A task cannot depend on itself.'})

        # Fetch all tasks in this workflow to validate DAG
        # We perform the check here. In a real app we might do this at the Workflow level or serialize level
        # but this enforces it at the model boundary.
        if self.id:
            other_tasks = list(TaskDefinition.objects.filter(workflow=self.workflow).exclude(id=self.id))
        else:
            other_tasks = list(TaskDefinition.objects.filter(workflow=self.workflow))
            
        all_tasks = other_tasks + [self]
        
        # 1. Existence check
        task_keys = {t.task_key for t in all_tasks}
        for dep in self.dependencies:
            if dep not in task_keys:
                raise ValidationError({'dependencies': f'Dependency {dep} does not exist in this workflow.'})
                
        # 2. Cycle detection (Kahn's or DFS)
        # Build adjacency list
        adj = {t.task_key: t.dependencies for t in all_tasks}
        
        def has_cycle(node, visited, recursion_stack):
            visited.add(node)
            recursion_stack.add(node)
            for neighbor in adj.get(node, []):
                if neighbor not in visited:
                    if has_cycle(neighbor, visited, recursion_stack):
                        return True
                elif neighbor in recursion_stack:
                    return True
            recursion_stack.remove(node)
            return False

        visited = set()
        recursion_stack = set()
        for node in adj:
            if node not in visited:
                if has_cycle(node, visited, recursion_stack):
                    raise ValidationError({'dependencies': 'Cycle detected in workflow dependencies.'})

    def __str__(self):
        return f"{self.workflow.title} - {self.task_key}"

class WorkflowRun(models.Model):
    STATUS_CHOICES = [
        ('draft', 'Draft'),
        ('queued', 'Queued'),
        ('running', 'Running'),
        ('success', 'Success'),
        ('failed', 'Failed'),
        ('cancelled', 'Cancelled'),
    ]
    TRIGGER_CHOICES = [
        ('manual', 'Manual'),
        ('scheduled', 'Scheduled'),
    ]
    workflow = models.ForeignKey(Workflow, on_delete=models.CASCADE, related_name='runs')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='draft')
    trigger_type = models.CharField(max_length=20, choices=TRIGGER_CHOICES, default='manual')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    started_at = models.DateTimeField(null=True, blank=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"Run {self.id} - {self.workflow.title} ({self.status})"

class TaskRun(models.Model):
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('queued', 'Queued'),
        ('running', 'Running'),
        ('success', 'Success'),
        ('failed', 'Failed'),
        ('skipped', 'Skipped'),
    ]
    workflow_run = models.ForeignKey(WorkflowRun, on_delete=models.CASCADE, related_name='task_runs')
    task_definition = models.ForeignKey(TaskDefinition, on_delete=models.CASCADE, related_name='runs')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    started_at = models.DateTimeField(null=True, blank=True)
    finished_at = models.DateTimeField(null=True, blank=True)
    log_text = models.TextField(blank=True, null=True)
    exit_code = models.IntegerField(null=True, blank=True)
    attempt = models.IntegerField(default=0)
    error_reason = models.CharField(max_length=255, null=True, blank=True)

    def __str__(self):
        return f"TaskRun {self.id} - {self.task_definition.name} ({self.status})"

class RunEvent(models.Model):
    workflow_run = models.ForeignKey(WorkflowRun, on_delete=models.CASCADE, related_name='events')
    task_run = models.ForeignKey(TaskRun, on_delete=models.CASCADE, null=True, blank=True, related_name='events')
    event_type = models.CharField(max_length=50)
    message = models.TextField()
    source = models.CharField(max_length=50, default='system')
    actor = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='+')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Event {self.id} ({self.event_type}) - Run {self.workflow_run.id}"

class TaskOutput(models.Model):
    """Structured, append-only output record for a TaskRun."""
    KIND_CHOICES = [
        ('stdout', 'Standard Output'),
        ('stderr', 'Standard Error'),
        ('json', 'JSON Payload'),
        ('metric', 'Metric'),
    ]
    task_run = models.ForeignKey(TaskRun, on_delete=models.CASCADE, related_name='outputs')
    kind = models.CharField(max_length=20, choices=KIND_CHOICES)
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        return f"Output {self.id} ({self.kind}) - TaskRun {self.task_run_id}"


class RunSnapshot(models.Model):
    """Point-in-time snapshot of a WorkflowRun's task states.

    Captured before and after restart operations for auditability.
    """
    SNAPSHOT_TYPES = [
        ('pre_restart', 'Pre-Restart'),
        ('post_restart', 'Post-Restart'),
    ]
    workflow_run = models.ForeignKey(WorkflowRun, on_delete=models.CASCADE, related_name='snapshots')
    snapshot_type = models.CharField(max_length=20, choices=SNAPSHOT_TYPES)
    data = models.JSONField(help_text='JSON snapshot of task statuses, attempts, errors, output counts')
    created_at = models.DateTimeField(auto_now_add=True)
    actor = models.ForeignKey('auth.User', null=True, blank=True, on_delete=models.SET_NULL)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Snapshot {self.id} ({self.snapshot_type}) - Run {self.workflow_run_id}"


class WorkflowVersion(models.Model):
    """Immutable snapshot of a workflow state at the time of publication."""
    workflow = models.ForeignKey(Workflow, on_delete=models.CASCADE, related_name='versions')
    version_number = models.PositiveIntegerField()
    snapshot = models.JSONField(help_text='Full JSON snapshot of workflow metadata and task definitions')
    published_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='workflow_versions')
    published_at = models.DateTimeField(auto_now_add=True)
    
    # Optional summary metadata for faster listing
    task_count = models.IntegerField(default=0)
    summary_text = models.TextField(blank=True, null=True)

    class Meta:
        ordering = ['-version_number']
        unique_together = ('workflow', 'version_number')

    def __str__(self):
        return f"{self.workflow.title} - Version {self.version_number}"

