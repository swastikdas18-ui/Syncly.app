import { NextRequest, NextResponse } from 'next/server';
import { getAgentSimulationContext } from '@/lib/agent-simulations/server.ts';

export const dynamic = 'force-dynamic';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ batchId: string }> }
) {
  const { auth, adminClient, response } = await getAgentSimulationContext(request);
  if (response) return response;
  if (!auth || !adminClient) return NextResponse.json({ error: 'Simulation context unavailable.' }, { status: 503 });

  const { batchId } = await context.params;
  const { data: batch, error: batchError } = await (adminClient.from('agent_simulation_batches') as any)
    .select('id, name, status, message_count')
    .eq('id', batchId)
    .eq('tenant_id', auth.activeTenantId)
    .maybeSingle();

  if (batchError || !batch) return NextResponse.json({ error: 'Simulation batch not found.' }, { status: 404 });
  if (batch.status !== 'review') return NextResponse.json({ error: 'This batch is not awaiting review.' }, { status: 409 });

  const { data: messages, error: messagesError } = await (adminClient.from('agent_simulation_messages') as any)
    .select('id, batch_id, tenant_id, channel_id, sequence, agent_key, agent_name, agent_role, content, created_at')
    .eq('batch_id', batchId)
    .eq('tenant_id', auth.activeTenantId)
    .order('sequence', { ascending: true });

  if (messagesError || !messages || messages.length !== batch.message_count) {
    return NextResponse.json({ error: 'The batch is incomplete and cannot be published.' }, { status: 409 });
  }

  const channelIds = Array.from(new Set(messages.map((message: any) => message.channel_id)));
  const { data: channels, error: channelError } = await (adminClient.from('channels') as any)
    .select('id')
    .eq('tenant_id', auth.activeTenantId)
    .in('id', channelIds);

  const validIds = new Set((channels || []).map((channel: any) => channel.id));
  if (channelError || channelIds.some((id: string) => !validIds.has(id))) {
    return NextResponse.json({ error: 'One or more target channels are no longer available in this workspace.' }, { status: 409 });
  }

  const now = new Date().toISOString();
  const { data: updated, error: updateError } = await (adminClient.from('agent_simulation_batches') as any)
    .update({ status: 'published', reviewed_by: auth.userId, published_at: now, updated_at: now })
    .eq('id', batchId)
    .eq('tenant_id', auth.activeTenantId)
    .eq('status', 'review')
    .select('id, status, published_at')
    .single();

  if (updateError || !updated) {
    return NextResponse.json({ error: 'The batch could not be approved and published.' }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    message: 'Approved. Labelled simulated messages are now visible in their target channels.',
    data: { ...updated, name: batch.name, messages },
  });
}
