import React, { useEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import logoImage from './logo.png';

gsap.registerPlugin(ScrollTrigger);

const DEMO_EMAIL = 'demo@mysphyro.app';
const DEMO_PASSWORD = 'mysphyro123';
const money = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const uid = () => Date.now() + Math.floor(Math.random() * 10000);

const isoDate = (date = new Date()) => {
  const y=date.getFullYear(), m=String(date.getMonth()+1).padStart(2,'0'), d=String(date.getDate()).padStart(2,'0');
  return `${y}-${m}-${d}`;
};
const prettyDate = (value) => {
  if (!value) return 'No date';
  const d = new Date(`${value}T00:00:00`);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'});
};
const dateToISO = (value) => {
  if(!value) return isoDate();
  if(/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const parsed=new Date(value);
  return Number.isNaN(parsed.getTime())?isoDate():isoDate(parsed);
};
const fileDbName='mysphyro-files-v1';
function openFileDB(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(fileDbName,1);
    request.onupgradeneeded=()=>{ if(!request.result.objectStoreNames.contains('files')) request.result.createObjectStore('files'); };
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
async function saveFileBlob(key,file){
  const db=await openFileDB();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('files','readwrite');
    tx.objectStore('files').put(file,key);
    tx.oncomplete=()=>{db.close();resolve(true)};
    tx.onerror=()=>{db.close();reject(tx.error)};
  });
}
async function getFileBlob(key){
  if(!key)return null;
  const db=await openFileDB();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('files','readonly');
    const req=tx.objectStore('files').get(key);
    req.onsuccess=()=>{db.close();resolve(req.result||null)};
    req.onerror=()=>{db.close();reject(req.error)};
  });
}
async function deleteFileBlob(key){
  if(!key)return;
  const db=await openFileDB();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('files','readwrite');
    tx.objectStore('files').delete(key);
    tx.oncomplete=()=>{db.close();resolve(true)};
    tx.onerror=()=>{db.close();reject(tx.error)};
  });
}
function downloadBlob(blob,name){
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a'); a.href=url; a.download=name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1200);
}
async function extractTextFromFile(file){
  const ext=(file.name.split('.').pop()||'').toLowerCase();
  if(ext==='txt') return await file.text();
  if(ext==='pdf'){
    const pdfjs=await import('pdfjs-dist/build/pdf.mjs');
    const worker=await import('pdfjs-dist/build/pdf.worker.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc=worker.default;
    const pdf=await pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;
    const pages=[];
    for(let i=1;i<=pdf.numPages;i++){
      const page=await pdf.getPage(i); const content=await page.getTextContent();
      pages.push(content.items.map(x=>x.str).join(' '));
    }
    return pages.join('\n\n');
  }
  if(ext==='docx'){
    const mammoth=await import('mammoth');
    const result=await mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()});
    return result.value||'';
  }
  return '';
}
function compactSummary(text,name){
  const clean=(text||'').replace(/\s+/g,' ').trim();
  if(!clean)return `Uploaded ${name}. Text extraction is not available for this file type in the browser demo.`;
  const sentences=clean.match(/[^.!?]+[.!?]+/g)||[clean];
  return sentences.slice(0,3).join(' ').slice(0,700);
}
function extractDates(text){
  const found=new Set();
  const patterns=[
    /\b(?:0?[1-9]|[12]\d|3[01])[-\/.](?:0?[1-9]|1[0-2])[-\/.](?:20)?\d{2}\b/g,
    /\b(?:0?[1-9]|[12]\d|3[01])\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+20\d{2}\b/gi
  ];
  patterns.forEach(p=>(text||'').match(p)?.forEach(x=>found.add(x)));
  return [...found].slice(0,8);
}

const affirmations = [
  'Small steps. Big momentum.',
  'You do not need to do everything today.',
  'Protect your focus. Let the system handle the noise.',
  'Your goals deserve a system that supports them.',
  'Clarity comes from the next meaningful action.',
];

const initialState = {
  authenticated: false,
  route: 'dashboard',
  theme: 'minimal',
  user: { name: 'Kirat', email: DEMO_EMAIL, college: 'Your College', goal: 'Build something meaningful', phone: '', course: 'CSE', specialization: 'AI/ML', semester: '2nd Year', bio: '', photo: '', primaryFocus: 'Balanced', productiveTime: 'Evening', focusSession: '60 min', aiAssistance: 'Balanced' },
  tasks: [
    { id: 1, title: 'DSA Assignment', category: 'College', deadline: 'Tomorrow 6:00 PM', duration: 90, importance: 5, priority: 'high', done: false },
    { id: 2, title: 'AI/ML practice', category: 'Study', deadline: 'Today 7:00 PM', duration: 60, importance: 4, priority: 'medium', done: false },
    { id: 3, title: 'Project meeting', category: 'Project', deadline: 'Today 4:00 PM', duration: 45, importance: 4, priority: 'high', done: false },
    { id: 4, title: 'Buy stationery', category: 'Personal', deadline: 'Saturday', duration: 20, importance: 2, priority: 'low', done: true },
  ],
  timetable: [
    { id: 1, day: 'Monday', time: '09:30 AM', subject: 'DSA', room: 'Lab 2', faculty: 'Faculty A' },
    { id: 2, day: 'Monday', time: '11:00 AM', subject: 'Java', room: 'C-204', faculty: 'Faculty B' },
    { id: 3, day: 'Tuesday', time: '10:30 AM', subject: 'AI/ML', room: 'Lab 1', faculty: 'Faculty C' },
    { id: 4, day: 'Wednesday', time: '01:30 PM', subject: 'DMS', room: 'C-105', faculty: 'Faculty D' },
  ],
  attendance: [
    { id: 1, subject: 'DSA', present: 18, total: 21, target: 75 },
    { id: 2, subject: 'Java', present: 16, total: 19, target: 75 },
    { id: 3, subject: 'AI/ML', present: 14, total: 17, target: 75 },
    { id: 4, subject: 'DMS', present: 15, total: 18, target: 75 },
  ],
  assignments: [
    { id: 1, title: 'DSA Assignment', subject: 'DSA', due: '23 Aug', status: 'In Progress' },
    { id: 2, title: 'Java Collections Lab', subject: 'Java', due: '26 Aug', status: 'Not Started' },
  ],
  exams: [
    { id: 1, title: 'DSA Mid-Sem', subject: 'DSA', date: '04 Sep', preparation: 62 },
    { id: 2, title: 'DMS Quiz', subject: 'DMS', date: '29 Aug', preparation: 45 },
  ],
  notices: [
    { id: 1, title: 'Hackathon registration closes', category: 'Event', date: '25 Aug' },
    { id: 2, title: 'Mid-sem examination schedule', category: 'Exam', date: '27 Aug' },
  ],
  expenses: [
    { id: 1, title: 'Lunch', amount: 250, category: 'Food', date: 'Today', anomaly: false },
    { id: 2, title: 'Bus', amount: 120, category: 'Transport', date: 'Yesterday', anomaly: false },
    { id: 3, title: 'Notebook', amount: 490, category: 'Education', date: '2 days ago', anomaly: false },
    { id: 4, title: 'Netflix', amount: 649, category: 'Entertainment', date: '5 days ago', anomaly: false },
  ],
  income: [{ id: 1, source: 'Allowance', amount: 12000, date: 'This month' }],
  budget: 8000,
  savingGoalMonthly: 5000,
  savingsCurrent: 3500,
  savingsHistory: [2800, 3200, 4100, 3800, 4700, 3500],
  savingGoals: [
    { id: 1, title: 'MacBook', target: 90000, saved: 32000, deadline: 'Feb 2027' },
    { id: 2, title: 'Emergency Fund', target: 30000, saved: 14500, deadline: 'Dec 2026' },
  ],
  bills: [
    { id: 1, title: 'Electricity Bill', amount: 1200, due: 'Tomorrow' },
    { id: 2, title: 'Internet', amount: 899, due: '28 Aug' },
  ],
  documents: [
    { id: 1, name: 'DSA_Assignment.pdf', category: 'College', size: '1.4 MB', summary: 'DSA assignment brief covering arrays, stacks and complexity.', dates: ['23 Aug 2026'], extracted: true, extractedText: 'Data Structures and Algorithms Assignment. Topics include arrays, stacks, queues and complexity analysis. Submission deadline: 23 Aug 2026.' },
    { id: 2, name: 'Internship_Report.pdf', category: 'Internship', size: '2.1 MB', summary: 'Internship report with inventory and production workflow learnings.', dates: [], extracted: true, extractedText: 'Internship report covering inventory management, production planning, material flow and workflow improvement.' },
    { id: 3, name: 'Semester_Timetable.pdf', category: 'College', size: '820 KB', summary: 'Semester class schedule and room allocations.', dates: ['22 Aug 2026'], extracted: true, extractedText: 'Semester timetable with class schedule, subject timings and room allocations. Updated 22 Aug 2026.' },
  ],
  folders: ['College', 'Projects', 'Certificates', 'Internship', 'Finance', 'Personal'],
  personal: [
    { id: 1, title: 'Buy shampoo', type: 'Shopping', done: false },
    { id: 2, title: 'Recharge internet', type: 'Requirement', done: false },
    { id: 3, title: 'Renew library book', type: 'Reminder', done: true },
  ],
  goals: [
    { id: 1, title: 'Complete Java fundamentals', progress: 68, category: 'Study' },
    { id: 2, title: 'Finish hackathon MVP', progress: 54, category: 'Project' },
    { id: 3, title: 'Save ₹30,000', progress: 48, category: 'Finance' },
  ],
  habits: [
    { id: 1, title: 'DSA Practice', streak: 9, today: true },
    { id: 2, title: 'Java Practice', streak: 6, today: false },
    { id: 3, title: 'Exercise', streak: 12, today: true },
    { id: 4, title: 'Water Goal', streak: 5, today: false },
  ],
  activity: [
    { id: 1, icon: '✦', title: 'Smart planner refreshed', meta: '3 priority blocks · just now' },
    { id: 2, icon: '□', title: 'Document analyzed', meta: 'DSA_Assignment.pdf · 8m ago' },
    { id: 3, icon: '₹', title: 'Expense categorized', meta: 'Lunch → Food · 1h ago' },
  ],
  reminders: [
    { id: 1, text: 'DSA Assignment due tomorrow', type: 'Deadline', date: isoDate(new Date(Date.now()+86400000)), time: '18:00', advance: '1 hour before', repeat: 'Never', sourceType: 'Task', sourceKey: 'task-dsa' },
    { id: 2, text: 'Electricity bill due tomorrow', type: 'Finance', date: isoDate(new Date(Date.now()+86400000)), time: '09:00', advance: '1 day before', repeat: 'Never', sourceType: 'Finance', sourceKey: 'bill-electricity' },
  ],
  plannerEvents: [],
  journals: [],
  taskHistory: [
    { id: 1, task: 'Buy stationery', action: 'Completed', meta: 'Personal · Low priority', time: 'Yesterday' },
    { id: 2, task: 'Java Practice', action: 'Rescheduled', meta: 'Study · Medium priority', time: 'Yesterday' },
  ],
  settings: { notifications: true, assignmentAlerts: true, examAlerts: true, taskReminders: true, budgetAlerts: true, savingsAlerts: true, growthAlerts: true, aiSuggestions: true, quietHours: true, security2fa: false, personalization: true, assistantHistory: true, documentAI: true, deviceNotifications: false, notificationFrequency: '60', activeFrom: '08:00', activeTo: '22:00', quietFrom: '22:30', quietTo: '07:00', urgentDuringQuiet: true, notificationPermission: typeof Notification!=='undefined'?Notification.permission:'unsupported', lastDeviceNotification: 0 },
};

function loadState() {
  try {
    const saved = localStorage.getItem('mysphyro-frontend-v4');
    if(!saved) return initialState;
    const parsed=JSON.parse(saved);
    return { ...initialState, ...parsed, settings:{...initialState.settings,...(parsed.settings||{})}, plannerEvents:parsed.plannerEvents||[], journals:parsed.journals||[], taskHistory:parsed.taskHistory||initialState.taskHistory, authenticated:false };
  } catch { return initialState; }
}

function usePersistentState() {
  const [state, setState] = useState(loadState);
  useEffect(() => localStorage.setItem('mysphyro-frontend-v4', JSON.stringify(state)), [state]);
  return [state, setState];
}

function Logo({ compact = false }) {
  return (
    <div className={`brand ${compact ? 'brand-compact' : ''}`}>
      <div className="logo-image-wrap">
        <img src={logoImage} alt="MYSPHYRO" className="brand-logo-image" />
      </div>
      {!compact && (
        <div>
          <strong>MYSPHYRO</strong>
          <small>EVERYTHING. TOGETHER.</small>
        </div>
      )}
    </div>
  );
}

function MagneticButton({ children, className = '', onClick, type = 'button', disabled = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const move = (e) => { if (disabled) return; const r = el.getBoundingClientRect(); gsap.to(el, { x:(e.clientX-(r.left+r.width/2))*.08, y:(e.clientY-(r.top+r.height/2))*.08, duration:.2 }); };
    const leave = () => gsap.to(el, { x:0, y:0, duration:.45, ease:'elastic.out(1,.55)' });
    el.addEventListener('pointermove', move); el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, [disabled]);
  return <button ref={ref} className={`magnetic ${className}`} type={type} onClick={onClick} disabled={disabled}>{children}</button>;
}

const moduleCards = [
  ['01','College','Timetable, attendance, assignments, exams, notices and deadlines.','⌘'],
  ['02','Productivity','To-do, daily & weekly planning, AI prioritization and reminders.','✓'],
  ['03','Finance','Budget, expenses, savings, analysis and budget-aware recommendations.','₹'],
  ['04','Documents','Upload, categorize, extract, summarize, search and chat with files.','□'],
  ['05','Personal','Shopping list, requirements, goals, notes and reminders.','♡'],
  ['06','Growth & Consistency','Daily, weekly and monthly progress, streaks and productivity score.','↗'],
  ['07','AI Assistant','Voice + chat, contextual answers, smart suggestions and task execution.','✦'],
];

