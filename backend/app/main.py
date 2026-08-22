from __future__ import annotations
from datetime import date, datetime, time
from pathlib import Path
from typing import Any, Literal
import calendar, mimetypes, uuid

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, EmailStr, Field

from app.auth import CurrentUser, current_user
from app.config import get_settings
from app.gemini import document_answer, generate
from app.services import classify_expense, extract_dates, extract_text, is_spending_anomaly, retrieve, summary, task_priority_score
from app.supabase_client import admin_client, public_client

s=get_settings()
app=FastAPI(title=s.app_name,version="1.0.0",description="MYSPHYRO API — FastAPI + Supabase + Gemini")
app.add_middleware(CORSMiddleware,allow_origins=list({s.frontend_url.rstrip('/'),'http://localhost:5173','http://127.0.0.1:5173'}),allow_credentials=True,allow_methods=['*'],allow_headers=['*'])

def T(name:str): return admin_client().table(name)
def first(rows): return rows[0] if rows else None

class Login(BaseModel): email: EmailStr; password: str=Field(min_length=6)
class Register(BaseModel): name:str; email:EmailStr; password:str=Field(min_length=6)
class ProfilePatch(BaseModel):
    name:str|None=None; phone:str|None=None; college:str|None=None; course:str|None=None; specialization:str|None=None; semester:str|None=None; goal:str|None=None; bio:str|None=None; photo_url:str|None=None; primary_focus:str|None=None; productive_time:str|None=None; focus_session:str|None=None; ai_assistance:str|None=None
class TaskCreate(BaseModel):
    title:str; category:str='Personal'; deadline:datetime|None=None; duration:int=Field(default=45,ge=5,le=720); importance:int=Field(default=3,ge=1,le=5); priority:Literal['high','medium','low']='medium'
class TaskPatch(BaseModel):
    title:str|None=None; category:str|None=None; deadline:datetime|None=None; duration:int|None=Field(default=None,ge=5,le=720); importance:int|None=Field(default=None,ge=1,le=5); priority:Literal['high','medium','low']|None=None; done:bool|None=None
class PlannerCreate(BaseModel):
    title:str; category:str='Personal'; event_date:date; start_time:time; end_time:time; priority:Literal['high','medium','low']='medium'; create_task:bool=True; create_reminder:bool=False; reminder_advance_minutes:int=30
class ReminderCreate(BaseModel):
    text:str; type:str='General'; remind_at:datetime; advance_minutes:int=0; repeat:str='Never'; source_type:str|None=None; source_key:str|None=None; urgent:bool=False
class ReminderPatch(BaseModel):
    text:str|None=None; remind_at:datetime|None=None; advance_minutes:int|None=None; repeat:str|None=None; urgent:bool|None=None
class ExpenseCreate(BaseModel): title:str; amount:float=Field(gt=0); category:str|None=None; expense_date:date=Field(default_factory=date.today)
class BudgetPatch(BaseModel): monthly_budget:float=Field(ge=0); monthly_saving_goal:float=Field(ge=0)
class SavingGoalCreate(BaseModel): title:str; target:float=Field(gt=0); deadline:date|None=None
class Contribution(BaseModel): amount:float=Field(gt=0); goal_id:str|None=None; note:str|None=None
class Journal(BaseModel): entry_date:date=Field(default_factory=date.today); mood:str|None=None; content:str=Field(min_length=1)
class SettingsPatch(BaseModel): values:dict[str,Any]
class DocQuestion(BaseModel): question:str=Field(min_length=1,max_length=1000)
class AssistantMessage(BaseModel): message:str=Field(min_length=1,max_length=2000)
class Attendance(BaseModel): subject:str; present:int=Field(ge=0); total:int=Field(ge=0); target:float=Field(default=75,ge=0,le=100)

@app.get('/')
def root(): return {'name':'MYSPHYRO API','status':'online'}
@app.get('/health')
def health(): return {'status':'ok'}

# AUTH
@app.post('/api/auth/register')
def register(p:Register):
    try:
        r=public_client().auth.sign_up({'email':p.email,'password':p.password,'options':{'data':{'name':p.name}}})
        if r.user: T('profiles').upsert({'id':str(r.user.id),'email':p.email,'name':p.name}).execute()
        return {'user':{'id':str(r.user.id),'email':r.user.email} if r.user else None,'access_token':r.session.access_token if r.session else None,'refresh_token':r.session.refresh_token if r.session else None}
    except Exception as e: raise HTTPException(400,str(e)) from e
