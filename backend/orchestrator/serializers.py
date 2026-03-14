from rest_framework import serializers
from django.db import transaction
from .models import Workspace, Workflow, TaskDefinition, WorkflowRun, TaskRun, RunEvent, TaskOutput, RunSnapshot, WorkflowVersion

class WorkspaceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Workspace
        fields = '__all__'

class TaskDefinitionSerializer(serializers.ModelSerializer):
    class Meta:
        model = TaskDefinition
        fields = ['id', 'task_key', 'name', 'description', 'dependencies', 'parameters', 'max_retries', 'retry_delay_seconds']

    def validate_parameters(self, value):
        script = value.get('script')
        
        ALLOWED_SCRIPTS = {
            'extract_contacts.py': {'source_scope', 'filter'},
            'transform_normalize_contacts.py': {'normalize_names', 'normalize_email_casing'},
            'transform_score_contacts.py': {'scoring_mode'},
            'load_processed_contacts.py': {'output_target_label'},
            'notify_completion.py': {'message_template'},
        }

        if script not in ALLOWED_SCRIPTS:
            raise serializers.ValidationError(f"Invalid or unauthorized script: {script}")

        allowed_keys = {'script', 'enabled', 'timeout_seconds'} | ALLOWED_SCRIPTS[script]
        
        for key in value.keys():
            if key not in allowed_keys:
                raise serializers.ValidationError(f"Invalid configuration key '{key}' for script '{script}'")

        # Type validations
        if 'enabled' in value and not isinstance(value['enabled'], bool):
            raise serializers.ValidationError("Configuration 'enabled' must be a boolean.")
        if 'timeout_seconds' in value and not isinstance(value['timeout_seconds'], int):
            raise serializers.ValidationError("Configuration 'timeout_seconds' must be an integer.")

        return value

class WorkflowVersionSerializer(serializers.ModelSerializer):
    published_by_name = serializers.CharField(source='published_by.username', read_only=True, default=None)

    class Meta:
        model = WorkflowVersion
        fields = ['id', 'version_number', 'snapshot', 'published_by', 'published_by_name', 'published_at', 'task_count', 'summary_text']

