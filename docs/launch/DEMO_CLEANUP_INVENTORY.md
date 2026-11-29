# SYNCLY DEMO & PROTOTYPE CLEANUP INVENTORY
**Release Cycle:** Launch Readiness  
**Target Branch:** `launch/production-readiness`  
**Date:** November 29, 2026  

---

## 1. Inventory & Disposition Matrix

Every identified artifact across the codebase was reviewed and classified into one of the established operational categories:

| Artifact / Identifier | Location | Initial Role | Classification | Action Taken | Rationale |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Legacy Login Route** | `app/api/auth/login/route.ts` | Legacy mock session route issuing synthetic UUIDs/tokens and Dicebear avatars | Disabled compatibility endpoint | **Deactivated** | Explicitly returns HTTP 410 Gone (`code: LEGACY_LOGIN_DISABLED`). All authentication proceeds through Supabase Auth. |
| **Onboarding Artificial Avatar Fallback** | `app/api/tenant/onboarding/route.ts` | `api.dicebear.com` fallback URL | Production demo artifact | **Removed** | Replaced artificial Dicebear URL fallback with `auth.profile?.avatar_url || null`. |
| **Feed Developer Debug Copy** | `src/components/PostFeed.tsx` | `Target Supabase Storage Bucket: community-media/...` and `tenant:{id}...` | Production debug artifact | **Removed** | Replaced with user-facing upload guidance (`PNG, JPG, GIF, or WebP up to 10 MB`) and clean post metadata. Fixed `text-slate-700` dark-mode contrast. |
| **Events Fake Calendar Sync & Local RSVP** | `src/components/EventsView.tsx` | Fake `Sync to Calendar` toggle and unpersisted local-only RSVP state | Unbacked UI artifact | **Replaced** | Removed fake calendar sync and unpersisted RSVP toggle; wired real event creation form to `POST /api/events`. |
| **Demo Login Route** | `app/api/auth/demo-login/route.ts` | Legacy synthetic auth route | Disabled compatibility endpoint | **Retained (Deactivated)** | Explicitly returns HTTP 410 Gone (`code: DEMO_AUTH_DISABLED`). No active component or UI button triggers it. Retained to prevent routing ambiguity while guaranteeing that demo auth cannot succeed. |
| **Artificial Notification Counts** | `components/navigation/Sidebar.tsx`, `components/navigation/BottomNav.tsx` | Fallback prop `unreadNotifsCount = 2` | Production demo artifact | **Removed** | Defaulted `unreadNotifsCount` to `0`. Unread notifications are strictly driven by real records fetched from `GET /api/notifications`. |
| **Internal Approval Copy** | `app/(dashboard)/communities/new/page.tsx` | `"Require Administrator Approval (Globex Pattern)"` | Developer test reference | **Removed** | Replaced with client-facing copy: `"Require Administrator Approval"`. |
| **Synthetic Company Placeholders** | `src/components/CreateCommunityModal.tsx` | Input placeholder: `"e.g. Stripe Engineering, Acme Global, Globex AI"` | Developer mock artifact | **Removed** | Replaced with authentic workspace names: `"e.g. Design Systems, Cloud Engineering, Product Ops"`. |
| **Roadmap Version Callout** | `src/components/EventsView.tsx` | Banner text mentioning `"Syncly v0.2.0"` | Internal milestone label | **Removed** | Refined banner to clearly explain workspace-wide schedule discovery without developer milestone tags. |
| **IsolationInspector Component** | `src/components/IsolationInspector.tsx` | Prototype debug panel | Legacy prototype | **Preserved (Isolated)** | Excluded from App Router bundle. Zero imports exist across `app/**`. Preserved for standalone diagnostic harnesses. |
| **SqlMigrationViewer Component** | `src/components/SqlMigrationViewer.tsx` | Prototype schema viewer | Legacy prototype | **Preserved (Isolated)** | Excluded from App Router bundle. Zero imports exist in production routing. |
| **NextJsCodeExplorer Component** | `src/components/NextJsCodeExplorer.tsx` | Prototype code inspection panel | Legacy prototype | **Preserved (Isolated)** | Excluded from App Router bundle. Zero imports exist in production routing. |
| **Tenant Test Fixtures** | `tests/fixtures/tenantFixtures.ts` | Test seeds (Acme Corp, Globex Tech) | Automated test fixtures | **Preserved** | Required by automated integration and multi-tenant isolation test suites (`test_production_members_route.ts`, `test_production_channel_consistency.ts`). Strictly isolated in `tests/`. |
| **Legacy Single-Page Harness** | `src/App.tsx` | Vite prototype entrypoint | Legacy prototype | **Preserved (Isolated)** | Kept for reference and isolated unit tests. Not built or imported by Next.js Turbopack build. |

---

## 2. Production Database Verification Protocol

1. **Synthetic Data Boundaries:**
   - Any test records generated in the database are strictly scoped to test UUIDs (`00000000-0000-0000-0000-000000000001` and `00000000-0000-0000-0000-000000000002`).
   - No broad SQL `DELETE` or `TRUNCATE` operations were executed against the production database.
   - All real organization records, user profiles, and channel histories are preserved.
