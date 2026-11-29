import { NextRequest, NextResponse } from 'next/server';
import { getAgentSimulationContext } from '@/lib/agent-simulations/server.ts';

export const dynamic = 'force-dynamic';

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ batchId: string }> }
) {
  const { auth, adminClient, response } = await getAgentSimulationContext(request);
  if (response) return response;
  if (!auth || !adminClient) return NextResponse.json({ error: 'Simulation context unavailable.' }, { status: 503 });

  const { batchId } = await context.params;
  const { data: batch, error: lookupError } = await (adminClient.from('agent_simulation_batches') as any)
    .select('id, status')
    .eq('id', batchId)
    .eq('tenant_id', auth.activeTenantId)
    .maybeSingle();

  if (lookupError || !batch) return NextResponse.json({ error: 'Simulation batch not found.' }, { status: 404 });
  if (batch.status !== 'review') return NextResponse.json({ error: 'Only an unpublished review batch can be cancelled.' }, { status: 409 });

  const { data, error } = await (adminClient.from('agent_simulation_batches') as any)
    .update({ status: 'cancelled', updated_at: new Date().toISOString() })
    .eq('id', batchId)
    .eq('tenant_id', auth.activeTenantId)
    .eq('status', 'review')
    .select('id, status')
    .single();

  if (error || !data) return NextResponse.json({ error: 'Failed to cancel the review batch.' }, { status: 500 });
  return NextResponse.json({ success: true, data });
}
