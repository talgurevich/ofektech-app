-- OfekTech Portal Database Schema
-- Run this in Supabase SQL Editor

-- Create role enum
create type user_role as enum ('admin', 'candidate', 'mentor', 'visitor');
create type goal_status as enum ('yes', 'partially', 'no');
create type checkin_type as enum ('weekly', 'monthly', 'opening', 'ending');
create type feedback_role as enum ('candidate', 'mentor');

-- Cohorts table
create table cohorts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_active boolean not null default true,
  -- Programme phase flags, toggled from /admin/cohorts.
  ending_checkin_open boolean not null default false,
  demo_day_judging_open boolean not null default false,
  created_at timestamptz not null default now()
);

-- Ventures table
create table ventures (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  cohort_id uuid references cohorts(id),
  created_at timestamptz not null default now()
);

-- Profiles table (extends auth.users)
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null,
  full_name text not null default '',
  role user_role not null default 'candidate',
  cohort_id uuid references cohorts(id),
  venture_id uuid references ventures(id),
  onboarding_completed boolean not null default false,
  avatar_url text,
  phone text,
  motto text,
  linkedin_url text,
  bio text,
  venture_role text,
  company text,
  expertise text,
  created_at timestamptz not null default now()
);

-- NOTE: No auto-create trigger. Profiles are created ONLY by the admin
-- invite API (/api/invite). This prevents unauthorized users from
-- getting access by self-registering via Google OAuth or magic link.

-- Lectures table (cohort-scoped)
create table lectures (
  id uuid primary key default gen_random_uuid(),
  lecture_number int not null,
  title text not null,
  description text,
  scheduled_date date not null,
  start_time time not null,
  end_time time not null,
  location text not null default 'zoom',
  lecturer text,
  recording_url text,
  presentation_url text,
  cohort_id uuid not null references cohorts(id),
  created_by uuid not null references profiles(id),
  created_at timestamptz not null default now()
);

-- At most one cohort can be active at a time.
create unique index cohorts_only_one_active_idx
  on cohorts (is_active) where is_active = true;

-- Mentor sessions table (per venture)
create table mentor_sessions (
  id uuid primary key default gen_random_uuid(),
  venture_id uuid not null references ventures(id),
  mentor_id uuid not null references profiles(id),
  session_date date not null,
  created_by uuid not null references profiles(id),
  created_at timestamptz not null default now()
);

-- Lecture feedback table
create table lecture_feedback (
  id uuid primary key default gen_random_uuid(),
  lecture_id uuid not null references lectures(id) on delete cascade,
  candidate_id uuid not null references profiles(id),
  content text not null default '',
  submitted_at timestamptz not null default now(),
  unique (lecture_id, candidate_id)
);

-- Session feedback table
create table session_feedback (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references mentor_sessions(id) on delete cascade,
  submitted_by uuid not null references profiles(id),
  role feedback_role not null,
  content text not null default '',
  rating_focus int check (rating_focus between 1 and 5),
  rating_progress int check (rating_progress between 1 and 5),
  rating_preparedness int check (rating_preparedness between 1 and 5),
  rating_initiative int check (rating_initiative between 1 and 5),
  rating_followthrough int check (rating_followthrough between 1 and 5),
  submitted_at timestamptz not null default now(),
  unique (session_id, submitted_by)
);

-- Guide chapters table
create table guide_chapters (
  id uuid primary key default gen_random_uuid(),
  chapter_number int not null,
  title text not null,
  content text not null,
  created_at timestamptz not null default now()
);

-- Venture chapter entries (shared guide content per venture)
create table venture_chapter_entries (
  id uuid primary key default gen_random_uuid(),
  venture_id uuid not null references ventures(id),
  chapter_id uuid not null references guide_chapters(id),
  content text not null default '',
  updated_at timestamptz not null default now(),
  unique (venture_id, chapter_id)
);

-- Notifications table
create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  link text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

