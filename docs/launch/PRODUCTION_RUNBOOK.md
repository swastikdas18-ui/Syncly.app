# SYNCLY PRODUCTION DEPLOYMENT RUNBOOK
**Target Environment:** Vercel Production  
**Production URL:** https://syncly-app.vercel.app  
**Document Version:** 1.2.0  
**Date:** November 29, 2026  

---

## 1. Verified Production Infrastructure Status

The production Supabase cloud project `cgxvhdziefkseqhguedm` is **ACTIVE_HEALTHY**:
- DNS: `cgxvhdziefkseqhguedm.supabase.co` resolves to `172.64.149.246` / `104.18.38.10`.
- Database: PostgreSQL queries active. Do not include customer or workspace names in operational logs or public documentation.
- Storage: Bucket `community-media` active with 10MB file limit.
- Auth: Supabase Auth service responding. Verify real user sign-in separately before release.

---

## 2. Required Production Environment Variables

All variables must be configured in Vercel Project Settings (Production environment):

| Variable Name | Required | Description |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | **Yes** | HTTPS URL of the Supabase project (`https://cgxvhdziefkseqhguedm.supabase.co`). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Yes** | Standard Supabase anonymous client JWT token. |
| `SUPABASE_SERVICE_ROLE_KEY` | **Yes** | Secret service role key for administrative RPC procedures. |
| `UPSTASH_REDIS_REST_URL` | **Yes** | Upstash Redis REST URL for distributed rate limiting and presence. |
| `UPSTASH_REDIS_REST_TOKEN` | **Yes** | Authentication token for Upstash Redis. |
| `APP_URL` | **Optional** | Canonical base URL (`https://syncly-app.vercel.app`). |

---

## 3. Standard Deployment Steps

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
   npx tsx scripts/run_all_ts_tests.ts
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

## 4. Post-Deployment Smoke Test Protocol

Upon deployment completion to `https://syncly-app.vercel.app`:

1. **Public Routes:**
   - Visit `/`: Confirm brand header, hero text, feature highlights, and legal footer render.
   - Visit `/privacy`: Confirm privacy disclosures load.
   - Visit `/terms`: Confirm terms of service load.
   - Visit `/contact`: Verify required-field and invalid-email validation. For a positive submission test, use staging and confirm a row is written to `public.contact_inquiries`; remove the controlled test row using an authorized database operation afterward. Do not create synthetic inquiry records in production.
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

## 5. Contact Inquiry Operations

The public contact route writes submissions to `public.contact_inquiries` using the server-side Supabase service client.

- The table has RLS enabled.
- Anonymous and ordinary authenticated client roles have no read or write privileges.
- Do not expose the service-role key to a browser or client bundle.
- There is no verified email delivery integration or staff-facing inquiry dashboard in this release. An authorized operator must review inquiries through the Supabase dashboard or another trusted server-side workflow.
- Establish a support owner, retention period, and escalation procedure before advertising a response-time commitment.
- Positive submission tests belong in staging. Do not create synthetic contact submissions in the production dataset.

Migration source: `supabase/migrations/20261129091500_contact_inquiries.sql`. It has already been applied to the current Supabase project; verify the migration ledger before attempting any manual reapplication.

---

## 6. Rollback Procedure

If a critical production regression is detected after deployment:

1. **Vercel Instant Rollback:**
   - In the Vercel Dashboard, navigate to **Deployments**.
   - Locate the previous stable production deployment commit (`9cd0b73c8258e1a4d7f878588a595d3306ebc1ab`).
   - Click **Instant Rollback**. Traffic is immediately restored within seconds.
2. **Database Rollback:**
   - If a migration caused a rollback, execute the corresponding rollback script in `supabase/migrations/` (e.g. `rollback_020_workspace_creation_rbac.sql`).
3. **Post-Rollback Notification:**
   - Log the incident, notify engineering leads, and file a remediation tracking issue.