class WorkflowSerializer(serializers.ModelSerializer):
    task_definitions = TaskDefinitionSerializer(many=True, read_only=False, required=False)
    workspace = serializers.PrimaryKeyRelatedField(read_only=True)

    class Meta:
        model = Workflow
        fields = ['id', 'title', 'description', 'workspace', 'status', 'created_at', 'updated_at', 
                  'schedule_type', 'cron_expression', 'is_paused', 'next_run_at', 'last_run_at', 
                  'source_type', 'source_description', 'source_config', 'task_definitions',
                  'latest_version_number', 'last_published_at', 'last_published_by_name', 'has_unpublished_changes']
        read_only_fields = ['status', 'latest_version_number', 'last_published_at']

    last_published_by_name = serializers.CharField(source='last_published_by.username', read_only=True, default=None)
    has_unpublished_changes = serializers.SerializerMethodField()

    def get_has_unpublished_changes(self, obj):
        if not obj.last_published_at:
            return True
            
        latest_version = obj.versions.first()
        if not latest_version:
            return True
            
        snapshot = latest_version.snapshot
        
        # Compare core fields
        if (obj.title != snapshot.get('title') or 
            obj.description != snapshot.get('description') or
            obj.schedule_type != snapshot.get('schedule_type') or
            obj.cron_expression != snapshot.get('cron_expression') or
            obj.is_paused != snapshot.get('is_paused') or
            obj.source_type != snapshot.get('source_type') or
            obj.source_description != snapshot.get('source_description') or
            obj.source_config != snapshot.get('source_config')):
            return True
            
        # Compare tasks
        current_tasks = list(obj.task_definitions.all().order_by('task_key'))
        snapshot_tasks = sorted(snapshot.get('tasks', []), key=lambda x: x['task_key'])
        
        if len(current_tasks) != len(snapshot_tasks):
            return True
            
        for ct, st in zip(current_tasks, snapshot_tasks):
            if (ct.task_key != st['task_key'] or
                ct.name != st['name'] or
                ct.dependencies != st['dependencies'] or
                ct.parameters != st['parameters']):
                return True
                
        return False

    def create(self, validated_data):
        task_definitions_data = validated_data.pop('task_definitions', [])
        
        with transaction.atomic():
            workflow = Workflow.objects.create(**validated_data)
            
            for task_data in task_definitions_data:
                TaskDefinition.objects.create(workflow=workflow, **task_data)
                
            # Validate DAG (cycle detection)
            from django.core.exceptions import ValidationError as DjangoValidationError
            try:
                for td in workflow.task_definitions.all():
                    td.clean()
            except DjangoValidationError as e:
                raise serializers.ValidationError({"task_definitions": e.message_dict if hasattr(e, 'message_dict') else e.messages})
                
        return workflow

    def update(self, instance, validated_data):
        task_definitions_data = validated_data.pop('task_definitions', None)
        
        # Update flat workflow fields
        instance.title = validated_data.get('title', instance.title)
        instance.description = validated_data.get('description', instance.description)
        instance.schedule_type = validated_data.get('schedule_type', instance.schedule_type)
        instance.cron_expression = validated_data.get('cron_expression', instance.cron_expression)
        instance.is_paused = validated_data.get('is_paused', instance.is_paused)
        instance.source_type = validated_data.get('source_type', instance.source_type)
        instance.source_description = validated_data.get('source_description', instance.source_description)
        instance.source_config = validated_data.get('source_config', instance.source_config)
        instance.save()

        # Update nested task definitions if provided
        if task_definitions_data is not None:
            # Graph safety check
            if instance.runs.filter(status__in=['queued', 'running']).exists():
                raise serializers.ValidationError({"task_definitions": "Cannot update workflow graph while there are active (queued or running) execution runs."})

            # Wrap in atomic to prevent partial delete on validation error
            with transaction.atomic():
                instance.task_definitions.all().delete()
                for task_data in task_definitions_data:
                    td = TaskDefinition(workflow=instance, **task_data)
                    # Validate parameter structure
                    td.parameters = TaskDefinitionSerializer().validate_parameters(td.parameters)
                    td.save()

                # Validate DAG (cycle detection)
                for td in instance.task_definitions.all():
                    td.clean()

        return instance

class TaskOutputSerializer(serializers.ModelSerializer):
    class Meta:
        model = TaskOutput
        fields = ['id', 'kind', 'content', 'created_at']

class TaskRunSerializer(serializers.ModelSerializer):
    task_definition = TaskDefinitionSerializer(read_only=True)
    outputs = TaskOutputSerializer(many=True, read_only=True)
    duration = serializers.SerializerMethodField()

    class Meta:
        model = TaskRun
        fields = ['id', 'status', 'task_definition', 'created_at', 'updated_at', 'started_at', 'finished_at', 'log_text', 'exit_code', 'attempt', 'error_reason', 'duration', 'outputs']

    def get_duration(self, obj):
        if obj.started_at and obj.finished_at:
            return (obj.finished_at - obj.started_at).total_seconds()
        elif obj.started_at:
            from django.utils import timezone
            return (timezone.now() - obj.started_at).total_seconds()
        return None

class RunSnapshotSerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(source='actor.username', read_only=True, default=None)

    class Meta:
        model = RunSnapshot
        fields = ['id', 'snapshot_type', 'data', 'created_at', 'actor', 'actor_name']

