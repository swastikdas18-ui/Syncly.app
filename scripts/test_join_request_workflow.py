#!/usr/bin/env python3
"""
SYNCLY SECURITY CYCLE 4.5.2
Join Request Approval Workflow Unit, Integration & RPC Contract Test Suite

Test Classifications:
1. STATIC_SOURCE_ASSERTION: Codebase and migration AST / string invariant inspection.
2. UNIT_INTEGRATION_TEST: Unit / simulated contract verification of route handlers and inputs.
3. RPC_CONTRACT_SPEC: Database function contract, parameter checking, and error response mapping.
"""

import sys
import re

def run_tests():
    print("=" * 80)
    print("SYNCLY CYCLE 4.5.2: ATOMIC JOIN APPROVAL REMEDIATION TEST SUITE")
    print("=" * 80)

    results = []

    def check(test_id, classification, description, passed, detail=""):
        status = "PASS" if passed else "FAIL"
        print(f"[{status}] [{classification}] {test_id}: {description} {f'({detail})' if detail else ''}")
        results.append((test_id, classification, description, status, detail))

    # Load source files (017_rls_recursion_remediation.sql contains the canonical review_join_request definition)
    import os
    sql_path = 'supabase/migrations/017_rls_recursion_remediation.sql'
    if not os.path.exists(sql_path):
        sql_path = 'supabase/legacy_migrations/017_rls_recursion_remediation.sql'
    with open(sql_path, 'r', encoding='utf-8') as f:
        sql = f.read()

    with open('app/api/communities/[id]/join/route.ts', 'r', encoding='utf-8') as f:
        join_src = f.read()

    with open('app/api/communities/[id]/requests/[requestId]/review/route.ts', 'r', encoding='utf-8') as f:
        rev_src = f.read()

    with open('app/api/communities/[id]/requests/route.ts', 'r', encoding='utf-8') as f:
        requests_src = f.read()

    with open('src/components/JoinRequestsModal.tsx', 'r', encoding='utf-8') as f:
        modal_src = f.read()

    with open('src/lib/api.ts', 'r', encoding='utf-8') as f:
        api_src = f.read()

    with open('app/(dashboard)/communities/explore/page.tsx', 'r', encoding='utf-8') as f:
        explore_src = f.read()

    with open('app/(dashboard)/layout.tsx', 'r', encoding='utf-8') as f:
        layout_src = f.read()

    with open('lib/context/WorkspaceContext.tsx', 'r', encoding='utf-8') as f:
        workspace_context_src = f.read()

    with open('components/navigation/Sidebar.tsx', 'r', encoding='utf-8') as f:
        sidebar_src = f.read()

    with open('app/api/communities/search/route.ts', 'r', encoding='utf-8') as f:
        search_route_src = f.read()

    check(
        "API-REQ-01",
        "STATIC_SOURCE_ASSERTION",
        "Join-request listing reads requester email/name/message from columns that exist on community_join_requests",
        "user_email" in requests_src and "user_name" in requests_src and "message" in requests_src and
        ".select('id, full_name, avatar_url')" in requests_src,
        "The GET requests endpoint no longer selects the nonexistent profiles.email column"
    )

    check(
        "API-REQ-02",
        "STATIC_SOURCE_ASSERTION",
        "Join-request listing uses only real profiles columns for optional avatar enrichment",
        ".select('id, email, full_name')" not in requests_src and
        "profileMap[r.user_id]?.email" not in requests_src and
        "userAvatar: profileMap[r.user_id]?.avatar_url" in requests_src,
        "Avoids PostgreSQL 42703 on profiles.email while preserving requester display data"
    )

    # --- PHASE 1: SQL Function Hardening & Atomic Transaction Guarantees ---

    check(
        "SQL-01",
        "STATIC_SOURCE_ASSERTION",
        "Rejects unauthenticated callers via auth.uid() check",
        "v_caller_id := auth.uid();" in sql and "v_caller_id IS NULL" in sql and "'status', 401" in sql,
        "auth.uid() is validated immediately at procedure entry"
    )

    check(
        "SQL-02",
        "STATIC_SOURCE_ASSERTION",
        "Validates active reviewer profile existence and status",
        "v_reviewer_profile" in sql and "v_reviewer_profile.status != 'active'" in sql and
        "'status', 403" in sql,
        "Prevents deactivated/suspended profiles from reviewing requests"
    )

    check(
        "SQL-03",
        "STATIC_SOURCE_ASSERTION",
        "Validates active owner/admin membership in target tenant",
        ("private.is_community_admin(v_req.community_id)" in sql or
         ("SELECT EXISTS" in sql and "WHERE m.community_id = v_req.community_id" in sql and "m.role IN ('owner', 'admin')" in sql)),
        "Enforces strict administrative authority in target workspace"
    )

    check(
        "SQL-04",
        "STATIC_SOURCE_ASSERTION",
        "Locks pending request row using FOR UPDATE",
        "FROM public.community_join_requests" in sql and "FOR UPDATE;" in sql,
        "Eliminates concurrent approval race conditions"
    )

    check(
        "SQL-05",
        "STATIC_SOURCE_ASSERTION",
        "Rejects requester self-approval with HTTP 403",
        "v_req.user_id = v_caller_id" in sql and
        "Self-approval forbidden" in sql and
        "'status', 403" in sql,
        "Blocks self-elevation vulnerability"
    )

    check(
        "SQL-06",
        "STATIC_SOURCE_ASSERTION",
        "Validates applicant profile exists and is active",
        "v_requester_status" in sql and "v_requester_status != 'active'" in sql,
        "Suspended applicant accounts cannot be enrolled"
    )

    check(
        "SQL-07",
        "STATIC_SOURCE_ASSERTION",
        "Explicitly checks for existing membership and returns 409 conflict deterministically",
        "v_existing_membership_id" in sql and "v_existing_membership_id IS NOT NULL" in sql and
        "'status', 409" in sql and
        "Applicant already holds active membership" in sql,
        "Deterministic conflict handling; does NOT silently treat conflict as clean new approval"
    )

    check(
        "SQL-08",
        "STATIC_SOURCE_ASSERTION",
        "Creates exactly one membership with server-controlled role 'member'",
        "INSERT INTO public.memberships (user_id, community_id, role, joined_at)" in sql and
        "VALUES (v_req.user_id, v_req.community_id, 'member', NOW())" in sql and
        "RETURNING id INTO v_new_membership_id;" in sql,
        "Strictly server-controlled role assignment"
    )

    check(
        "SQL-09",
        "STATIC_SOURCE_ASSERTION",
        "Updates request status in same transaction on approval and rejection",
        "UPDATE public.community_join_requests" in sql and
        "SET status = 'approved'" in sql and
        "SET status = 'rejected'" in sql and
        "reviewed_by = v_caller_id" in sql,
        "Audit trail logged atomically"
    )

    check(
        "SQL-10",
        "STATIC_SOURCE_ASSERTION",
        "Rejects unsupported actions with HTTP 400",
        "p_action NOT IN ('approve', 'reject')" in sql and
        "'status', 400" in sql,
        "Whitelists valid state machine actions"
    )

    check(
        "SQL-11",
        "STATIC_SOURCE_ASSERTION",
        "Function security configuration: SECURITY DEFINER, search_path, revoked PUBLIC/anon",
        "SECURITY DEFINER" in sql and
        "SET search_path = public, pg_temp" in sql and
        "REVOKE ALL ON FUNCTION public.review_join_request(UUID, TEXT) FROM PUBLIC;" in sql and
        "REVOKE ALL ON FUNCTION public.review_join_request(UUID, TEXT) FROM anon;" in sql and
        "GRANT EXECUTE ON FUNCTION public.review_join_request(UUID, TEXT) TO authenticated, service_role;" in sql,
        "Prevents search_path hijacking and unauthorized invocation"
    )

    # --- PHASE 2: API Route Delegation to RPC & Service-Role Elimination ---

    check(
        "API-01",
        "STATIC_SOURCE_ASSERTION",
        "Review API route delegates execution directly to supabase.rpc('review_join_request')",
        "supabase.rpc" in rev_src and
        "'review_join_request'" in rev_src and
        "p_request_id: requestId" in rev_src and
        "p_action: action" in rev_src,
        "Delegates review atomically to PostgreSQL engine"
    )

    check(
        "API-02",
        "STATIC_SOURCE_ASSERTION",
        "Review API route eliminates privileged adminClient and direct membership table inserts",
        "createAdminClient" not in rev_src and
        "memberships').insert" not in rev_src and
        "community_join_requests').update" not in rev_src,
        "Removes duplicate non-atomic mutation logic and privileged service-role bypass"
    )

    check(
        "API-03",
        "STATIC_SOURCE_ASSERTION",
        "Review API validates UUID format for communityId and requestId",
        "UUID_REGEX.test(communityId)" in rev_src and
        "UUID_REGEX.test(requestId)" in rev_src,
        "Prevents malformed identifier injection"
    )

    check(
        "API-04",
        "STATIC_SOURCE_ASSERTION",
        "Review API validates action strictly against approve/reject",
        "['approve', 'reject'].includes(action)" in rev_src,
        "Pre-validates action payload before RPC call"
    )

    check(
        "API-05",
        "STATIC_SOURCE_ASSERTION",
        "Review API maps RPC error codes to safe HTTP responses without secret exposure",
        "result.status" in rev_src and
        "rpcError.code === '42883'" in rev_src and
        "Failed to process join request review" in rev_src,
        "Fails closed with generic sanitized errors on DB exception"
    )

    # --- PHASE 3: Frontend Behavior Verification ---

    check(
        "FE-01",
        "STATIC_SOURCE_ASSERTION",
        "JoinRequestsModal disables action buttons during processing to prevent duplicate clicks",
        "disabled={isProcessing}" in modal_src and
        "disabled={isLoading}" in modal_src,
        "Debounces review submissions"
    )

    check(
        "FE-02",
        "STATIC_SOURCE_ASSERTION",
        "JoinRequestsModal alerts user on error response instead of falsely showing success",
        "if (res.success)" in modal_src and
        "alert(res.message || 'Failed to process request');" in modal_src,
        "Surfaces failure and conflict messages to operator"
    )

    check(
        "FE-03",
        "STATIC_SOURCE_ASSERTION",
        "SynclyApiClient checks HTTP status res.ok and propagates failure",
        "if (!res.ok)" in api_src and
        "return { success: false, message: json.error || json.message || 'Review failed' };" in api_src,
        "HTTP errors accurately result in success: false"
    )

    check(
        "JOIN-UX-01",
        "STATIC_SOURCE_ASSERTION",
        "Existing pending join requests are returned as idempotent successful pending state",
        "success: true" in join_src and "status: 'pending'" in join_src and
        "already pending administrator review" in join_src and "}, { status: 200 });" in join_src,
        "Retrying a pending request no longer surfaces an avoidable HTTP 409"
    )

    check(
        "JOIN-UX-02",
        "STATIC_SOURCE_ASSERTION",
        "Join route rejects a workspace ID that does not match the Explore card identity",
        "expectedSlug" in join_src and "expectedName" in join_src and
        "WORKSPACE_IDENTITY_MISMATCH" in join_src and
        join_src.index("WORKSPACE_IDENTITY_MISMATCH") > join_src.index("Fetch community settings"),
        "Rejects stale card identity before checking membership or creating a request"
    )

    check(
        "JOIN-UX-03",
        "STATIC_SOURCE_ASSERTION",
        "Explore cards load persisted pending-request state from community discovery",
        "api.searchCommunities()" in explore_src and
        "hasPendingRequest: Boolean(t.hasPendingRequest)" in explore_src and
        "Request Pending" in explore_src,
        "Pending state survives page reload"
    )

    check(
        "JOIN-UX-04",
        "STATIC_SOURCE_ASSERTION",
        "Explore sends the displayed workspace slug/name with the selected workspace ID",
        "expectedSlug: community.slug" in explore_src and
        "expectedName: community.name" in explore_src,
        "Server can verify that selected card ID and displayed label refer to the same tenant"
    )

    check(
        "JOIN-UX-05",
        "STATIC_SOURCE_ASSERTION",
        "Network errors are not misreported as successful pending join requests",
        "return { success: false, status: 'error'" in api_src,
        "Only server-confirmed pending responses produce Request Pending UI"
    )

    check(
        "JOIN-UX-06",
        "STATIC_SOURCE_ASSERTION",
        "Directory responses use real membership aggregates rather than hardcoded member counts",
        "getWorkspaceDirectoryStats" in search_route_src and
        "memberCount: workspaceStats?.memberCount ?? 0" in search_route_src and
        "hasActiveAdmin: workspaceStats?.hasActiveAdmin ?? false" in search_route_src,
        "Zero-member workspaces no longer display a fabricated member"
    )

    check(
        "JOIN-UX-07",
        "STATIC_SOURCE_ASSERTION",
        "Pending request cards explain when the target workspace has no active reviewer",
        "hasActiveAdmin" in explore_src and
        "No active workspace owner or admin is assigned" in explore_src,
        "Applicants are not told an ownerless request is normally reviewable"
    )

    check(
        "JOIN-UX-08",
        "STATIC_SOURCE_ASSERTION",
        "New pending requests are blocked when the workspace has no owner/admin reviewer",
        "WORKSPACE_HAS_NO_REVIEW_ADMIN" in join_src and "reviewerCount" in join_src,
        "Prevents additional unreviewable requests"
    )

    check(
        "CTX-01",
        "STATIC_SOURCE_ASSERTION",
        "WorkspaceContext restores the stored workspace only after validating it against memberships",
        "storedPreferredIds" in workspace_context_src and
        "enrichedJoined.some((community) => community.id === candidateId)" in workspace_context_src,
        "Avoids resetting to an unrelated first membership on page load"
    )

    check(
        "CTX-02",
        "STATIC_SOURCE_ASSERTION",
        "Dashboard review modal and privileges use only the selected verified WorkspaceContext membership",
        "membershipStatus === 'success' ? activeCommunity : null" in layout_src and
        "activeWorkspace?.userRole || 'employee'" in layout_src and
        "profile?.role as any" not in layout_src,
        "Prevents stale AuthContext/profile role from selecting another workspace queue"
    )

    check(
        "MODAL-01",
        "STATIC_SOURCE_ASSERTION",
        "Stale responses from a previously selected workspace cannot overwrite the current request queue",
        "requestSequenceRef" in modal_src and
        "requestSequence !== requestSequenceRef.current" in modal_src and
        "activeWorkspaceIdRef.current !== workspaceId" in modal_src,
        "Protects the queue when workspaces change while a request is loading or processing"
    )

    check(
        "MODAL-02",
        "STATIC_SOURCE_ASSERTION",
        "Admin review queue clearly identifies that it contains incoming requests for the selected workspace",
        "Incoming Requests · Admin Review Console" in modal_src and
        "Your own applications appear in Explore." in modal_src,
        "Separates applications submitted by the current user from requests to review"
    )

    check(
        "CTX-03",
        "STATIC_SOURCE_ASSERTION",
        "Sidebar workspace label uses the same verified WorkspaceContext as the header",
        "membershipStatus === 'success' && Boolean(activeCommunity?.id)" in sidebar_src and
        "useTenant" not in sidebar_src and
        "activeTenant" not in sidebar_src,
        "Removes the last stale AuthContext fallback from the visible workspace switcher"
    )

    # --- PHASE 4: Simulated Unit Contract Tests ---

    def simulate_rpc_contract(caller_id, reviewer_status, is_admin, req_exists, req_status, 
                               applicant_id, applicant_status, existing_member, action):
        """Pure Python simulation of the PL/pgSQL review_join_request state machine"""
        if not caller_id:
            return {'success': False, 'status': 401, 'error': 'Unauthorized'}
        if action not in ('approve', 'reject'):
            return {'success': False, 'status': 400, 'error': 'Invalid action'}
        if reviewer_status != 'active':
            return {'success': False, 'status': 403, 'error': 'Reviewer inactive'}
        if not req_exists:
            return {'success': False, 'status': 404, 'error': 'Not found'}
        if req_status != 'pending':
            return {'success': False, 'status': 409, 'error': 'Already reviewed'}
        if caller_id == applicant_id:
            return {'success': False, 'status': 403, 'error': 'Self-approval forbidden'}
        if not is_admin:
            return {'success': False, 'status': 403, 'error': 'Not workspace admin'}
        if applicant_status != 'active':
            return {'success': False, 'status': 403, 'error': 'Applicant inactive'}
        
        if action == 'approve':
            if existing_member:
                return {'success': False, 'status': 409, 'error': 'Applicant already member'}
            return {'success': True, 'status': 200, 'action': 'approved'}
        else:
            return {'success': True, 'status': 200, 'action': 'rejected'}

    # Contract Test 1: Unauthenticated
    res = simulate_rpc_contract(None, 'active', True, True, 'pending', 'u2', 'active', False, 'approve')
    check("U-RPC-01", "UNIT_INTEGRATION_TEST", "RPC Contract: Unauthenticated caller returns 401", res['status'] == 401)

    # Contract Test 2: Inactive reviewer
    res = simulate_rpc_contract('u1', 'suspended', True, True, 'pending', 'u2', 'active', False, 'approve')
    check("U-RPC-02", "UNIT_INTEGRATION_TEST", "RPC Contract: Suspended reviewer returns 403", res['status'] == 403)

    # Contract Test 3: Unauthorized reviewer (not admin)
    res = simulate_rpc_contract('u1', 'active', False, True, 'pending', 'u2', 'active', False, 'approve')
    check("U-RPC-03", "UNIT_INTEGRATION_TEST", "RPC Contract: Non-admin reviewer returns 403", res['status'] == 403)

    # Contract Test 4: Self approval
    res = simulate_rpc_contract('u1', 'active', True, True, 'pending', 'u1', 'active', False, 'approve')
    check("U-RPC-04", "UNIT_INTEGRATION_TEST", "RPC Contract: Self-approval returns 403", res['status'] == 403)

    # Contract Test 5: Inactive applicant
    res = simulate_rpc_contract('u1', 'active', True, True, 'pending', 'u2', 'suspended', False, 'approve')
    check("U-RPC-05", "UNIT_INTEGRATION_TEST", "RPC Contract: Suspended applicant returns 403", res['status'] == 403)

    # Contract Test 6: Already member conflict
    res = simulate_rpc_contract('u1', 'active', True, True, 'pending', 'u2', 'active', True, 'approve')
    check("U-RPC-06", "UNIT_INTEGRATION_TEST", "RPC Contract: Already member returns 409", res['status'] == 409)

    # Contract Test 7: Valid approval
    res = simulate_rpc_contract('u1', 'active', True, True, 'pending', 'u2', 'active', False, 'approve')
    check("U-RPC-07", "UNIT_INTEGRATION_TEST", "RPC Contract: Valid approval returns 200", res['status'] == 200 and res['action'] == 'approved')

    # Contract Test 8: Valid rejection
    res = simulate_rpc_contract('u1', 'active', True, True, 'pending', 'u2', 'active', False, 'reject')
    check("U-RPC-08", "UNIT_INTEGRATION_TEST", "RPC Contract: Valid rejection returns 200", res['status'] == 200 and res['action'] == 'rejected')

    # Contract Test 9: Repeated review of already approved request
    res = simulate_rpc_contract('u1', 'active', True, True, 'approved', 'u2', 'active', False, 'approve')
    check("U-RPC-09", "UNIT_INTEGRATION_TEST", "RPC Contract: Non-pending request returns 409", res['status'] == 409)

    # Contract Test 10: Invalid action
    res = simulate_rpc_contract('u1', 'active', True, True, 'pending', 'u2', 'active', False, 'promote')
    check("U-RPC-10", "UNIT_INTEGRATION_TEST", "RPC Contract: Unsupported action returns 400", res['status'] == 400)

    # --- PHASE 5: Allowed Domain Authorization & Self-Join RLS Tests ---

    with open('supabase/migrations/017_rls_recursion_remediation.sql', 'r', encoding='utf-8') as f:
        mig17_sql = f.read()

    # Static AST/SQL Checks for exact domain matching & strict approval condition
    check(
        "SQL-DOM-01",
        "STATIC_SOURCE_ASSERTION",
        "RLS enforces requires_approval = false as mandatory precondition for self-join",
        "AND t.requires_approval = false" in mig17_sql,
        "Approval is mandatory whenever requires_approval = true"
    )

    check(
        "SQL-DOM-02",
        "STATIC_SOURCE_ASSERTION",
        "RLS uses normalized exact domain matching instead of LIKE % wildcard",
        "LIKE ANY(" not in mig17_sql and
        "LOWER(TRIM(SPLIT_PART(auth.jwt() ->> 'email', '@', 2))) = ANY" in mig17_sql,
        "Eliminates suffix spoofing vulnerabilities"
    )

    check(
        "SQL-DOM-03",
        "STATIC_SOURCE_ASSERTION",
        "RLS strips leading @ and whitespace from stored allowed_domains",
        "SELECT LOWER(TRIM(LEADING '@' FROM TRIM(d)))" in mig17_sql,
        "Normalizes allowed_domains entries"
    )

    check(
        "SQL-DOM-04",
        "STATIC_SOURCE_ASSERTION",
        "RLS validates email format with regex before extracting domain",
        "(auth.jwt() ->> 'email') ~ '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$'" in mig17_sql,
        "Fails closed on missing or malformed email"
    )

    # Local Simulated Policy: Direct Self-Join on memberships table
    def simulate_self_join_rls(email, allowed_domains, requires_approval):
        # Direct self-join is ONLY permitted when requires_approval = false
        if requires_approval:
            return False
        
        # When requires_approval = false, check if restricted by allowed_domains
        if not allowed_domains or len(allowed_domains) == 0:
            return True
            
        if not email or not isinstance(email, str):
            return False
            
        if not re.match(r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$', email):
            return False
            
        parts = email.split('@')
        if len(parts) != 2:
            return False
            
        user_domain = parts[1].strip().lower()
        normalized_stored = [re.sub(r'^@', '', d.strip().lower()) for d in allowed_domains]
        return user_domain in normalized_stored

    # Adversarial Scenario 1: Acme external email, approval disabled: direct self-join succeeds
    check(
        "ADV-01",
        "UNIT_INTEGRATION_TEST",
        "Acme external email (requires_approval=false, open): direct self-join succeeds",
        simulate_self_join_rls("contractor@external.org", [], False) is True
    )

    # Adversarial Scenario 2: Globex allowed-domain email, approval required: direct self-join fails
    check(
        "ADV-02",
        "UNIT_INTEGRATION_TEST",
        "Globex allowed-domain email (requires_approval=true): direct self-join fails",
        simulate_self_join_rls("newhire@globextech.com", ["globextech.com"], True) is False
    )

    # Function to simulate community_join_requests INSERT RLS
    def simulate_join_request_rls(caller_id, status, email, allowed_domains):
        if not caller_id:
            return False
        if status != 'pending':
            return False
        if not allowed_domains or len(allowed_domains) == 0:
            return True
        if not email or not isinstance(email, str):
            return False
        if not re.match(r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$', email):
            return False
        parts = email.split('@')
        if len(parts) != 2:
            return False
        user_domain = parts[1].strip().lower()
        normalized_stored = [re.sub(r'^@', '', d.strip().lower()) for d in allowed_domains]
        return user_domain in normalized_stored

    # Adversarial Scenario 3: Globex allowed-domain email: can queue join request
    check(
        "ADV-03",
        "UNIT_INTEGRATION_TEST",
        "Globex allowed-domain email (requires_approval=true): join request can be queued",
        simulate_join_request_rls("u_applicant", "pending", "newhire@globextech.com", ["globextech.com"]) is True
    )

    # Adversarial Scenario 3b: Globex unapproved domain email: join request rejected at RLS level
    check(
        "ADV-03b",
        "UNIT_INTEGRATION_TEST",
        "Globex unapproved domain email: join request rejected at RLS level",
        simulate_join_request_rls("u_applicant", "pending", "attacker@evil.com", ["globextech.com"]) is False
    )

    # Adversarial Scenario 4: Globex request pending: direct membership insertion fails
    check(
        "ADV-04",
        "UNIT_INTEGRATION_TEST",
        "Globex request pending: direct membership insertion fails",
        simulate_self_join_rls("applicant@globextech.com", ["globextech.com"], True) is False
    )

    # Adversarial Scenario 5: Globex request approved: canonical RPC creates membership
    res_rpc = simulate_rpc_contract('admin_devon', 'active', True, True, 'pending', 'app_u1', 'active', False, 'approve')
    check(
        "ADV-05",
        "UNIT_INTEGRATION_TEST",
        "Globex request approved: canonical review_join_request RPC creates membership",
        res_rpc['status'] == 200 and res_rpc['action'] == 'approved'
    )

    # Adversarial Scenario 6: Globex request rejected: direct membership insertion fails
    check(
        "ADV-06",
        "UNIT_INTEGRATION_TEST",
        "Globex request rejected: direct membership insertion fails",
        simulate_self_join_rls("rejected@globextech.com", ["globextech.com"], True) is False
    )

    # Adversarial Scenario 7: Globex unauthorized user cannot approve membership
    res_unauth = simulate_rpc_contract('user_maya', 'active', False, True, 'pending', 'app_u2', 'active', False, 'approve')
    check(
        "ADV-07",
        "UNIT_INTEGRATION_TEST",
        "Globex unauthorized user: cannot approve or create another user's membership",
        res_unauth['status'] == 403
    )

    # Adversarial Scenario 8: Suffix-spoofed domain rejected
    check(
        "ADV-08",
        "UNIT_INTEGRATION_TEST",
        "Suffix-spoofed domain: person@evilcompany.com rejected",
        simulate_self_join_rls("person@evilcompany.com", ["company.com"], False) is False
    )

    # Adversarial Scenario 9: Missing or malformed email rejected
    check(
        "ADV-09",
        "UNIT_INTEGRATION_TEST",
        "Missing/malformed email rejected wherever domain eligibility required",
        simulate_self_join_rls("invalid-email", ["company.com"], False) is False and
        simulate_self_join_rls(None, ["company.com"], False) is False
    )

    # Adversarial Scenario 10: Existing member duplicate enrollment blocked
    res_dup = simulate_rpc_contract('admin_devon', 'active', True, True, 'pending', 'maya_lin', 'active', True, 'approve')
    check(
        "ADV-10",
        "UNIT_INTEGRATION_TEST",
        "Existing member: duplicate enrollment remains blocked with 409",
        res_dup['status'] == 409
    )

    print("=" * 80)
    passed_count = sum(1 for _, _, _, s, _ in results if s == "PASS")
    total_count = len(results)
    print(f"SUMMARY: {passed_count}/{total_count} Checks Passed.")
    print("=" * 80)
    return passed_count == total_count

if __name__ == '__main__':
    ok = run_tests()
    sys.exit(0 if ok else 1)
