# Phase 1 lightweight agent layer: functions are intentionally compact.
from ai_engine import structure_pulse_input, generate_email_draft, generate_report, generate_booking, retrieve_resources

class KPIAgent:
    run = staticmethod(lambda text, ctx=None: structure_pulse_input(text, ctx).get('business_kpis', {}))
class ImpactAgent:
    run = staticmethod(lambda text, ctx=None: structure_pulse_input(text, ctx).get('impact_kpis', {}))
class WellbeingAgent:
    run = staticmethod(lambda text, ctx=None: structure_pulse_input(text, ctx).get('mental', {}))
class QSTPDecisionAgent:
    run = staticmethod(lambda text, ctx=None: {'scores': structure_pulse_input(text, ctx).get('derived_scores', {}), 'actions': structure_pulse_input(text, ctx).get('qstp_actions', [])})
class ResourceRoutingAgent:
    run = staticmethod(retrieve_resources)
class EmailAgent:
    run = staticmethod(generate_email_draft)
class ReportAgent:
    run = staticmethod(generate_report)
class BookingAgent:
    run = staticmethod(generate_booking)
