from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy import create_engine, text
from datetime import datetime
import json, os
from ai_engine import structure_pulse_input, generate_email_draft, generate_report, generate_booking

DATABASE_URL = os.getenv('DATABASE_URL','sqlite:///./pulse.db')
engine = create_engine(DATABASE_URL, connect_args={'check_same_thread': False} if DATABASE_URL.startswith('sqlite') else {})
app = FastAPI(title='Pulse Phase 1 API')
app.add_middleware(CORSMiddleware, allow_origins=['*'], allow_credentials=True, allow_methods=['*'], allow_headers=['*'])

class PulseIn(BaseModel):
    startup_id: int = 1
    session_mode: str = 'voice_text_demo'
    raw_text: str
    answers: list = []
    privacy_mode: str = 'structured_only'
class ActionIn(BaseModel):
    title: str | None = None
    startup_id: int = 1
    context: dict = {}

def now(): return datetime.utcnow().isoformat()
def init_db():
    with engine.begin() as con:
        con.execute(text('CREATE TABLE IF NOT EXISTS startups (id INTEGER PRIMARY KEY, name TEXT, founder_name TEXT, founder_email TEXT, sector TEXT, subsector TEXT, stage TEXT, program_track TEXT, status TEXT, qnv2030_alignment_area TEXT, priority_sector TEXT, created_at TEXT)'))
        con.execute(text('CREATE TABLE IF NOT EXISTS pulse_sessions (id INTEGER PRIMARY KEY AUTOINCREMENT, startup_id INTEGER, raw_text TEXT, session_mode TEXT, mood TEXT, energy_score INTEGER, stress_score INTEGER, confidence_score INTEGER, burnout_risk_level TEXT, summary TEXT, private_notes_redacted TEXT, created_at TEXT)'))
        con.execute(text('CREATE TABLE IF NOT EXISTS kpi_snapshots (id INTEGER PRIMARY KEY AUTOINCREMENT, startup_id INTEGER, session_id INTEGER, financial_json TEXT, sales_json TEXT, product_json TEXT, team_json TEXT, impact_json TEXT, engagement_json TEXT, derived_scores_json TEXT, created_at TEXT)'))
        con.execute(text('CREATE TABLE IF NOT EXISTS insights (id INTEGER PRIMARY KEY AUTOINCREMENT, startup_id INTEGER, session_id INTEGER, audience TEXT, type TEXT, title TEXT, summary TEXT, severity TEXT, confidence INTEGER, recommended_action TEXT, created_at TEXT)'))
        con.execute(text('CREATE TABLE IF NOT EXISTS actions (id INTEGER PRIMARY KEY AUTOINCREMENT, startup_id INTEGER, session_id INTEGER, action_type TEXT, department TEXT, title TEXT, payload_json TEXT, status TEXT, created_at TEXT)'))
        count = con.execute(text('SELECT COUNT(*) FROM startups')).scalar()
        if count == 0:
            startups=[(1,'AquaSense AI','Sara Ahmed','sara@aquasense.ai','Water / Climate','Water intelligence','Pilot Validation','QSTP Incubation','High momentum','Sustainability / water access','ClimateTech',now()),(2,'MedRoute','Omar Nasser','omar@medroute.ai','HealthTech','Care logistics','MVP','QSTP Incubation','Needs support','Health access','HealthTech',now()),(3,'FinPilot','Lina Saleh','lina@finpilot.ai','FinTech','SME finance','Early Revenue','QSTP Incubation','Growing','Economic empowerment','FinTech',now())]
            for s in startups: con.execute(text('INSERT INTO startups VALUES (:id,:name,:founder_name,:founder_email,:sector,:subsector,:stage,:program_track,:status,:qnv,:priority,:created)'), dict(id=s[0],name=s[1],founder_name=s[2],founder_email=s[3],sector=s[4],subsector=s[5],stage=s[6],program_track=s[7],status=s[8],qnv=s[9],priority=s[10],created=s[11]))
init_db()

@app.get('/health')
def health(): return {'ok': True, 'service': 'pulse-phase1-api'}