@app.post('/api/auth/login')
def login(p:Login):
    try:
        r=public_client().auth.sign_in_with_password({'email':p.email,'password':p.password})
        return {'user':{'id':str(r.user.id),'email':r.user.email},'access_token':r.session.access_token,'refresh_token':r.session.refresh_token}
    except Exception as e: raise HTTPException(401,'Invalid email or password') from e
@app.get('/api/auth/me')
def me(u:CurrentUser=Depends(current_user)): return {'id':u.id,'email':u.email}

# PROFILE
@app.get('/api/profile')
def get_profile(u:CurrentUser=Depends(current_user)):
    row=first(T('profiles').select('*').eq('id',u.id).execute().data)
    if not row:
        T('profiles').insert({'id':u.id,'email':u.email,'name':u.email or 'User'}).execute(); row=first(T('profiles').select('*').eq('id',u.id).execute().data)
    return row
@app.patch('/api/profile')
def patch_profile(p:ProfilePatch,u:CurrentUser=Depends(current_user)):
    values=p.model_dump(exclude_none=True)
    if values: T('profiles').update(values).eq('id',u.id).execute()
    return get_profile(u)

# TASKS + HISTORY
@app.get('/api/tasks')
def tasks(u:CurrentUser=Depends(current_user)): return T('tasks').select('*').eq('user_id',u.id).order('created_at',desc=True).execute().data
@app.post('/api/tasks')
def add_task(p:TaskCreate,u:CurrentUser=Depends(current_user)):
    row={'user_id':u.id,**p.model_dump(mode='json'),'done':False,'priority_score':task_priority_score(p.priority,p.importance,p.duration,str(p.deadline or ''))}
    created=first(T('tasks').insert(row).execute().data)
    T('task_history').insert({'user_id':u.id,'task_id':created['id'],'task':p.title,'action':'Created','meta':f'{p.category} · {p.priority}'}).execute()
    return created
@app.patch('/api/tasks/{task_id}')
def patch_task(task_id:str,p:TaskPatch,u:CurrentUser=Depends(current_user)):
    old=first(T('tasks').select('*').eq('id',task_id).eq('user_id',u.id).execute().data)
    if not old: raise HTTPException(404,'Task not found')
    values=p.model_dump(exclude_none=True,mode='json'); merged={**old,**values}
    values['priority_score']=task_priority_score(merged.get('priority','medium'),merged.get('importance',3),merged.get('duration',45),str(merged.get('deadline') or ''))
    if 'done' in values and values['done']!=old.get('done'):
        T('task_history').insert({'user_id':u.id,'task_id':task_id,'task':old['title'],'action':'Completed' if values['done'] else 'Reopened','meta':f"{old['category']} · {old['priority']}"}).execute()
    T('tasks').update(values).eq('id',task_id).eq('user_id',u.id).execute()
    return first(T('tasks').select('*').eq('id',task_id).eq('user_id',u.id).execute().data)
@app.delete('/api/tasks/{task_id}')
def delete_task(task_id:str,u:CurrentUser=Depends(current_user)):
    old=first(T('tasks').select('*').eq('id',task_id).eq('user_id',u.id).execute().data)
    if not old: raise HTTPException(404,'Task not found')
    T('task_history').insert({'user_id':u.id,'task_id':task_id,'task':old['title'],'action':'Deleted','meta':f"{old['category']} · {old['priority']}"}).execute(); T('tasks').delete().eq('id',task_id).eq('user_id',u.id).execute(); return {'message':'Task deleted'}
@app.get('/api/tasks/history/all')
def task_history(u:CurrentUser=Depends(current_user)): return T('task_history').select('*').eq('user_id',u.id).order('created_at',desc=True).execute().data

