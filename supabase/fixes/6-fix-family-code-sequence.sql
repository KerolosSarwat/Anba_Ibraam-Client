-- Keep the family-code sequence ahead of all existing F-<number> codes.
-- Safe to run more than once. The next inserted family will receive max + 1.
select setval(
  'public.family_code_seq',
  coalesce(
    (
      select max((regexp_match(family_code, '^F-([0-9]+)$'))[1]::bigint)
      from public.families
      where family_code ~ '^F-[0-9]+$'
    ),
    0
  ),
  true
);
