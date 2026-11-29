import { NextRequest, NextResponse } from 'next/server';
import { getVerifiedAuthContext } from '@/lib/auth/server.ts';
import { createClient } from '@/lib/supabase/server.ts';
import { createAdminClient } from '@/lib/supabase/admin.ts';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await getVerifiedAuthContext(request);
  if (!auth.isAuthenticated || !auth.userId) {
    if (auth.error && auth.error.startsWith('Forbidden.')) {
      return NextResponse.json({ error: auth.error }, { status: 403 });
    }
    if (auth.error && auth.error.startsWith('Bad Request.')) {
      return NextResponse.json({ error: auth.error }, { status: 400 });
    }
    return NextResponse.json(
      { error: auth.error || 'Unauthorized. Valid Supabase session required.' },
      { status: 401 }
    );
  }

  // Handle membership query failure explicitly (fail closed with 503)
  if (auth.membershipStatus === 'error') {
    return NextResponse.json(
      { error: 'Membership verification service temporarily unavailable.' },
      { status: 503 }
    );
  }

  const { id: communityId } = await params;
  if (!communityId || !UUID_REGEX.test(communityId)) {
    return NextResponse.json({ error: 'Invalid community identifier.' }, { status: 400 });
  }

  const supabase = await createClient(request);

  // Authoritative check: Verify caller holds active owner or admin role in the target workspace
  const { data: callerMembership, error: membershipError } = await supabase
    .from('memberships')
    .select('role')
    .eq('user_id', auth.userId)
    .eq('community_id', communityId)
    .maybeSingle();

  if (membershipError) {
    console.error('[communities/requests] Caller membership query error:', membershipError);
    return NextResponse.json(
      { error: 'Membership verification service temporarily unavailable.' },
      { status: 503 }
    );
  }

  const callerRole = (callerMembership as { role?: string } | null)?.role;
  const isAuthorized = callerRole === 'owner' || callerRole === 'admin';
  if (!isAuthorized) {
    return NextResponse.json(
      { error: 'Forbidden. Admin or owner role required to view join requests.' },
      { status: 403 }
    );
  }

  let adminClient;
  try {
    adminClient = createAdminClient();
  } catch {
    adminClient = supabase;
  }

  // Load join requests for this community
  const { data: requests, error } = await (adminClient.from('community_join_requests') as any)
    .select(`
      id,
      community_id,
      user_id,
      user_email,
      user_name,
      message,
      status,
      created_at,
      reviewed_at
    `)
    .eq('community_id', communityId)
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: 'Failed to load join requests.' }, { status: 500 });
  }

  // Requester email/name/message are captured on the request row when the request is
  // submitted. The profiles table intentionally has no email column; only fetch the
  // optional display name/avatar from its canonical columns.
  const userIds = Array.from(new Set((requests || []).map((r: any) => r.user_id).filter(Boolean)));
  let profileMap: Record<string, { full_name?: string; avatar_url?: string }> = {};

  if (userIds.length > 0) {
    const { data: profiles, error: profileErr } = await (adminClient.from('profiles') as any)
      .select('id, full_name, avatar_url')
      .in('id', userIds);

    if (profileErr) {
      console.error('[communities/requests] Requester profile lookup error:', profileErr);
      return NextResponse.json(
        { error: 'Failed to load requester profiles.' },
        { status: 500 }
      );
    }

    if (profiles) {
      profiles.forEach((p: any) => {
        profileMap[p.id] = p;
      });
    }
  }

  const list = (requests || []).map((r: any) => ({
    id: r.id,
    communityId: r.community_id,
    userId: r.user_id,
    userEmail: r.user_email || '',
    userName: r.user_name || profileMap[r.user_id]?.full_name || 'Anonymous User',
    userAvatar: profileMap[r.user_id]?.avatar_url || '',
    message: r.message || '',
    status: r.status,
    createdAt: r.created_at,
    reviewedAt: r.reviewed_at,
    // Keep snake_case for DB clients
    community_id: r.community_id,
    user_id: r.user_id,
    user_email: r.user_email || '',
    user_name: r.user_name || profileMap[r.user_id]?.full_name || 'Anonymous User',
    created_at: r.created_at,
    reviewed_at: r.reviewed_at,
  }));
  const pendingCount = list.filter((r: any) => r.status === 'pending').length;

  return NextResponse.json({
    success: true,
    communityId,
    authorizedRole: callerRole,
    count: list.length,
    pendingCount,
    data: list,
  });
}
