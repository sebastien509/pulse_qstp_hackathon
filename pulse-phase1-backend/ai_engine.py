import json, os, re
from typing import Dict, Any, List
from dotenv import load_dotenv
load_dotenv()
AI_MODE = os.getenv('AI_MODE', 'hybrid')

def redact(text: str) -> str:
    text = re.sub(r'[\w\.-]+@[\w\.-]+', '[EMAIL]', text or '')
    text = re.sub(r'\+?\d[\d\s\-\(\)]{7,}\d', '[PHONE]', text)
    return text

def retrieve_resources(text: str) -> List[Dict[str, Any]]:
    try:
        kb = json.load(open('knowledge_base.json'))
    except Exception:
        kb = []
    t = (text or '').lower()
    found = []
    for r in kb:
        if any(trigger.lower() in t for trigger in r.get('triggers', [])):
            found.append(r)
    return found[:4]

def mock_structure(raw_text: str, startup_context: Dict[str, Any] | None = None) -> Dict[str, Any]:
    resources = retrieve_resources(raw_text)
    return {
        'mental': {'mood':'motivated but stretched','energy_score':72,'stress_score':48,'confidence_score':81,'burnout_risk_level':'medium','wellbeing_summary_founder':'You made meaningful progress this week, but partnership uncertainty may be adding pressure.','wellbeing_summary_qstp':'Founder appears motivated, but workload pressure is rising. Tactical BD support could unlock momentum.'},
        'business_kpis': {'weekly_revenue':5000,'revenue_mrr':5000,'pocs_signed':1,'pocs_converted':0,'headcount_total':4,'hires_this_week':1,'partnerships_signed':0,'strategic_partnerships_pending':1,'runway_months':7},
        'impact_kpis': {'safe_water_liters_provided':20000,'social_impact_score':72,'economic_impact_score':66,'environmental_impact_score':84,'qnv2030_alignment_score':88,'impact_score':86},
        'support_needs': [{'category':'partnerships','department':'Business Development','priority':'high','reason':'Founder needs municipal water stakeholder introductions.'}],
        'derived_scores': {'health_score':84,'momentum_score':91,'risk_score':42,'growth_score':79,'support_urgency_score':78,'engagement_score':94},
        'insights': [
            {'type':'growth','title':'Commercial momentum detected','summary':'The startup closed a paid pilot and is entering a strong validation window.','severity':'positive'},
            {'type':'support','title':'Partnership unlock needed','summary':'Municipal stakeholder introductions are the highest-value next support action.','severity':'urgent'},
            {'type':'impact','title':'Strong QNV2030 alignment','summary':'Water monitoring and underserved community cost reduction map well to national impact goals.','severity':'positive'}
        ],
        'founder_next_steps': [
            {'title':'Prepare one-page partnership brief','why':'This makes the BD intro easier to route and approve.','owner':'Founder','action_type':'document','priority':'High'},
            {'title':'Request QSTP BD intro','why':'Your biggest blocker is institutional stakeholder access.','owner':'QSTP BD Team','action_type':'email','priority':'High'},
            {'title':'Book pilot conversion office hours','why':'Convert the $5k pilot into a repeatable POC structure.','owner':'Mentor Network','action_type':'booking','priority':'Medium'}
        ],
        'qstp_actions': [
            {'title':'Connect founder with BD team','department':'Business Development','action_type':'department_referral','priority':'High'},
            {'title':'Generate internal memo','department':'Incubation Team','action_type':'memo','priority':'Medium'},
            {'title':'Send partnership brief template','department':'Program Ops','action_type':'resource','priority':'High'}
        ],
        'resources': resources
    }

def structure_pulse_input(raw_text: str, startup_context: Dict[str, Any] | None = None) -> Dict[str, Any]:
    # Phase 1: reliable mock/hybrid output. Live OpenAI can be plugged here safely later.
    return mock_structure(redact(raw_text), startup_context)

def generate_email_draft(context: Dict[str, Any]) -> Dict[str, Any]:
    title = context.get('title','QSTP Support')
    return {'send_to':'bd-support@qstp.qa','subject':f'Request for {title} — AquaSense AI','body':f'Hi QSTP Team,\n\nFollowing this week’s Pulse update, AquaSense AI is requesting support with {title}. The company closed a $5k pilot, hired one intern, and needs introductions to municipal water stakeholders.\n\nRecommended next step: schedule a short BD support call and review the partnership brief.\n\nBest,\nPulse','attachments_needed':['One-page partnership brief','Latest KPI snapshot','Impact summary'],'reason':'Generated from founder Pulse session and QSTP support routing.'}

def generate_report(context: Dict[str, Any]) -> Dict[str, Any]:
    return {'title':'AquaSense AI — Weekly KPI & Impact Snapshot','summary':'High momentum week with paid pilot, hiring progress, and strong water/climate impact alignment.','bullets':['Revenue +$5k','POC signed +1','Headcount +1','20,000 liters monitored','High QNV2030 alignment']}

def generate_booking(context: Dict[str, Any]) -> Dict[str, Any]:
    return {'meeting_type':'BD Support Call','department':'Business Development','duration':'25 min','agenda':['Pilot overview','Municipal stakeholder intro map','Partnership brief review'],'recommended_attendees':['Founder','QSTP BD Lead','Incubation Manager']}
