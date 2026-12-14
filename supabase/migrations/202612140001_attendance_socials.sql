-- Preserve existing day numbers and use 4 for Socials.
alter table public.attendance
  drop constraint attendance_conference_day_check,
  add constraint attendance_conference_day_check check (conference_day between 1 and 4);