-- Mentor assignments table (per venture)
create table mentor_assignments (
  id uuid primary key default gen_random_uuid(),
  mentor_id uuid not null references profiles(id),
  venture_id uuid not null references ventures(id),
  assigned_at timestamptz not null default now(),
  unique (mentor_id, venture_id)
);

-- Venture activity feed (timeline of notable actions inside a venture)
create table venture_activity (
  id uuid primary key default gen_random_uuid(),
  venture_id uuid not null references ventures(id) on delete cascade,
  actor_id uuid references profiles(id) on delete set null,
  kind text not null,
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index venture_activity_venture_idx on venture_activity (venture_id, created_at desc);

-- Workbook entries (per-venture structured "spreadsheet" rows)
create table workbook_entries (
  id uuid primary key default gen_random_uuid(),
  venture_id uuid not null references ventures(id) on delete cascade,
  sheet_key text not null,
  data jsonb not null default '{}'::jsonb,
  position int not null default 0,
  created_by uuid not null references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index workbook_entries_venture_sheet_idx on workbook_entries (venture_id, sheet_key, position);

-- Check-ins table (stays personal)
create table checkins (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references profiles(id),
  type checkin_type not null,
  period_start date not null,
  mood int check (mood between 1 and 5),
  hours_invested numeric,
  hours_mentoring numeric,
  progress_feeling text,
  key_accomplishment text,
  biggest_blocker text,
  hit_last_goal goal_status,
  goal_next_week text,
  lecture_usefulness int check (lecture_usefulness between 1 and 5),
  mentor_usefulness int check (mentor_usefulness between 1 and 5),
  overall_satisfaction int check (overall_satisfaction between 1 and 5),
  monthly_highlights text,
  areas_for_improvement text,
  venture_name text,
  venture_stage text,
  expectations text,
  most_important_outcome text,
  main_goal_3m text,
  concerns text,
  team_notes text,
  program_goals text,
  background text,
  overall_experience int check (overall_experience between 1 and 5),
  key_takeaways text,
  recommendations text,
  would_recommend int check (would_recommend between 1 and 10),
  submitted_at timestamptz not null default now(),
  unique (candidate_id, type, period_start)
);

-- ============================================
-- Row Level Security
-- ============================================

alter table cohorts enable row level security;
alter table ventures enable row level security;
alter table profiles enable row level security;
alter table lectures enable row level security;
alter table mentor_sessions enable row level security;
alter table lecture_feedback enable row level security;
alter table session_feedback enable row level security;
alter table guide_chapters enable row level security;
alter table venture_chapter_entries enable row level security;
alter table mentor_assignments enable row level security;
alter table notifications enable row level security;
alter table checkins enable row level security;
alter table workbook_entries enable row level security;
alter table venture_activity enable row level security;

-- Helper: get current user's role
create or replace function get_user_role()
returns user_role as $$
  select role from profiles where id = auth.uid();
$$ language sql security definer stable;

-- Cohorts
create policy "Anyone can read cohorts"
  on cohorts for select using (true);
create policy "Admin can manage cohorts"
  on cohorts for all using (get_user_role() = 'admin');

-- Ventures
create policy "Anyone can read ventures"
  on ventures for select using (true);
create policy "Admin can manage ventures"
  on ventures for all using (get_user_role() = 'admin');

-- Profiles
create policy "Anyone can read profiles"
  on profiles for select using (true);
create policy "Users can update own profile"
  on profiles for update using (id = auth.uid());
create policy "Admin can update any profile"
  on profiles for update using (get_user_role() = 'admin');

-- Lectures (cohort-scoped reads)
create policy "Cohort-scoped lecture reads"
  on lectures for select using (
    get_user_role() in ('admin', 'visitor')
    or exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.role = 'candidate'
      and profiles.cohort_id = lectures.cohort_id
    )
    or exists (
      select 1 from mentor_assignments ma
      join ventures v on v.id = ma.venture_id
      where ma.mentor_id = auth.uid()
      and v.cohort_id = lectures.cohort_id
    )
  );
create policy "Admin can manage lectures"
  on lectures for all using (get_user_role() = 'admin');

-- Mentor sessions (venture-based)
create policy "Venture members and mentor can read sessions"
  on mentor_sessions for select using (
    mentor_id = auth.uid()
    or get_user_role() = 'admin'
    or exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.venture_id = mentor_sessions.venture_id
    )
  );
