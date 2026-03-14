from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.pagination import LimitOffsetPagination
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser
from django.db.models import Q
from django.http import StreamingHttpResponse
import csv
from orchestrator.permissions import IsWorkspaceMember
from orchestrator.metrics import metrics
from django.db import transaction
from orchestrator.models import WorkspaceMembership
from .models import Company, Contact, Opportunity, ImportBatch
from .serializers import CompanySerializer, ContactSerializer, OpportunitySerializer, ImportBatchSerializer
from .services.scoring import (
    score_contacts_batch, score_companies_batch, score_opportunities_batch,
    score_contact, score_company, score_opportunity,
)


class CrmPagination(LimitOffsetPagination):
    default_limit = 20
    max_limit = 100


def _clean_numeric(val, type_func=float):
    """
    Cleans a string of currency symbols, commas, and whitespace before conversion.
    Returns None if the input is empty or cleaning fails.
    """
    if val is None:
        return None
    
    s_val = str(val).strip()
    if not s_val:
        return None
    
    # Remove currency symbols, commas, and spaces
    clean = s_val.replace('$', '').replace(',', '').replace(' ', '')
    try:
        return type_func(clean)
    except (ValueError, TypeError):
        return None


def _apply_score_filters(items, scores_map, params):
    """
    Post-scoring filter + sort.
    Filters by tier, min_score, max_score.
    Orders by score (default desc) or specified ordering.
    Returns filtered + sorted list of items.
    """
    tier = params.get('tier', '').upper()
    min_score = params.get('min_score')
    max_score = params.get('max_score')
    ordering = params.get('ordering', '-score')

    # Pair items with their scores
    paired = []
    for item in items:
        scored = scores_map.get(item.id)
        if not scored:
            continue
        # Tier filter
        if tier and scored.tier != tier:
            continue
        # Score range filters
        if min_score is not None:
            try:
                if scored.score < int(min_score):
                    continue
            except (ValueError, TypeError):
                pass
        if max_score is not None:
            try:
                if scored.score > int(max_score):
                    continue
            except (ValueError, TypeError):
                pass
        paired.append((item, scored.score))

    # Sort
    reverse = True
    sort_key = 'score'
    if ordering.startswith('-'):
        reverse = True
        sort_key = ordering[1:]
    elif ordering:
        reverse = False
        sort_key = ordering

    if sort_key == 'score':
        paired.sort(key=lambda p: p[1], reverse=reverse)
    elif sort_key == 'display_name':
        paired.sort(key=lambda p: scores_map[p[0].id].display_name.lower(), reverse=reverse)

    return [p[0] for p in paired]


