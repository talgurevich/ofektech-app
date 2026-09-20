-- Per-cohort programme phase flags, toggled from /admin/cohorts.
--
-- ending_checkin_open: when true, candidates of this cohort who haven't filled
--   the ending (summary) questionnaire get the login popup + dashboard banner.
--   Off by default so a freshly activated cohort isn't asked to summarise a
--   programme that just started.
-- demo_day_judging_open: when true, the public /demo-day-judges form accepts
--   scores for this cohort's ventures. Replaces the DEMO_DAY_JUDGING_CLOSED
--   code constant so opening/closing judging no longer needs a deploy.

alter table cohorts
  add column if not exists ending_checkin_open boolean not null default false,
  add column if not exists demo_day_judging_open boolean not null default false;

-- Preserve current behaviour for the running cohort: its ending questionnaire
-- is live, its Demo Day judging is closed.
update cohorts set ending_checkin_open = true where is_active = true;