create policy "Mentors can create sessions"
  on mentor_sessions for insert with check (
    created_by = auth.uid()
    and get_user_role() = 'mentor'
  );
create policy "Admin can manage sessions"
  on mentor_sessions for all using (get_user_role() = 'admin');

-- Lecture feedback
create policy "Candidates see own lecture feedback"
  on lecture_feedback for select using (
    candidate_id = auth.uid()
    or get_user_role() = 'admin'
  );
create policy "Candidates submit own lecture feedback"
  on lecture_feedback for insert with check (
    candidate_id = auth.uid()
    and get_user_role() = 'candidate'
  );
create policy "Candidates update own lecture feedback"
  on lecture_feedback for update using (candidate_id = auth.uid());

-- Session feedback (venture-based sessions)
create policy "Participants and admin see session feedback"
  on session_feedback for select using (
    submitted_by = auth.uid()
    or get_user_role() = 'admin'
    or exists (
      select 1 from mentor_sessions ms
      where ms.id = session_id
      and (
        ms.mentor_id = auth.uid()
        or exists (
          select 1 from profiles
          where profiles.id = auth.uid()
          and profiles.venture_id = ms.venture_id
        )
      )
    )
  );
create policy "Participants submit session feedback"
  on session_feedback for insert with check (submitted_by = auth.uid());
create policy "Participants update own session feedback"
  on session_feedback for update using (submitted_by = auth.uid());

-- Guide chapters
create policy "Anyone can read guide chapters"
  on guide_chapters for select using (true);
create policy "Admin can manage guide chapters"
  on guide_chapters for all using (get_user_role() = 'admin');

-- Venture chapter entries (shared per venture)
create policy "Venture members and assigned mentors see entries"
  on venture_chapter_entries for select using (
    get_user_role() = 'admin'
    or exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.venture_id = venture_chapter_entries.venture_id
    )
    or exists (
      select 1 from mentor_assignments
      where mentor_assignments.mentor_id = auth.uid()
      and mentor_assignments.venture_id = venture_chapter_entries.venture_id
    )
  );
create policy "Venture members manage own entries"
  on venture_chapter_entries for all using (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.venture_id = venture_chapter_entries.venture_id
    )
  );
create policy "Admin can manage all entries"
  on venture_chapter_entries for all using (get_user_role() = 'admin');

-- Mentor assignments (venture-based)
create policy "Mentors and venture members see assignments"
  on mentor_assignments for select using (
    mentor_id = auth.uid()
    or get_user_role() = 'admin'
    or exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.venture_id = mentor_assignments.venture_id
    )
  );
create policy "Admin can manage assignments"
  on mentor_assignments for all using (get_user_role() = 'admin');

-- Notifications
create policy "Users see own notifications"
  on notifications for select using (user_id = auth.uid());
create policy "Users update own notifications"
  on notifications for update using (user_id = auth.uid());
create policy "Authenticated users can insert notifications"
  on notifications for insert with check (true);
create policy "Admin can manage all notifications"
  on notifications for all using (get_user_role() = 'admin');

-- Workbook entries (per-venture)
create policy "Venture members and assigned mentors read workbook"
  on workbook_entries for select using (
    get_user_role() = 'admin'
    or exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.venture_id = workbook_entries.venture_id
    )
    or exists (
      select 1 from mentor_assignments
      where mentor_assignments.mentor_id = auth.uid()
      and mentor_assignments.venture_id = workbook_entries.venture_id
    )
  );
create policy "Venture members and assigned mentors manage workbook"
  on workbook_entries for all using (
    exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.venture_id = workbook_entries.venture_id
    )
    or exists (
      select 1 from mentor_assignments
      where mentor_assignments.mentor_id = auth.uid()
      and mentor_assignments.venture_id = workbook_entries.venture_id
    )
  );
