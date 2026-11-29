import { NextRequest, NextResponse } from 'next/server';
import { getAgentSimulationContext } from '@/lib/agent-simulations/server.ts';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { auth, adminClient, response } = await getAgentSimulationContext(request);
  if (response) return response;
  if (!auth || !adminClient) return NextResponse.json({ error: 'Simulation context unavailable.' }, { status: 503 });

  const { data: batches, error: batchError } = await (adminClient.from('agent_simulation_batches') as any)
    .select('id, tenant_id, created_by, reviewed_by, name, scenario, mode, status, persona_count, message_count, review_required, created_at, updated_at, published_at')
    .eq('tenant_id', auth.activeTenantId)
    .order('created_at', { ascending: false })
    .limit(20);

  if (batchError) {
    console.error('[AgentSimulation] Batch list failed:', batchError);
    return NextResponse.json({ error: 'Failed to load simulation batches.' }, { status: 500 });
  }

  const ids = (batches || []).map((batch: any) => batch.id);
  let messageRows: any[] = [];
  if (ids.length > 0) {
    const { data, error } = await (adminClient.from('agent_simulation_messages') as any)
      .select('id, batch_id, tenant_id, channel_id, sequence, agent_key, agent_name, agent_role, content, created_at')
      .eq('tenant_id', auth.activeTenantId)
      .in('batch_id', ids)
      .order('sequence', { ascending: true });
    if (error) {
      console.error('[AgentSimulation] Message list failed:', error);
      return NextResponse.json({ error: 'Failed to load simulation messages.' }, { status: 500 });
    }
    messageRows = data || [];
  }

  const messagesByBatch = new Map<string, any[]>();
  for (const message of messageRows) {
    const existing = messagesByBatch.get(message.batch_id) || [];
    existing.push(message);
    messagesByBatch.set(message.batch_id, existing);
  }

  return NextResponse.json({
    success: true,
    tenantId: auth.activeTenantId,
    data: (batches || []).map((batch: any) => ({
      ...batch,
      messages: messagesByBatch.get(batch.id) || [],
    })),
  });
}

export async function POST(request: NextRequest) {
  const { auth, adminClient, response } = await getAgentSimulationContext(request);
  if (response) return response;
  if (!auth || !adminClient) return NextResponse.json({ error: 'Simulation context unavailable.' }, { status: 503 });

  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const scenario = typeof body?.scenario === 'string' ? body.scenario.trim() : '';
  const agents = Array.isArray(body?.agents) ? body.agents : [];
  const messages = Array.isArray(body?.messages) ? body.messages : [];

  if (!name || !scenario || agents.length < 1 || agents.length > 12 || messages.length < 1 || messages.length > 200) {
    return NextResponse.json({ error: 'A name, scenario, 1–12 personas and 1–200 messages are required.' }, { status: 400 });
  }

  const agentMap = new Map<string, { key: string; name: string; role: string }>();
  for (const agent of agents) {
    if (
      typeof agent?.key !== 'string' || !/^[a-z0-9-]{2,48}$/.test(agent.key) ||
      typeof agent?.name !== 'string' || !agent.name.trim() ||
      typeof agent?.role !== 'string' || !agent.role.trim() ||
      agentMap.has(agent.key)
    ) {
      return NextResponse.json({ error: 'Each simulated persona needs a unique key, display name and role.' }, { status: 400 });
    }
    agentMap.set(agent.key, { key: agent.key, name: agent.name.trim(), role: agent.role.trim() });
  }

  const channelIds = Array.from(new Set(messages.map((message: any) => message?.channelId)));
  if (channelIds.some((id: any) => typeof id !== 'string' || !id.trim())) {
    return NextResponse.json({ error: 'Every simulated message must target an existing channel.' }, { status: 400 });
  }

  for (const message of messages) {
    if (
      !agentMap.has(message?.agentKey) ||
      typeof message?.content !== 'string' ||
      !message.content.trim() ||
      message.content.trim().length > 2000
    ) {
      return NextResponse.json({ error: 'Every message needs a known simulated persona and 1–2,000 characters of content.' }, { status: 400 });
    }
  }

  const { data: channels, error: channelError } = await (adminClient.from('channels') as any)
    .select('id')
    .eq('tenant_id', auth.activeTenantId)
    .in('id', channelIds);

  if (channelError) {
    console.error('[AgentSimulation] Channel validation failed:', channelError);
    return NextResponse.json({ error: 'Unable to verify target channels.' }, { status: 503 });
  }

  const validChannelIds = new Set((channels || []).map((channel: any) => channel.id));
  const invalidChannel = channelIds.find((id: string) => !validChannelIds.has(id));
  if (invalidChannel) {
    return NextResponse.json({ error: 'A target channel does not belong to the active workspace.' }, { status: 403 });
  }

  const { data: batch, error: createError } = await (adminClient.from('agent_simulation_batches') as any)
    .insert({
      tenant_id: auth.activeTenantId,
      created_by: auth.userId,
      name,
      scenario,
      mode: 'one_time',
      status: 'review',
      persona_count: agents.length,
      message_count: messages.length,
      review_required: true,
    })
    .select('*')
    .single();

  if (createError || !batch) {
    console.error('[AgentSimulation] Batch create failed:', createError);
    return NextResponse.json({ error: 'Failed to create the review batch.' }, { status: 500 });
  }

  const baseTime = Date.now() - messages.length * 60_000;
  const rows = messages.map((message: any, index: number) => {
    const agent = agentMap.get(message.agentKey)!;
    return {
      batch_id: batch.id,
      tenant_id: auth.activeTenantId,
      channel_id: message.channelId,
      sequence: index + 1,
      agent_key: agent.key,
      agent_name: agent.name,
      agent_role: agent.role,
      content: message.content.trim(),
      is_simulated: true,
      created_at: new Date(baseTime + index * 60_000).toISOString(),
    };
  });

  const { data: insertedMessages, error: insertError } = await (adminClient.from('agent_simulation_messages') as any)
    .insert(rows)
    .select('id, batch_id, tenant_id, channel_id, sequence, agent_key, agent_name, agent_role, content, created_at');

  if (insertError) {
    console.error('[AgentSimulation] Draft message insert failed:', insertError);
    await (adminClient.from('agent_simulation_batches') as any).delete().eq('id', batch.id).eq('tenant_id', auth.activeTenantId);
    return NextResponse.json({ error: 'Failed to save the draft messages. No messages were published.' }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    message: 'Review batch created. Nothing has been published to channel history.',
    data: { ...batch, messages: insertedMessages || [] },
  }, { status: 201 });
}
