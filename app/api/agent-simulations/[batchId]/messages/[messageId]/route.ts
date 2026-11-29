import { NextRequest, NextResponse } from 'next/server';
import { getAgentSimulationContext } from '@/lib/agent-simulations/server.ts';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ batchId: string; messageId: string }> }
) {
  const { auth, adminClient, response } = await getAgentSimulationContext(request);
  if (response) return response;
  if (!auth || !adminClient) return NextResponse.json({ error: 'Simulation context unavailable.' }, { status: 503 });

  const { batchId, messageId } = await context.params;
  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const content = typeof body?.content === 'string' ? body.content.trim() : '';
  if (!content || content.length > 2000) {
    return NextResponse.json({ error: 'Message content must be between 1 and 2,000 characters.' }, { status: 400 });
  }

  const { data: batch } = await (adminClient.from('agent_simulation_batches') as any)
    .select('id, status')
    .eq('id', batchId)
    .eq('tenant_id', auth.activeTenantId)
    .maybeSingle();
  if (!batch) return NextResponse.json({ error: 'Simulation batch not found.' }, { status: 404 });
  if (batch.status !== 'review') return NextResponse.json({ error: 'Published or cancelled batches cannot be edited.' }, { status: 409 });

  const { data, error } = await (adminClient.from('agent_simulation_messages') as any)
    .update({ content })
    .eq('id', messageId)
    .eq('batch_id', batchId)
    .eq('tenant_id', auth.activeTenantId)
    .select('id, batch_id, channel_id, sequence, agent_key, agent_name, agent_role, content, created_at')
    .single();

  if (error || !data) return NextResponse.json({ error: 'Failed to save this draft message.' }, { status: 500 });
  return NextResponse.json({ success: true, data });
}