@app.post('/pulse/session')
def pulse_session(payload: PulseIn):
    structured = structure_pulse_input(payload.raw_text, {'startup_id': payload.startup_id})
    mental = structured['mental']; scores=structured['derived_scores']
    raw_to_store = None if payload.privacy_mode == 'structured_only' else payload.raw_text
    with engine.begin() as con:
        res = con.execute(text('INSERT INTO pulse_sessions (startup_id,raw_text,session_mode,mood,energy_score,stress_score,confidence_score,burnout_risk_level,summary,private_notes_redacted,created_at) VALUES (:sid,:raw,:mode,:mood,:energy,:stress,:confidence,:risk,:summary,:redacted,:created)'), dict(sid=payload.startup_id, raw=raw_to_store, mode=payload.session_mode, mood=mental['mood'], energy=mental['energy_score'], stress=mental['stress_score'], confidence=mental['confidence_score'], risk=mental['burnout_risk_level'], summary=mental['wellbeing_summary_qstp'], redacted='structured_only' if raw_to_store is None else None, created=now()))
        session_id = res.lastrowid
        con.execute(text('INSERT INTO kpi_snapshots (startup_id,session_id,financial_json,sales_json,product_json,team_json,impact_json,engagement_json,derived_scores_json,created_at) VALUES (:sid,:session,:financial,:sales,:product,:team,:impact,:engagement,:scores,:created)'), dict(sid=payload.startup_id, session=session_id, financial=json.dumps(structured['business_kpis']), sales=json.dumps({}), product=json.dumps({}), team=json.dumps({}), impact=json.dumps(structured['impact_kpis']), engagement=json.dumps({'checkin_completed': True}), scores=json.dumps(scores), created=now()))
        for insight in structured['insights']:
            con.execute(text('INSERT INTO insights (startup_id,session_id,audience,type,title,summary,severity,confidence,recommended_action,created_at) VALUES (:sid,:session,:audience,:type,:title,:summary,:severity,:confidence,:action,:created)'), dict(sid=payload.startup_id, session=session_id, audience='qstp', type=insight['type'], title=insight['title'], summary=insight['summary'], severity=insight['severity'], confidence=88, action='', created=now()))
        for a in structured['qstp_actions']:
            con.execute(text('INSERT INTO actions (startup_id,session_id,action_type,department,title,payload_json,status,created_at) VALUES (:sid,:session,:atype,:department,:title,:payload,:status,:created)'), dict(sid=payload.startup_id, session=session_id, atype=a['action_type'], department=a.get('department',''), title=a['title'], payload=json.dumps(a), status='open', created=now()))
    return {'session_id': session_id, 'startup_id': payload.startup_id, **structured}

@app.get('/founder/{startup_id}/dashboard')
def founder_dashboard(startup_id:int):
    return {'startup': {'id':startup_id,'name':'AquaSense AI','founder':'Sara Ahmed','sector':'Water / Climate','stage':'Pilot Validation'}, 'pulse': structure_pulse_input('demo')}

@app.get('/qstp/dashboard')
def qstp_dashboard():
    with engine.begin() as con:
        rows = con.execute(text('SELECT * FROM startups')).mappings().all()
    startups=[dict(r) | {'health':84 if r['id']==1 else 68,'momentum':91 if r['id']==1 else 62,'risk':42 if r['id']==1 else 55,'impact':86 if r['id']==1 else 70,'need':'BD introductions' if r['id']==1 else 'Support routing'} for r in rows]
    return {'portfolio': {'total_startups':300,'checked_in':214,'completion_rate':71,'high_momentum':38,'support_needed':42,'high_risk':16,'funding_raised':'$18.4M','jobs_created':612,'qnv_alignment':84,'impact_score':79}, 'startups': startups, 'insights': structure_pulse_input('demo')['insights'], 'actions': structure_pulse_input('demo')['qstp_actions']}

@app.get('/qstp/startups/{startup_id}')
def startup_detail(startup_id:int):
    return {'startup': {'id':startup_id,'name':'AquaSense AI','founder':'Sara Ahmed','sector':'Water / Climate','stage':'Pilot Validation','health':84,'momentum':91,'risk':42,'impact':86}, 'pulse': structure_pulse_input('demo')}

@app.post('/actions/email-draft')
def email_draft(payload: ActionIn): return generate_email_draft(payload.model_dump())
@app.post('/actions/report')
def report(payload: ActionIn): return generate_report(payload.model_dump())
@app.post('/actions/booking')
def booking(payload: ActionIn): return generate_booking(payload.model_dump())
@app.post('/actions/resource')
def resource(payload: ActionIn): return {'ok': True, 'message': 'Resource prepared and marked as sent in demo mode.', 'title': payload.title}
@app.post('/demo/reset')
def reset(): init_db(); return {'ok': True}
