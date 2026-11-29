'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bot, CheckCircle2, Clock3, Hash, Loader2, MessageSquare,
  Pencil, RefreshCw, ShieldCheck, Trash2, Users
} from 'lucide-react';
import { useWorkspace } from '@/lib/context/WorkspaceContext.tsx';
import { api } from '@/src/lib/api.ts';
import { DEVHUB_INITIAL_SIMULATION } from '@/lib/agent-simulations/devhub-initial-batch.ts';

type SimulationMessage = {
  id: string;
  batch_id: string;
  tenant_id: string;
  channel_id: string;
  sequence: number;
  agent_key: string;
  agent_name: string;
  agent_role: string;
  content: string;
  created_at: string;
};

type SimulationBatch = {
  id: string;
  tenant_id: string;
  name: string;
  scenario: string;
  mode: 'one_time';
  status: 'review' | 'published' | 'cancelled';
  persona_count: number;
  message_count: number;
  review_required: boolean;
  created_at: string;
  published_at?: string | null;
  messages: SimulationMessage[];
};

const channelLabels: Record<string, string> = {
  general: '#general',
  'project-collaboration': '#project-collaboration',
  'help-desk': '#help-desk',
  announcement: '#announcement',
};

export default function AgentSimulatorPage() {
  const { activeCommunity, membershipStatus } = useWorkspace();
  const canManage = activeCommunity?.userRole === 'owner' || activeCommunity?.userRole === 'admin';
  const [batches, setBatches] = useState<SimulationBatch[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);
  const [messageDrafts, setMessageDrafts] = useState<Record<string, string>>({});
  const [filterChannel, setFilterChannel] = useState('all');
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [savingMessageId, setSavingMessageId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const selectedBatch = useMemo(
    () => batches.find((batch) => batch.id === selectedBatchId) || batches[0] || null,
    [batches, selectedBatchId]
  );

  const loadBatches = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/agent-simulations', { headers: { 'Content-Type': 'application/json' }, cache: 'no-store' });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error || `Unable to load simulation batches (HTTP ${response.status}).`);
      const rows = Array.isArray(json.data) ? json.data as SimulationBatch[] : [];
      setBatches(rows);
      setSelectedBatchId((current) => current && rows.some((row) => row.id === current) ? current : rows[0]?.id || null);
    } catch (err: any) {
      setError(err?.message || 'Unable to load simulation batches.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (membershipStatus === 'success' && activeCommunity?.id && canManage) {
      void loadBatches();
    } else if (membershipStatus === 'success' && !canManage) {
      setIsLoading(false);
    }
  }, [membershipStatus, activeCommunity?.id, canManage, loadBatches]);

  const handleCreateBatch = async () => {
    setIsCreating(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch('/api/agent-simulations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(DEVHUB_INITIAL_SIMULATION),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error || `Unable to create review batch (HTTP ${response.status}).`);
      setNotice('The 30-message draft is saved for review. Nothing has been added to live chat.');
      await loadBatches();
      setSelectedBatchId(json.data?.id || null);
    } catch (err: any) {
      setError(err?.message || 'Unable to create the review batch.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleSaveMessage = async (message: SimulationMessage) => {
    const content = messageDrafts[message.id] ?? message.content;
    if (!content.trim()) {
      setError('A message cannot be blank.');
      return;
    }
    setSavingMessageId(message.id);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/agent-simulations/${message.batch_id}/messages/${message.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error || 'Unable to save message edit.');
      setMessageDrafts((current) => {
        const next = { ...current };
        delete next[message.id];
        return next;
      });
      setNotice(`Message ${message.sequence} saved to the review draft.`);
      await loadBatches();
    } catch (err: any) {
      setError(err?.message || 'Unable to save message edit.');
    } finally {
      setSavingMessageId(null);
    }
  };

  const handlePublish = async () => {
    if (!selectedBatch || selectedBatch.status !== 'review') return;
    const unsavedEdits = Object.keys(messageDrafts).length;
    if (unsavedEdits > 0) {
      setError('Save or discard your unsaved message edits before approval.');
      return;
    }
    const approved = window.confirm(
      `Approve and publish all ${selectedBatch.message_count} clearly labelled simulated messages into the four selected DevHub channels?`
    );
    if (!approved) return;

    setIsPublishing(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/agent-simulations/${selectedBatch.id}/publish`, { method: 'POST' });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error || 'Unable to publish the reviewed batch.');

      // Notify currently connected workspace members. Channel GET also retrieves
      // published simulation rows, so a later visit still renders the same messages.
      for (const row of (json.data?.messages || []) as SimulationMessage[]) {
        const authorName = row.agent_name || 'Simulated Agent';
        const userInitials = authorName.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase() || 'AI';
        void api.broadcastEvent('MESSAGE_CREATED', {
          channelId: row.channel_id,
          message: {
            id: `simulation-${row.id}`,
            tenantId: row.tenant_id,
            channelId: row.channel_id,
            userId: `simulation-agent-${row.agent_key}`,
            userName: authorName,
            userRole: row.agent_role,
            userInitials,
            content: row.content,
            mediaUrls: [],
            createdAt: row.created_at,
            status: 'sent',
            isSimulated: true,
            simulationBatchId: row.batch_id,
            agentKey: row.agent_key,
          },
        });
      }

      setNotice('Approved and published. The messages are visible in their target channels with a simulation label.');
      setMessageDrafts({});
      await loadBatches();
    } catch (err: any) {
      setError(err?.message || 'Unable to publish the batch.');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleCancelBatch = async () => {
    if (!selectedBatch || selectedBatch.status !== 'review') return;
    if (!window.confirm('Cancel this review batch? It will remain out of channel history.')) return;
    setError(null);
    try {
      const response = await fetch(`/api/agent-simulations/${selectedBatch.id}`, { method: 'DELETE' });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error || 'Unable to cancel batch.');
      setNotice('Draft batch cancelled. Live channel history was not changed.');
      setMessageDrafts({});
      await loadBatches();
    } catch (err: any) {
      setError(err?.message || 'Unable to cancel batch.');
    }
  };

  const visibleMessages = selectedBatch?.messages.filter((message) =>
    filterChannel === 'all' || message.channel_id === filterChannel
  ) || [];

  if (membershipStatus === 'loading' || isLoading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center text-slate-400 gap-3">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span className="text-sm">Loading the agent simulation workspace…</span>
      </div>
    );
  }

  if (membershipStatus !== 'success' || !activeCommunity?.id) {
    return <div className="max-w-xl mx-auto my-12 rounded-2xl border border-amber-500/20 bg-amber-500/5 p-6 text-sm text-amber-200">Select a verified workspace before using the simulator.</div>;
  }

  if (!canManage) {
    return <div className="max-w-xl mx-auto my-12 rounded-2xl border border-rose-500/20 bg-rose-500/5 p-6 text-sm text-rose-200">Only this workspace's owner or admin can create, review or publish simulated conversations.</div>;
  }

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-violet-300">
            <Bot className="w-3.5 h-3.5" /> Simulation studio
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-white">Multi-Agent Conversation Simulator</h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-400">
            Prepare a one-time, eight-persona developer discussion. Every agent is fictional and visibly labelled. Nothing reaches channel history until an owner/admin approves it.
          </p>
        </div>
        <button
          type="button"
          onClick={handleCreateBatch}
          disabled={isCreating || isPublishing}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-950/30 transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isCreating ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageSquare className="h-4 w-4" />}
          {isCreating ? 'Preparing draft…' : 'Create first 30-message batch'}
        </button>
      </div>

      <div className="rounded-2xl border border-violet-400/20 bg-violet-500/5 p-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-violet-300" />
          <div>
            <p className="text-sm font-semibold text-violet-100">Review-first publishing is enabled</p>
            <p className="mt-1 text-xs leading-relaxed text-violet-200/70">
              Drafts are stored separately from real chat messages, user accounts, memberships and online presence. The live chat API reads only batches explicitly marked Published.
            </p>
          </div>
        </div>
      </div>

      {error && <div role="alert" className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">{notice}</div>}

      {batches.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 px-6 py-12 text-center">
          <Bot className="mx-auto h-10 w-10 text-violet-300" />
          <h2 className="mt-3 text-base font-semibold text-white">No simulation batches yet</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-400">Create the first PatchPilot conversation draft. It will contain 30 messages across your existing channels and remain private to workspace owners/admins until review.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <Users className="h-4 w-4 text-violet-300" />
              <p className="mt-2 text-xl font-bold text-white">{selectedBatch?.persona_count || 8}</p>
              <p className="text-[11px] text-slate-400">Simulated personas</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <MessageSquare className="h-4 w-4 text-indigo-300" />
              <p className="mt-2 text-xl font-bold text-white">{selectedBatch?.message_count || 30}</p>
              <p className="text-[11px] text-slate-400">Conversation messages</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              <Hash className="h-4 w-4 text-cyan-300" />
              <p className="mt-2 text-xl font-bold text-white">4</p>
              <p className="text-[11px] text-slate-400">Existing channels</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
              {selectedBatch?.status === 'published' ? <CheckCircle2 className="h-4 w-4 text-emerald-300" /> : <Clock3 className="h-4 w-4 text-amber-300" />}
              <p className="mt-2 text-xl font-bold capitalize text-white">{selectedBatch?.status || 'review'}</p>
              <p className="text-[11px] text-slate-400">Batch status</p>
            </div>
          </div>

          <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/50">
            <div className="flex flex-col gap-3 border-b border-slate-800 p-4 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Selected conversation batch</p>
                <h2 className="mt-1 truncate text-base font-semibold text-white">{selectedBatch?.name}</h2>
                <p className="mt-1 text-xs text-slate-400">{selectedBatch?.scenario}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select value={selectedBatchId || ''} onChange={(e) => { setSelectedBatchId(e.target.value); setMessageDrafts({}); }} className="max-w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200">
                  {batches.map((batch) => <option key={batch.id} value={batch.id}>{batch.name} · {batch.status}</option>)}
                </select>
                <button type="button" onClick={() => void loadBatches()} className="rounded-lg border border-slate-700 p-2 text-slate-300 hover:bg-slate-800" title="Refresh batches"><RefreshCw className="h-4 w-4" /></button>
              </div>
            </div>

            <div className="flex flex-col gap-3 border-b border-slate-800 p-4 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/20 bg-violet-500/10 px-2.5 py-1 text-violet-200"><Bot className="h-3 w-3" /> Eight fictional AI agents</span>
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-700 px-2.5 py-1"><Pencil className="h-3 w-3" /> Editable before approval</span>
              </div>
              <select value={filterChannel} onChange={(e) => setFilterChannel(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200">
                <option value="all">All target channels</option>
                {Object.entries(channelLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </div>

            <div className="divide-y divide-slate-800">
              {visibleMessages.map((message) => {
                const content = messageDrafts[message.id] ?? message.content;
                const isDirty = messageDrafts[message.id] !== undefined && messageDrafts[message.id] !== message.content;
                return (
                  <article key={message.id} className="p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-xs font-bold text-violet-200">{message.agent_name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2)}</div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-white">{message.agent_name}</span>
                            <span className="text-[10px] text-slate-400">{message.agent_role}</span>
                            <span className="rounded-full border border-violet-400/20 bg-violet-500/10 px-2 py-0.5 text-[9px] font-bold tracking-wide text-violet-200">SIMULATED AI AGENT</span>
                          </div>
                          <p className="mt-1 text-[10px] uppercase tracking-wider text-slate-500">Message {message.sequence} · {channelLabels[message.channel_id] || '#' + message.channel_id}</p>
                          <textarea
                            rows={3}
                            value={content}
                            disabled={selectedBatch?.status !== 'review'}
                            onChange={(e) => setMessageDrafts((current) => {
                              const updated = { ...current };
                              if (e.target.value === message.content) delete updated[message.id];
                              else updated[message.id] = e.target.value;
                              return updated;
                            })}
                            className="mt-2 w-full resize-y rounded-xl border border-slate-700 bg-slate-950/80 p-3 text-sm leading-relaxed text-slate-200 outline-none transition focus:border-violet-400/60 disabled:opacity-80"
                          />
                          {isDirty && selectedBatch?.status === 'review' && (
                            <div className="mt-2 flex items-center gap-2">
                              <button type="button" onClick={() => void handleSaveMessage(message)} disabled={savingMessageId === message.id} className="rounded-lg bg-violet-600 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50">
                                {savingMessageId === message.id ? 'Saving…' : 'Save edit'}
                              </button>
                              <button type="button" onClick={() => setMessageDrafts((current) => { const next = { ...current }; delete next[message.id]; return next; })} className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800">Discard edit</button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="flex flex-col gap-3 border-t border-slate-800 bg-slate-950/70 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs text-slate-400">
                {selectedBatch?.status === 'review'
                  ? 'This batch is not visible in channel history. Save edits, then approve to publish.'
                  : selectedBatch?.status === 'published'
                    ? 'Published messages appear in their target channels with simulation labels.'
                    : 'This batch was cancelled and is not visible in channel history.'}
              </div>
              {selectedBatch?.status === 'review' && (
                <div className="flex shrink-0 gap-2">
                  <button type="button" onClick={() => void handleCancelBatch()} className="inline-flex items-center gap-2 rounded-xl border border-rose-500/30 px-3 py-2.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/10"><Trash2 className="h-3.5 w-3.5" /> Cancel draft</button>
                  <button type="button" onClick={() => void handlePublish()} disabled={isPublishing || Object.keys(messageDrafts).length > 0} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50">
                    {isPublishing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                    Approve &amp; publish
                  </button>
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
