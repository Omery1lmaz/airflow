"""
Centralized scoring engine for CRM entities.

Tier mapping (HOT/WARM/COLD) is shared across Contact, Company, and Opportunity.
Reasons include both positive and negative contributors.
Batch functions avoid N+1 by operating on pre-fetched querysets.

API Contract (v1):
  ScoredEntity → { entity_type, entity_id, display_name, score, tier, reasons[] }
  ScoreReason  → { key, direction, impact, summary }
"""
from dataclasses import dataclass, field
from datetime import timedelta
from django.utils import timezone


# ── Configurable thresholds (centralized, reused by all entities) ────
TIER_THRESHOLDS = {'HOT': 70, 'WARM': 40}   # anything below WARM → COLD
MAX_REASONS = 5


@dataclass
class ScoreReason:
    key: str             # machine-stable identifier, e.g. 'high_reply_rate'
    direction: str       # 'positive' | 'negative'
    impact: int          # signed: +25 or -30
    summary: str         # concise human-readable description


@dataclass
class ScoredEntity:
    entity_type: str     # 'contact' | 'company' | 'opportunity'
    entity_id: int
    display_name: str    # human-readable label for the entity
    score: int           # 0–100 clamped
    tier: str            # HOT | WARM | COLD
    reasons: list = field(default_factory=list)


def score_to_tier(score: int) -> str:
    """Map a 0–100 score to HOT/WARM/COLD using centralized thresholds."""
    if score >= TIER_THRESHOLDS['HOT']:
        return 'HOT'
    if score >= TIER_THRESHOLDS['WARM']:
        return 'WARM'
    return 'COLD'


def _clamp(val: int) -> int:
    return max(0, min(100, val))


def _trim_reasons(reasons: list) -> list:
    """Return top MAX_REASONS sorted deterministically: abs(impact) desc, then key asc."""
    reasons.sort(key=lambda r: (-abs(r.impact), r.key))
    return reasons[:MAX_REASONS]


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
#  CONTACT scoring
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
def _contact_display_name(contact) -> str:
    first = getattr(contact, 'first_name', '')
    last = getattr(contact, 'last_name', '')
    return f"{first} {last}".strip() or str(getattr(contact, 'email', f'Contact #{contact.id}'))


