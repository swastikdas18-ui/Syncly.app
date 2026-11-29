import { NextRequest, NextResponse } from 'next/server';
import { getVerifiedAuthContext } from '@/lib/auth/server.ts';
import { createAdminClient } from '@/lib/supabase/admin.ts';

export async function getAgentSimulationContext(request: NextRequest) {
  const auth = await getVerifiedAuthContext(request);
  if (!auth.isAuthenticated || !auth.userId) {
    return {
      auth: null,
      adminClient: null,
      response: NextResponse.json({ error: auth.error || 'Authentication required.' }, { status: auth.error?.startsWith('Forbidden.') ? 403 : 401 }),
    };
  }

  if (!auth.activeTenantId) {
    return {
      auth: null,
      adminClient: null,
      response: NextResponse.json({ error: 'Select a verified workspace first.' }, { status: 409 }),
    };
  }

  if (auth.role !== 'owner' && auth.role !== 'admin') {
    return {
      auth: null,
      adminClient: null,
      response: NextResponse.json({ error: 'Only workspace owners and admins can manage simulated conversations.' }, { status: 403 }),
    };
  }

  try {
    return { auth, adminClient: createAdminClient(), response: null };
  } catch {
    return {
      auth: null,
      adminClient: null,
      response: NextResponse.json({ error: 'Simulation service is temporarily unavailable.' }, { status: 503 }),
    };
  }
}
