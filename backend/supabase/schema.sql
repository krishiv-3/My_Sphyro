create extension if not exists pgcrypto;

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text, name text not null default '', phone text, college text, course text,
  specialization text, semester text, goal text, bio text, photo_url text,
  primary_focus text default 'Balanced', productive_time text default 'Evening',
  focus_session text default '60 min', ai_assistance text default 'Balanced',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists tasks (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  title text not null, category text not null default 'Personal', deadline timestamptz,
  duration int not null default 45, importance int not null default 3, priority text not null default 'medium',
  priority_score int not null default 0, done boolean not null default false, created_at timestamptz not null default now()
);
create table if not exists task_history (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid references tasks(id) on delete set null, task text not null, action text not null, meta text,
  created_at timestamptz not null default now()
);
create table if not exists planner_events (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid references tasks(id) on delete set null, title text not null, category text default 'Personal',
  event_date date not null, start_time time not null, end_time time not null, priority text default 'medium',
  created_at timestamptz not null default now()
);
create table if not exists reminders (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  text text not null, type text not null default 'General', remind_at timestamptz not null,
  advance_minutes int not null default 0, repeat text not null default 'Never', source_type text, source_key text,
  urgent boolean not null default false, created_at timestamptz not null default now()
);
create table if not exists expenses (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  title text not null, amount numeric(12,2) not null check(amount>0), category text not null default 'Other',
  expense_date date not null default current_date, is_anomaly boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists budgets (
  id uuid primary key default gen_random_uuid(), user_id uuid not null unique references auth.users(id) on delete cascade,
  monthly_budget numeric(12,2) not null default 0, monthly_saving_goal numeric(12,2) not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists saving_goals (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  title text not null, target numeric(12,2) not null check(target>0), saved numeric(12,2) not null default 0,
  deadline date, created_at timestamptz not null default now()
);
create table if not exists saving_contributions (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  goal_id uuid references saving_goals(id) on delete set null, amount numeric(12,2) not null check(amount>0), note text,
  created_at timestamptz not null default now()
);
create table if not exists documents (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  name text not null, category text not null default 'Other', size_bytes bigint not null default 0, mime_type text,
  storage_path text not null, extracted_text text, summary text, extracted boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists document_dates (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  document_id uuid not null references documents(id) on delete cascade, date_text text not null,
  created_at timestamptz not null default now()
);
create table if not exists journals (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null, mood text, content text not null, created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(), unique(user_id,entry_date)
);
create table if not exists app_settings (
  id uuid primary key default gen_random_uuid(), user_id uuid not null unique references auth.users(id) on delete cascade,
  values jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);
create table if not exists timetable (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  day text not null, day_index int not null default 1, time time not null, subject text not null, room text, faculty text,
  created_at timestamptz not null default now()
);
create table if not exists attendance (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null, present int not null default 0, total int not null default 0, target numeric(5,2) not null default 75,
  unique(user_id,subject)
);
create table if not exists assignments (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  title text not null, subject text, due timestamptz, status text default 'Not Started', created_at timestamptz not null default now()
);
create table if not exists exams (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  title text not null, subject text, exam_date timestamptz, preparation numeric(5,2) default 0, created_at timestamptz not null default now()
);
create table if not exists notices (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  title text not null, category text, notice_date date default current_date, created_at timestamptz not null default now()
);
create table if not exists goals (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  title text not null, progress numeric(5,2) default 0, category text, created_at timestamptz not null default now()
);
create table if not exists habits (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  title text not null, streak int not null default 0, today boolean not null default false, created_at timestamptz not null default now()
);

alter table profiles enable row level security;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY; ALTER TABLE task_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE planner_events ENABLE ROW LEVEL SECURITY; ALTER TABLE reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY; ALTER TABLE budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE saving_goals ENABLE ROW LEVEL SECURITY; ALTER TABLE saving_contributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY; ALTER TABLE document_dates ENABLE ROW LEVEL SECURITY;
ALTER TABLE journals ENABLE ROW LEVEL SECURITY; ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE timetable ENABLE ROW LEVEL SECURITY; ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE assignments ENABLE ROW LEVEL SECURITY; ALTER TABLE exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE notices ENABLE ROW LEVEL SECURITY; ALTER TABLE goals ENABLE ROW LEVEL SECURITY; ALTER TABLE habits ENABLE ROW LEVEL SECURITY;

do $$
declare t text;
begin
  foreach t in array array['tasks','task_history','planner_events','reminders','expenses','budgets','saving_goals','saving_contributions','documents','document_dates','journals','app_settings','timetable','attendance','assignments','exams','notices','goals','habits'] loop
    execute format('drop policy if exists "user owns rows" on %I',t);
    execute format('create policy "user owns rows" on %I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)',t);
  end loop;
end $$;

drop policy if exists "user owns profile" on profiles;
create policy "user owns profile" on profiles for all using (auth.uid()=id) with check (auth.uid()=id);

-- After running this file, create a PRIVATE Storage bucket named: documents