# PLANNER
@app.get('/api/planner')
def planner(u:CurrentUser=Depends(current_user)): return T('planner_events').select('*').eq('user_id',u.id).order('event_date').order('start_time').execute().data
@app.post('/api/planner')
def add_planner(p:PlannerCreate,u:CurrentUser=Depends(current_user)):
    if p.end_time<=p.start_time: raise HTTPException(422,'End time must be after start time')
    conflicts=T('planner_events').select('*').eq('user_id',u.id).eq('event_date',p.event_date.isoformat()).lt('start_time',p.end_time.isoformat()).gt('end_time',p.start_time.isoformat()).execute().data
    if conflicts: raise HTTPException(409,detail={'message':'Schedule conflict','conflicts':conflicts})
    task_id=None
    if p.create_task:
        d=datetime.combine(p.event_date,p.end_time); mins=max(5,int((datetime.combine(p.event_date,p.end_time)-datetime.combine(p.event_date,p.start_time)).total_seconds()//60))
        task=first(T('tasks').insert({'user_id':u.id,'title':p.title,'category':p.category,'deadline':d.isoformat(),'duration':mins,'importance':3,'priority':p.priority,'priority_score':60,'done':False}).execute().data); task_id=task['id']
    event=first(T('planner_events').insert({'user_id':u.id,'task_id':task_id,'title':p.title,'category':p.category,'event_date':p.event_date.isoformat(),'start_time':p.start_time.isoformat(),'end_time':p.end_time.isoformat(),'priority':p.priority}).execute().data)
    reminder=None
    if p.create_reminder:
        reminder=first(T('reminders').insert({'user_id':u.id,'text':p.title,'type':'Planner','remind_at':datetime.combine(p.event_date,p.start_time).isoformat(),'advance_minutes':p.reminder_advance_minutes,'repeat':'Never','source_type':'Planner','source_key':event['id'],'urgent':p.priority=='high'}).execute().data)
    return {'event':event,'task_id':task_id,'reminder':reminder}

# REMINDERS
@app.get('/api/reminders')
def reminders(u:CurrentUser=Depends(current_user)): return T('reminders').select('*').eq('user_id',u.id).order('remind_at').execute().data
@app.post('/api/reminders')
def add_reminder(p:ReminderCreate,u:CurrentUser=Depends(current_user)):
    if p.source_key:
        dup=T('reminders').select('id').eq('user_id',u.id).eq('source_key',p.source_key).eq('remind_at',p.remind_at.isoformat()).execute().data
        if dup: raise HTTPException(409,'A reminder already exists for this source and time')
    return first(T('reminders').insert({'user_id':u.id,**p.model_dump(mode='json')}).execute().data)
@app.patch('/api/reminders/{rid}')
def patch_reminder(rid:str,p:ReminderPatch,u:CurrentUser=Depends(current_user)):
    T('reminders').update(p.model_dump(exclude_none=True,mode='json')).eq('id',rid).eq('user_id',u.id).execute(); row=first(T('reminders').select('*').eq('id',rid).eq('user_id',u.id).execute().data)
    if not row: raise HTTPException(404,'Reminder not found')
    return row
@app.delete('/api/reminders/{rid}')
def del_reminder(rid:str,u:CurrentUser=Depends(current_user)): T('reminders').delete().eq('id',rid).eq('user_id',u.id).execute(); return {'message':'Reminder deleted'}

# FINANCE + SAVINGS

def budget_for(uid:str):
    row=first(T('budgets').select('*').eq('user_id',uid).execute().data)
    if not row: row=first(T('budgets').insert({'user_id':uid,'monthly_budget':8000,'monthly_saving_goal':5000}).execute().data)
    return row
@app.get('/api/finance/expenses')
def expenses(u:CurrentUser=Depends(current_user)): return T('expenses').select('*').eq('user_id',u.id).order('expense_date',desc=True).execute().data
@app.post('/api/finance/expenses')
def add_expense(p:ExpenseCreate,u:CurrentUser=Depends(current_user)):
    hist=T('expenses').select('amount').eq('user_id',u.id).execute().data; vals=[float(x['amount']) for x in hist]
    return first(T('expenses').insert({'user_id':u.id,'title':p.title,'amount':p.amount,'category':p.category or classify_expense(p.title),'expense_date':p.expense_date.isoformat(),'is_anomaly':is_spending_anomaly(p.amount,vals)}).execute().data)
@app.put('/api/finance/budget')
def set_budget(p:BudgetPatch,u:CurrentUser=Depends(current_user)):
    b=budget_for(u.id); T('budgets').update(p.model_dump()).eq('id',b['id']).eq('user_id',u.id).execute(); return budget_for(u.id)
@app.get('/api/finance/saving-goals')
def saving_goals(u:CurrentUser=Depends(current_user)): return T('saving_goals').select('*').eq('user_id',u.id).order('created_at',desc=True).execute().data
@app.post('/api/finance/saving-goals')
def add_goal(p:SavingGoalCreate,u:CurrentUser=Depends(current_user)): return first(T('saving_goals').insert({'user_id':u.id,**p.model_dump(mode='json'),'saved':0}).execute().data)
@app.post('/api/finance/savings/contribute')
def contribution(p:Contribution,u:CurrentUser=Depends(current_user)):
    # Validate ownership before inserting a contribution. This prevents a user
    # from linking a contribution to another user's saving goal.
    g=None
    if p.goal_id:
        g=first(T('saving_goals').select('*').eq('id',p.goal_id).eq('user_id',u.id).execute().data)
        if not g:
            raise HTTPException(404,'Saving goal not found')

    row=first(T('saving_contributions').insert({
        'user_id':u.id,
        'goal_id':p.goal_id,
        'amount':p.amount,
        'note':p.note
    }).execute().data)

    if g:
        T('saving_goals').update({
            'saved':min(float(g['target']),float(g.get('saved') or 0)+p.amount)
        }).eq('id',p.goal_id).eq('user_id',u.id).execute()
    return row
@app.get('/api/finance/overview')
def finance_overview(u:CurrentUser=Depends(current_user)):
    b=budget_for(u.id); ex=T('expenses').select('*').eq('user_id',u.id).execute().data; cs=T('saving_contributions').select('*').eq('user_id',u.id).execute().data
    spent=round(sum(float(x['amount']) for x in ex),2); saved=round(sum(float(x['amount']) for x in cs),2); left=round(float(b['monthly_budget'])-spent,2); goal=float(b['monthly_saving_goal']); pct=round(saved/goal*100,1) if goal else 0
    cats={}
    for e in ex: cats[e['category']]=cats.get(e['category'],0)+float(e['amount'])
    top=max(cats.items(),key=lambda x:x[1]) if cats else (None,0); today=date.today(); days=calendar.monthrange(today.year,today.month)[1]; projection=round(saved/today.day*days,2) if today.day else saved
    rec=[]; short=max(0,round(goal-saved,2))
    if short>0: rec.append({'type':'savings','title':'Move available budget toward your savings goal','why':f'₹{short:,.0f} remains to reach this month’s target.','action':'Add to savings'})
    if top[0]: rec.append({'type':'spending','title':f'Review {top[0]} spending','why':f'It is your largest category at ₹{top[1]:,.0f}.','action':'View expenses'})
    rec.append({'type':'budget','title':'Budget forecast','why':f'₹{left:,.0f} remains in your current monthly budget.','action':'View forecast'})
    return {'budget':float(b['monthly_budget']),'expenses':spent,'budget_left':left,'saved':saved,'monthly_saving_goal':goal,'saving_percentage':pct,'remaining_to_goal':short,'projected_month_end_savings':projection,'top_category':{'name':top[0],'amount':top[1]},'recommendations':rec[:3]}

# DOCUMENTS

def get_doc(did:str,u:CurrentUser):
    row=first(T('documents').select('*').eq('id',did).eq('user_id',u.id).execute().data)
    if not row: raise HTTPException(404,'Document not found')
    return row
@app.get('/api/documents')
def documents(u:CurrentUser=Depends(current_user)): return T('documents').select('*').eq('user_id',u.id).order('created_at',desc=True).execute().data
@app.post('/api/documents/upload')
async def upload_document(file:UploadFile=File(...),category:str|None=Form(default=None),u:CurrentUser=Depends(current_user)):
    content=await file.read()
    if len(content)>s.max_upload_mb*1024*1024: raise HTTPException(413,f'File exceeds {s.max_upload_mb} MB limit')
    filename=(file.filename or '').strip()
    if not filename:
        raise HTTPException(422,'Uploaded file must have a filename')
    suffix=Path(filename).suffix.lower()
    if suffix not in {'.pdf','.docx','.txt','.png','.jpg','.jpeg','.webp'}:
        raise HTTPException(415,'Unsupported file type')
    text=extract_text(filename,content); ds=extract_dates(text); cat=category or ('College' if any(x in (filename+' '+text[:1000]).lower() for x in ['assignment','semester','college','exam','timetable']) else 'Internship' if 'intern' in (filename+' '+text[:1000]).lower() else 'Other')
    path=f'{u.id}/{uuid.uuid4()}-{filename}'
    try: admin_client().storage.from_(s.supabase_storage_bucket).upload(path=path,file=content,file_options={'content-type':file.content_type or 'application/octet-stream'})
    except Exception as e: raise HTTPException(502,f'Supabase Storage upload failed: {e}') from e
    doc=first(T('documents').insert({'user_id':u.id,'name':filename,'category':cat,'size_bytes':len(content),'mime_type':file.content_type,'storage_path':path,'extracted_text':text,'summary':summary(text),'extracted':bool(text)}).execute().data)
    for d in ds: T('document_dates').insert({'user_id':u.id,'document_id':doc['id'],'date_text':d}).execute()
    return {**doc,'dates':ds}
@app.get('/api/documents/search')
def search_docs(q:str,u:CurrentUser=Depends(current_user)):
    rows=documents(u); n=q.strip().lower()
    return [d for d in rows if not n or n in f"{d.get('name','')} {d.get('category','')} {d.get('extracted_text','')}".lower()]
@app.get('/api/documents/{did}')
def document(did:str,u:CurrentUser=Depends(current_user)):
    d=get_doc(did,u); dates=T('document_dates').select('*').eq('document_id',did).eq('user_id',u.id).execute().data; return {**d,'dates':dates}
@app.get('/api/documents/{did}/download')
def download_document(did:str,u:CurrentUser=Depends(current_user)):
    d=get_doc(did,u)
    try: content=admin_client().storage.from_(s.supabase_storage_bucket).download(d['storage_path'])
    except Exception as e: raise HTTPException(502,'Unable to download file from storage') from e
    media=d.get('mime_type') or mimetypes.guess_type(d['name'])[0] or 'application/octet-stream'; return Response(content=content,media_type=media,headers={'Content-Disposition':f'attachment; filename="{d["name"]}"'})
@app.get('/api/documents/{did}/dates')
def doc_dates(did:str,u:CurrentUser=Depends(current_user)): get_doc(did,u); return T('document_dates').select('*').eq('document_id',did).eq('user_id',u.id).execute().data
@app.post('/api/documents/{did}/chat')
async def doc_chat(did:str,p:DocQuestion,u:CurrentUser=Depends(current_user)):
    d=get_doc(did,u); text=d.get('extracted_text') or ''
    if not text: return {'answer':f"I couldn't find that information in {d['name']}.",'source':d['name'],'grounded':True}
    relevant=retrieve(text,p.question,5); answer=await document_answer(d['name'],'\n\n---\n\n'.join(relevant),p.question)
    return {'answer':answer,'source':d['name'],'grounded':True,'relevant_context':relevant[:2]}
@app.delete('/api/documents/{did}')
def delete_document(did:str,u:CurrentUser=Depends(current_user)):
    d=get_doc(did,u)
    try: admin_client().storage.from_(s.supabase_storage_bucket).remove([d['storage_path']])
    except Exception: pass
    T('document_dates').delete().eq('document_id',did).eq('user_id',u.id).execute(); T('documents').delete().eq('id',did).eq('user_id',u.id).execute(); return {'message':'Document deleted'}

# JOURNAL
@app.get('/api/journals')
def journals(u:CurrentUser=Depends(current_user)): return T('journals').select('*').eq('user_id',u.id).order('entry_date',desc=True).execute().data
@app.get('/api/journals/{entry_date}')
def journal_for_date(entry_date:str,u:CurrentUser=Depends(current_user)):
    row=first(T('journals').select('*').eq('user_id',u.id).eq('entry_date',entry_date).execute().data)
    if not row: raise HTTPException(404,'Journal entry not found')
    return row
@app.put('/api/journals')
def save_journal(p:Journal,u:CurrentUser=Depends(current_user)):
    old=first(T('journals').select('*').eq('user_id',u.id).eq('entry_date',p.entry_date.isoformat()).execute().data); row={'user_id':u.id,'entry_date':p.entry_date.isoformat(),'mood':p.mood,'content':p.content}
    if old: T('journals').update(row).eq('id',old['id']).eq('user_id',u.id).execute()
    else: T('journals').insert(row).execute()
    return first(T('journals').select('*').eq('user_id',u.id).eq('entry_date',p.entry_date.isoformat()).execute().data)
@app.delete('/api/journals/{jid}')
def delete_journal(jid:str,u:CurrentUser=Depends(current_user)): T('journals').delete().eq('id',jid).eq('user_id',u.id).execute(); return {'message':'Journal entry deleted'}

# SETTINGS
DEFAULT_SETTINGS={'notifications':True,'assignment_alerts':True,'exam_alerts':True,'task_reminders':True,'budget_alerts':True,'savings_alerts':True,'growth_alerts':True,'ai_suggestions':True,'device_notifications':False,'notification_frequency_minutes':60,'active_from':'08:00','active_to':'22:00','quiet_hours':True,'quiet_from':'22:30','quiet_to':'07:00','urgent_during_quiet':True,'personalization':True,'assistant_history':True,'document_ai':True}
def settings_for(uid:str):
    row=first(T('app_settings').select('*').eq('user_id',uid).execute().data)
    if not row: row=first(T('app_settings').insert({'user_id':uid,'values':DEFAULT_SETTINGS}).execute().data)
    return {**row,'values':{**DEFAULT_SETTINGS,**(row.get('values') or {})}}
@app.get('/api/settings')
def settings(u:CurrentUser=Depends(current_user)): return settings_for(u.id)
@app.patch('/api/settings')
def patch_settings(p:SettingsPatch,u:CurrentUser=Depends(current_user)):
    old=settings_for(u.id); values={**old['values'],**p.values}; T('app_settings').update({'values':values}).eq('id',old['id']).eq('user_id',u.id).execute(); return settings_for(u.id)

# COLLEGE
@app.get('/api/college/timetable')
def timetable(u:CurrentUser=Depends(current_user)): return T('timetable').select('*').eq('user_id',u.id).order('day_index').order('time').execute().data
@app.get('/api/college/attendance')
def attendance(u:CurrentUser=Depends(current_user)):
    rows=T('attendance').select('*').eq('user_id',u.id).execute().data; return [{**r,'percentage':round(r['present']/r['total']*100,2) if r['total'] else 0} for r in rows]
@app.post('/api/college/attendance')
def save_attendance(p:Attendance,u:CurrentUser=Depends(current_user)):
    old=first(T('attendance').select('*').eq('user_id',u.id).eq('subject',p.subject).execute().data); row={'user_id':u.id,**p.model_dump()}
    if old: T('attendance').update(row).eq('id',old['id']).execute()
    else: T('attendance').insert(row).execute()
    return attendance(u)
@app.get('/api/college/assignments')
def assignments(u:CurrentUser=Depends(current_user)): return T('assignments').select('*').eq('user_id',u.id).order('due').execute().data
@app.get('/api/college/exams')
def exams(u:CurrentUser=Depends(current_user)): return T('exams').select('*').eq('user_id',u.id).order('exam_date').execute().data
@app.get('/api/college/notices')
def notices(u:CurrentUser=Depends(current_user)): return T('notices').select('*').eq('user_id',u.id).order('notice_date',desc=True).execute().data

# GROWTH + DASHBOARD
@app.get('/api/growth/overview')
def growth(u:CurrentUser=Depends(current_user)):
    ts=tasks(u); gs=T('goals').select('*').eq('user_id',u.id).execute().data; hs=T('habits').select('*').eq('user_id',u.id).execute().data; total=len(ts); done=len([t for t in ts if t.get('done')]); completion=round(done/total*100,1) if total else 0; gp=round(sum(float(g.get('progress') or 0) for g in gs)/len(gs),1) if gs else 0; streak=max([int(h.get('streak') or 0) for h in hs],default=0); prod=round(min(100,completion*.65+gp*.25+min(streak*2,10)),1); return {'task_completion_rate':completion,'goal_progress':gp,'longest_habit_streak':streak,'productivity_score':prod}
@app.get('/api/dashboard')
def dashboard(u:CurrentUser=Depends(current_user)):
    ts=tasks(u); open_ts=[t for t in ts if not t.get('done')]; nxt=max(open_ts,key=lambda t:t.get('priority_score') or 0,default=None); done=len(ts)-len(open_ts); rs=reminders(u); j=first(T('journals').select('*').eq('user_id',u.id).eq('entry_date',date.today().isoformat()).execute().data); return {'next_priority':nxt,'today':{'planned':len(ts),'completed':done,'percentage':round(done/len(ts)*100,1) if ts else 0},'attention':{'pending_tasks':len(open_ts),'reminders':len(rs)},'journal':j}

# AI ASSISTANT
@app.post('/api/assistant/message')
async def assistant(p:AssistantMessage,u:CurrentUser=Depends(current_user)):
    ts=T('tasks').select('title,deadline,priority,done').eq('user_id',u.id).limit(20).execute().data; ex=T('expenses').select('title,amount,category,expense_date').eq('user_id',u.id).limit(20).execute().data; rs=T('reminders').select('text,remind_at,type').eq('user_id',u.id).limit(20).execute().data
    prompt=f'''You are MYSPHYRO, a personal life operating system assistant. Be concise, practical and grounded in supplied context. Do not claim an action was completed unless it was actually executed by the backend. If data is missing, say so.\nTASKS:{ts}\nEXPENSES:{ex}\nREMINDERS:{rs}\nUSER:{p.message}'''
    return {'reply':await generate(prompt)}