class ScoredListMixin:
    """Mixin that provides scored list with filtering, sorting, and pagination."""
    pagination_class = CrmPagination

    def _get_score_params(self):
        return {
            'tier': self.request.query_params.get('tier', ''),
            'min_score': self.request.query_params.get('min_score'),
            'max_score': self.request.query_params.get('max_score'),
            'ordering': self.request.query_params.get('ordering', '-score'),
        }

    def _apply_text_search(self, qs):
        """Override per entity to apply DB-side text search."""
        return qs

    def _score_batch(self, items):
        """Override per entity to score a batch."""
        raise NotImplementedError

    def list(self, request, *args, **kwargs):
        qs = self._apply_text_search(self.get_queryset())
        items = list(qs)
        scores_map = self._score_batch(items)

        # Post-scoring filter + sort
        filtered = _apply_score_filters(items, scores_map, self._get_score_params())

        # Manual pagination on in-memory list
        paginator = self.pagination_class()
        offset = int(request.query_params.get(paginator.offset_query_param, 0))
        limit = int(request.query_params.get(paginator.limit_query_param, paginator.default_limit))
        limit = min(limit, paginator.max_limit)

        total = len(filtered)
        page = filtered[offset:offset + limit]

        serializer = self.get_serializer(page, many=True, context={
            'request': request,
            'scores_map': scores_map,
        })

        return Response({
            'count': total,
            'next': self._build_next_link(request, offset, limit, total),
            'previous': self._build_prev_link(request, offset, limit),
            'results': serializer.data,
        })

    def _build_next_link(self, request, offset, limit, total):
        next_offset = offset + limit
        if next_offset >= total:
            return None
        return request.build_absolute_uri(
            f"?{self._rebuild_params(request, offset=next_offset, limit=limit)}"
        )

    def _build_prev_link(self, request, offset, limit):
        if offset <= 0:
            return None
        prev_offset = max(0, offset - limit)
        return request.build_absolute_uri(
            f"?{self._rebuild_params(request, offset=prev_offset, limit=limit)}"
        )

    def _rebuild_params(self, request, offset, limit):
        from urllib.parse import urlencode
        params = dict(request.query_params)
        # Flatten single-value lists
        flat = {}
        for k, v in params.items():
            if isinstance(v, list) and len(v) == 1:
                flat[k] = v[0]
            else:
                flat[k] = v
        flat['offset'] = offset
        flat['limit'] = limit
        return urlencode(flat, doseq=True)

    @action(detail=False, methods=['get'])
    def export_csv(self, request, *args, **kwargs):
        qs = self._apply_text_search(self.get_queryset())
        items = list(qs)
        scores_map = self._score_batch(items)

        # Apply same scoring filters as list view
        filtered = _apply_score_filters(items, scores_map, self._get_score_params())
        
        MAX_ROWS = 5000
        if len(filtered) > MAX_ROWS:
            metrics.increment('export_csv_limit_exceeded_total')
            return Response(
                {
                    "code": "EXPORT_LIMIT_EXCEEDED",
                    "message": f"Export limit exceeded ({MAX_ROWS} rows). Please refine your filters.",
                    "max_rows": MAX_ROWS
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        class Echo:
            def write(self, value):
                return value

        def row_generator():
            writer = csv.writer(Echo())
            yield writer.writerow(['ID', 'Type', 'Name', 'Score', 'Tier', 'Top Reasons'])

            for item in filtered:
                scored = scores_map.get(item.id)
                if not scored:
                    continue
                    
                # Flatten reasons
                reasons_parts = []
                for r in getattr(scored, 'reasons', []):
                    val = r.impact
                    sign = '+' if val > 0 else ''
                    reasons_parts.append(f"{r.key}: {sign}{val}")
                
                reasons_str = "; ".join(reasons_parts)

                # Extract type and display mapping safely
                entity_type = item.__class__.__name__
                yield writer.writerow([
                    item.id,
                    entity_type,
                    scored.display_name,
                    scored.score,
                    scored.tier,
                    reasons_str
                ])

        response = StreamingHttpResponse(row_generator(), content_type='text/csv')
        response['Content-Disposition'] = 'attachment; filename="export.csv"'
        
        metrics.increment('export_csv_total')
        return response


class ContactViewSet(ScoredListMixin, viewsets.ModelViewSet):
    serializer_class = ContactSerializer
    permission_classes = [IsWorkspaceMember]
    parser_classes = viewsets.ModelViewSet.parser_classes + [MultiPartParser, FormParser]

    def get_queryset(self):
        workspace_id = self.request.headers.get('X-Workspace-Id')
        return Contact.objects.filter(
            workspace_id=workspace_id,
            workspace__workspacemembership__user=self.request.user
        ).select_related('company').distinct()

    def _apply_text_search(self, qs):
        q = self.request.query_params.get('q', '').strip()
        if q:
            qs = qs.filter(
                Q(first_name__icontains=q) |
                Q(last_name__icontains=q) |
                Q(email__icontains=q) |
                Q(company__name__icontains=q)
            )
        return qs

    def _score_batch(self, items):
        return score_contacts_batch(items)

    def get_serializer(self, *args, **kwargs):
        if self.action == 'retrieve' and args:
            obj = args[0]
            kwargs.setdefault('context', {'request': self.request})
            kwargs['context']['scores_map'] = {obj.id: score_contact(obj)}
        return super().get_serializer(*args, **kwargs)

    def perform_create(self, serializer):
        workspace_id = self.request.headers.get('X-Workspace-Id')
        # We rely on IsWorkspaceMember to have validated this workspace_id for the user
        serializer.save(workspace_id=workspace_id)

    @action(detail=False, methods=['post'])
    def import_csv(self, request):
        file = request.FILES.get('file')
        if not file:
            return Response({"error": "No file provided"}, status=status.HTTP_400_BAD_REQUEST)
        
        workspace_id = request.headers.get('X-Workspace-Id')
        
        decoded_file = file.read().decode('utf-8-sig') # Handle BOM
        reader = csv.DictReader(decoded_file.splitlines())
        
        # Normalize header map
        headers = {k: k.strip() for k in reader.fieldnames if k} if reader.fieldnames else {}
        
        def get_val(r, key):
            # Find the actual key in the row that maps to the normalized key
            actual_key = next((k for k, v in headers.items() if v == key), key)
            val = r.get(actual_key)
            return str(val).strip() if val is not None else ''
        
        created_ids, updated_ids, failed = [], [], 0
        failures = []
        MAX_ROWS = 5000
        
        with transaction.atomic():
            batch = ImportBatch.objects.create(
                workspace_id=workspace_id,
                entity_type='contact',
                file_name=getattr(file, 'name', 'unknown.csv'),
                created_by=request.user,
                status='completed'
            )
            
            for i, row in enumerate(reader):
                if i >= MAX_ROWS:
                    break
                
                try:
                    email = get_val(row, 'email')
                    first_name = get_val(row, 'first_name')
                    last_name = get_val(row, 'last_name')
                    title = get_val(row, 'title')
                    company_name = get_val(row, 'company_name')
                    
                    if not email and not (first_name and last_name):
                        raise ValueError("Missing required fields: email OR (first_name and last_name)")
                    
                    company = None
                    if company_name:
                        company, _ = Company.objects.get_or_create(
                            workspace_id=workspace_id, 
                            name__iexact=company_name,
                            defaults={'name': company_name}
                        )
                    
                    if email:
                        contact, is_created = Contact.objects.update_or_create(
                            workspace_id=workspace_id,
                            email=email,
                            defaults={
                                'first_name': first_name,
                                'last_name': last_name,
                                'title': title,
                                'company': company,
                            }
                        )
                    else:
                        contact, is_created = Contact.objects.get_or_create(
                            workspace_id=workspace_id,
                            first_name=first_name,
                            last_name=last_name,
                            defaults={'title': title, 'company': company}
                        )

                    if is_created:
                        created_ids.append(contact.id)
                    else:
                        updated_ids.append(contact.id)
                        
                except Exception as e:
                    failed += 1
                    if len(failures) < 50:
                        failures.append({"row": i + 1, "error": str(e)})
            
            batch.summary = {
                "created": len(created_ids),
                "updated": len(updated_ids),
                "failed": failed
            }
            batch.failures = failures
            batch.created_ids = created_ids
            batch.updated_ids = updated_ids
            batch.save()
        
        return Response({
            "created": len(created_ids),
            "updated": len(updated_ids),
            "failed": failed,
            "failures": failures,
            "batch_id": batch.id
        })


class CompanyViewSet(ScoredListMixin, viewsets.ModelViewSet):
    serializer_class = CompanySerializer
    permission_classes = [IsWorkspaceMember]
    parser_classes = viewsets.ModelViewSet.parser_classes + [MultiPartParser, FormParser]

    def get_queryset(self):
        workspace_id = self.request.headers.get('X-Workspace-Id')
        return Company.objects.filter(
            workspace_id=workspace_id,
            workspace__workspacemembership__user=self.request.user
        ).distinct()

    def _apply_text_search(self, qs):
        q = self.request.query_params.get('q', '').strip()
        if q:
            qs = qs.filter(
                Q(name__icontains=q) |
                Q(domain__icontains=q) |
                Q(industry__icontains=q)
            )
        return qs

    def _score_batch(self, items_qs):
        # We must use annotated queryset for companies
        qs = self._apply_text_search(self.get_queryset())
        return score_companies_batch(qs)

    def get_serializer(self, *args, **kwargs):
        if self.action == 'retrieve' and args:
            obj = args[0]
            kwargs.setdefault('context', {'request': self.request})
            from django.db.models import Count
            annotated = Company.objects.filter(pk=obj.pk).annotate(
                _contact_count=Count('contacts', distinct=True),
                _opp_count=Count('opportunities', distinct=True),
            ).first()
            kwargs['context']['scores_map'] = {
                obj.id: score_company(annotated, contact_count=annotated._contact_count, opp_count=annotated._opp_count)
            }
        return super().get_serializer(*args, **kwargs)

    def perform_create(self, serializer):
        workspace_id = self.request.headers.get('X-Workspace-Id')
        serializer.save(workspace_id=workspace_id)

    @action(detail=False, methods=['post'])
    def import_csv(self, request):
        file = request.FILES.get('file')
        if not file:
            return Response({"error": "No file provided"}, status=status.HTTP_400_BAD_REQUEST)
        
        workspace_id = request.headers.get('X-Workspace-Id')
        
        import io
        decoded_file = file.read().decode('utf-8-sig') # Handle BOM
        io_string = io.StringIO(decoded_file)
        reader = csv.DictReader(io_string)
        
        headers = {k: k.strip() for k in reader.fieldnames if k} if reader.fieldnames else {}
        
        def get_val(r, key):
            actual_key = next((k for k, v in headers.items() if v == key), key)
            val = r.get(actual_key)
            return str(val).strip() if val is not None else ''
        
        created_ids, updated_ids, failed = [], [], 0
        failures = []
        MAX_ROWS = 5000
        
        with transaction.atomic():
            batch = ImportBatch.objects.create(
                workspace_id=workspace_id,
                entity_type='company',
                file_name=getattr(file, 'name', 'unknown.csv'),
                created_by=request.user,
                status='completed'
            )
            
            for i, row in enumerate(reader):
                if i >= MAX_ROWS:
                    break
                
                try:
                    name = get_val(row, 'name')
                    if not name:
                        raise ValueError("Missing required field: name")
                    
                    employees_val = get_val(row, 'employees')
                    revenue_val = get_val(row, 'annual_revenue')
                    
                    company, is_created = Company.objects.update_or_create(
                        workspace_id=workspace_id,
                        name__iexact=name,
                        defaults={
                            'name': name,
                            'domain': get_val(row, 'domain'),
                            'industry': get_val(row, 'industry'),
                            'employee_count': _clean_numeric(employees_val, int),
                            'annual_revenue': _clean_numeric(revenue_val, float),
                        }
                    )
                    
                    if is_created:
                        created_ids.append(company.id)
                    else:
                        updated_ids.append(company.id)
                        
                except Exception as e:
                    failed += 1
                    if len(failures) < 50:
                        failures.append({"row": i + 1, "error": str(e)})
            
            batch.summary = {
                "created": len(created_ids),
                "updated": len(updated_ids),
                "failed": failed
            }
            batch.failures = failures
            batch.created_ids = created_ids
            batch.updated_ids = updated_ids
            batch.save()
                    
        return Response({
            "created": len(created_ids),
            "updated": len(updated_ids),
            "failed": failed,
            "failures": failures,
            "batch_id": batch.id
        })


class OpportunityViewSet(ScoredListMixin, viewsets.ModelViewSet):
    serializer_class = OpportunitySerializer
    permission_classes = [IsWorkspaceMember]
    parser_classes = viewsets.ModelViewSet.parser_classes + [MultiPartParser, FormParser]

    def get_queryset(self):
        workspace_id = self.request.headers.get('X-Workspace-Id')
        return Opportunity.objects.filter(
            workspace_id=workspace_id,
            workspace__workspacemembership__user=self.request.user
        ).select_related('company', 'contact').distinct()

    def _apply_text_search(self, qs):
        q = self.request.query_params.get('q', '').strip()
        if q:
            qs = qs.filter(
                Q(title__icontains=q) |
                Q(company__name__icontains=q) |
                Q(contact__first_name__icontains=q) |
                Q(contact__last_name__icontains=q)
            )
        return qs

    def _score_batch(self, items):
        return score_opportunities_batch(items)

    def get_serializer(self, *args, **kwargs):
        if self.action == 'retrieve' and args:
            obj = args[0]
            kwargs.setdefault('context', {'request': self.request})
            kwargs['context']['scores_map'] = {obj.id: score_opportunity(obj)}
        return super().get_serializer(*args, **kwargs)

    def perform_create(self, serializer):
        workspace_id = self.request.headers.get('X-Workspace-Id')
        serializer.save(workspace_id=workspace_id)

    @action(detail=False, methods=['post'])
    def import_csv(self, request):
        file = request.FILES.get('file')
        if not file:
            return Response({"error": "No file provided"}, status=status.HTTP_400_BAD_REQUEST)
        
        workspace_id = request.headers.get('X-Workspace-Id')
        
        import io
        decoded_file = file.read().decode('utf-8-sig') # Handle BOM
        io_string = io.StringIO(decoded_file)
        reader = csv.DictReader(io_string)
        
        headers = {k: k.strip() for k in reader.fieldnames if k} if reader.fieldnames else {}
        
        def get_val(r, key):
            actual_key = next((k for k, v in headers.items() if v == key), key)
            val = r.get(actual_key)
            return str(val).strip() if val is not None else ''
        
        created_ids, updated_ids, failed = [], [], 0
        failures = []
        MAX_ROWS = 5000
        
        with transaction.atomic():
            batch = ImportBatch.objects.create(
                workspace_id=workspace_id,
                entity_type='opportunity',
                file_name=getattr(file, 'name', 'unknown.csv'),
                created_by=request.user,
                status='completed'
            )
            
            for i, row in enumerate(reader):
                if i >= MAX_ROWS:
                    break
                
                try:
                    title = get_val(row, 'title')
                    stage = get_val(row, 'stage')
                    if not title or not stage:
                        raise ValueError("Missing required fields: title, stage")
                    
                    company_name = get_val(row, 'company_name')
                    contact_email = get_val(row, 'contact_email')
                    
                    company = None
                    if company_name:
                        company, _ = Company.objects.get_or_create(
                            workspace_id=workspace_id, 
                            name__iexact=company_name,
                            defaults={'name': company_name}
                        )
                    
                    contact = None
                    if contact_email:
                        try:
                            contact = Contact.objects.get(
                                workspace_id=workspace_id, 
                                email__iexact=contact_email
                            )
                        except Contact.DoesNotExist:
                            # We don't lazily create contacts here as they require names
                            raise ValueError(f"Contact '{contact_email}' not found. Please import contacts first.")
                    
                    value = get_val(row, 'value')
                    close_date = get_val(row, 'close_date')
                    
                    # Logic for deduplication: title + stage + company
                    opp, is_created = Opportunity.objects.update_or_create(
                        workspace_id=workspace_id,
                        title=title,
                        stage=stage,
                        company=company,
                        defaults={
                            'contact': contact,
                            'value': _clean_numeric(value, float),
                            'close_date': close_date if close_date else None
                        }
                    )
                    
                    if is_created:
                        created_ids.append(opp.id)
                    else:
                        updated_ids.append(opp.id)
                        
                except Exception as e:
                    failed += 1
                    if len(failures) < 50:
                        failures.append({"row": i + 1, "error": str(e)})
            
            batch.summary = {
                "created": len(created_ids),
                "updated": len(updated_ids),
                "failed": failed
            }
            batch.failures = failures
            batch.created_ids = created_ids
            batch.updated_ids = updated_ids
            batch.save()
                    
        return Response({
            "created": len(created_ids),
            "updated": len(updated_ids),
            "failed": failed,
            "failures": failures,
            "batch_id": batch.id
        })


class ImportBatchViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = ImportBatchSerializer
    permission_classes = [IsWorkspaceMember]

    def get_queryset(self):
        workspace_id = self.request.headers.get('X-Workspace-Id')
        return ImportBatch.objects.filter(
            workspace_id=workspace_id,
            workspace__workspacemembership__user=self.request.user
        ).distinct()

    @action(detail=True, methods=['post'])
    def rollback(self, request, pk=None):
        batch = self.get_object()
        
        # Guard: Only operator+ can rollback
        membership = WorkspaceMembership.objects.filter(
            user=request.user, 
            workspace=batch.workspace
        ).first()
        if not membership or membership.role == 'viewer':
            return Response({"error": "Insufficient permissions"}, status=status.HTTP_403_FORBIDDEN)

        if batch.status == 'rolled_back':
            return Response({"error": "Batch already rolled back"}, status=status.HTTP_400_BAD_REQUEST)

        # Map entity_type to model
        model_map = {
            'contact': Contact,
            'company': Company,
            'opportunity': Opportunity,
        }
        Model = model_map.get(batch.entity_type)
        if not Model:
            return Response({"error": "Unknown entity type"}, status=status.HTTP_400_BAD_REQUEST)

        created_ids = batch.created_ids or []
        deleted_count = 0
        skipped_count = 0

        with transaction.atomic():
            # Only delete if they still belong to the batch's workspace 
            # (extra safety check)
            to_delete = Model.objects.filter(
                id__in=created_ids,
                workspace=batch.workspace
            )
            deleted_count = to_delete.count()
            skipped_count = len(created_ids) - deleted_count
            to_delete.delete()

            batch.status = 'rolled_back'
            batch.save()

        return Response({
            "status": "rolled_back",
            "deleted": deleted_count,
            "skipped": skipped_count
        })

