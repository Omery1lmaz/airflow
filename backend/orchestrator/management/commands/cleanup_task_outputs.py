from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone
from orchestrator.models import TaskOutput
import datetime

class Command(BaseCommand):
    help = 'Cleans up old or excessive TaskOutputs to bound storage.'

    def add_arguments(self, parser):
        parser.add_argument('--max-age-days', type=int, default=7, help='Maximum age in days for TaskOutputs')
        parser.add_argument('--max-per-task', type=int, default=20, help='Maximum outputs to keep per TaskRun (newest kept)')
        parser.add_argument('--max-bytes-per-task', type=int, default=500 * 1024, help='Maximum total bytes to keep per TaskRun (newest kept)')

    def handle(self, *args, **options):
        max_age_days = options['max_age_days']
        max_per_task = options['max_per_task']
        max_total_bytes = options['max_bytes_per_task']

        self.stdout.write(f"Starting TaskOutput cleanup. Policy: age<={max_age_days}d, count<={max_per_task}/task, size<={max_total_bytes} bytes/task")
        
        deleted_count = 0

        # 1. Broad time-based cleanup (delete everything older than max_age_days)
        cutoff_date = timezone.now() - datetime.timedelta(days=max_age_days)
        old_outputs = TaskOutput.objects.filter(created_at__lt=cutoff_date)
        count, _ = old_outputs.delete()
        deleted_count += count
        self.stdout.write(f"Deleted {count} outputs older than {max_age_days} days.")

        # 2. Per-TaskRun bounds (count and size)
        # To avoid massive queries, we'll iterate through distinct task_run_ids that have outputs
        task_run_ids = TaskOutput.objects.values_list('task_run_id', flat=True).distinct()
        
        for tr_id in task_run_ids:
            # Get outputs for this task run, ordered from newest to oldest
            outputs = list(TaskOutput.objects.filter(task_run_id=tr_id).order_by('-created_at'))
            
            if not outputs:
                continue

            to_delete_ids = []
            kept_count = 0
            kept_bytes = 0

            for output in outputs:
                output_size = len(output.content.encode('utf-8')) if output.content else 0

                # Check if keeping this output would violate bounds
                if kept_count >= max_per_task or (kept_bytes + output_size) > max_total_bytes:
                    to_delete_ids.append(output.id)
                else:
                    kept_count += 1
                    kept_bytes += output_size

            if to_delete_ids:
                with transaction.atomic():
                    count, _ = TaskOutput.objects.filter(id__in=to_delete_ids).delete()
                    deleted_count += count

        self.stdout.write(self.style.SUCCESS(f"Cleanup complete. Total {deleted_count} outputs deleted."))
