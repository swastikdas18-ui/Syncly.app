import { NextRequest, NextResponse } from 'next/server';
import { getVerifiedAuthContext } from '@/lib/auth/server.ts';
import { createClient } from '@/lib/supabase/server.ts';
import { createAdminClient } from '@/lib/supabase/admin.ts';
import { checkRateLimit } from '@/lib/rate-limit.ts';
import { createAndDispatchNotification } from '@/lib/notifications.ts';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // 1. Enforce verified authentication
  const auth = await getVerifiedAuthContext(request);
  if (!auth.isAuthenticated || !auth.userId || !auth.email) {
    if (auth.error && auth.error.startsWith('Forbidden.')) {
      return NextResponse.json({ error: auth.error }, { status: 403 });
    }
    if (auth.error && auth.error.startsWith('Bad Request.')) {
      return NextResponse.json({ error: auth.error }, { status: 400 });
    }
    return NextResponse.json(
      { error: auth.error || 'Unauthorized. Valid Supabase session required to join communities.' },
      { status: 401 }
    );
  }

  // 2. Reject if membership database query failed
  if (auth.membershipStatus === 'error') {
    return NextResponse.json(
      { error: 'Membership verification service temporarily unavailable.' },
      { status: 503 }
    );
  }

  // 3. Reject suspended or inactive accounts
  if (auth.profile?.status && auth.profile.status !== 'active') {
    return NextResponse.json(
      { error: `Forbidden. Account status is '${auth.profile.status}'.` },
      { status: 403 }
    );
  }

  // Rate limiting check
  const rl = await checkRateLimit('join_request', auth.userId);
  if (!rl.isAllowed) {
    if (rl.isServiceUnavailable) {
      return NextResponse.json(
        { error: 'Rate limiting service temporarily unavailable. Please retry shortly.' },
        { status: 503, headers: { 'Retry-After': '60' } }
      );
    }
    return NextResponse.json(
      { error: 'Too many join requests submitted. Please wait before trying again.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(rl.resetSeconds),
          'X-RateLimit-Limit': String(rl.limit),
          'X-RateLimit-Remaining': String(rl.remaining),
        },
      }
    );
  }

  try {
    const { id: communityId } = await params;

    if (!communityId || !UUID_REGEX.test(communityId)) {
      return NextResponse.json({ error: 'Invalid community identifier.' }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));
    const { message, expectedSlug, expectedName } = body;

    const supabase = await createClient(request);

    // 4. Fetch community settings
    const { data: tenantData, error: tErr } = await supabase
      .from('tenants')
      .select('id, name, slug, allowed_domains, requires_approval')
      .eq('id', communityId)
      .maybeSingle();

    if (tErr || !tenantData) {
      return NextResponse.json({ error: 'Community not found.' }, { status: 404 });
    }

    const tData = tenantData as {
      id: string;
      name: string;
      slug: string;
      allowed_domains?: string[] | null;
      requires_approval?: boolean | null;
    };

    // Defend against a stale/mismatched Explore card sending another workspace's ID.
    // The caller supplies the slug/name rendered by the card; the server verifies
    // those values against the authoritative tenant row before creating a request.
    if (
      (typeof expectedSlug === 'string' && expectedSlug.trim() && expectedSlug.trim().toLowerCase() !== tData.slug.toLowerCase()) ||
      (typeof expectedName === 'string' && expectedName.trim() && expectedName.trim().toLowerCase() !== tData.name.toLowerCase())
    ) {
      return NextResponse.json({
        success: false,
        status: 'identity_mismatch',
        code: 'WORKSPACE_IDENTITY_MISMATCH',
        error: 'The workspace details changed or no longer match this card. Refresh Explore and try again.',
      }, { status: 409 });
    }

    // 3. Check for existing active membership only after validating the card identity.
    const { data: existingMembership } = await supabase
      .from('memberships')
      .select('id, role')
      .eq('user_id', auth.userId)
      .eq('community_id', communityId)
      .maybeSingle();

    if (existingMembership) {
      return NextResponse.json({
        success: true,
        status: 'joined',
        message: 'You are already an active member of this workspace.',
        tenantId: communityId,
      }, { status: 200 });
    }

    const email = auth.email;
    const domain = email.split('@')[1]?.toLowerCase();
    const allowedDomains = (tData.allowed_domains || []).map((d: string) => d.toLowerCase().replace(/^@/, ''));
    const domainMatches = domain && allowedDomains.includes(domain);

    // 5. Instant Join Eligibility
    if (!tData.requires_approval && (allowedDomains.length === 0 || domainMatches)) {
      const { error: insertError } = await supabase
        .from('memberships')
        .insert({
          user_id: auth.userId,
          community_id: communityId,
          role: 'member',
        } as any);

      if (!insertError) {
        const response = NextResponse.json({
          success: true,
          status: 'joined',
          message: `Instant access granted${domainMatches ? ` via verified domain (@${domain})` : ''}.`,
          tenantId: communityId,
        });

        response.cookies.set('active_tenant_id', communityId, {
          path: '/',
          maxAge: 86400,
          sameSite: 'lax',
        });

        return response;
      }
    }

    // 6. Join Request Workflow: Check for existing pending request
    let adminClient;
    try {
      adminClient = createAdminClient();
    } catch {
      adminClient = supabase;
    }

    const { data: existingRequest } = await adminClient
      .from('community_join_requests')
      .select('id, status, created_at')
      .eq('user_id', auth.userId)
      .eq('community_id', communityId)
      .eq('status', 'pending')
      .maybeSingle();

    if (existingRequest) {
      // Idempotent response: an existing pending request is the desired end state,
      // not an application error. This keeps repeat clicks/retries from looking broken.
      return NextResponse.json({
        success: true,
        status: 'pending',
        message: 'Your join request is already pending administrator review.',
        request: existingRequest,
      }, { status: 200 });
    }

    // Do not create an unreviewable request when the workspace has no active owner/admin.
    const { count: reviewerCount, error: reviewerCountError } = await (adminClient.from('memberships') as any)
      .select('id', { count: 'exact', head: true })
      .eq('community_id', communityId)
      .in('role', ['owner', 'admin']);

    if (reviewerCountError) {
      console.error('[API Join] Could not verify workspace reviewers:', reviewerCountError);
      return NextResponse.json(
        { error: 'Unable to verify workspace administrators. Please retry later.' },
        { status: 503 }
      );
    }

    if (!reviewerCount) {
      return NextResponse.json({
        success: false,
        status: 'unavailable',
        code: 'WORKSPACE_HAS_NO_REVIEW_ADMIN',
        error: 'This workspace has no active owner or admin to review join requests. Contact the workspace operator.',
      }, { status: 503 });
    }

    // 7. Persist new pending join request
    const { data: newReq, error: reqError } = await adminClient
      .from('community_join_requests')
      .insert({
        community_id: communityId,
        user_id: auth.userId,
        user_email: email,
        user_name: auth.fullName || auth.profile?.full_name || 'Applicant',
        message: message || 'Requesting workspace access.',
        status: 'pending',
      } as any)
      .select()
      .single();

    if (reqError) {
      if (reqError.code === '23505') {
        // Another request may have been inserted concurrently after our pre-check.
        const { data: racedRequest } = await adminClient
          .from('community_join_requests')
          .select('id, status, created_at')
          .eq('user_id', auth.userId)
          .eq('community_id', communityId)
          .eq('status', 'pending')
          .maybeSingle();

        if (racedRequest) {
          return NextResponse.json({
            success: true,
            status: 'pending',
            message: 'Your join request is already pending administrator review.',
            request: racedRequest,
          }, { status: 200 });
        }
      }
      return NextResponse.json({ error: 'Failed to queue join request.' }, { status: 500 });
    }

    // Notify workspace admins/owners of the incoming join request
    await (async () => {
      try {
        const { data: admins } = await (adminClient.from('memberships') as any)
          .select('user_id')
          .eq('community_id', communityId)
          .in('role', ['owner', 'admin']);

        const applicantName = auth.fullName || auth.profile?.full_name || email;
        if (admins && Array.isArray(admins)) {
          for (const adm of admins) {
            if (adm.user_id && adm.user_id !== auth.userId) {
              await createAndDispatchNotification({
                tenantId: communityId,
                recipientId: adm.user_id,
                actorId: auth.userId,
                type: 'request',
                title: 'New Workspace Join Request',
                description: `${applicantName} has requested to join ${tData.name}.`,
                resourceId: newReq.id,
              });
            }
          }
        }
      } catch (notifErr) {
        console.warn('[API Join] Admin notification failed:', notifErr);
      }
    })();

    return NextResponse.json({
      success: true,
      status: 'pending',
      message: 'Join request queued for administrator review.',
      request: newReq,
    }, { status: 202 });
  } catch (err: any) {
    console.error('[API Join] Internal error:', err);
    return NextResponse.json({ error: 'Server error processing join request.' }, { status: 500 });
  }
}
