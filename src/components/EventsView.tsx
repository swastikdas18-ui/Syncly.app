'use client';

import React, { useState, useEffect } from 'react';
import { 
  Calendar, Clock, MapPin, Users, Plus, 
  Search, Loader2, X
} from 'lucide-react';
import { EventItem, Tenant } from '../types.ts';

interface EventsViewProps {
  currentTenant: Tenant;
}

export function EventsView({ currentTenant }: EventsViewProps) {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedFilter, setSelectedFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newCategory, setNewCategory] = useState<EventItem['category']>('all-hands');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let isSubscribed = true;
    const controller = new AbortController();
    setIsLoading(true);

    fetch('/api/events', {
      headers: {
        'x-tenant-id': currentTenant.id,
      },
      signal: controller.signal,
    })
      .then((res) => res.json())
      .then((payload) => {
        if (isSubscribed) {
          setEvents(payload.data || []);
          setIsLoading(false);
        }
      })
      .catch((err) => {
        if (isSubscribed && err?.name !== 'AbortError') {
          setEvents([]);
          setIsLoading(false);
        }
      });

    return () => {
      isSubscribed = false;
      controller.abort();
    };
  }, [currentTenant.id]);

  // Filter events by tenant isolation and search query
  const tenantEvents = events.filter((e) => {
    const tenantMatches = e.tenantId === currentTenant.id;
    const filterMatches = selectedFilter === 'all' || e.category === selectedFilter;
    const organizer = ((e as any).organizerName || e.hostName || '').toLowerCase();
    const query = searchQuery.toLowerCase();
    const queryMatches = !searchQuery.trim() || 
      (e.title || '').toLowerCase().includes(query) || 
      (e.description || '').toLowerCase().includes(query) ||
      organizer.includes(query);
    return tenantMatches && filterMatches && queryMatches;
  });

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedTitle = newTitle.trim();
    const trimmedDate = newDate.trim();
    if (!trimmedTitle || trimmedTitle.length > 120) {
      setSubmitError('Event title is required (120 characters or fewer).');
      return;
    }
    if (!trimmedDate || !/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
      setSubmitError('Please select a valid event date.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-tenant-id': currentTenant.id,
        },
        body: JSON.stringify({
          title: trimmedTitle,
          description: newDescription.trim(),
          date: trimmedDate,
          time: newTime.trim(),
          location: newLocation.trim() || 'Virtual Stage',
          category: newCategory,
        }),
      });
      const payload = await res.json();
      if (!res.ok || !payload.data) {
        throw new Error(payload.error || 'Failed to schedule event.');
      }

      const created: EventItem = {
        ...payload.data,
        hostName: payload.data.hostName || payload.data.organizerName || 'Team Member',
        hostRole: payload.data.hostRole || payload.data.organizerRole || 'member',
      };
      setEvents((prev) => [created, ...prev]);
      setNewTitle('');
      setNewDescription('');
      setNewDate('');
      setNewTime('');
      setNewLocation('');
      setNewCategory('all-hands');
      setIsComposerOpen(false);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to create event.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getCategoryBadge = (cat: EventItem['category']) => {
    switch (cat) {
      case 'workshop':
        return <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-purple-500/10 text-purple-400 border border-purple-500/20">Workshop</span>;
      case 'techtalk':
        return <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-blue-500/10 text-indigo-400 border border-blue-500/20">Tech Talk</span>;
      case 'all-hands':
        return <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-amber-500/10 text-amber-400 border border-amber-500/20">All-Hands</span>;
      case 'social':
        return <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">Social</span>;
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Information Banner */}
      <div className="rounded-xl border border-indigo-500/30 bg-indigo-950/30 p-3.5 text-xs text-indigo-300 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-indigo-400 shrink-0" />
          <span><strong>Workspace Schedule:</strong> Browse and publish company all-hands, technical workshops, and team sessions for your organization.</span>
        </div>
      </div>

      {/* Top Banner */}
      <div className="p-4 sm:p-6 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Calendar className="w-5 h-5 text-indigo-400" />
              <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">Workspace Schedule</h2>
            </div>
            <p className="text-xs text-slate-400">
              Company-wide learning sessions, sprint demos, and team events for <span className="text-slate-200 font-medium">{currentTenant.name}</span>.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsComposerOpen((v) => !v);
                setSubmitError(null);
              }}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer bg-indigo-600 hover:bg-indigo-500 text-white"
            >
              {isComposerOpen ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{isComposerOpen ? 'Close' : 'Schedule Event'}</span>
            </button>
          </div>
        </div>

        {isComposerOpen && (
          <form onSubmit={handleCreateEvent} className="mt-5 pt-4 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {submitError && (
              <div role="alert" className="sm:col-span-2 rounded-lg border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-xs text-rose-300">
                {submitError}
              </div>
            )}
            <div className="sm:col-span-2">
              <label htmlFor="event-title" className="sr-only">Event title</label>
              <input
                id="event-title"
                type="text"
                required
                maxLength={120}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Event title (e.g. Q4 Engineering All-Hands)"
                className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label htmlFor="event-date" className="block text-[11px] font-medium text-slate-400 mb-1">Date</label>
              <input
                id="event-date"
                type="date"
                required
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label htmlFor="event-time" className="block text-[11px] font-medium text-slate-400 mb-1">Time (optional)</label>
              <input
                id="event-time"
                type="time"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <input
              type="text"
              value={newLocation}
              onChange={(e) => setNewLocation(e.target.value)}
              placeholder="Location (e.g. Virtual Stage or Room 4B)"
              className="px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as EventItem['category'])}
              className="px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl text-slate-100 focus:outline-none focus:border-indigo-500"
            >
              <option value="all-hands">All-Hands</option>
              <option value="techtalk">Tech Talk</option>
              <option value="workshop">Workshop</option>
              <option value="social">Social</option>
            </select>
            <textarea
              rows={2}
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Agenda or details (optional)"
              className="sm:col-span-2 px-3 py-2 text-xs bg-slate-950 border border-slate-800 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? 'Publishing...' : 'Publish Event'}
              </button>
            </div>
          </form>
        )}

        {/* Search & Filter pills */}
        <div className="mt-5 pt-4 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-64 md:w-80 flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search talks, workshops, hosts..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-950/80 border border-slate-800 rounded-xl text-slate-200 placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
            {['all', 'techtalk', 'workshop', 'all-hands', 'social'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedFilter(cat)}
                className={`px-3 py-1 text-xs rounded-lg font-medium transition-colors capitalize whitespace-nowrap cursor-pointer ${
                  selectedFilter === cat
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-950 text-slate-400 hover:text-slate-200 hover:bg-zinc-850'
                }`}
              >
                {cat === 'techtalk' ? 'Tech Talk' : cat === 'all-hands' ? 'All-Hands' : cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Events List */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="p-12 text-center rounded-2xl bg-slate-900/40 border border-slate-800/60 text-slate-400 flex flex-col items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-indigo-400 mb-2" />
            <span className="text-xs">Loading scheduled events...</span>
          </div>
        ) : tenantEvents.length === 0 ? (
          /* Exact required empty state from Step 3 */
          <div className="p-12 text-center rounded-2xl bg-slate-900/40 border border-slate-800/60 text-slate-400">
            <Calendar className="w-8 h-8 mx-auto text-zinc-600 mb-2" />
            <div className="text-sm font-semibold text-slate-300">No upcoming workshops or tech talks scheduled.</div>
            <div className="text-xs text-slate-500 mt-1">Check back soon for new team sessions, tech talks, and roadmaps.</div>
          </div>
        ) : (
          tenantEvents.map((event) => (
            <div
              key={event.id}
              className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 hover:border-zinc-700/80 transition-all shadow-md group"
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    {getCategoryBadge(event.category)}
                    <span className="text-xs text-slate-400 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-500" />
                      {event.date}{event.time ? ` • ${event.time}` : ''}
                    </span>
                    <span className="text-xs text-slate-400 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-500" />
                      {event.location}
                    </span>
                  </div>

                  <h3 className="text-base font-semibold text-slate-100 group-hover:text-indigo-400 transition-colors">
                    {event.title}
                  </h3>

                  <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
                    {event.description}
                  </p>

                  <div className="pt-2 flex items-center gap-4 text-xs text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-blue-400" />
                      Host: <strong className="text-slate-200 font-medium">{event.hostName || (event as any).organizerName || 'Team Member'}</strong> ({event.hostRole || (event as any).organizerRole || 'member'})
                    </span>
                    <span className="flex items-center gap-1 text-slate-400">
                      <Users className="w-3.5 h-3.5 text-slate-500" />
                      <strong className="text-slate-200">{event.rsvpCount}</strong> attending
                    </span>
                  </div>
                </div>

                {/* Event Status */}
                <div className="flex md:flex-col items-center md:items-end justify-between gap-2 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-800/80">
                  <span className="px-3 py-1.5 rounded-lg bg-slate-800/80 border border-slate-700/80 text-xs font-medium text-slate-200">
                    Scheduled
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Workspace event
                  </span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default EventsView;