def score_contact(contact) -> ScoredEntity:
    base = 50
    reasons: list[ScoreReason] = []
    now = timezone.now()

    # Positive: reply rate
    if contact.email_count_30d > 0:
        reply_rate = contact.reply_count_30d / contact.email_count_30d
        if reply_rate >= 0.20:
            reasons.append(ScoreReason('high_reply_rate', 'positive', +25, 'Reply rate ≥ 20%'))
            base += 25
        elif reply_rate >= 0.10:
            reasons.append(ScoreReason('moderate_reply_rate', 'positive', +10, 'Reply rate ≥ 10%'))
            base += 10

    # Positive: recent open
    if contact.last_email_opened_at and (now - contact.last_email_opened_at) < timedelta(days=7):
        reasons.append(ScoreReason('recent_open', 'positive', +15, 'Opened email in last 7 days'))
        base += 15

    # Positive: recent reply
    if contact.last_replied_at and (now - contact.last_replied_at) < timedelta(days=14):
        reasons.append(ScoreReason('recent_reply', 'positive', +15, 'Replied in last 14 days'))
        base += 15

    # Negative: no replies despite sends
    if contact.email_count_30d >= 3 and contact.reply_count_30d == 0:
        reasons.append(ScoreReason('no_replies', 'negative', -20, 'No replies despite 3+ sends'))
        base -= 20

    # Negative: bounced
    if contact.bounce_count > 0:
        penalty = min(30, contact.bounce_count * 15)
        reasons.append(ScoreReason('bounced', 'negative', -penalty, f'{contact.bounce_count} bounced email(s)'))
        base -= penalty

    # Negative: unsubscribed
    if contact.unsubscribed:
        reasons.append(ScoreReason('unsubscribed', 'negative', -40, 'Contact unsubscribed'))
        base -= 40

    # Negative: no engagement data
    if contact.email_count_30d == 0 and not contact.last_email_opened_at and not contact.last_replied_at:
        reasons.append(ScoreReason('no_engagement', 'negative', -10, 'No engagement data'))
        base -= 10

    score = _clamp(base)
    return ScoredEntity(
        entity_type='contact',
        entity_id=contact.id,
        display_name=_contact_display_name(contact),
        score=score,
        tier=score_to_tier(score),
        reasons=_trim_reasons(reasons),
    )


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
#  COMPANY scoring
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
def score_company(company, contact_count: int = 0, opp_count: int = 0) -> ScoredEntity:
    base = 50
    reasons: list[ScoreReason] = []
    now = timezone.now()

    # Positive: has active contacts
    if contact_count >= 3:
        reasons.append(ScoreReason('many_contacts', 'positive', +15, f'{contact_count} contacts'))
        base += 15
    elif contact_count >= 1:
        reasons.append(ScoreReason('has_contacts', 'positive', +5, f'{contact_count} contact(s)'))
        base += 5

    # Positive: has opportunities
    if opp_count >= 2:
        reasons.append(ScoreReason('many_opps', 'positive', +20, f'{opp_count} open opportunities'))
        base += 20
    elif opp_count == 1:
        reasons.append(ScoreReason('has_opp', 'positive', +10, '1 open opportunity'))
        base += 10

    # Positive: recent activity
    if company.last_activity_at and (now - company.last_activity_at) < timedelta(days=7):
        reasons.append(ScoreReason('recent_activity', 'positive', +10, 'Activity in last 7 days'))
        base += 10

    # Positive: high revenue
    if company.annual_revenue and company.annual_revenue >= 1_000_000:
        reasons.append(ScoreReason('high_revenue', 'positive', +10, 'Revenue ≥ $1M'))
        base += 10

    # Negative: no contacts
    if contact_count == 0:
        reasons.append(ScoreReason('no_contacts', 'negative', -15, 'No contacts in system'))
        base -= 15

    # Negative: no recent activity
    if not company.last_activity_at or (now - company.last_activity_at) > timedelta(days=60):
        reasons.append(ScoreReason('stale', 'negative', -20, 'No activity in 60+ days'))
        base -= 20

    # Negative: no opportunities
    if opp_count == 0:
        reasons.append(ScoreReason('no_opps', 'negative', -10, 'No open opportunities'))
        base -= 10

    score = _clamp(base)
    return ScoredEntity(
        entity_type='company',
        entity_id=company.id,
        display_name=str(getattr(company, 'name', f'Company #{company.id}')),
        score=score,
        tier=score_to_tier(score),
        reasons=_trim_reasons(reasons),
    )


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
#  OPPORTUNITY scoring
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
def score_opportunity(opp) -> ScoredEntity:
    base = 50
    reasons: list[ScoreReason] = []
    today = timezone.now().date()

    # Stage progression
    stage_map = {
        'prospecting':  ('stage_prospecting',  0),
        'qualification': ('stage_qualification', +10),
        'proposal':      ('stage_proposal',     +20),
        'negotiation':   ('stage_negotiation',  +25),
        'closed_won':    ('stage_closed_won',   +35),
        'closed_lost':   ('stage_closed_lost',  -30),
    }
    key, stage_impact = stage_map.get(opp.stage, ('stage_unknown', 0))
    display = opp.get_stage_display() if hasattr(opp, 'get_stage_display') else opp.stage
    if stage_impact > 0:
        reasons.append(ScoreReason(key, 'positive', stage_impact, f'Stage: {display}'))
    elif stage_impact < 0:
        reasons.append(ScoreReason(key, 'negative', stage_impact, f'Stage: {display}'))
    base += stage_impact

    # Positive: high deal value
    if opp.value >= 50000:
        reasons.append(ScoreReason('high_value', 'positive', +15, 'Value ≥ $50K'))
        base += 15
    elif opp.value >= 10000:
        reasons.append(ScoreReason('mid_value', 'positive', +5, 'Value ≥ $10K'))
        base += 5

    # Positive: close date approaching
    if opp.close_date and opp.stage not in ('closed_won', 'closed_lost'):
        days_until = (opp.close_date - today).days
        if 0 < days_until <= 14:
            reasons.append(ScoreReason('closing_soon', 'positive', +10, 'Closing within 14 days'))
            base += 10

    # Negative: overdue
    if opp.close_date and opp.stage not in ('closed_won', 'closed_lost'):
        days_until = (opp.close_date - today).days
        if days_until < 0:
            reasons.append(ScoreReason('overdue', 'negative', -15, f'Overdue by {abs(days_until)}d'))
            base -= 15

    # Negative: zero value
    if opp.value == 0:
        reasons.append(ScoreReason('zero_value', 'negative', -10, 'Deal value is $0'))
        base -= 10

    # Negative: no close date
    if not opp.close_date and opp.stage not in ('closed_won', 'closed_lost'):
        reasons.append(ScoreReason('no_close_date', 'negative', -5, 'No close date set'))
        base -= 5

    score = _clamp(base)
    return ScoredEntity(
        entity_type='opportunity',
        entity_id=opp.id,
        display_name=str(getattr(opp, 'title', f'Opportunity #{opp.id}')),
        score=score,
        tier=score_to_tier(score),
        reasons=_trim_reasons(reasons),
    )


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
#  BATCH functions (avoid N+1)
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
def score_contacts_batch(contacts) -> dict:
    """Score a pre-evaluated list or queryset. Returns {contact_id: ScoredEntity}."""
    return {c.id: score_contact(c) for c in contacts}


def score_companies_batch(companies_qs) -> dict:
    """Returns {company_id: ScoredEntity}. Pre-aggregates contact/opp counts in one query."""
    from django.db.models import Count
    companies = companies_qs.annotate(
        _contact_count=Count('contacts', distinct=True),
        _opp_count=Count('opportunities', distinct=True),
    )
    return {
        c.id: score_company(c, contact_count=c._contact_count, opp_count=c._opp_count)
        for c in companies
    }


def score_opportunities_batch(opps) -> dict:
    """Score a pre-evaluated list or queryset. Returns {opp_id: ScoredEntity}."""
    return {o.id: score_opportunity(o) for o in opps}