function Landing({ onLogin, onDemo }) {
  const root = useRef(null); const orbit = useRef(null);
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.timeline({ defaults:{ease:'power4.out'} }).from('.nav-reveal',{y:-22,opacity:0,duration:.6,stagger:.05}).from('.hero-kicker',{y:24,opacity:0,duration:.5}).from('.hero-title .line',{yPercent:110,opacity:0,duration:.9,stagger:.09},'-=.15').from('.hero-copy',{y:22,opacity:0,duration:.6},'-=.45').from('.hero-actions',{y:20,opacity:0,duration:.55},'-=.35').from('.hero-stat',{scale:.8,opacity:0,duration:.5,stagger:.08},'-=.35').from('.hero-orbit',{scale:.65,opacity:0,duration:1,ease:'back.out(1.5)'},'-=.55');
      gsap.to(orbit.current,{rotation:360,duration:24,repeat:-1,ease:'none'});
      gsap.to('.float-card',{y:-12,duration:2.2,repeat:-1,yoyo:true,stagger:.25,ease:'sine.inOut'});
      gsap.utils.toArray('.reveal').forEach(el => gsap.from(el,{y:35,opacity:0,duration:.7,scrollTrigger:{trigger:el,start:'top 88%'}}));
    }, root); return () => ctx.revert();
  }, []);
  const scrollTo = id => document.getElementById(id)?.scrollIntoView({behavior:'smooth'});
  return <div ref={root} className="landing-page"><div className="ambient ambient-a"/><div className="ambient ambient-b"/>
    <header className="site-nav"><div className="nav-reveal"><Logo compact/></div><nav className="nav-links"><button className="nav-reveal" onClick={()=>scrollTo('features')}>Features</button><button className="nav-reveal" onClick={()=>scrollTo('how')}>How it works</button><button className="nav-reveal" onClick={()=>scrollTo('features')}>About</button></nav><div className="nav-actions nav-reveal"><button className="ghost" onClick={onLogin}>Sign in</button><MagneticButton className="primary" onClick={onDemo}>Open demo ↗</MagneticButton></div></header>
    <main><section className="hero section-wrap"><div className="hero-copy-wrap"><div className="hero-kicker"><span className="pulse-dot"/> AI-POWERED PERSONAL LIFE OPERATING SYSTEM</div><h1 className="hero-title"><span className="line">Your whole world.</span><span className="line accent-line">In one flow.</span></h1><p className="hero-copy">College, productivity, money, documents, personal goals, growth, savings and an intelligent voice assistant — connected by one calm command center.</p><div className="hero-actions"><MagneticButton className="primary large" onClick={onDemo}>Explore MYSPHYRO →</MagneticButton><button className="text-button" onClick={()=>scrollTo('features')}>See modules ↓</button></div><div className="hero-stats"><div className="hero-stat"><strong>8</strong><span>connected modules</span></div><div className="hero-stat"><strong>1</strong><span>context layer</span></div><div className="hero-stat"><strong>AI</strong><span>decision engine</span></div></div></div>
      <div className="hero-visual"><div ref={orbit} className="hero-orbit"><div className="orbit-ring ring-1"/><div className="orbit-ring ring-2"/><div className="orbit-ring ring-3"/><div className="orb-core"><img src={logoImage} alt="MYSPHYRO logo" className="hero-center-logo" /></div></div><div className="float-card fc-a"><span>✦</span><div><small>AI PRIORITY</small><strong>3 actions today</strong></div></div><div className="float-card fc-b"><span>₹</span><div><small>BUDGET</small><strong>{money(6491)} left</strong></div></div><div className="float-card fc-c"><span>↗</span><div><small>CONSISTENCY</small><strong>82% this week</strong></div></div><div className="float-card fc-d"><span>🎙</span><div><small>VOICE</small><strong>Ready to assist</strong></div></div></div></section>
      <section id="features" className="section-wrap section-pad"><div className="section-head reveal"><span>YOUR SPHERE</span><h2>Everything in the architecture.<br/><em>In the same sequence.</em></h2><p>Each area is usable on its own, but their real power comes from shared context and connected actions.</p></div><div className="feature-grid feature-grid-4">{moduleCards.map(f=><article className="feature-card reveal" key={f[0]}><span className="feature-no">{f[0]}</span><div className="feature-icon">{f[3]}</div><h3>{f[1]}</h3><p>{f[2]}</p><span className="learn">Connected <b>→</b></span></article>)}</div></section>
      <section id="how" className="section-wrap section-pad"><div className="flow-card reveal"><div><span className="eyebrow">HOW IT THINKS</span><h2>One input.<br/><em>Context → decision → action.</em></h2><p>A notice, task, expense or voice command enters the same pipeline, gains context, and becomes a useful action across MYSPHYRO.</p></div><div className="flow-diagram"><div className="flow-node large">INPUT · TEXT / VOICE / FILE</div><div className="flow-arrow">↓</div><div className="flow-row"><div className="flow-node">Clean</div><div className="flow-node">Categorize</div><div className="flow-node">Extract</div><div className="flow-node">Context</div></div><div className="flow-arrow">↓</div><div className="flow-node success">AI / ML → DECISION → ACTION ✦</div></div></div></section>

    </main><footer className="site-footer section-wrap"><Logo/><span>Everything. Together. · 2026</span></footer></div>;
}

