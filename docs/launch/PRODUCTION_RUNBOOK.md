# SYNCLY PRODUCTION DEPLOYMENT RUNBOOK
**Target Environment:** Vercel Production  
**Production URL:** https://syncly-app.vercel.app  
**Document Version:** 1.0.0  
**Date:** November 29, 2026  

---

## 1. Required Production Environment Variables

All variables must be configured in Vercel Project Settings (Production environment):

| Variable Name | Required | Description |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | **Yes** | HTTPS URL of the Supabase project (e.g. `https://cgxvhdziefkseqhguedm.supabase.co`). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Yes** | Standard Supabase anonymous client JWT token. |
| `SUPABASE_SERVICE_ROLE_KEY` | **Yes** | Secret service role key for administrative RPC procedures. |
| `UPSTASH_REDIS_REST_URL` | **Yes** | Upstash Redis REST URL for distributed rate limiting and presence. |
| `UPSTASH_REDIS_REST_TOKEN` | **Yes** | Authentication token for Upstash Redis. |
| `APP_URL` | **Optional** | Canonical base URL (`https://syncly-app.vercel.app`). |

---

## 2. Standard Deployment Steps

1. **Verify Git Working Tree:**
   ```powershell
   git status
   git branch
   # Ensure working branch is launch/production-readiness
   ```
2. **Execute Full Local Validation:**
   ```powershell
   npm run typecheck
   npm run lint
   npm test
   npm run build
   ```
3. **Push to Remote Release Branch:**
   ```powershell
   git push origin launch/production-readiness
   ```
4. **Open Pull Request to `main`:**
   - Review file changes and verify clean CI checks.
   - Merge `launch/production-readiness` into `main`.
5. **Vercel Automatic Deployment:**
   - Vercel triggers production deployment upon merge into `main`.
   - Monitor build logs in the Vercel Dashboard.

---

## 3. Database Migration Execution Procedure

When applying reviewed database migrations to Supabase:

1. **Order of Execution:**
   - Execute migrations in numerical sequence: `supabase/migrations/000_core_schema.sql` through `021_notifications_schema.sql`.
2. **Pre-Migration Safety Checks:**
   - Verify table locks: Ensure migration scripts execute within an explicit `BEGIN ... COMMIT` transaction block.
   - Never disable RLS (`ALTER TABLE ... DISABLE ROW LEVEL SECURITY` is strictly prohibited).
3. **Post-Migration Verification:**
   - Run `npm test` against the staging/production database to confirm schema assertions and RPC contracts pass cleanly.

---

## 4. Post-Deployment Smoke Test Protocol

Upon deployment completion to `https://syncly-app.vercel.app`:

1. **Public Routes:**
   - Visit `/`: Confirm brand header, hero text, feature highlights, and legal footer render.
   - Visit `/privacy`: Confirm privacy disclosures load.
   - Visit `/terms`: Confirm terms of service load.
   - Visit `/contact`: Submit test inquiry and confirm feedback state.
2. **Authentication Journey:**
   - Visit `/login`: Verify corporate login form renders cleanly without console errors.
   - Visit `/register`: Verify account creation form with domain validation.
3. **Authenticated Workspaces:**
   - Log in with verified corporate credentials.
   - Verify active workspace loads without missing partition warnings.
   - Test publishing a post with image attachment.
   - Test sending a channel message and verify real-time receipt.
   - Test opening notifications and marking as read.

---

## 5. Rollback Procedure

If a critical production regression is detected after deployment:

1. **Vercel Instant Rollback:**
   - In the Vercel Dashboard, navigate to **Deployments**.
   - Locate the previous stable production deployment commit (`9cd0b73c8258e1a4d7f878588a595d3306ebc1ab`).
   - Click **Instant Rollback**. Traffic is immediately restored within seconds.
2. **Database Rollback:**
   - If a migration caused a rollback, execute the corresponding rollback script in `supabase/migrations/` (e.g. `rollback_020_workspace_creation_rbac.sql`).
3. **Post-Rollback Notification:**
   - Log the incident, notify engineering leads, and file a remediation tracking issue.
