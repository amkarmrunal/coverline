-- CoverLine Postgres schema (Supabase)
-- Run this in the Supabase SQL Editor to create all tables.

create table if not exists pods (
  id text primary key,
  name text not null,
  lead_id text
);

create table if not exists employees (
  id text primary key,
  name text not null,
  pod_id text not null references pods(id) on delete restrict,
  skills text[] not null default '{}',
  shift_start text not null default '09:00',
  shift_end text not null default '18:00',
  daily_capacity_hours numeric(4,2) not null default 8,
  offs_per_week integer not null default 1 check (offs_per_week between 0 and 6),
  preferred_off_days integer[] not null default '{}',
  active boolean not null default true
);

alter table pods
  drop constraint if exists pods_lead_fk,
  add constraint pods_lead_fk
    foreign key (lead_id) references employees(id) on delete set null;

create table if not exists brands (
  id text primary key,
  name text not null,
  pod_id text not null references pods(id) on delete restrict,
  handover_notes text not null default '',
  client_contact text not null default ''
);

create table if not exists brand_processes (
  id text primary key,
  brand_id text not null references brands(id) on delete cascade,
  process text not null,
  working_weekdays integer[] not null default '{1,2,3,4,5,6}',
  works_public_holidays boolean not null default false,
  window_start text not null default '09:00',
  window_end text not null default '18:00',
  min_staff integer not null default 1 check (min_staff >= 1),
  effort_hours_per_person numeric(4,2) not null default 1.5 check (effort_hours_per_person > 0)
);

create table if not exists coverage_overrides (
  id text primary key,
  brand_process_id text not null references brand_processes(id) on delete cascade,
  date date not null,
  min_staff integer not null check (min_staff >= 0),
  unique (brand_process_id, date)
);

create table if not exists assignments (
  id text primary key,
  employee_id text not null references employees(id) on delete cascade,
  brand_process_id text not null references brand_processes(id) on delete cascade,
  role text not null check (role in ('primary', 'backup')),
  priority integer not null default 1 check (priority >= 1),
  unique (employee_id, brand_process_id)
);

create table if not exists holidays (
  id text primary key,
  date date not null unique,
  name text not null
);

create table if not exists unavailability (
  id text primary key,
  employee_id text not null references employees(id) on delete cascade,
  weekday integer check (weekday between 0 and 6),
  date date,
  note text not null default '',
  check (weekday is not null or date is not null)
);

create table if not exists leaves (
  id text primary key,
  employee_id text not null references employees(id) on delete cascade,
  date date not null,
  type text not null check (type in ('planned', 'sick', 'comp_off')),
  status text not null check (status in ('pending', 'approved', 'rejected')) default 'pending'
);

create table if not exists rosters (
  id text primary key,
  month text not null,
  status text not null check (status in ('draft', 'published', 'published_with_gaps')) default 'draft',
  version integer not null default 1
);

create table if not exists roster_days (
  id text primary key,
  roster_id text not null references rosters(id) on delete cascade,
  employee_id text not null references employees(id) on delete cascade,
  date date not null,
  status text not null check (status in ('working', 'weekly_off', 'holiday', 'leave', 'comp_off')),
  locked boolean not null default false,
  reason text not null default '',
  unique (roster_id, employee_id, date)
);

create table if not exists duties (
  id text primary key,
  roster_day_id text not null references roster_days(id) on delete cascade,
  brand_process_id text not null references brand_processes(id) on delete cascade,
  is_cover boolean not null default false,
  reason text not null default '',
  unique (roster_day_id, brand_process_id)
);

create table if not exists change_log (
  id text primary key,
  roster_id text references rosters(id) on delete set null,
  actor text not null,
  what text not null,
  why text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_employees_pod on employees(pod_id);
create index if not exists idx_brands_pod on brands(pod_id);
create index if not exists idx_brand_processes_brand on brand_processes(brand_id);
create index if not exists idx_assignments_process on assignments(brand_process_id);
create index if not exists idx_assignments_employee on assignments(employee_id);
create index if not exists idx_leaves_employee_date on leaves(employee_id, date);
create index if not exists idx_roster_days_roster on roster_days(roster_id);
create index if not exists idx_duties_roster_day on duties(roster_day_id);
