from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('auth', '0012_alter_user_first_name_max_length'),
        ('orchestrator', '0007_taskoutput'),
    ]

    operations = [
        migrations.CreateModel(
            name='RunSnapshot',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('snapshot_type', models.CharField(choices=[('pre_restart', 'Pre-Restart'), ('post_restart', 'Post-Restart')], max_length=20)),
                ('data', models.JSONField(help_text='JSON snapshot of task statuses, attempts, errors, output counts')),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('workflow_run', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='snapshots', to='orchestrator.workflowrun')),
                ('actor', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, to='auth.user')),
            ],
            options={
                'ordering': ['-created_at'],
            },
        ),
    ]
