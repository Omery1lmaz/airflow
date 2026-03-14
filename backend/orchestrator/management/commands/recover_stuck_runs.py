import logging
from datetime import timedelta
from django.core.management.base import BaseCommand
from django.utils import timezone
from django.db import transaction

from orchestrator.models import WorkflowRun, TaskRun
from orchestrator.services.events import emit_event

logger = logging.getLogger(__name__)

class Command(BaseCommand):
    help = 'Recovers stuck workflow and task runs by marking them as failed.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--threshold-hours',
            type=int,
            default=1,
            help='Number of hours before a running run is considered stuck'
        )

    def handle(self, *args, **options):
        threshold_hours = options['threshold_hours']
        threshold_time = timezone.now() - timedelta(hours=threshold_hours)

        self.stdout.write(f"Looking for runs stuck since before {threshold_time}")

        # Recover Stuck WorkflowRuns
        with transaction.atomic():
            stuck_workflows = WorkflowRun.objects.select_for_update().filter(
                status='running',
                started_at__lt=threshold_time
            )

            wf_count = 0
            for wf in stuck_workflows:
                wf.status = 'failed'
                wf.finished_at = timezone.now()
                wf.save(update_fields=['status', 'finished_at', 'updated_at'])

                emit_event(
                    workflow_run_id=wf.id,
                    event_type="run_failed",
                    message=f"Timeout: Recovered by stuck run monitor after {threshold_hours} hours.",
                    source="system"
                )
                wf_count += 1
                self.stdout.write(f"Recovered stuck WorkflowRun {wf.id}")

        # Recover Stuck TaskRuns
        with transaction.atomic():
            stuck_tasks = TaskRun.objects.select_for_update().filter(
                status='running',
                started_at__lt=threshold_time
            )

            task_count = 0
            for tr in stuck_tasks:
                tr.status = 'failed'
                tr.finished_at = timezone.now()
                error_msg = f"timeout: recovered by stuck run monitor after {threshold_hours} hours"
                tr.error_reason = error_msg[:255]
                tr.log_text = (tr.log_text or "") + f"\n[attempt {tr.attempt}] Failed ({error_msg})."
                tr.save(update_fields=['status', 'finished_at', 'error_reason', 'log_text', 'updated_at'])

                emit_event(
                    workflow_run_id=tr.workflow_run_id,
                    task_run_id=tr.id,
                    event_type="task_failed",
                    message=error_msg,
                    source="system"
                )
                task_count += 1
                self.stdout.write(f"Recovered stuck TaskRun {tr.id}")

        self.stdout.write(self.style.SUCCESS(f"Stuck run recovery complete. Recovered {wf_count} workflows, {task_count} tasks."))