create policy "Admin manages all workbook entries"
  on workbook_entries for all using (get_user_role() = 'admin');

-- Venture activity (timeline)
create policy "Venture members and assigned mentors read activity"
  on venture_activity for select using (
    get_user_role() = 'admin'
    or exists (
      select 1 from profiles
      where profiles.id = auth.uid()
      and profiles.venture_id = venture_activity.venture_id
    )
    or exists (
      select 1 from mentor_assignments
      where mentor_assignments.mentor_id = auth.uid()
      and mentor_assignments.venture_id = venture_activity.venture_id
    )
  );
create policy "Authenticated users insert own activity"
  on venture_activity for insert with check (
    actor_id = auth.uid()
    and (
      get_user_role() = 'admin'
      or exists (
        select 1 from profiles
        where profiles.id = auth.uid()
        and profiles.venture_id = venture_activity.venture_id
      )
      or exists (
        select 1 from mentor_assignments
        where mentor_assignments.mentor_id = auth.uid()
        and mentor_assignments.venture_id = venture_activity.venture_id
      )
    )
  );
create policy "Admin manages all activity"
  on venture_activity for all using (get_user_role() = 'admin');

-- Check-ins (personal, also visible to assigned mentors)
create policy "Candidates and assigned mentors see checkins"
  on checkins for select using (
    candidate_id = auth.uid()
    or get_user_role() = 'admin'
    or exists (
      select 1
      from profiles p
      join mentor_assignments ma on ma.venture_id = p.venture_id
      where p.id = checkins.candidate_id
      and ma.mentor_id = auth.uid()
    )
  );
create policy "Candidates submit own checkins"
  on checkins for insert with check (
    candidate_id = auth.uid()
    and get_user_role() = 'candidate'
  );
create policy "Candidates update own checkins"
  on checkins for update using (candidate_id = auth.uid());

-- Bulk tasks + task files (migrate_bulk_tasks_and_task_files.sql)

-- =========================================================================
-- Migration: admin bulk-tasks registry + task file attachments
-- Run this in the Supabase SQL Editor.
-- Also creates the private Storage bucket "workbook-task-files".
-- =========================================================================

-- -------------------------------------------------------------------------
-- 1. admin_bulk_tasks: one row per broadcast (admin -> many ventures)
-- -------------------------------------------------------------------------
create table if not exists admin_bulk_tasks (
  id uuid primary key default gen_random_uuid(),
  task_text text not null,
  category text,
  assignee text,
  due_date date,
  target_count int not null,
  created_by uuid not null references profiles(id),
  created_at timestamptz not null default now()
);

create index if not exists admin_bulk_tasks_created_at_idx
  on admin_bulk_tasks (created_at desc);

alter table admin_bulk_tasks enable row level security;

drop policy if exists "Admin manages bulk tasks" on admin_bulk_tasks;
create policy "Admin manages bulk tasks"
  on admin_bulk_tasks for all using (get_user_role() = 'admin');

-- -------------------------------------------------------------------------
-- 2. Link workbook_entries to their bulk-task source (nullable)
-- -------------------------------------------------------------------------
alter table workbook_entries
  add column if not exists bulk_task_id uuid null
  references admin_bulk_tasks(id) on delete set null;

create index if not exists workbook_entries_bulk_task_idx
  on workbook_entries (bulk_task_id);

-- -------------------------------------------------------------------------
-- 3. workbook_task_files: file metadata per workbook entry
-- -------------------------------------------------------------------------
create table if not exists workbook_task_files (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references workbook_entries(id) on delete cascade,
  bulk_task_id uuid null references admin_bulk_tasks(id) on delete set null,
  file_name text not null,
  storage_path text not null,
  mime_type text,
  size_bytes bigint,
  uploaded_by uuid not null references profiles(id),
  created_at timestamptz not null default now()
);

create index if not exists workbook_task_files_entry_idx
  on workbook_task_files (entry_id);
create index if not exists workbook_task_files_bulk_task_idx
  on workbook_task_files (bulk_task_id);
create index if not exists workbook_task_files_storage_path_idx
  on workbook_task_files (storage_path);

