-- Keep anonymised QIA impact maths self-consistent.
-- Existing mean columns stay. New nullable columns record median, headline metric,
-- and optional secondary/balancing scores.

alter table public.qia_anonymised_impact
  add column if not exists baseline_median numeric,
  add column if not exists post_median numeric,
  add column if not exists headline_metric text,
  add column if not exists secondary_baseline_mean numeric,
  add column if not exists secondary_post_mean numeric;

alter table public.qia_anonymised_impact
  drop constraint if exists qia_anonymised_impact_headline_metric_check;

alter table public.qia_anonymised_impact
  add constraint qia_anonymised_impact_headline_metric_check
  check (headline_metric is null or headline_metric in ('median', 'mean'));
