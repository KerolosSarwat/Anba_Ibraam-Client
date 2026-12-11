-- Add the independent Service Secretary role.
-- Safe to run more than once; the production database migration has already been applied.
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'service_secretary';
