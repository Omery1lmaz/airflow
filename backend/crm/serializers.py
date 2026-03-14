from rest_framework import serializers
from .models import Company, Contact, Opportunity, ImportBatch


def _serialize_score(scores_map, obj_id):
    """Shared score serializer. Returns consistent contract shape or None."""
    scored = scores_map.get(obj_id) if scores_map else None
    if not scored:
        return None
    return {
        'entity_type': scored.entity_type,
        'id': scored.entity_id,
        'display_name': scored.display_name,
        'score': scored.score,
        'tier': scored.tier,
        'reasons': [
            {'key': r.key, 'direction': r.direction, 'impact': r.impact, 'summary': r.summary}
            for r in scored.reasons
        ],
    }


class CompanySerializer(serializers.ModelSerializer):
    score = serializers.SerializerMethodField()
    domain = serializers.CharField(required=False, allow_blank=True)
    industry = serializers.CharField(required=False, allow_blank=True)

    class Meta:
        model = Company
        fields = [
            'id', 'workspace', 'name', 'domain', 'industry',
            'employee_count', 'annual_revenue', 'last_activity_at',
            'created_at', 'updated_at', 'score',
        ]
        read_only_fields = ['workspace', 'created_at', 'updated_at']

    def get_score(self, obj):
        return _serialize_score(self.context.get('scores_map'), obj.id)
    
    def validate(self, attrs):
        name = attrs.get('name', getattr(self.instance, 'name', None) if self.instance else None)
        if not name:
            raise serializers.ValidationError({"name": "This field is required."})
        return attrs


class ContactSerializer(serializers.ModelSerializer):
    first_name = serializers.CharField(max_length=100, required=False, allow_blank=True)
    last_name = serializers.CharField(max_length=100, required=False, allow_blank=True)
    email = serializers.EmailField(required=False, allow_blank=True)
    full_name = serializers.CharField(read_only=True)
    company_name = serializers.CharField(source='company.name', read_only=True, default=None)
    score = serializers.SerializerMethodField()

    class Meta:
        model = Contact
        fields = [
            'id', 'workspace', 'company', 'company_name', 'first_name', 'last_name',
            'full_name', 'email', 'title',
            'last_email_opened_at', 'last_replied_at',
            'email_count_30d', 'open_count_30d', 'reply_count_30d',
            'bounce_count', 'unsubscribed',
            'created_at', 'updated_at', 'score',
        ]
        read_only_fields = ['workspace', 'created_at', 'updated_at']

    def get_score(self, obj):
        return _serialize_score(self.context.get('scores_map'), obj.id)

    def validate(self, attrs):
        # Allow partial updates
        is_create = not self.instance
        first_name = attrs.get('first_name', getattr(self.instance, 'first_name', '')) if attrs.get('first_name') is not None else getattr(self.instance, 'first_name', '')
        last_name = attrs.get('last_name', getattr(self.instance, 'last_name', '')) if attrs.get('last_name') is not None else getattr(self.instance, 'last_name', '')
        email = attrs.get('email', getattr(self.instance, 'email', '')) if attrs.get('email') is not None else getattr(self.instance, 'email', '')

        if not (first_name and last_name) and not email:
            raise serializers.ValidationError("Either first_name and last_name OR email must be provided.")
            
        return attrs


class OpportunitySerializer(serializers.ModelSerializer):
    company_name = serializers.CharField(source='company.name', read_only=True, default=None)
    contact_name = serializers.SerializerMethodField()
    score = serializers.SerializerMethodField()
    stage = serializers.CharField(required=False)
    value = serializers.DecimalField(max_digits=15, decimal_places=2, required=False)

    class Meta:
        model = Opportunity
        fields = [
            'id', 'workspace', 'company', 'company_name', 'contact', 'contact_name',
            'title', 'value', 'stage', 'close_date',
            'created_at', 'updated_at', 'score',
        ]
        read_only_fields = ['workspace', 'created_at', 'updated_at']

    def get_contact_name(self, obj):
        if obj.contact:
            return f"{obj.contact.first_name} {obj.contact.last_name}"
        return None

    def get_score(self, obj):
        return _serialize_score(self.context.get('scores_map'), obj.id)
        
    def validate(self, attrs):
        is_create = not self.instance
        if is_create:
            if 'title' not in attrs:
                raise serializers.ValidationError({"title": "This field is required."})
            if 'stage' not in attrs:
                raise serializers.ValidationError({"stage": "This field is required."})

        # Cross-workspace validation
        request = self.context.get('request')
        workspace_id = request.headers.get('X-Workspace-Id') if request else None
        
        if not workspace_id and self.instance:
            workspace_id = self.instance.workspace_id
            
        if workspace_id:
            company = attrs.get('company')
            if company and str(company.workspace_id) != str(workspace_id):
                raise serializers.ValidationError({"company": "Company does not belong to this workspace."})
                
            contact = attrs.get('contact')
            if contact and str(contact.workspace_id) != str(workspace_id):
                raise serializers.ValidationError({"contact": "Contact does not belong to this workspace."})
                
        return attrs


class ImportBatchSerializer(serializers.ModelSerializer):
    created_by_name = serializers.CharField(source='created_by.username', read_only=True)

    class Meta:
        model = ImportBatch
        fields = [
            'id', 'workspace', 'entity_type', 'file_name', 'created_by', 
            'created_by_name', 'created_at', 'status', 'summary', 'failures'
        ]
        read_only_fields = fields

