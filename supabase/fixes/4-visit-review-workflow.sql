-- Visit review workflow for the independent service_secretary role.
ALTER TABLE public.visits
  ADD COLUMN IF NOT EXISTS review_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS review_notes text,
  ADD COLUMN IF NOT EXISTS reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.visits'::regclass AND conname = 'visits_review_status_check'
  ) THEN
    ALTER TABLE public.visits ADD CONSTRAINT visits_review_status_check
      CHECK (review_status IN ('pending', 'reviewed', 'needs_followup'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS visits_review_status_date_idx
  ON public.visits (review_status, visit_date DESC);

CREATE POLICY visits_select_service_secretary
  ON public.visits FOR SELECT TO authenticated
  USING (private.has_role('service_secretary'::public.app_role));

CREATE POLICY visits_update_service_secretary
  ON public.visits FOR UPDATE TO authenticated
  USING (private.has_role('service_secretary'::public.app_role))
  WITH CHECK (private.has_role('service_secretary'::public.app_role));

CREATE POLICY families_select_service_secretary
  ON public.families FOR SELECT TO authenticated
  USING (private.has_role('service_secretary'::public.app_role));

CREATE POLICY profiles_select_service_secretary
  ON public.profiles FOR SELECT TO authenticated
  USING (private.has_role('service_secretary'::public.app_role));

CREATE OR REPLACE FUNCTION private.guard_visit_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, private
AS $$
DECLARE
  base_changed boolean;
  review_changed boolean;
  can_review boolean;
BEGIN
  base_changed :=
    ROW(NEW.family_id, NEW.visited_by, NEW.visit_date, NEW.visit_type,
        NEW.persons_met, NEW.summary, NEW.needs, NEW.notes)
    IS DISTINCT FROM
    ROW(OLD.family_id, OLD.visited_by, OLD.visit_date, OLD.visit_type,
        OLD.persons_met, OLD.summary, OLD.needs, OLD.notes);

  review_changed :=
    ROW(NEW.review_status, NEW.review_notes, NEW.reviewed_by, NEW.reviewed_at)
    IS DISTINCT FROM
    ROW(OLD.review_status, OLD.review_notes, OLD.reviewed_by, OLD.reviewed_at);

  can_review := private.has_role('admin'::public.app_role)
    OR private.has_role('service_secretary'::public.app_role);

  IF private.has_role('service_secretary'::public.app_role)
     AND NOT private.has_role('admin'::public.app_role)
     AND NOT private.has_role('supervisor'::public.app_role) THEN
    IF base_changed THEN
      RAISE EXCEPTION 'أمين الخدمة يمكنه تعديل بيانات المراجعة فقط';
    END IF;
    IF NEW.review_status = 'pending' THEN
      RAISE EXCEPTION 'يجب اختيار حالة مراجعة نهائية';
    END IF;
    NEW.reviewed_by := auth.uid();
    NEW.reviewed_at := now();
  ELSIF NOT can_review THEN
    IF review_changed THEN
      RAISE EXCEPTION 'ليس لديك صلاحية تعديل بيانات المراجعة';
    END IF;
    IF base_changed THEN
      NEW.review_status := 'pending';
      NEW.review_notes := NULL;
      NEW.reviewed_by := NULL;
      NEW.reviewed_at := NULL;
    END IF;
  ELSE
    IF review_changed AND NOT private.has_role('admin'::public.app_role) THEN
      RAISE EXCEPTION 'ليس لديك صلاحية اعتماد مراجعة الافتقاد';
    END IF;
    IF base_changed AND NOT review_changed THEN
      NEW.review_status := 'pending';
      NEW.review_notes := NULL;
      NEW.reviewed_by := NULL;
      NEW.reviewed_at := NULL;
    ELSIF review_changed AND NEW.review_status <> 'pending' THEN
      NEW.reviewed_by := auth.uid();
      NEW.reviewed_at := now();
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS visits_guard_update ON public.visits;
CREATE TRIGGER visits_guard_update
  BEFORE UPDATE ON public.visits
  FOR EACH ROW EXECUTE FUNCTION private.guard_visit_update();
