-- Public contact submissions are stored separately from immutable security audit logs.
-- Access is restricted to trusted server-side service-role operations.
BEGIN;

CREATE TABLE IF NOT EXISTS public.contact_inquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  email TEXT NOT NULL CHECK (char_length(email) BETWEEN 3 AND 150),
  subject TEXT NOT NULL DEFAULT 'General Inquiry' CHECK (char_length(subject) BETWEEN 1 AND 200),
  message TEXT NOT NULL CHECK (char_length(message) BETWEEN 1 AND 2000),
  status TEXT NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'in_review', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_contact_inquiries_created_at
  ON public.contact_inquiries (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_contact_inquiries_status_created_at
  ON public.contact_inquiries (status, created_at DESC);

ALTER TABLE public.contact_inquiries ENABLE ROW LEVEL SECURITY;

-- No client-facing policies are defined. Anonymous and authenticated clients
-- cannot read or write submissions. Only trusted service-role inserts are allowed.
REVOKE ALL ON TABLE public.contact_inquiries FROM PUBLIC, anon, authenticated;
GRANT INSERT ON TABLE public.contact_inquiries TO service_role;

COMMENT ON TABLE public.contact_inquiries IS
  'Private public-site contact submissions. Access is limited to trusted server-side service-role operations.';

COMMIT;

NOTIFY pgrst, 'reload schema';