alter table workbook_task_files enable row level security;

-- RLS mirrors workbook_entries: venture members + assigned mentors + admins
drop policy if exists "Venture members and mentors read task files"
  on workbook_task_files;
create policy "Venture members and mentors read task files"
  on workbook_task_files for select using (
    get_user_role() = 'admin'
    or exists (
      select 1
      from workbook_entries we
      join profiles p on p.venture_id = we.venture_id
      where we.id = workbook_task_files.entry_id
        and p.id = auth.uid()
    )
    or exists (
      select 1
      from workbook_entries we
      join mentor_assignments ma on ma.venture_id = we.venture_id
      where we.id = workbook_task_files.entry_id
        and ma.mentor_id = auth.uid()
    )
  );

drop policy if exists "Venture members and mentors manage task files"
  on workbook_task_files;
create policy "Venture members and mentors manage task files"
  on workbook_task_files for all using (
    exists (
      select 1
      from workbook_entries we
      join profiles p on p.venture_id = we.venture_id
      where we.id = workbook_task_files.entry_id
        and p.id = auth.uid()
    )
    or exists (
      select 1
      from workbook_entries we
      join mentor_assignments ma on ma.venture_id = we.venture_id
      where we.id = workbook_task_files.entry_id
        and ma.mentor_id = auth.uid()
    )
  );

drop policy if exists "Admin manages all task files" on workbook_task_files;
create policy "Admin manages all task files"
  on workbook_task_files for all using (get_user_role() = 'admin');

-- -------------------------------------------------------------------------
-- 4. Private storage bucket for task attachments
-- -------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
  values ('workbook-task-files', 'workbook-task-files', false)
  on conflict (id) do update set public = excluded.public;

-- Read: venture members, assigned mentors, admins. Path layout:
--   venture/<venture_id>/<entry_id>/<uuid>-<filename>
--   bulk/<bulk_task_id>/<uuid>-<filename>
-- We can't cheaply parse paths in policy, so we permit any authenticated
-- read on this bucket and rely on signed URLs (issued only after the
-- workbook_task_files RLS check passes) for access control in practice.
drop policy if exists "Authenticated read workbook-task-files"
  on storage.objects;
create policy "Authenticated read workbook-task-files"
  on storage.objects for select
  using (
    bucket_id = 'workbook-task-files' and auth.uid() is not null
  );

drop policy if exists "Authenticated insert workbook-task-files"
  on storage.objects;
create policy "Authenticated insert workbook-task-files"
  on storage.objects for insert
  with check (
    bucket_id = 'workbook-task-files' and auth.uid() is not null
  );

drop policy if exists "Authenticated update workbook-task-files"
  on storage.objects;
create policy "Authenticated update workbook-task-files"
  on storage.objects for update
  using (
    bucket_id = 'workbook-task-files' and auth.uid() is not null
  );

drop policy if exists "Authenticated delete workbook-task-files"
  on storage.objects;
create policy "Authenticated delete workbook-task-files"
  on storage.objects for delete
  using (
    bucket_id = 'workbook-task-files' and auth.uid() is not null
  );

-- Admin-only notes per venture (migrate_admin_venture_notes.sql)
create type admin_note_severity as enum ('info', 'watch', 'blocker');

create table if not exists admin_venture_notes (
  id uuid primary key default gen_random_uuid(),
  venture_id uuid not null references ventures(id) on delete cascade,
  author_id uuid not null references profiles(id) on delete set null,
  content text not null,
  severity admin_note_severity not null default 'info',
  resolved_at timestamptz,
  resolved_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists admin_venture_notes_venture_idx
  on admin_venture_notes (venture_id, created_at desc);

create index if not exists admin_venture_notes_open_idx
  on admin_venture_notes (resolved_at)
  where resolved_at is null;

alter table admin_venture_notes enable row level security;

drop policy if exists "Admin manages venture notes" on admin_venture_notes;
create policy "Admin manages venture notes"
  on admin_venture_notes for all using (get_user_role() = 'admin');
