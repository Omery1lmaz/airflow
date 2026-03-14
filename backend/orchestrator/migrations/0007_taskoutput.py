from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('orchestrator', '0006_runevent_actor_workspacemembership'),
    ]

    operations = [
        migrations.CreateModel(
            name='TaskOutput',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('kind', models.CharField(choices=[('stdout', 'Standard Output'), ('stderr', 'Standard Error'), ('json', 'JSON Payload'), ('metric', 'Metric')], max_length=20)),
                ('content', models.TextField()),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('task_run', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='outputs', to='orchestrator.taskrun')),
            ],
            options={
                'ordering': ['created_at'],
            },
        ),
    ]
