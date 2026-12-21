-- Account deletion (required by the App Store): let historic references survive a deleted user.
-- Applied automatically by the Supabase GitHub integration on push to main.
alter table public.verifications drop constraint if exists verifications_reviewed_by_fkey,
  add constraint verifications_reviewed_by_fkey foreign key (reviewed_by) references public.profiles on delete set null;
alter table public.projects drop constraint if exists projects_awarded_to_fkey,
  add constraint projects_awarded_to_fkey foreign key (awarded_to) references public.profiles on delete set null;
alter table public.disputes alter column raised_by drop not null;
alter table public.disputes drop constraint if exists disputes_raised_by_fkey,
  add constraint disputes_raised_by_fkey foreign key (raised_by) references public.profiles on delete set null;
