-- SECURITY 14 Dec 2026: these four tables were created without row level security.
-- Live check with the public (publishable) key could read admin_activity_log
-- (admin email, business ids, details) and, with RLS off, could also write to them.
-- The app only touches them from the server with the service_role key, which
-- bypasses RLS, so enabling RLS with NO policies = server-only access.
begin;
alter table if exists public.admin_activity_log    enable row level security;
alter table if exists public.broadcasts            enable row level security;
alter table if exists public.support_tickets       enable row level security;
alter table if exists public.password_reset_tokens enable row level security;

-- Belt and braces: the public roles get no table privileges at all.
revoke all on table public.admin_activity_log    from anon, authenticated;
revoke all on table public.broadcasts            from anon, authenticated;
revoke all on table public.support_tickets       from anon, authenticated;
revoke all on table public.password_reset_tokens from anon, authenticated;
commit;