function Login({ onSuccess, onBack }) {
  const panel=useRef(null); const [email,setEmail]=useState(DEMO_EMAIL); const [password,setPassword]=useState(DEMO_PASSWORD); const [error,setError]=useState(''); const [busy,setBusy]=useState(false);
  useEffect(()=>{gsap.fromTo(panel.current,{opacity:0,y:30,scale:.98},{opacity:1,y:0,scale:1,duration:.8,ease:'power4.out'})},[]);
  const submit=e=>{e.preventDefault();setError('');if(email.trim().toLowerCase()!==DEMO_EMAIL||password!==DEMO_PASSWORD){setError(`Demo login: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);gsap.fromTo(panel.current,{x:-8},{x:8,duration:.06,repeat:7,yoyo:true,clearProps:'x'});return;}setBusy(true);setTimeout(()=>onSuccess({name:'Kirat',email}),350)};
  return <div className="auth-page"><div className="auth-glow auth-blue"/><div className="auth-glow auth-pink"/><div className="auth-shell"><button className="back-link" onClick={onBack}>← Back</button><div ref={panel} className="auth-panel"><Logo/><span className="eyebrow">WELCOME BACK</span><h1>Everything in your sphere,<br/><em>ready when you are.</em></h1><form onSubmit={submit} className="auth-form"><label>Email<input value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)}/></label>{error&&<div className="error-banner">{error}</div>}<MagneticButton className="primary block" type="submit" disabled={busy}>{busy?'Opening your sphere…':'Sign in →'}</MagneticButton></form><div className="demo-hint">Demo credentials are prefilled for presentation use.</div></div></div></div>;
}

function Affirmation({ onContinue }) {
  const [index,setIndex]=useState(0); const card=useRef(null); const orb=useRef(null);
  useEffect(()=>{gsap.fromTo(card.current,{opacity:0,scale:.92,y:30},{opacity:1,scale:1,y:0,duration:1,ease:'power4.out'});gsap.to(orb.current,{rotation:360,repeat:-1,duration:18,ease:'none'});const id=setInterval(()=>setIndex(i=>(i+1)%affirmations.length),3800);return()=>clearInterval(id)},[]);
  return <div className="affirmation-page"><div className="affirmation-wrap"><div ref={orb} className="affirmation-orb"><div className="orb-core-large"><Logo compact/></div></div><div ref={card} className="affirmation-card"><span className="eyebrow">A MOMENT FOR YOU</span><p className="affirmation-text">“{affirmations[index]}”</p><span className="quote-sub">Your system is ready. Choose the next meaningful action.</span><MagneticButton className="primary large" onClick={onContinue}>Enter MYSPHYRO ↗</MagneticButton></div></div></div>;
}

const navItems = [
  ['dashboard','Smart Dashboard','⌂'],['college','College','⌘'],['productivity','Productivity','✓'],['finance','Finance','₹'],['documents','Documents','□'],['personal','Personal','♡'],['growth','Growth & Consistency','↗'],['assistant','AI Assistant','✦']
];
function Sidebar({state,setRoute,onLogout}) { return <aside className="sidebar"><div><Logo/><nav className="side-nav">{navItems.map(([id,label,icon])=><button key={id} className={state.route===id?'active':''} onClick={()=>setRoute(id)}><span className="nav-glyph">{icon}</span><span>{label}</span>{id==='productivity'&&<em>{state.tasks.filter(t=>!t.done).length}</em>}</button>)}</nav></div><div className="sidebar-bottom"><div className="streak-card"><small>CONSISTENCY</small><strong>82%</strong><span>this week</span><div className="bars">{[24,34,28,45,52,48,60].map((h,i)=><i key={i} style={{height:h}}/>)}</div></div><button className="profile-chip" onClick={()=>setRoute('profile')}><span className="profile-mini-avatar">{state.user.photo?<img src={state.user.photo} alt=""/>:state.user.name[0]}</span><div><b>{state.user.name}</b><small>Profile</small></div></button><div className="utility-nav"><button onClick={()=>setRoute('settings')} className={state.route==='settings'?'active':''}>⚙ <span>Settings</span></button><button onClick={()=>setRoute('about')} className={state.route==='about'?'active':''}>ⓘ <span>About MYSPHYRO</span></button></div><button className="logout" onClick={onLogout}>↩ Log out</button></div></aside> }
function AppTop({title,subtitle,onVoice,children}) { return <div className="app-top"><div><span className="eyebrow">MYSPHYRO</span><h1>{title}</h1><p>{subtitle}</p></div><div className="app-top-actions"><button className="icon-button voice-button" onClick={onVoice} title="Voice assistant">🎙</button>{children}</div></div> }
function Progress({value}) { return <div className="progress"><span style={{width:`${Math.min(100,Math.max(0,value))}%`}}/></div> }
function Stat({label,value,note}) { return <div className="panel"><span className="eyebrow">{label}</span><div className="big-stat">{value}</div><p className="muted">{note}</p></div> }
function Insight({children,icon='✦'}) { return <div className="insight"><span>{icon}</span><p>{children}</p></div> }

function Dashboard({state,setState,setRoute,onVoice}) {
  const open=state.tasks.filter(t=>!t.done).length; const totalExpense=state.expenses.reduce((s,e)=>s+e.amount,0); const budgetLeft=state.budget-totalExpense; const completed=state.tasks.filter(t=>t.done).length; const productivity=Math.round(65+(completed/Math.max(1,state.tasks.length))*25);
  const planDay=()=>{const priorities=[...state.tasks].filter(t=>!t.done).sort((a,b)=>scoreTask(b)-scoreTask(a)).slice(0,3);setState(s=>({...s,activity:[{id:uid(),icon:'✦',title:'AI planned your day',meta:priorities.map(x=>x.title).join(' · ')},...s.activity].slice(0,6)}));};
  return <><AppTop title={`Good evening, ${state.user.name} 👋`} subtitle="Your command center — overview, analytics, quick actions and personalized feed." onVoice={onVoice}><button className="secondary" onClick={()=>setRoute('assistant')}>Ask AI</button></AppTop>
    <div className="dashboard-grid"><section className="panel hero-panel"><div className="ai-label"><span>✦</span> SMART DASHBOARD</div><h2>You have <em>{open}</em> open actions across your sphere.</h2><div className="smart-list">{[...state.tasks].filter(t=>!t.done).sort((a,b)=>scoreTask(b)-scoreTask(a)).slice(0,3).map(t=><div key={t.id}><span>●</span>{t.title}<small> · AI score {scoreTask(t)}</small></div>)}</div><div className="hero-panel-actions"><MagneticButton className="primary" onClick={planDay}>Plan My Day →</MagneticButton><button className="secondary" onClick={()=>setRoute('assistant')}>What should I do next?</button></div></section>
      <section className="panel schedule"><span className="eyebrow">QUICK ACTIONS</span><h3>Today</h3>{state.timetable.slice(0,3).map(c=><div className="mini-row" key={c.id}><span>{c.time}</span><b>{c.subject}<small>{c.room}</small></b></div>)}</section>
      <section className="panel focus"><span className="eyebrow">PRODUCTIVITY SCORE</span><div className="donut" style={{background:`conic-gradient(var(--blue) 0 ${productivity}%, #e8edf5 ${productivity}% 100%)`}}><strong>{productivity}%</strong></div><p>upward trend</p><div className="bars">{[24,29,34,31,42,47,56].map((h,i)=><i style={{height:h}} key={i}/>)}</div></section></div>
    <section className="panel sphere-panel"><div><span className="eyebrow">YOUR SPHERE · IMAGE SEQUENCE</span><h3>Every major module, connected in order.</h3></div><div className="sphere-grid sphere-grid-8">{[
      ['College','82%','Attendance','⌘','college'],['Productivity',open,'Open','✓','productivity'],['Finance',money(budgetLeft),'Budget left','₹','finance'],['Documents',state.documents.length,'Analyzed','□','documents'],['Personal',state.personal.filter(x=>!x.done).length,'Open','♡','personal'],['Growth','82%','Weekly','↗','growth'],['Savings',money(state.savingsCurrent),'This month','◉','finance'],['AI Assistant','Live','Voice + Chat','✦','assistant']
    ].map(x=><button className="sphere-card clickable" key={x[0]} onClick={()=>setRoute(x[4])}><div className="sphere-icon">{x[3]}</div><b>{x[0]}</b><strong>{x[1]}</strong><small>{x[2]}</small></button>)}</div></section>
    <div className="bottom-grid"><section className="panel"><div className="panel-head"><div><span className="eyebrow">RECENT ACTIVITY</span><h3>What changed</h3></div></div>{state.activity.slice(0,5).map(a=><div className="activity" key={a.id}><span>{a.icon}</span><div><b>{a.title}</b><small>{a.meta}</small></div></div>)}</section><section className="panel"><span className="eyebrow">INSIGHTS · RECOMMENDATIONS · ALERTS</span><h3>Personalized feed</h3><Insight>You have {open} open tasks. The highest AI score is {Math.max(...state.tasks.filter(t=>!t.done).map(scoreTask),0)}.</Insight><Insight icon="₹">You have {money(budgetLeft)} left in your current monthly budget.</Insight><Insight icon="🔔">{state.reminders[0]?.text}</Insight></section></div>
    <TodayAtGlance state={state} setState={setState} setRoute={setRoute}/>
  </>;
}

function TodayAtGlance({state,setState,setRoute}){
  const today=isoDate(); const existing=(state.journals||[]).find(j=>j.date===today);
  const [text,setText]=useState(existing?.text||''); const [mood,setMood]=useState(existing?.mood||'🙂'); const [historyOpen,setHistoryOpen]=useState(false);
  useEffect(()=>{const entry=(state.journals||[]).find(j=>j.date===today);setText(entry?.text||'');setMood(entry?.mood||'🙂')},[today,state.journals]);
  const next=[...state.tasks].filter(t=>!t.done).sort((a,b)=>scoreTask(b)-scoreTask(a))[0];
  const done=state.tasks.filter(t=>t.done).length; const planned=state.tasks.length; const dueCount=state.assignments.filter(a=>a.status!=='Submitted'&&a.status!=='Completed').length;
  const save=()=>{if(!text.trim())return;setState(s=>{const journals=s.journals||[];const found=journals.find(j=>j.date===today);const entry={id:found?.id||uid(),date:today,time:new Date().toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'}),mood,text:text.trim()};return {...s,journals:found?journals.map(j=>j.date===today?entry:j):[entry,...journals]}})};
  return <section className="panel glance-panel"><div className="panel-head"><div><span className="eyebrow">TODAY AT A GLANCE</span><h3>Everything important, in one place.</h3></div></div>
    <div className="glance-grid">
      <div className="glance-item"><span>🎯 NEXT PRIORITY</span><b>{next?.title||'All caught up'}</b><small>{next?`${next.deadline} · ${next.priority} priority`:'No pending priority'}</small><button className="link-button" onClick={()=>setRoute('productivity')}>Start →</button></div>
      <div className="glance-item"><span>📅 TODAY</span><b>{planned} tasks planned</b><small>{done} completed · {planned?Math.round(done/planned*100):100}% done</small><button className="link-button" onClick={()=>setRoute('productivity')}>View Plan →</button></div>
      <div className="glance-item"><span>🔔 ATTENTION</span><b>{dueCount} deadlines</b><small>{state.reminders.length} reminders need attention</small><button className="link-button" onClick={()=>setRoute('productivity')}>Review →</button></div>
    </div>
    <div className="journal-card"><div className="panel-head"><div><span className="eyebrow">📖 TODAY'S JOURNAL</span><h3>How was your day?</h3></div><span className="tag">{prettyDate(today)}</span></div><textarea value={text} onChange={e=>setText(e.target.value)} placeholder="Write about your day, experiences, thoughts, wins…"/><div className="journal-footer"><div className="mood-picker"><span>Mood:</span>{['😄','🙂','😐','😔','😫'].map(m=><button key={m} className={mood===m?'selected':''} onClick={()=>setMood(m)}>{m}</button>)}</div><div><button className="link-button" onClick={()=>setHistoryOpen(true)}>View Journal History →</button><button className="primary" onClick={save}>{existing?'Update Entry':'Save Entry'}</button></div></div></div>
    {historyOpen&&<div className="modal-backdrop" onMouseDown={()=>setHistoryOpen(false)}><div className="modal-panel journal-history-modal" onMouseDown={e=>e.stopPropagation()}><div className="panel-head"><div><span className="eyebrow">MY JOURNAL</span><h3>Entries by day</h3></div><button className="row-icon" onClick={()=>setHistoryOpen(false)}>×</button></div><div className="journal-history-list">{(state.journals||[]).length?[...(state.journals||[])].sort((a,b)=>b.date.localeCompare(a.date)).map(j=><div className="goal-card" key={j.id}><div className="panel-head"><div><b>{j.mood} {prettyDate(j.date)}</b><small>Saved {j.time}</small></div><button className="row-icon" onClick={()=>setState(s=>({...s,journals:(s.journals||[]).filter(x=>x.id!==j.id)}))}>×</button></div><p className="muted">{j.text}</p>{j.date===today&&<button className="link-button" onClick={()=>{setText(j.text);setMood(j.mood);setHistoryOpen(false)}}>Edit today's entry →</button>}</div>):<p className="muted">Your saved journal entries will appear here by date.</p>}</div></div></div>}
  </section>;
}

function scoreTask(t){ const p={high:30,medium:18,low:8}[t.priority]||10; const importance=(t.importance||3)*8; const duration=Math.max(0,20-(t.duration||30)/10); const deadline=/today/i.test(t.deadline)?35:/tomorrow/i.test(t.deadline)?28:15; return Math.min(99,Math.round(p+importance+duration+deadline)/1.2); }

function SystemPipeline(){ const rows=[['DATA SOURCES','Text / Voice · Documents · Finance · Calendar'],['DATA PROCESSING PIPELINE','Ingestion → Cleaning → Normalization → Categorization → Feature Extraction → Context Mapping'],['CONTEXT LAYER','Profile · Goals · Habits · History · Financial Patterns · Preferences'],['AI / ML ENGINE','NLP · Pattern Recognition · Prediction · Classification · Learning & Adaptation'],['SPECIALIZED INTELLIGENCE ENGINES','Task Priority · Recommendation · Document · Finance · Growth · Reminder'],['DECISION & ACTION ENGINE','Intent → Decision → Plan → Automate → Validate → Execute'],['PERSONALIZED OUTPUT LAYER','Insights · Recommendations · Alerts · Smart Actions · Visualizations · Voice'],['DELIVERY CHANNELS','Web App · Mobile-ready UI · Voice Assistant · Notifications']]; return <section className="panel pipeline-panel"><div className="panel-head"><div><span className="eyebrow">DETAILED SYSTEM ARCHITECTURE</span><h3>Data to action, in sequence</h3></div><span className="tag">LIVE FRONTEND MODEL</span></div><div className="pipeline-scroll">{rows.map((r,i)=><React.Fragment key={r[0]}><div className="pipeline-step"><span>{i+1}</span><div><b>{r[0]}</b><small>{r[1]}</small></div></div>{i<rows.length-1&&<div className="pipeline-arrow">↓</div>}</React.Fragment>)}</div></section> }

function College({state,setState,onVoice}) {
  const [tab,setTab]=useState('Timetable'); const tabs=['Timetable','Attendance','Assignments','Exams','Notices','Deadlines'];
  const [subject,setSubject]=useState(''); const [time,setTime]=useState('09:30 AM');
  const addClass=()=>{if(!subject.trim())return;setState(s=>({...s,timetable:[...s.timetable,{id:uid(),day:'Monday',time,subject:subject.trim(),room:'Campus',faculty:'Faculty'}]}));setSubject('')};
  const avg=Math.round(state.attendance.reduce((s,a)=>s+(a.present/a.total*100),0)/state.attendance.length);
  return <><AppTop title="College" subtitle="Timetable, attendance, assignments, exams, notices and deadlines — in one academic command center." onVoice={onVoice}><button className="primary" onClick={()=>setTab('Timetable')}>+ Add academic item</button></AppTop><div className="grid-4"><Stat label="ATTENDANCE" value={`${avg}%`} note="overall average"/><Stat label="ASSIGNMENTS" value={state.assignments.length} note="active academic items"/><Stat label="EXAMS" value={state.exams.length} note="upcoming"/><Stat label="NOTICES" value={state.notices.length} note="important updates"/></div><div className="module-tabs">{tabs.map(t=><button key={t} className={tab===t?'selected':''} onClick={()=>setTab(t)}>{t}</button>)}</div>
    {tab==='Timetable'&&<section className="panel"><div className="panel-head"><div><span className="eyebrow">TIMETABLE</span><h2 className="panel-title">Weekly classes</h2></div><div className="task-input compact"><input value={subject} onChange={e=>setSubject(e.target.value)} placeholder="Subject"/><input value={time} onChange={e=>setTime(e.target.value)}/><button className="primary" onClick={addClass}>Add</button></div></div><div className="table-list">{state.timetable.map(c=><div className="list-row" key={c.id}><span className="feature-icon small">⌘</span><div className="grow"><b>{c.subject}</b><small>{c.day} · {c.time} · {c.room} · {c.faculty}</small></div><button className="row-icon" onClick={()=>setState(s=>({...s,timetable:s.timetable.filter(x=>x.id!==c.id)}))}>×</button></div>)}</div></section>}
    {tab==='Attendance'&&<section className="panel"><span className="eyebrow">ATTENDANCE</span><h2 className="panel-title">Subject-wise health</h2>{state.attendance.map(a=>{const pct=Math.round(a.present/a.total*100);let safe=0;while((a.present/(a.total+safe+1))*100>=a.target)safe++;let need=0;while(((a.present+need)/(a.total+need))*100<a.target&&need<100)need++;return <div className="attendance-row" key={a.id}><div className="panel-head"><div><b>{a.subject}</b><small>{a.present}/{a.total} classes</small></div><strong>{pct}%</strong></div><Progress value={pct}/><small className="muted">{pct>=a.target?`You can miss about ${safe} more class${safe===1?'':'es'} and stay near ${a.target}%.`:`Attend about ${need} consecutive class${need===1?'':'es'} to reach ${a.target}%.`}</small></div>})}</section>}
    {tab==='Assignments'&&<AcademicList title="ASSIGNMENTS" items={state.assignments} render={a=><><b>{a.title}</b><small>{a.subject} · Due {a.due} · {a.status}</small></>} />}
    {tab==='Exams'&&<section className="panel"><span className="eyebrow">EXAMS</span><h2 className="panel-title">Preparation view</h2>{state.exams.map(e=><div className="goal-card" key={e.id}><div className="panel-head"><div><b>{e.title}</b><small>{e.subject} · {e.date}</small></div><span className="tag">{e.preparation}% prepared</span></div><Progress value={e.preparation}/></div>)}</section>}
    {tab==='Notices'&&<AcademicList title="NOTICES" items={state.notices} render={n=><><b>{n.title}</b><small>{n.category} · {n.date}</small></>}/>} 
    {tab==='Deadlines'&&<section className="panel"><span className="eyebrow">DEADLINES</span><h2 className="panel-title">Everything due soon</h2>{[...state.assignments.map(a=>({id:`a${a.id}`,title:a.title,meta:`Assignment · ${a.due}`})),...state.exams.map(e=>({id:`e${e.id}`,title:e.title,meta:`Exam · ${e.date}`})),...state.notices.map(n=>({id:`n${n.id}`,title:n.title,meta:`Notice · ${n.date}`}))].map(x=><div className="list-row" key={x.id}><span className="feature-icon small">!</span><div className="grow"><b>{x.title}</b><small>{x.meta}</small></div></div>)}</section>}
  </>;
}
function AcademicList({title,items,render}){return <section className="panel"><span className="eyebrow">{title}</span><h2 className="panel-title">Academic overview</h2>{items.map(x=><div className="list-row" key={x.id}><span className="feature-icon small">•</span><div className="grow">{render(x)}</div></div>)}</section>}

function Productivity({state,setState,onVoice}){
  const [tab,setTab]=useState('To-do List'); const tabs=['To-do List','Daily Planner','Weekly Planner','AI Prioritization','Smart Reminders','Task History']; const [title,setTitle]=useState(''); const [priority,setPriority]=useState('medium'); const [editingReminder,setEditingReminder]=useState(null);
  const add=()=>{if(!title.trim())return;setState(s=>({...s,tasks:[{id:uid(),title:title.trim(),category:'Personal',deadline:'Today',duration:45,importance:3,priority,done:false},...s.tasks],activity:[{id:uid(),icon:'✓',title:'Task created',meta:title.trim()},...s.activity].slice(0,6)}));setTitle('')};
  const toggle=id=>setState(s=>{const task=s.tasks.find(t=>t.id===id);const next=!task?.done;return {...s,tasks:s.tasks.map(t=>t.id===id?{...t,done:next}:t),taskHistory:[{id:uid(),task:task?.title||'Task',action:next?'Completed':'Reopened',meta:`${task?.category||'Task'} · ${task?.priority||'medium'} priority`,time:'Just now'},...(s.taskHistory||[])]}});
  const prioritized=[...state.tasks].sort((a,b)=>scoreTask(b)-scoreTask(a));
  const saveReminder=(form)=>setState(s=>{const sourceKey=form.sourceKey||`manual-${form.text.toLowerCase()}-${form.date}`;const duplicate=s.reminders.find(r=>r.id!==form.id&&(r.sourceKey===sourceKey||(r.text===form.text&&r.date===form.date&&r.time===form.time)));const entry={...form,id:form.id||duplicate?.id||uid(),sourceKey};const reminders=duplicate?s.reminders.map(r=>r.id===duplicate.id?entry:r):form.id?s.reminders.map(r=>r.id===form.id?entry:r):[entry,...s.reminders];return {...s,reminders};});
  return <><AppTop title="Productivity" subtitle="To-do list, daily planner, weekly planner, AI prioritization and smart reminders." onVoice={onVoice}><button className="primary" onClick={()=>setTab('To-do List')}>+ Add task</button></AppTop><div className="module-tabs">{tabs.map(t=><button key={t} className={tab===t?'selected':''} onClick={()=>setTab(t)}>{t}</button>)}</div>
    {tab==='To-do List'&&<section className="panel"><span className="eyebrow">TO-DO LIST</span><div className="task-input"><input value={title} onChange={e=>setTitle(e.target.value)} onKeyDown={e=>e.key==='Enter'&&add()} placeholder="Add a task…"/><select value={priority} onChange={e=>setPriority(e.target.value)}><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select><button className="primary" onClick={add}>Add</button></div>{state.tasks.map(t=><div className={`list-row ${t.done?'done':''}`} key={t.id}><button className="check" onClick={()=>toggle(t.id)}>{t.done?'✓':''}</button><div className="grow"><b>{t.title}</b><small>{t.category} · {t.deadline} · {t.duration} min</small></div><span className={`priority ${t.priority}`}>{t.priority}</span><button className="row-icon" onClick={()=>setState(s=>({...s,tasks:s.tasks.filter(x=>x.id!==t.id),plannerEvents:(s.plannerEvents||[]).filter(x=>x.taskId!==t.id),taskHistory:[{id:uid(),task:t.title,action:'Deleted',meta:`${t.category} · ${t.priority} priority`,time:'Just now'},...(s.taskHistory||[])]}))}>×</button></div>)}</section>}
    {tab==='Daily Planner'&&<PlannerView title="DAILY PLANNER" state={state} setState={setState} daily/>}
    {tab==='Weekly Planner'&&<PlannerView title="WEEKLY PLANNER" state={state} setState={setState}/>} 
    {tab==='AI Prioritization'&&<section className="panel"><span className="eyebrow">AI PRIORITIZATION</span><h2 className="panel-title">Deadline + effort + importance → action score</h2><p className="muted">Frontend demo scoring is explainable and deterministic. The production backend can replace this calculation with the trained prioritization model without changing this UI.</p>{prioritized.map((t,i)=><div className="priority-card" key={t.id}><div className="priority-rank">#{i+1}</div><div className="grow"><b>{t.title}</b><small>{t.deadline} · {t.duration} min · importance {t.importance}/5</small><div className="reason-chips"><span>{/today/i.test(t.deadline)?'Urgent deadline':'Upcoming deadline'}</span><span>{t.priority} priority</span><span>{t.duration<=60?'Quick block':'Deep-work block'}</span></div></div><strong>{scoreTask(t)}</strong></div>)}</section>}
    {tab==='Smart Reminders'&&<section className="panel"><div className="panel-head"><div><span className="eyebrow">SMART REMINDERS</span><h2 className="panel-title">Context-aware alerts with editable timing</h2></div><button className="primary" onClick={()=>setEditingReminder({text:'',type:'Task',date:isoDate(),time:'18:00',advance:'30 minutes before',repeat:'Never',sourceType:'Manual'})}>+ Reminder</button></div>{state.reminders.map(r=><div className="list-row" key={r.id}><span className="feature-icon small">🔔</span><div className="grow"><b>{r.text}</b><small>{r.type} · {prettyDate(r.date||isoDate())} · {r.time||'09:00'} · {r.advance||'At the time'}{r.sourceType?` · Source: ${r.sourceType}`:''}</small></div><button className="secondary compact-action" onClick={()=>setEditingReminder({...r,date:r.date||isoDate(),time:r.time||'09:00',advance:r.advance||'At the time',repeat:r.repeat||'Never'})}>Edit</button><button className="row-icon" onClick={()=>setState(s=>({...s,reminders:s.reminders.filter(x=>x.id!==r.id)}))}>×</button></div>)}</section>}
    {tab==='Task History'&&<TaskHistory state={state}/>}
    {editingReminder&&<ReminderModal value={editingReminder} onClose={()=>setEditingReminder(null)} onSave={form=>{saveReminder(form);setEditingReminder(null)}}/>}
  </>;
}
function TaskHistory({state}){const history=state.taskHistory||[];const completed=history.filter(h=>h.action==='Completed').length;return <section className="panel"><span className="eyebrow">TASK HISTORY</span><h2 className="panel-title">Everything that changed in your tasks</h2><div className="grid-4 history-stats"><div className="mini-metric"><b>{history.length}</b><small>History events</small></div><div className="mini-metric"><b>{completed}</b><small>Completed</small></div><div className="mini-metric"><b>{history.filter(h=>h.action==='Reopened').length}</b><small>Reopened</small></div><div className="mini-metric"><b>{history.filter(h=>h.action==='Deleted').length}</b><small>Deleted</small></div></div><div className="divider"/>{history.length?history.map(h=><div className="list-row" key={h.id}><span className="feature-icon small">{h.action==='Completed'?'✓':h.action==='Deleted'?'×':'↻'}</span><div className="grow"><b>{h.task}</b><small>{h.meta} · {h.time}</small></div><span className="tag">{h.action}</span></div>):<p className="muted">Task changes will appear here automatically.</p>}</section>}

function PlannerView({title,state,setState,daily=false}){
  const [open,setOpen]=useState(false); const tasks=[...state.tasks].filter(t=>!t.done).sort((a,b)=>scoreTask(b)-scoreTask(a));
  const todayEvents=(state.plannerEvents||[]).filter(e=>e.date===isoDate());
  const blocks=daily?[['09:30','College / class'],['12:30','Lunch + reset'],...todayEvents.map(e=>[e.startTime,e.title]),['06:00',tasks[0]?.title||'Focus block']]:null;
  const addPlanner=(form)=>{
    const start=Number(form.startTime.replace(':','.')); const endMinutes=Number(form.startTime.slice(0,2))*60+Number(form.startTime.slice(3))+Number(form.duration);
    const conflicts=(state.plannerEvents||[]).filter(e=>e.date===form.date).some(e=>{const a=Number(e.startTime.slice(0,2))*60+Number(e.startTime.slice(3));const b=a+Number(e.duration||60);const s=Number(form.startTime.slice(0,2))*60+Number(form.startTime.slice(3));return s<b&&endMinutes>a});
    if(conflicts&&!window.confirm('This time overlaps another planned activity. Add it anyway?'))return;
    const taskId=uid(); const deadline=`${prettyDate(form.date)} · ${form.startTime}`;
    const task={id:taskId,title:form.title,category:form.category,deadline,duration:Number(form.duration),importance:form.priority==='high'?5:form.priority==='medium'?3:2,priority:form.priority,done:false};
    const event={id:uid(),taskId,title:form.title,category:form.category,date:form.date,startTime:form.startTime,duration:Number(form.duration),priority:form.priority};
    setState(s=>{let reminders=s.reminders; if(form.createReminder){const sourceKey=`planner-${taskId}`;reminders=[{id:uid(),text:form.title,type:'Task',date:form.date,time:form.startTime,advance:form.advance,repeat:'Never',sourceType:'Planner',sourceKey},...reminders]};return {...s,tasks:[task,...s.tasks],plannerEvents:[...(s.plannerEvents||[]),event],reminders,taskHistory:[{id:uid(),task:form.title,action:'Scheduled',meta:`${form.category} · ${prettyDate(form.date)} ${form.startTime}`,time:'Just now'},...(s.taskHistory||[])]}});
    setOpen(false);
  };
  const weekDays=['Monday','Tuesday','Wednesday','Thursday','Friday']; const eventsByDay=weekDays.map(day=>{const events=(state.plannerEvents||[]).filter(e=>new Date(`${e.date}T00:00:00`).toLocaleDateString('en-US',{weekday:'long'})===day);return [day,events]});
  return <section className="panel"><div className="panel-head"><div><span className="eyebrow">{title}</span><h2 className="panel-title">Balanced around your commitments</h2></div>{!daily&&<button className="primary" onClick={()=>setOpen(true)}>+ Add task</button>}</div>{daily?<div className="planner-grid">{blocks.map((b,i)=><div className="planner-block" key={i}><span>{b[0]}</span><b>{b[1]}</b><small>No conflict detected</small></div>)}</div>:<div className="planner-grid">{eventsByDay.map(([day,events],i)=><div className="planner-block weekly-block" key={day}><span>{day}</span>{events.length?events.sort((a,b)=>a.startTime.localeCompare(b.startTime)).map(e=><div className="weekly-event" key={e.id}><b>{e.title}</b><small>{prettyDate(e.date)} · {e.startTime} · {e.duration} min</small></div>):<><b>{tasks[i%Math.max(1,tasks.length)]?.title||'Open focus block'}</b><small>Primary focus</small></>}</div>)}</div>}{open&&<PlannerTaskModal onClose={()=>setOpen(false)} onSave={addPlanner}/>}</section>;
}

function PlannerTaskModal({onClose,onSave}){
  const tomorrow=new Date(Date.now()+86400000); const [form,setForm]=useState({title:'',category:'College',date:isoDate(tomorrow),startTime:'18:00',duration:'60',priority:'high',createReminder:true,advance:'30 minutes before'});
  const change=(k,v)=>setForm(f=>({...f,[k]:v}));
  return <div className="modal-backdrop" onMouseDown={onClose}><div className="modal-panel" onMouseDown={e=>e.stopPropagation()}><div className="panel-head"><div><span className="eyebrow">WEEKLY PLANNER</span><h3>Add task to planner</h3></div><button className="row-icon" onClick={onClose}>×</button></div><div className="form-grid"><label>Task<input value={form.title} onChange={e=>change('title',e.target.value)} placeholder="DSA Practice"/></label><label>Category<select value={form.category} onChange={e=>change('category',e.target.value)}>{['College','Study','Project','Personal','Finance'].map(x=><option key={x}>{x}</option>)}</select></label><label>Day<input value={new Date(`${form.date}T00:00:00`).toLocaleDateString('en-US',{weekday:'long'})} readOnly/></label><label>Date<input type="date" value={form.date} onChange={e=>change('date',e.target.value)}/></label><label>Start time<input type="time" value={form.startTime} onChange={e=>change('startTime',e.target.value)}/></label><label>Duration<select value={form.duration} onChange={e=>change('duration',e.target.value)}>{['30','45','60','90','120'].map(x=><option key={x} value={x}>{x} minutes</option>)}</select></label><label>Priority<select value={form.priority} onChange={e=>change('priority',e.target.value)}><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></label></div><label className="switch-row"><input type="checkbox" checked={form.createReminder} onChange={e=>change('createReminder',e.target.checked)}/> Create reminder</label>{form.createReminder&&<label className="modal-label">Notify<select value={form.advance} onChange={e=>change('advance',e.target.value)}>{['At the time','10 minutes before','30 minutes before','1 hour before','3 hours before','1 day before'].map(x=><option key={x}>{x}</option>)}</select></label>}<div className="modal-actions"><button className="secondary" onClick={onClose}>Cancel</button><button className="primary" disabled={!form.title.trim()||!form.date||!form.startTime} onClick={()=>onSave(form)}>Add to Planner</button></div></div></div>;
}

function ReminderModal({value,onClose,onSave}){
  const [form,setForm]=useState({...value});
  const change=(k,v)=>setForm(f=>({...f,[k]:v}));
  return <div className="modal-backdrop" onMouseDown={onClose}><div className="modal-panel" onMouseDown={e=>e.stopPropagation()}><div className="panel-head"><div><span className="eyebrow">SMART REMINDER</span><h3>{value.id?'Edit reminder':'Create reminder'}</h3></div><button className="row-icon" onClick={onClose}>×</button></div><div className="form-grid"><label>Title<input value={form.text||''} onChange={e=>change('text',e.target.value)}/></label><label>Type<select value={form.type||'Task'} onChange={e=>change('type',e.target.value)}>{['Task','Deadline','Document','Finance','Personal'].map(x=><option key={x}>{x}</option>)}</select></label><label>Date<input type="date" value={form.date||isoDate()} onChange={e=>change('date',e.target.value)}/></label><label>Time<input type="time" value={form.time||'09:00'} onChange={e=>change('time',e.target.value)}/></label><label>Notify me<select value={form.advance||'At the time'} onChange={e=>change('advance',e.target.value)}>{['At the time','10 minutes before','30 minutes before','1 hour before','3 hours before','1 day before','2 days before','1 week before'].map(x=><option key={x}>{x}</option>)}</select></label><label>Repeat<select value={form.repeat||'Never'} onChange={e=>change('repeat',e.target.value)}>{['Never','Daily','Weekly','Monthly'].map(x=><option key={x}>{x}</option>)}</select></label></div>{form.sourceType&&<div className="quote-box"><span>↗</span><p>Source: {form.sourceType}</p></div>}<div className="modal-actions"><button className="secondary" onClick={onClose}>Cancel</button><button className="primary" disabled={!form.text?.trim()||!form.date||!form.time} onClick={()=>onSave(form)}>Save Reminder</button></div></div></div>;
}

function Finance({state,setState,onVoice}){
  const [tab,setTab]=useState('Budget'); const tabs=['Budget','Expenses','Savings','Spending Analysis','Saving Goals','Monthly Progress','Recommendations']; const [title,setTitle]=useState(''); const [amount,setAmount]=useState(''); const [why,setWhy]=useState('');
  const expenses=state.expenses.reduce((s,e)=>s+e.amount,0); const income=state.income.reduce((s,e)=>s+e.amount,0); const left=state.budget-expenses; const categories=useMemo(()=>Object.entries(state.expenses.reduce((a,e)=>({...a,[e.category]:(a[e.category]||0)+e.amount}),{})).sort((a,b)=>b[1]-a[1]),[state.expenses]);
  const categorize=t=>/uber|bus|cab|fuel|metro/i.test(t)?'Transport':/lunch|food|coffee|cafe|restaurant/i.test(t)?'Food':/book|course|college|notebook/i.test(t)?'Education':/netflix|movie|spotify|game/i.test(t)?'Entertainment':'Other';
  const add=()=>{const n=Number(amount);if(!title.trim()||!n)return;const category=categorize(title);const avg=expenses/Math.max(1,state.expenses.length);setState(s=>({...s,expenses:[{id:uid(),title:title.trim(),amount:n,category,date:'Just now',anomaly:n>avg*3},...s.expenses],activity:[{id:uid(),icon:'₹',title:'Expense categorized',meta:`${title.trim()} → ${category}`},...s.activity].slice(0,6)}));setTitle('');setAmount('')};
  const now=new Date(); const day=Math.max(1,now.getDate()); const daysInMonth=new Date(now.getFullYear(),now.getMonth()+1,0).getDate(); const projected=Math.round(expenses/day*daysInMonth); const gap=Math.max(0,state.savingGoalMonthly-state.savingsCurrent); const transfer=Math.min(gap,Math.max(0,Math.min(1000,Math.floor(left/500)*500))); const top=categories[0]||['N/A',0]; const previousSaved=state.savingsHistory.at(-2)||0; const savingTrend=previousSaved?Math.round((state.savingsCurrent-previousSaved)/previousSaved*100):0;
  const addSuggestedSavings=()=>{if(transfer<=0)return;setState(s=>({...s,savingsCurrent:s.savingsCurrent+transfer,savingsHistory:s.savingsHistory.map((v,i)=>i===s.savingsHistory.length-1?v+transfer:v),activity:[{id:uid(),icon:'◉',title:'Savings contribution added',meta:money(transfer)},...s.activity].slice(0,6)}))};
  return <><AppTop title="Finance" subtitle="Budget, expenses, savings, spending analysis, saving goals and budget-aware recommendations." onVoice={onVoice}><button className="primary" onClick={()=>setTab('Expenses')}>+ Add expense</button></AppTop><div className="grid-4"><Stat label="INCOME" value={money(income)} note="this month"/><Stat label="EXPENSES" value={money(expenses)} note="recorded"/><Stat label="BUDGET LEFT" value={money(left)} note={`${Math.round(expenses/state.budget*100)}% used`}/><Stat label="SAVED" value={money(state.savingsCurrent)} note="this month"/></div><div className="module-tabs">{tabs.map(t=><button key={t} className={tab===t?'selected':''} onClick={()=>setTab(t)}>{t}</button>)}</div>
    {tab==='Budget'&&<section className="panel"><span className="eyebrow">MONTHLY BUDGET</span><h2 className="panel-title">Spend with context</h2><div className="budget-hero"><div><strong>{money(left)}</strong><span>remaining of {money(state.budget)}</span></div><Progress value={Math.min(100,expenses/state.budget*100)}/></div>{categories.map(([c,v])=><div className="category-row" key={c}><span>{c}</span><Progress value={Math.min(100,v/state.budget*100)}/><b>{money(v)}</b></div>)}</section>}
    {tab==='Expenses'&&<section className="panel"><span className="eyebrow">EXPENSES + AUTO CATEGORIZATION</span><div className="task-input"><input value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Uber, Starbucks, DSA book"/><input value={amount} onChange={e=>setAmount(e.target.value)} placeholder="₹ amount"/><button className="primary" onClick={add}>Add + Categorize</button></div>{state.expenses.map(e=><div className="list-row" key={e.id}><div className="file-badge">₹</div><div className="grow"><b>{e.title}</b><small>{e.category} · {e.date}</small></div>{e.anomaly&&<span className="anomaly">Unusual</span>}<strong>{money(e.amount)}</strong></div>)}</section>}
    {tab==='Savings'&&<section className="panel"><span className="eyebrow">SAVINGS TRACKER</span><h2 className="panel-title">Everything you save, inside Finance</h2><div className="grid-4 savings-inline-stats"><Stat label="AMOUNT SAVED" value={money(state.savingsCurrent)} note="this month"/><Stat label="MONTHLY GOAL" value={money(state.savingGoalMonthly)} note="target"/><Stat label="SAVING PERCENTAGE" value={`${Math.round(state.savingsCurrent/state.savingGoalMonthly*100)}%`} note="goal achieved"/><Stat label="REMAINING" value={money(Math.max(0,state.savingGoalMonthly-state.savingsCurrent))} note="to monthly goal"/></div><div className="savings-progress-card"><MetricDetail title="Amount Saved" value={Math.min(100,Math.round(state.savingsCurrent/state.savingGoalMonthly*100))} note={`${money(state.savingsCurrent)} saved of ${money(state.savingGoalMonthly)} this month.`}/></div><div className="grid-3 savings-detail-grid"><div className="mini-metric"><small>PREVIOUS MONTH</small><b>{money(previousSaved)}</b><small>{savingTrend>=0?`↑ ${savingTrend}% vs previous month`:`↓ ${Math.abs(savingTrend)}% vs previous month`}</small></div><div className="mini-metric"><small>SAVINGS STREAK</small><b>5 mo</b><small>consistent contributions</small></div><div className="mini-metric"><small>FUTURE PROJECTION</small><b>{money(Math.round(state.savingsCurrent/Math.max(1,day)*daysInMonth))}</b><small>estimated month-end savings</small></div></div><h3 className="subsection-title">Goal-based saving progress</h3>{state.savingGoals.map(g=><div className="goal-card" key={g.id}><div className="panel-head"><div><b>{g.title}</b><small>{money(g.saved)} of {money(g.target)} · target {g.deadline}</small></div><span className="tag">{Math.round(g.saved/g.target*100)}%</span></div><Progress value={g.saved/g.target*100}/></div>)}<button className="primary top-gap" onClick={()=>setState(s=>({...s,savingsCurrent:s.savingsCurrent+500,savingsHistory:s.savingsHistory.map((v,i)=>i===s.savingsHistory.length-1?v+500:v)}))}>+ Add ₹500 savings</button></section>}
    {tab==='Spending Analysis'&&<section className="panel"><span className="eyebrow">SPENDING ANALYSIS</span><h2 className="panel-title">Where your money goes</h2><div className="chart-bars">{categories.map(([c,v])=><div key={c}><span>{c}</span><i style={{height:`${Math.max(20,Math.min(180,v/8))}px`}}/><b>{money(v)}</b></div>)}</div></section>}
    {tab==='Saving Goals'&&<GoalFinance state={state} setState={setState}/>} 
    {tab==='Monthly Progress'&&<section className="panel"><span className="eyebrow">MONTHLY SAVINGS PROGRESS</span><h2 className="panel-title">Your saving rhythm</h2><div className="chart-bars wide">{state.savingsHistory.map((v,i)=><div key={i}><span>{['Mar','Apr','May','Jun','Jul','Aug'][i]}</span><i style={{height:`${Math.max(35,v/30)}px`}}/><b>{money(v)}</b></div>)}</div></section>}
    {tab==='Recommendations'&&<section className="panel"><span className="eyebrow">BUDGET-AWARE RECOMMENDATIONS</span><h2 className="panel-title">Actionable money nudges</h2><div className="money-nudges">
      <div className="money-nudge"><span className="feature-icon small">🎯</span><div className="grow"><b>{gap>0?'Move closer to your savings goal':'Monthly savings goal reached'}</b><p>{gap>0&&transfer>0?`You can move ${money(transfer)} from your available budget and reduce the remaining savings gap to ${money(Math.max(0,gap-transfer))}.`:`You have ${money(gap)} left for this month's target. Keep your next contribution aligned with your available budget.`}</p><div className="nudge-actions">{transfer>0&&<button className="primary" onClick={addSuggestedSavings}>Add {money(transfer)} to Savings</button>}<button className="link-button" onClick={()=>setWhy(why==='saving'?'':'saving')}>Why this?</button></div>{why==='saving'&&<small className="why-note">Savings target {money(state.savingGoalMonthly)} · saved {money(state.savingsCurrent)} · budget available {money(left)}.</small>}</div></div>
      <div className="money-nudge"><span className="feature-icon small">{projected>state.budget?'⚠️':'📊'}</span><div className="grow"><b>{projected>state.budget?'Spending may exceed your budget':'Your current spending pace is manageable'}</b><p>{projected>state.budget?`At the current pace, month-end spending is projected near ${money(projected)}. Consider reducing discretionary spending by about ${money(projected-state.budget)}.`:`At the current pace, projected month-end spending is around ${money(projected)}, which remains within your ${money(state.budget)} budget.`}</p><div className="nudge-actions"><button className="secondary" onClick={()=>setTab('Spending Analysis')}>View Forecast</button><button className="link-button" onClick={()=>setWhy(why==='forecast'?'':'forecast')}>Why this?</button></div>{why==='forecast'&&<small className="why-note">Projection uses recorded spending divided by days elapsed, multiplied by days in this month.</small>}</div></div>
      <div className="money-nudge"><span className="feature-icon small">↘</span><div className="grow"><b>{top[0]} is your largest recorded category</b><p>{top[1]>0?`${money(top[1])} is concentrated in ${top[0]}. Review these transactions before deciding whether a category limit or spending adjustment would help.`:'Add expenses to receive category-specific recommendations.'}</p><div className="nudge-actions"><button className="secondary" onClick={()=>setTab('Expenses')}>View Expenses</button><button className="link-button" onClick={()=>setWhy(why==='category'?'':'category')}>Why this?</button></div>{why==='category'&&<small className="why-note">Top category {top[0]} · {money(top[1])}. Savings are {savingTrend>=0?`${savingTrend}% above`:`${Math.abs(savingTrend)}% below`} the previous recorded month.</small>}</div></div>
    </div></section>}
  </>;
}
function GoalFinance({state,setState}){return <section className="panel"><span className="eyebrow">SAVING GOALS</span><h2 className="panel-title">Goal-based saving progress</h2>{state.savingGoals.map(g=>{const pct=Math.round(g.saved/g.target*100);return <div className="goal-card" key={g.id}><div className="panel-head"><div><b>{g.title}</b><small>{money(g.saved)} of {money(g.target)} · {g.deadline}</small></div><span className="tag">{pct}%</span></div><Progress value={pct}/><button className="link-button" onClick={()=>setState(s=>({...s,savingGoals:s.savingGoals.map(x=>x.id===g.id?{...x,saved:Math.min(x.target,x.saved+1000)}:x)}))}>Add ₹1,000 contribution</button></div>})}</section>}

function Documents({state,setState,onVoice}){
  const [tab,setTab]=useState('Upload'); const tabs=['Upload','AI Categorization','OCR / Text Extraction','Important Dates','Chat with Documents','Search']; const inputRef=useRef(null); const [query,setQuery]=useState(''); const [selected,setSelected]=useState(state.documents[0]?.id||null); const [question,setQuestion]=useState(''); const [answer,setAnswer]=useState(''); const [processing,setProcessing]=useState(''); const [reminderDraft,setReminderDraft]=useState(null); const [preview,setPreview]=useState(null);
  const upload=async e=>{const file=e.target.files?.[0];if(!file)return;const name=file.name;const ext=(name.split('.').pop()||'').toLowerCase();const allowed=['pdf','docx','txt','jpg','jpeg','png'];if(!allowed.includes(ext)||file.size>15*1024*1024){window.alert('Please choose PDF, DOCX, TXT, JPG or PNG up to 15 MB.');e.target.value='';return;}const id=uid();const fileKey=`doc-${id}`;const category=/assignment|semester|college|notes/i.test(name)?'College':/intern|report/i.test(name)?'Internship':/resume|cv/i.test(name)?'Resume':'Other';setProcessing(name);try{await saveFileBlob(fileKey,file);let extractedText='';let extractionError='';try{extractedText=await extractTextFromFile(file)}catch(err){extractionError='Text extraction could not be completed in this browser.'}const dates=extractDates(extractedText);const summary=compactSummary(extractedText,name);const item={id,name,category,size:`${Math.max(.1,file.size/1024/1024).toFixed(1)} MB`,summary,dates,extracted:!!extractedText,extractedText,extractionError,fileKey,mime:file.type,uploadedAt:new Date().toISOString()};setState(s=>({...s,documents:[item,...s.documents],activity:[{id:uid(),icon:'□',title:'Document uploaded',meta:`${name}${extractedText?' · text extracted':''}`},...s.activity].slice(0,6)}));setSelected(id)}finally{setProcessing('');e.target.value=''}};
  const doc=state.documents.find(d=>d.id===selected); const search=state.documents.filter(d=>(d.name+' '+d.category+' '+d.summary+' '+(d.extractedText||'')).toLowerCase().includes(query.toLowerCase()));
  const ask=()=>{
    if(!question.trim()||!doc)return;
    const q=question.trim().toLowerCase(); const text=(doc.extractedText||'').replace(/\s+/g,' ').trim();
    if(!text){setAnswer(`I couldn't find readable text in ${doc.name}. Upload a text-based PDF, DOCX or TXT file, or connect OCR for scanned documents.`);return;}
    const sentences=(text.match(/[^.!?]+[.!?]?/g)||[]).map(x=>x.trim()).filter(Boolean);
    const stop=new Set(['what','when','where','which','who','why','how','is','are','was','were','the','a','an','of','to','in','on','for','this','that','document','pdf','file','tell','me','give','show']);
    const terms=q.replace(/[^a-z0-9\s]/g,' ').split(/\s+/).filter(w=>w.length>2&&!stop.has(w));
    const ranked=sentences.map((sentence,i)=>{const low=sentence.toLowerCase();let score=terms.reduce((n,t)=>n+(low.includes(t)?2:0),0);if(/deadline|due|submit|submission/.test(q)&&/deadline|due|submit|submission|date/.test(low))score+=8;if(/topic|cover|about|content|concept/.test(q)&&/topic|include|cover|concept|chapter/.test(low))score+=4;if(/requirement|instruction|rule|format/.test(q)&&/require|must|instruction|format|submit/.test(low))score+=5;return {sentence,score,i}}).sort((a,b)=>b.score-a.score||a.i-b.i);
    if(/summari[sz]e|summary|overview|insight/.test(q)){setAnswer(compactSummary(text,doc.name));return;}
    if(/deadline|due date|when.*due|submission date/.test(q)){const hits=ranked.filter(x=>x.score>=8).slice(0,3).map(x=>x.sentence);setAnswer(hits.length?hits.join(' '):(doc.dates.length?`The important date detected in ${doc.name} is ${doc.dates.join(', ')}.`:`I couldn't find a deadline in ${doc.name}.`));return;}
    const hits=ranked.filter(x=>x.score>0).slice(0,4).map(x=>x.sentence);
    setAnswer(hits.length?hits.join(' '):`I couldn't find this information in ${doc.name}.`);
  };
  const download=async d=>{const blob=await getFileBlob(d.fileKey);if(!blob){window.alert('The original demo seed file is not stored in this browser. Upload a file to enable original download.');return;}downloadBlob(blob,d.name)};
  const openPreview=async d=>{const blob=await getFileBlob(d.fileKey);if(blob){const url=URL.createObjectURL(blob);setPreview({name:d.name,url,type:blob.type});}else if(d.extractedText){setPreview({name:d.name,text:d.extractedText});}else window.alert('No preview source is available for this demo document.')};
  const remove=async d=>{if(!window.confirm(`Delete ${d.name}?`))return;await deleteFileBlob(d.fileKey);setState(s=>({...s,documents:s.documents.filter(x=>x.id!==d.id),reminders:s.reminders.filter(r=>r.sourceKey!==`document-${d.id}`)}));if(selected===d.id)setSelected(state.documents.find(x=>x.id!==d.id)?.id||null)};
  const addReminder=(d,date)=>{const key=`document-${d.id}-${date}`;const existing=state.reminders.find(r=>r.sourceKey===key);setReminderDraft(existing?{...existing,date:existing.date||isoDate(),time:existing.time||'09:00'}:{text:`${d.name}: ${date}`,type:'Document',date:dateToISO(date),time:'09:00',advance:'1 day before',repeat:'Never',sourceType:d.name,sourceKey:key})};
  const saveReminder=form=>{setState(s=>{const duplicate=s.reminders.find(r=>r.id!==form.id&&r.sourceKey===form.sourceKey);const entry={...form,id:form.id||duplicate?.id||uid()};return {...s,reminders:duplicate?s.reminders.map(r=>r.id===duplicate.id?entry:r):form.id?s.reminders.map(r=>r.id===form.id?entry:r):[entry,...s.reminders]}});setReminderDraft(null)};
  return <><AppTop title="Documents" subtitle="Upload, categorize, extract, search, detect important dates and chat intelligently with your documents." onVoice={onVoice}><button className="primary" onClick={()=>inputRef.current?.click()}>+ Upload document</button><input ref={inputRef} hidden type="file" accept=".pdf,.docx,.txt,.jpg,.jpeg,.png" onChange={upload}/></AppTop><div className="module-tabs document-tabs">{tabs.map(t=><button key={t} className={`${tab===t?'selected':''} ${t==='Search'?'search-tab':''}`} onClick={()=>setTab(t)}>{t}</button>)}</div>
    {tab==='Upload'&&<section className="panel"><div className="upload-zone" onClick={()=>inputRef.current?.click()}><div className="upload-icon">⇧</div><h3>{processing?`Processing ${processing}…`:'Drop your life into one searchable place.'}</h3><p>PDF · DOCX · TXT · JPG · PNG · max 15 MB</p><button className="primary" disabled={!!processing}>{processing?'Extracting…':'Choose file'}</button></div><div className="document-grid">{state.documents.map(d=><div className="doc-card" key={d.id}><button className="doc-card-main" onClick={()=>{setSelected(d.id);setTab('Chat with Documents')}}><div className="file-badge">{d.name.toLowerCase().endsWith('.pdf')?'PDF':'DOC'}</div><b>{d.name}</b><small>{d.category} · {d.size}</small><small>{d.extracted?'✓ Text extracted':d.extractionError||'Metadata ready'}</small></button><div className="doc-actions"><button onClick={()=>openPreview(d)}>Preview</button><button onClick={()=>download(d)}>Download</button><button onClick={()=>{setSelected(d.id);setTab('OCR / Text Extraction')}}>Text</button><button onClick={()=>{setSelected(d.id);setTab('Chat with Documents')}}>Ask AI</button><button className="danger-text" onClick={()=>remove(d)}>Delete</button></div></div>)}</div></section>}
    {tab==='AI Categorization'&&<section className="panel"><span className="eyebrow">AI CATEGORIZATION</span><h2 className="panel-title">Auto-organized by meaning</h2>{state.documents.map(d=><div className="list-row" key={d.id}><div className="file-badge">AI</div><div className="grow"><b>{d.name}</b><small>Predicted category</small></div><span className="tag">{d.category}</span></div>)}</section>}
    {tab==='OCR / Text Extraction'&&<section className="panel"><span className="eyebrow">OCR / TEXT EXTRACTION</span><h2 className="panel-title">Turn files into useful text</h2><div className="document-selector">{state.documents.map(d=><button className={selected===d.id?'selected':''} key={d.id} onClick={()=>setSelected(d.id)}>{d.name}</button>)}</div>{doc&&<div className="extracted-panel"><div className="panel-head"><div><b>{doc.name}</b><small>{doc.extracted?'Text extracted and searchable':doc.extractionError||'No extracted text available'}</small></div>{doc.extractedText&&<button className="secondary" onClick={()=>navigator.clipboard?.writeText(doc.extractedText)}>Copy Text</button>}</div><pre>{doc.extractedText||'No readable text is available for this document yet. PDF, DOCX and TXT uploads are extracted in-browser; scanned image OCR is reserved for the production OCR service.'}</pre></div>}</section>}

    {tab==='Search'&&<section className="panel"><span className="eyebrow">SEARCH</span><h2 className="panel-title">Filename + category + indexed content</h2><input className="full-input" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search internship, DSA, timetable…"/>{search.map(d=><div className="list-row" key={d.id}><div className="file-badge">⌕</div><div className="grow"><b>{d.name}</b><small>{d.category} · {d.summary}</small></div><button className="secondary compact-action" onClick={()=>{setSelected(d.id);setTab('OCR / Text Extraction')}}>Open text</button></div>)}</section>}
    {tab==='Important Dates'&&<section className="panel"><span className="eyebrow">IMPORTANT DATE EXTRACTION</span><h2 className="panel-title">Turn dates into actions</h2>{state.documents.map(d=><div className="goal-card" key={d.id}><b>{d.name}</b>{d.dates.length?d.dates.map(date=>{const exists=state.reminders.some(r=>r.sourceKey===`document-${d.id}-${date}`);return <div className="date-action" key={date}><span>{date}</span><button className={exists?'secondary reminder-added':'secondary'} onClick={()=>addReminder(d,date)}>{exists?'✓ Reminder Added':' + Reminder'}</button></div>}):<small className="muted">No important date detected.</small>}</div>)}</section>}
    {tab==='Chat with Documents'&&<section className="panel"><span className="eyebrow">CHAT WITH DOCUMENTS</span><h2 className="panel-title">Grounded document Q&A</h2><div className="document-selector">{state.documents.map(d=><button className={selected===d.id?'selected':''} key={d.id} onClick={()=>setSelected(d.id)}>{d.name}</button>)}</div><div className="chat-input"><input value={question} onChange={e=>setQuestion(e.target.value)} onKeyDown={e=>e.key==='Enter'&&ask()} placeholder="Ask: summarize this, what is the deadline…"/><button className="primary" onClick={ask}>Ask</button></div>{answer&&<div className="summary-card"><span className="eyebrow">DOCUMENT ANSWER</span><p>{answer}</p><div className="answer-source">Source: <b>{doc?.name}</b></div>{doc?.dates?.length>0&&<button className="secondary top-gap" onClick={()=>addReminder(doc,doc.dates[0])}>+ Create Reminder</button>}</div>}</section>}
    {reminderDraft&&<ReminderModal value={reminderDraft} onClose={()=>setReminderDraft(null)} onSave={saveReminder}/>}
    {preview&&<div className="modal-backdrop" onMouseDown={()=>{if(preview.url)URL.revokeObjectURL(preview.url);setPreview(null)}}><div className="modal-panel preview-modal" onMouseDown={e=>e.stopPropagation()}><div className="panel-head"><div><span className="eyebrow">DOCUMENT PREVIEW</span><h3>{preview.name}</h3></div><button className="row-icon" onClick={()=>{if(preview.url)URL.revokeObjectURL(preview.url);setPreview(null)}}>×</button></div>{preview.url?<iframe title={preview.name} src={preview.url}/>:<pre className="preview-text">{preview.text}</pre>}</div></div>}
  </>;
}

function Personal({state,setState,onVoice}){
  const [tab,setTab]=useState('Shopping List'); const tabs=['Shopping List','Personal Requirements','Goals','Notes','Reminders']; const [text,setText]=useState(''); const add=type=>{if(!text.trim())return;setState(s=>({...s,personal:[{id:uid(),title:text.trim(),type,done:false},...s.personal]}));setText('')};
  return <><AppTop title="Personal" subtitle="Shopping list, requirements, goals, notes and reminders — the small things that keep life moving." onVoice={onVoice}><button className="primary" onClick={()=>add(tab.replace(' List',''))}>+ Add item</button></AppTop><div className="module-tabs">{tabs.map(t=><button key={t} className={tab===t?'selected':''} onClick={()=>setTab(t)}>{t}</button>)}</div><section className="panel"><span className="eyebrow">{tab}</span><div className="task-input"><input value={text} onChange={e=>setText(e.target.value)} onKeyDown={e=>e.key==='Enter'&&add(tab.replace(' List',''))} placeholder={`Add to ${tab.toLowerCase()}…`}/><button className="primary" onClick={()=>add(tab.replace(' List',''))}>Add</button></div>{tab==='Goals'?state.goals.map(g=><div className="goal-card" key={g.id}><div className="panel-head"><div><b>{g.title}</b><small>{g.category}</small></div><span className="tag">{g.progress}%</span></div><Progress value={g.progress}/></div>):tab==='Reminders'?state.reminders.map(r=><div className="list-row" key={r.id}><span className="feature-icon small">🔔</span><div className="grow"><b>{r.text}</b><small>{r.type}</small></div></div>):state.personal.filter(p=>tab==='Shopping List'?p.type==='Shopping':tab==='Personal Requirements'?p.type==='Requirement':tab==='Notes'?p.type==='Notes':true).map(p=><div className={`list-row ${p.done?'done':''}`} key={p.id}><button className="check" onClick={()=>setState(s=>({...s,personal:s.personal.map(x=>x.id===p.id?{...x,done:!x.done}:x)}))}>{p.done?'✓':''}</button><div className="grow"><b>{p.title}</b><small>{p.type}</small></div><button className="row-icon" onClick={()=>setState(s=>({...s,personal:s.personal.filter(x=>x.id!==p.id)}))}>×</button></div>)}</section></>;
}

function Growth({state,setState,onVoice}){
  const tabs=['Daily Consistency','Weekly Consistency','Monthly Progress','Task Completion Rate','Study Progress','Goal Progress','Habit Streaks','Productivity Score','Growth Comparison']; const [tab,setTab]=useState(tabs[0]); const completed=state.tasks.filter(t=>t.done).length; const completion=Math.round(completed/Math.max(1,state.tasks.length)*100); const goalAvg=Math.round(state.goals.reduce((s,g)=>s+g.progress,0)/Math.max(1,state.goals.length)); const daily=78; const weekly=82; const productivity=Math.round((completion*.30)+(weekly*.25)+(goalAvg*.25)+(84*.20));
  return <><AppTop title="Growth & Consistency" subtitle="Daily consistency, weekly consistency, monthly progress, completion rate, study progress, goals, habits and growth comparison." onVoice={onVoice}/><div className="grid-4"><Stat label="DAILY CONSISTENCY" value={`${daily}%`} note="today"/><Stat label="WEEKLY CONSISTENCY" value={`${weekly}%`} note="+6% vs last week"/><Stat label="TASK COMPLETION" value={`${completion}%`} note={`${completed}/${state.tasks.length} tasks`}/><Stat label="PRODUCTIVITY SCORE" value={`${productivity}%`} note="application-specific score"/></div><div className="module-tabs multi">{tabs.map(t=><button key={t} className={tab===t?'selected':''} onClick={()=>setTab(t)}>{t}</button>)}</div>
    {tab==='Daily Consistency'&&<MetricDetail title="Daily Consistency" value={daily} note="Built from planned actions, completed tasks, habits and goal contributions."/>}
    {tab==='Weekly Consistency'&&<section className="panel"><span className="eyebrow">WEEKLY CONSISTENCY</span><h2 className="panel-title">Your seven-day rhythm</h2><div className="chart-bars wide">{[68,74,71,80,84,78,82].map((v,i)=><div key={i}><span>{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i]}</span><i style={{height:`${v*1.6}px`}}/><b>{v}%</b></div>)}</div></section>}
    {tab==='Monthly Progress'&&<section className="panel"><span className="eyebrow">MONTHLY PROGRESS</span><h2 className="panel-title">Four-week growth view</h2><div className="chart-bars wide">{[64,71,76,82].map((v,i)=><div key={i}><span>Week {i+1}</span><i style={{height:`${v*1.8}px`}}/><b>{v}%</b></div>)}</div></section>}
    {tab==='Task Completion Rate'&&<MetricDetail title="Task Completion Rate" value={completion} note={`${completed} completed out of ${state.tasks.length} tracked tasks.`}/>} 
    {tab==='Study Progress'&&<MetricDetail title="Study Progress" value={74} note="Based on study tasks, assignments and planned learning blocks in this frontend demo."/>}
    {tab==='Goal Progress'&&<section className="panel"><span className="eyebrow">GOAL PROGRESS</span><h2 className="panel-title">What is moving forward</h2>{state.goals.map(g=><div className="goal-card" key={g.id}><div className="panel-head"><b>{g.title}</b><span className="tag">{g.progress}%</span></div><Progress value={g.progress}/></div>)}</section>}
    {tab==='Habit Streaks'&&<section className="panel"><span className="eyebrow">HABIT STREAKS</span><h2 className="panel-title">Consistency compounds</h2><div className="grid-4">{state.habits.map(h=><button className={`mini-metric habit ${h.today?'active':''}`} key={h.id} onClick={()=>setState(s=>({...s,habits:s.habits.map(x=>x.id===h.id?{...x,today:!x.today,streak:!x.today?x.streak+1:Math.max(0,x.streak-1)}:x)}))}><b>{h.streak}</b><small>{h.title} · {h.today?'done today':'tap to log'}</small></button>)}</div></section>}
    {tab==='Productivity Score'&&<MetricDetail title="Productivity Score" value={productivity} note="Weighted from completion, consistency, goal progress and habit adherence. This is an application metric, not a clinical or scientific score."/>}
    {tab==='Growth Comparison'&&<section className="panel"><span className="eyebrow">GROWTH COMPARISON</span><h2 className="panel-title">This week vs last week</h2><div className="comparison-grid">{[['Task completion','+12%'],['Study consistency','+8%'],['Savings','+10%'],['Goal progress','+6%']].map(x=><div className="comparison-card" key={x[0]}><span>{x[0]}</span><strong>{x[1]}</strong><small>improvement</small></div>)}</div></section>}
  </>;
}
function MetricDetail({title,value,note}){return <section className="panel metric-detail"><span className="eyebrow">{title.toUpperCase()}</span><div className="metric-ring" style={{background:`conic-gradient(var(--purple) 0 ${value}%,var(--bg) ${value}% 100%)`}}><strong>{value}%</strong></div><h2>{title}</h2><p className="muted">{note}</p><Progress value={value}/></section>}

function Savings({state,setState,onVoice}){
  const [tab,setTab]=useState('Amount Saved'); const tabs=['Amount Saved','Monthly Saving Goal','Saving Percentage','Previous Month Comparison','Savings Streak','Goal-based Saving Progress','Future Projection']; const prev=state.savingsHistory[state.savingsHistory.length-2]||0; const pct=Math.round(state.savingsCurrent/state.savingGoalMonthly*100); const diff=prev?((state.savingsCurrent-prev)/prev*100):0;
  return <><AppTop title="Savings Tracker" subtitle="Amount saved, goals, percentages, comparisons, streaks, goal progress and future projection." onVoice={onVoice}><button className="primary" onClick={()=>setState(s=>({...s,savingsCurrent:s.savingsCurrent+500,savingsHistory:[...s.savingsHistory.slice(0,-1),s.savingsCurrent+500]}))}>+ Save ₹500</button></AppTop><div className="grid-4"><Stat label="AMOUNT SAVED" value={money(state.savingsCurrent)} note="this month"/><Stat label="MONTHLY GOAL" value={money(state.savingGoalMonthly)} note="target"/><Stat label="SAVING PERCENTAGE" value={`${pct}%`} note="goal achieved"/><Stat label="SAVINGS STREAK" value="5 mo" note="consistent contributions"/></div><div className="module-tabs multi">{tabs.map(t=><button key={t} className={tab===t?'selected':''} onClick={()=>setTab(t)}>{t}</button>)}</div>
    {tab==='Amount Saved'&&<MetricDetail title="Amount Saved" value={Math.min(100,pct)} note={`${money(state.savingsCurrent)} saved this month.`}/>} 
    {tab==='Monthly Saving Goal'&&<section className="panel"><span className="eyebrow">MONTHLY SAVING GOAL</span><h2 className="panel-title">{money(state.savingGoalMonthly)}</h2><Progress value={pct}/><div className="quote-box"><span>◉</span><p>{money(Math.max(0,state.savingGoalMonthly-state.savingsCurrent))} remaining to hit the monthly goal.</p></div></section>}
    {tab==='Saving Percentage'&&<MetricDetail title="Saving Percentage" value={pct} note="Current savings divided by your monthly saving goal."/>}
    {tab==='Previous Month Comparison'&&<section className="panel"><span className="eyebrow">PREVIOUS MONTH COMPARISON</span><div className="comparison-grid"><div className="comparison-card"><span>Previous month</span><strong>{money(prev)}</strong></div><div className="comparison-card"><span>This month</span><strong>{money(state.savingsCurrent)}</strong></div><div className="comparison-card"><span>Change</span><strong>{diff>=0?'+':''}{diff.toFixed(1)}%</strong><small>{diff>=0?'improvement':'lower than last month'}</small></div></div></section>}
    {tab==='Savings Streak'&&<section className="panel"><span className="eyebrow">SAVINGS STREAK</span><h2 className="panel-title">5-month contribution streak</h2><div className="streak-dots">{[1,2,3,4,5,6].map((x,i)=><div className={i<5?'done':''} key={x}><span>{i<5?'✓':'·'}</span><small>{['Mar','Apr','May','Jun','Jul','Aug'][i]}</small></div>)}</div></section>}
    {tab==='Goal-based Saving Progress'&&<GoalFinance state={state} setState={setState}/>} 
    {tab==='Future Projection'&&<section className="panel"><span className="eyebrow">FUTURE PROJECTION</span><h2 className="panel-title">What steady saving can unlock</h2>{state.savingGoals.map(g=>{const remain=Math.max(0,g.target-g.saved);const monthly=Math.ceil(remain/6);return <Insight key={g.id} icon="◉">For {g.title}, {money(remain)} remains. Saving around {money(monthly)}/month for 6 months would close that gap.</Insight>})}</section>}
  </>;
}

function Assistant({state,setState,onVoice}){
  const [input,setInput]=useState(''); const [messages,setMessages]=useState([{from:'ai',text:'Hey! I’m MYSPHYRO AI. I can use your college, productivity, finance, documents, personal, growth and savings context. You can type or speak.'}]);
  const replyFor=text=>{const t=text.toLowerCase();const total=state.expenses.reduce((s,e)=>s+e.amount,0);const open=[...state.tasks].filter(x=>!x.done).sort((a,b)=>scoreTask(b)-scoreTask(a));if(/plan my day/.test(t))return `I’d protect your first focus block for ${open[0]?.title||'your top goal'}, then ${open[1]?.title||'a study block'}, while keeping your timetable conflicts clear.`;if(/what.*(next|do)/.test(t))return open[0]?`Do “${open[0].title}” next. Its current priority score is ${scoreTask(open[0])}/99 because of deadline, importance and effort.`:'Your task list is clear — move an active goal forward.';if(/afford|budget/.test(t))return `You have ${money(state.budget-total)} left from a ${money(state.budget)} budget. Upcoming bills should be considered before discretionary spending.`;if(/saved|saving/.test(t))return `You have saved ${money(state.savingsCurrent)} this month, ${Math.round(state.savingsCurrent/state.savingGoalMonthly*100)}% of your monthly goal.`;if(/consistent|growth|productive/.test(t))return 'Your weekly consistency is 82%, up around 6% from last week in this demo dataset.';if(/document|summarize/.test(t))return state.documents[0]?`${state.documents[0].name}: ${state.documents[0].summary}`:'Upload a document first.';if(/attendance/.test(t)){const avg=Math.round(state.attendance.reduce((s,a)=>s+a.present/a.total*100,0)/state.attendance.length);return `Your average tracked attendance is ${avg}%.`;}return 'I can plan your day, recommend the next task, review budget and savings, summarize tracked documents, check attendance, and explain your growth signals.'};
  const send=text=>{const q=(text??input).trim();if(!q)return;const reply=replyFor(q);setMessages(m=>[...m,{from:'user',text:q},{from:'ai',text:reply}]);setInput('');if('speechSynthesis'in window){window.speechSynthesis.cancel();window.speechSynthesis.speak(new SpeechSynthesisUtterance(reply));}};
  const quick=['Plan my day','What should I do next?','Can I afford this?','How much have I saved this month?','How consistent was I this week?','Summarize my first document'];
  return <><AppTop title="AI Assistant" subtitle="Voice + chat · natural conversation · contextual suggestions · frontend action support." onVoice={onVoice}><button className="secondary" onClick={onVoice}>🎙 Speak</button></AppTop><div className="assistant-layout"><section className="panel"><div className="chat-thread">{messages.map((m,i)=><div className={`chat-message ${m.from}`} key={i}><span>{m.from==='ai'?'✦':'You'}</span><p>{m.text}</p></div>)}</div><div className="quick-actions">{quick.map(q=><button key={q} onClick={()=>send(q)}>{q}</button>)}</div><div className="chat-input"><input value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>e.key==='Enter'&&send()} placeholder="Ask anything about your sphere…"/><button className="primary" onClick={()=>send()}>Send</button></div></section><aside className="panel side-insight"><div className="ai-avatar">✦</div><h3>Context loaded</h3><p><span>College</span><b>{state.assignments.length+state.exams.length} items</b></p><p><span>Open tasks</span><b>{state.tasks.filter(x=>!x.done).length}</b></p><p><span>Documents</span><b>{state.documents.length}</b></p><p><span>Budget left</span><b>{money(state.budget-state.expenses.reduce((s,e)=>s+e.amount,0))}</b></p><p><span>Saved</span><b>{money(state.savingsCurrent)}</b></p><div className="quote-box"><span>🎙</span><p>Speech recognition feeds the same intent/action handler used by chat.</p></div></aside></div></>;
}

function Profile({state,setState,onVoice}){
  const [form,setForm]=useState(state.user); const photoRef=useRef(null);
  const change=(key,value)=>setForm(f=>({...f,[key]:value}));
  const photo=e=>{const file=e.target.files?.[0];if(!file)return;if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>3*1024*1024)return;const reader=new FileReader();reader.onload=()=>change('photo',reader.result);reader.readAsDataURL(file);e.target.value=''};
  const save=()=>setState(s=>({...s,user:form}));
  return <><AppTop title="Profile" subtitle="Your identity, goals and the context MYSPHYRO uses to personalize your experience." onVoice={onVoice}><button className="primary" onClick={save}>Save changes</button></AppTop>
    <section className="panel profile-hero"><div className="profile-avatar">{form.photo?<img src={form.photo} alt="Profile"/>:<span>{form.name?.[0]||'U'}</span>}</div><div className="profile-hero-copy"><span className="eyebrow">YOUR MYSPHYRO IDENTITY</span><h2>{form.name}</h2><p>{form.course}{form.specialization?` · ${form.specialization}`:''} · {form.semester}</p><div className="profile-actions"><button className="secondary" onClick={()=>photoRef.current?.click()}>Change photo</button>{form.photo&&<button className="ghost" onClick={()=>change('photo','')}>Remove</button>}<input ref={photoRef} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={photo}/></div><small className="muted">JPG, PNG or WebP · up to 3 MB</small></div><div className="profile-snapshot"><span>🔥 <b>9</b><small>Day streak</small></span><span>✓ <b>{state.tasks.filter(t=>t.done).length}</b><small>Tasks done</small></span><span>🎯 <b>{Math.round(state.goals.reduce((a,g)=>a+g.progress,0)/Math.max(1,state.goals.length))}%</b><small>Goal progress</small></span></div></section>
    <div className="grid-2 profile-grid"><section className="panel"><span className="eyebrow">PERSONAL INFORMATION</span><h2 className="panel-title">About you</h2><div className="form-grid"><label>Name<input value={form.name||''} onChange={e=>change('name',e.target.value)}/></label><label>Email<input value={form.email||''} onChange={e=>change('email',e.target.value)}/></label><label>Phone<input value={form.phone||''} onChange={e=>change('phone',e.target.value)} placeholder="Phone number"/></label><label>College<input value={form.college||''} onChange={e=>change('college',e.target.value)}/></label><label>Course<input value={form.course||''} onChange={e=>change('course',e.target.value)}/></label><label>Specialization<input value={form.specialization||''} onChange={e=>change('specialization',e.target.value)}/></label><label>Year / Semester<input value={form.semester||''} onChange={e=>change('semester',e.target.value)}/></label><label>Current goal<input value={form.goal||''} onChange={e=>change('goal',e.target.value)}/></label></div><label className="profile-bio">Short bio<input value={form.bio||''} onChange={e=>change('bio',e.target.value)} placeholder="A little about you…"/></label></section>
    <section className="panel"><span className="eyebrow">AI PERSONALIZATION</span><h2 className="panel-title">How should MYSPHYRO help?</h2><div className="form-grid"><label>Primary focus<select value={form.primaryFocus||'Balanced'} onChange={e=>change('primaryFocus',e.target.value)}>{['College','Productivity','Finance','Growth','Balanced'].map(x=><option key={x}>{x}</option>)}</select></label><label>Productive time<select value={form.productiveTime||'Evening'} onChange={e=>change('productiveTime',e.target.value)}>{['Morning','Afternoon','Evening','Night'].map(x=><option key={x}>{x}</option>)}</select></label><label>Focus session<select value={form.focusSession||'60 min'} onChange={e=>change('focusSession',e.target.value)}>{['30 min','45 min','60 min','90 min'].map(x=><option key={x}>{x}</option>)}</select></label><label>AI assistance<select value={form.aiAssistance||'Balanced'} onChange={e=>change('aiAssistance',e.target.value)}>{['Minimal','Balanced','Proactive'].map(x=><option key={x}>{x}</option>)}</select></label></div><div className="quote-box"><span>✦</span><p>These preferences form part of your context layer so planning, reminders and recommendations can adapt to you.</p></div><div className="divider"/><span className="eyebrow">ACHIEVEMENTS</span><div className="achievement-grid"><div>🔥<b>Consistency</b><small>9 day streak</small></div><div>✓<b>Task Starter</b><small>{state.tasks.length} tracked tasks</small></div><div>🎯<b>Goal Builder</b><small>{state.goals.length} active goals</small></div><div>💰<b>Saver</b><small>{money(state.savingsCurrent)} this month</small></div></div></section></div></>}

function Settings({state,setState,onVoice}){
  const [tab,setTab]=useState('Appearance'); const tabs=['Appearance','Notifications','Security','Privacy','Account & Data']; const cfg=state.settings||initialState.settings; const setCfg=(key,value)=>setState(s=>({...s,settings:{...(s.settings||initialState.settings),[key]:value}}));
  const toggle=(key,label,description='Manage this preference for your MYSPHYRO experience.')=><label className="setting-row"><div><b>{label}</b><small>{description}</small></div><input type="checkbox" checked={!!cfg[key]} onChange={e=>setCfg(key,e.target.checked)}/></label>;
  const requestNotifications=async()=>{if(!('Notification'in window)){setCfg('notificationPermission','unsupported');return;}const permission=await Notification.requestPermission();setState(s=>({...s,settings:{...(s.settings||initialState.settings),notificationPermission:permission,deviceNotifications:permission==='granted'}}));if(permission==='granted')new Notification('MYSPHYRO notifications enabled',{body:'Pending-work reminders can now appear on this device while MYSPHYRO is running.'})};
  const sendTest=()=>{if(Notification.permission==='granted')new Notification('MYSPHYRO Reminder',{body:'Test successful — device notifications are working.'});else requestNotifications()};
  const exportData=()=>{const blob=new Blob([JSON.stringify({...state,user:{...state.user,photo:state.user.photo?'[profile image omitted]':''}},null,2)],{type:'application/json'});downloadBlob(blob,`mysphyro-export-${isoDate()}.json`)};
  return <><AppTop title="Settings" subtitle="Appearance, notifications, security, privacy, account and data controls." onVoice={onVoice}/><div className="module-tabs">{tabs.map(t=><button key={t} className={tab===t?'selected':''} onClick={()=>setTab(t)}>{t}</button>)}</div>
    {tab==='Appearance'&&<section className="panel"><span className="eyebrow">APPEARANCE</span><h2 className="panel-title">Choose your MYSPHYRO atmosphere</h2><div className="theme-options">{['minimal','aesthetic','cosmic'].map(t=><button key={t} className={state.theme===t?'selected':''} onClick={()=>setState(s=>({...s,theme:t}))}>{t}</button>)}</div><div className="quote-box"><span>◐</span><p>Your existing Minimal, Aesthetic and Cosmic themes stay exactly where they belong — in Settings.</p></div></section>}
    {tab==='Notifications'&&<section className="panel"><span className="eyebrow">NOTIFICATIONS</span><h2 className="panel-title">Control what deserves your attention</h2>{toggle('notifications','Master notifications')}
      <div className="settings-group"><h3>Device Notifications & Reminder Frequency</h3><div className="settings-action"><div><b>Device notification permission</b><small>Status: {cfg.notificationPermission||('Notification'in window?Notification.permission:'unsupported')} · Allow MYSPHYRO to alert you about pending work.</small></div><div className="inline-actions"><button className="secondary" onClick={requestNotifications}>{cfg.notificationPermission==='granted'?'Permission enabled':'Enable device notifications'}</button>{cfg.notificationPermission==='granted'&&<button className="link-button" onClick={sendTest}>Send test</button>}</div></div>{toggle('deviceNotifications','Send pending-work notifications to this device','Uses your selected frequency while MYSPHYRO is open. Background push after the browser is closed requires the production notification backend.')}<div className="notification-controls"><label>Check frequency<select value={cfg.notificationFrequency||'60'} onChange={e=>setCfg('notificationFrequency',e.target.value)}><option value="30">Every 30 minutes</option><option value="60">Every 1 hour</option><option value="120">Every 2 hours</option><option value="180">Every 3 hours</option><option value="360">Every 6 hours</option><option value="720">Twice a day</option><option value="1440">Once a day</option><option value="smart">Smart timing</option></select></label><label>Active from<input type="time" value={cfg.activeFrom||'08:00'} onChange={e=>setCfg('activeFrom',e.target.value)}/></label><label>Active to<input type="time" value={cfg.activeTo||'22:00'} onChange={e=>setCfg('activeTo',e.target.value)}/></label></div></div>
      <div className="settings-group"><h3>College & Productivity</h3>{toggle('assignmentAlerts','Assignment reminders')}{toggle('examAlerts','Exam reminders')}{toggle('taskReminders','Task & planner reminders')}</div><div className="settings-group"><h3>Finance, Savings & Growth</h3>{toggle('budgetAlerts','Budget alerts')}{toggle('savingsAlerts','Savings goal reminders')}{toggle('growthAlerts','Weekly growth report')}</div><div className="settings-group"><h3>MYSPHYRO AI</h3>{toggle('aiSuggestions','Smart AI suggestions')}{toggle('quietHours','Quiet hours')} {cfg.quietHours&&<div className="notification-controls"><label>Quiet from<input type="time" value={cfg.quietFrom||'22:30'} onChange={e=>setCfg('quietFrom',e.target.value)}/></label><label>Quiet to<input type="time" value={cfg.quietTo||'07:00'} onChange={e=>setCfg('quietTo',e.target.value)}/></label></div>}{toggle('urgentDuringQuiet','Allow urgent deadline alerts during quiet hours')}</div></section>}
    {tab==='Security'&&<section className="panel"><span className="eyebrow">SECURITY</span><h2 className="panel-title">Protect your sphere</h2><div className="settings-action"><div><b>Password</b><small>Update your account password.</small></div><button className="secondary" onClick={()=>window.alert('Password changes will connect to secure backend authentication in production.')}>Change password</button></div>{toggle('security2fa','Two-factor authentication')}<div className="settings-action"><div><b>Private Document Vault</b><small>Extra protection for sensitive documents.</small></div><button className="secondary" onClick={()=>window.alert('Vault configuration will use server-side authorization in production.')}>Configure</button></div><div className="settings-action"><div><b>Active sessions</b><small>1 current demo session</small></div><button className="secondary" onClick={()=>window.alert('Current browser session · MYSPHYRO frontend demo')}>View</button></div><div className="quote-box"><span>🔐</span><p>These controls are represented in the frontend. Real password changes, 2FA and session revocation require the production authentication backend.</p></div></section>}
    {tab==='Privacy'&&<section className="panel"><span className="eyebrow">PRIVACY</span><h2 className="panel-title">Choose how your data supports personalization</h2>{toggle('personalization','Use my data for personalization')}{toggle('assistantHistory','Store assistant history')}{toggle('documentAI','Allow document AI processing')}<div className="quote-box"><span>🛡</span><p>Journal text is not used for AI personalization by this frontend. Any future journal analysis should require explicit opt-in.</p></div></section>}
    {tab==='Account & Data'&&<section className="panel"><span className="eyebrow">ACCOUNT & DATA</span><h2 className="panel-title">Your information stays under your control</h2><div className="settings-action"><div><b>Export my data</b><small>Download a JSON copy of your MYSPHYRO frontend data.</small></div><button className="secondary" onClick={exportData}>Export</button></div><div className="settings-action"><div><b>Clear assistant history</b><small>Remove locally stored assistant conversation history.</small></div><button className="secondary" onClick={()=>{localStorage.removeItem('mysphyro-chat-history');window.alert('Assistant history cleared from this browser.')}}>Clear</button></div><div className="settings-action danger-zone"><div><b>Delete account</b><small>Permanent account deletion belongs to the production backend.</small></div><button className="secondary" onClick={()=>window.alert('Account deletion is intentionally disabled until secure backend authentication is connected.')}>Delete</button></div></section>}
  </>}

function About({onVoice}){return <><AppTop title="About MYSPHYRO" subtitle="Everything. Together. — one intelligent space for everyday life." onVoice={onVoice}/><section className="panel about-hero"><div className="about-mark"><Logo compact/></div><span className="eyebrow">ABOUT MYSPHYRO</span><h2>Your life, organized around you.</h2><p>MYSPHYRO is an AI-powered personal life operating system designed to bring the different parts of everyday life into one intelligent, organized space. From college schedules, assignments and productivity to finances, savings, documents, personal goals and daily reflections, MYSPHYRO helps you stay aware of what matters without constantly switching between different apps. It uses your priorities, deadlines, habits and preferences to support timely reminders, meaningful insights and personalized assistance. With intelligent document understanding, smart planning, financial awareness, progress tracking and voice-enabled assistance, MYSPHYRO is built to do more than simply store information — it helps turn everyday information into useful actions so you can plan better, stay consistent and focus on what matters most to you.</p><div className="about-feature-line">🎓 College <span>·</span> ✓ Productivity <span>·</span> ₹ Finance <span>·</span> 📄 Documents <span>·</span> 📈 Growth <span>·</span> ✨ AI Assistance</div></section><div className="grid-2 about-grid"><section className="panel"><span className="eyebrow">CORE INTELLIGENCE</span><h2 className="panel-title">Designed to understand context</h2>{['AI Task Prioritization','Smart Day Planning','Financial Intelligence','Document Intelligence','Growth Analysis','Smart Reminder Engine','Voice + Chat Assistant','Personalized Recommendations'].map(x=><div className="list-row" key={x}><span className="feature-icon small">✦</span><div className="grow"><b>{x}</b></div></div>)}</section><section className="panel"><span className="eyebrow">TECHNOLOGY</span><h2 className="panel-title">Built for an intelligent full stack</h2><div className="tech-stack"><div><small>FRONTEND</small><b>React · Vite · GSAP</b></div><div><small>BACKEND TARGET</small><b>FastAPI · Python</b></div><div><small>DATABASE TARGET</small><b>PostgreSQL</b></div><div><small>AI / ML TARGET</small><b>Scikit-learn · NLP · OCR</b></div></div><div className="quote-box"><span>ⓘ</span><p>Version 1.0.0 · Frontend prototype prepared for backend and ML integration.</p></div></section></div></>}

function VoiceToast({text,onClose}){useEffect(()=>{const id=setTimeout(onClose,6000);return()=>clearTimeout(id)},[onClose]);return <div className="voice-toast"><span className="pulse-dot"/><div><b>MYSPHYRO heard you</b><p>{text}</p></div><button onClick={onClose}>×</button></div>}

export default function App(){
  const [state,setState]=usePersistentState(); const [screen,setScreen]=useState('landing'); const [toast,setToast]=useState(null);
  useEffect(()=>{document.documentElement.dataset.theme=state.theme},[state.theme]);
  useEffect(()=>{
    const cfg=state.settings||initialState.settings;
    if(!cfg.notifications||!cfg.deviceNotifications||cfg.notificationPermission!=='granted'||!('Notification'in window))return;
    const intervalMinutes=cfg.notificationFrequency==='smart'?60:Number(cfg.notificationFrequency||60);
    const check=()=>{
      const now=new Date(); const hhmm=now.toTimeString().slice(0,5);
      const inRange=(value,start,end)=>start<=end?(value>=start&&value<=end):(value>=start||value<=end);
      if(!inRange(hhmm,cfg.activeFrom||'08:00',cfg.activeTo||'22:00'))return;
      const quiet=cfg.quietHours&&inRange(hhmm,cfg.quietFrom||'22:30',cfg.quietTo||'07:00');
      const pending=state.tasks.filter(t=>!t.done);
      const urgent=pending.filter(t=>/today|tomorrow/i.test(t.deadline));
      if(quiet&&!(cfg.urgentDuringQuiet&&urgent.length))return;
      if(!pending.length)return;
      const last=Number(cfg.lastDeviceNotification||0); if(Date.now()-last<intervalMinutes*60000-3000)return;
      const lead=urgent[0]||pending.sort((a,b)=>scoreTask(b)-scoreTask(a))[0];
      new Notification('MYSPHYRO · Pending work',{body:urgent.length?`${urgent.length} urgent item${urgent.length>1?'s':''}. Next: ${lead.title}`:`${pending.length} pending task${pending.length>1?'s':''}. Next: ${lead.title}`});
      setState(s=>({...s,settings:{...(s.settings||initialState.settings),lastDeviceNotification:Date.now()}}));
    };
    check(); const id=setInterval(check,60000); return()=>clearInterval(id);
  },[state.settings?.notifications,state.settings?.deviceNotifications,state.settings?.notificationPermission,state.settings?.notificationFrequency,state.settings?.activeFrom,state.settings?.activeTo,state.settings?.quietHours,state.settings?.quietFrom,state.settings?.quietTo,state.settings?.urgentDuringQuiet,state.tasks,setState]);
  const completeLogin=user=>{setState(s=>({...s,authenticated:true,user,route:'dashboard'}));setScreen('affirmation')};
  const setRoute=route=>setState(s=>({...s,route}));
  const interpretVoice=text=>{const t=text.toLowerCase();if(/add .*expense|spent|rupees|₹/.test(t)){const amount=Number((t.match(/(?:₹|rs\.?|rupees?)?\s*(\d+(?:\.\d+)?)/i)||[])[1]);const title=text.replace(/(?:₹|rs\.?|rupees?)?\s*\d+(?:\.\d+)?/i,'').replace(/add|expense|spent|for/gi,' ').trim()||'Voice expense';if(amount){const category=/uber|bus|cab|fuel|metro/i.test(title)?'Transport':/food|lunch|coffee|cafe/i.test(title)?'Food':'Other';setState(s=>({...s,expenses:[{id:uid(),title,amount,category,date:'Voice · just now',anomaly:false},...s.expenses],route:'finance'}));return `Added ${money(amount)} expense for ${title} in ${category}.`;}}if(/add .*task|remind me|assignment/.test(t)){const task=text.replace(/add|task|remind me to/gi,' ').trim();setState(s=>({...s,tasks:[{id:uid(),title:task,category:'Voice',deadline:/tomorrow/i.test(t)?'Tomorrow':'Today',duration:45,importance:4,priority:'high',done:false},...s.tasks],route:'productivity'}));return `Created task: ${task}.`;}if(/budget|money|expense/.test(t)){setRoute('finance');return 'Opening Finance.';}if(/document|file/.test(t)){setRoute('documents');return 'Opening Documents.';}if(/attendance|exam|college|timetable/.test(t)){setRoute('college');return 'Opening College.';}if(/saving|saved/.test(t)){setRoute('finance');return 'Opening Finance, where your Savings Tracker now lives.';}if(/growth|consistent|productivity score/.test(t)){setRoute('growth');return 'Opening Growth & Consistency.';}if(/personal|shopping/.test(t)){setRoute('personal');return 'Opening Personal.';}if(/task|planner|next/.test(t)){setRoute('productivity');return 'Opening Productivity.';}setRoute('assistant');return 'Opening AI Assistant.';};
  const handleVoice=()=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){setToast('Voice recognition is not supported in this browser. Try Chrome or Edge.');return;}const recognition=new SR();recognition.lang='en-IN';recognition.interimResults=false;recognition.maxAlternatives=1;recognition.onresult=e=>{const text=e.results[0][0].transcript;const result=interpretVoice(text);setToast(`${text} — ${result}`);if('speechSynthesis'in window){window.speechSynthesis.cancel();window.speechSynthesis.speak(new SpeechSynthesisUtterance(result));}};recognition.onerror=()=>setToast('I could not capture that voice command. Please try again.');recognition.start();};
  if(screen==='landing')return <Landing onLogin={()=>setScreen('login')} onDemo={()=>completeLogin(state.user)}/>;
  if(screen==='login')return <Login onSuccess={completeLogin} onBack={()=>setScreen('landing')}/>;
  if(screen==='affirmation')return <Affirmation onContinue={()=>setScreen('app')}/>;
  const props={state,setState,onVoice:handleVoice};
  const pages={dashboard:<Dashboard {...props} setRoute={setRoute}/>,college:<College {...props}/>,productivity:<Productivity {...props}/>,finance:<Finance {...props}/>,documents:<Documents {...props}/>,personal:<Personal {...props}/>,growth:<Growth {...props}/>,assistant:<Assistant {...props}/>,profile:<Profile {...props}/>,settings:<Settings {...props}/>,about:<About {...props}/>} ;
  return <div className="app-shell"><Sidebar state={state} setRoute={setRoute} onLogout={()=>setScreen('landing')}/><main className="app-main"><div className="page-transition">{pages[state.route]||pages.dashboard}</div></main>{toast&&<VoiceToast text={toast} onClose={()=>setToast(null)}/>}</div>;
}