class WorkflowRunSerializer(serializers.ModelSerializer):
    task_runs = TaskRunSerializer(many=True, read_only=True)
    snapshots = RunSnapshotSerializer(many=True, read_only=True)
    duration = serializers.SerializerMethodField()
    total_tasks = serializers.SerializerMethodField()
    success_tasks = serializers.SerializerMethodField()
    failed_tasks = serializers.SerializerMethodField()
    skipped_tasks = serializers.SerializerMethodField()
    
    # New computed run fields
    actor_name = serializers.SerializerMethodField()
    source_type = serializers.CharField(source='workflow.source_type', read_only=True)
    source_description = serializers.CharField(source='workflow.source_description', read_only=True)
    total_input_records = serializers.SerializerMethodField()
    total_output_records = serializers.SerializerMethodField()
    
    class Meta:
        model = WorkflowRun
        fields = ['id', 'workflow', 'status', 'trigger_type', 'created_at', 'updated_at', 'started_at', 'finished_at', 'duration', 'total_tasks', 'success_tasks', 'failed_tasks', 'skipped_tasks', 'task_runs', 'snapshots', 'actor_name', 'source_type', 'source_description', 'total_input_records', 'total_output_records']
        read_only_fields = ['status', 'started_at', 'finished_at', 'trigger_type']

    def get_duration(self, obj):
        if obj.started_at and obj.finished_at:
            return (obj.finished_at - obj.started_at).total_seconds()
        elif obj.started_at:
            from django.utils import timezone
            return (timezone.now() - obj.started_at).total_seconds()
        return None
        
    def get_total_tasks(self, obj):
        return obj.task_runs.count()
        
    def get_success_tasks(self, obj):
        # We can do this in memory since task_runs is prefetch_related for detail views typically,
        # but db counts are safer for lists. Using Python if preloaded, else DB.
        if hasattr(obj, '_prefetched_objects_cache') and 'task_runs' in obj._prefetched_objects_cache:
            return sum(1 for tr in obj.task_runs.all() if tr.status == 'success')
        return obj.task_runs.filter(status='success').count()
        
    def get_failed_tasks(self, obj):
        if hasattr(obj, '_prefetched_objects_cache') and 'task_runs' in obj._prefetched_objects_cache:
            return sum(1 for tr in obj.task_runs.all() if tr.status == 'failed')
        return obj.task_runs.filter(status='failed').count()
        
    def get_skipped_tasks(self, obj):
        if hasattr(obj, '_prefetched_objects_cache') and 'task_runs' in obj._prefetched_objects_cache:
            return sum(1 for tr in obj.task_runs.all() if tr.status == 'skipped')
        return obj.task_runs.filter(status='skipped').count()
        
    def get_actor_name(self, obj):
        # Infer actor from the first 'started' event
        first_event = obj.events.filter(event_type='workflow_started').first()
        if first_event and first_event.actor:
            return first_event.actor.username
        # Or from scheduled trigger type
        if obj.trigger_type == 'scheduled':
            return 'system'
        return 'unknown'
        
    def get_total_input_records(self, obj):
        # Dig into task outputs of kind json to find input records
        # By convention, extract jobs will output "records_extracted"
        total = 0
        for tr in obj.task_runs.all():
            for out in tr.outputs.all():
                if out.kind == 'json':
                    try:
                        import json
                        data = json.loads(out.content)
                        if 'records_extracted' in data:
                            total += data['records_extracted']
                    except Exception:
                        pass
        return total

    def get_total_output_records(self, obj):
        # Dig into load jobs putting out "records_loaded"
        total = 0
        for tr in obj.task_runs.all():
            for out in tr.outputs.all():
                if out.kind == 'json':
                    try:
                        import json
                        data = json.loads(out.content)
                        if 'records_loaded' in data:
                            total += data['records_loaded']
                    except Exception:
                        pass
        return total

class RunEventSerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(source='actor.username', read_only=True)

    class Meta:
        model = RunEvent
        fields = ['id', 'workflow_run', 'task_run', 'event_type', 'message', 'source', 'actor', 'actor_name', 'created_at']
