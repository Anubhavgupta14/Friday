-- Google Prep schema. Safe to run more than once.
-- The app connects with the Postgres connection string (server-side only), so Row Level Security
-- is switched on with no policies: Supabase's public API can't read or write any of this.

create table if not exists app_settings (
  id int primary key default 1,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint app_settings_one_row check (id = 1)
);

-- One row per finished (or skipped) task.
create table if not exists task_done (
  task_id text primary key,
  done_date date not null,
  done_at timestamptz not null default now(),
  confidence smallint check (confidence between 1 and 3),
  skipped boolean not null default false,
  est_min int not null default 0,
  note text
);
create index if not exists task_done_date on task_done (done_date);

-- Spaced-repetition reviews, generated when a problem is solved.
create table if not exists reviews (
  id text primary key,
  task_id text not null,
  stage int not null,
  due_date date not null,
  est_min int not null,
  done_date date,
  created_at timestamptz not null default now()
);
create index if not exists reviews_pending on reviews (due_date) where done_date is null;

-- Frozen plan for a day (created the first time the day is opened, or by the morning job).
create table if not exists day_plans (
  date date primary key,
  items jsonb not null,
  planned_min int not null,
  capacity_min int not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- "Can't study today" / "light day".
create table if not exists day_overrides (
  date date primary key,
  status text not null check (status in ('off', 'light')),
  capacity_min int not null default 0,
  reason text,
  created_at timestamptz not null default now()
);

-- Tasks you add yourself (or from hot questions). They jump to the front of the DSA queue.
create table if not exists custom_tasks (
  id text primary key,
  title text not null,
  url text,
  slug text,
  difficulty text check (difficulty in ('E', 'M', 'H')),
  est_min int not null,
  pattern text,
  note text,
  source text,
  bucket text not null default 'dsa' check (bucket in ('dsa', 'sd', 'extra')),
  sort_key double precision not null,
  created_at timestamptz not null default now()
);
alter table custom_tasks add column if not exists bucket text not null default 'dsa';

-- Fresh interview questions found by the daily job or pasted by you.
create table if not exists hot_questions (
  id bigserial primary key,
  fingerprint text not null unique,
  company text,
  title text not null,
  kind text,
  description text,
  slug text,
  pattern text,
  difficulty text,
  level text,
  location text,
  posted text,
  source_url text,
  source_title text,
  found_date date not null,
  added_task_id text,
  dismissed boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists hot_questions_found on hot_questions (found_date desc);

-- Tutor conversations, one thread per task / question.
create table if not exists tutor_messages (
  id bigserial primary key,
  thread text not null,
  role text not null check (role in ('user', 'model')),
  content text not null,
  mode text,
  level smallint,
  created_at timestamptz not null default now()
);
create index if not exists tutor_messages_thread on tutor_messages (thread, id);

-- Every email the app tries to send (also stops the cron jobs from sending twice).
create table if not exists notify_log (
  id bigserial primary key,
  kind text not null,
  ref_date date not null,
  recipient text not null,
  ok boolean not null,
  error text,
  created_at timestamptz not null default now()
);
create unique index if not exists notify_once on notify_log (kind, ref_date, recipient) where ok;

-- Nudges your partner sends from her page.
create table if not exists nudges (
  id bigserial primary key,
  message text not null,
  created_at timestamptz not null default now()
);

alter table app_settings enable row level security;
alter table task_done enable row level security;
alter table reviews enable row level security;
alter table day_plans enable row level security;
alter table day_overrides enable row level security;
alter table custom_tasks enable row level security;
alter table hot_questions enable row level security;
alter table tutor_messages enable row level security;
alter table notify_log enable row level security;
alter table nudges enable row level security;
