import { NextRequest, NextResponse } from 'next/server';
import { getVerifiedAuthContext } from '@/lib/auth/server.ts';
import { handleAuthErrors } from '@/lib/auth/guard.ts';
import { createClient } from '@/lib/supabase/server.ts';
import { createAndDispatchNotification } from '@/lib/notifications.ts';

const VALID_CATEGORIES = new Set(['workshop', 'techtalk', 'all-hands', 'social']);

export const dynamic = 'force-dynamic';

function formatEventResponse(e: {
  id: string;
  tenant_id: string;
  organizer_id: string;
  title: string;
  description?: string | null;
  date: string;
  time?: string | null;
  location?: string | null;
  category?: string | null;
  rsvp_count?: number | null;
  created_at: string;
  organizerName: string;
  organizerRole: string;
  organizerAvatar?: string;
}) {
  return {
    id: e.id,
    tenantId: e.tenant_id,
    organizerId: e.organizer_id,
    organizerName: e.organizerName,
    organizerRole: e.organizerRole,
    organizerAvatar: e.organizerAvatar,
    hostName: e.organizerName,
    hostRole: e.organizerRole,
    title: e.title,
    description: e.description || '',
    date: e.date,
    time: e.time || '',
    location: e.location || 'Virtual Stage',
    category: e.category || 'all-hands',
    rsvpCount: e.rsvp_count || 0,
    hasRsvped: false,
    createdAt: e.created_at,
  };
}

export async function GET(request: NextRequest) {
  const auth = await getVerifiedAuthContext(request);
  const authError = handleAuthErrors(auth, { requireWorkspace: true });
  if (authError) {
    return authError;
  }

  const tenantId = auth.activeTenantId!;
  const supabase = await createClient(request);

  const { data: dbEvents, error } = await (supabase.from('events') as any)
    .select(`
      id,
      tenant_id,
      organizer_id,
      title,
      description,
      date,
      time,
      location,
      category,
      rsvp_count,
      created_at,
      profiles:organizer_id (
        id,
        full_name,
        avatar_url,
        role
      )
    `)
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: 'Failed to fetch events: ' + error.message }, { status: 500 });
  }

  const events = (dbEvents || []).map((e: any) =>
    formatEventResponse({
      id: e.id,
      tenant_id: e.tenant_id,
      organizer_id: e.organizer_id,
      title: e.title,
      description: e.description,
      date: e.date,
      time: e.time,
      location: e.location,
      category: e.category,
      rsvp_count: e.rsvp_count,
      created_at: e.created_at,
      organizerName: e.profiles?.full_name || 'Team Member',
      organizerRole: e.profiles?.role || 'member',
      organizerAvatar: e.profiles?.avatar_url || undefined,
    })
  );

  return NextResponse.json({
    success: true,
    tenantId,
    count: events.length,
    data: events,
  });
}

export async function POST(request: NextRequest) {
  const auth = await getVerifiedAuthContext(request);
  const authError = handleAuthErrors(auth, { requireWorkspace: true });
  if (authError) {
    return authError;
  }

  const tenantId = auth.activeTenantId!;

  try {
    const body = await request.json();
    const { title, description, date, time, location, category } = body;

    const cleanTitle = typeof title === 'string' ? title.trim() : '';
    const cleanDate = typeof date === 'string' ? date.trim() : '';
    const cleanTime = typeof time === 'string' ? time.trim() : '';
    const cleanDescription = typeof description === 'string' ? description.trim() : '';
    const cleanLocation = typeof location === 'string' && location.trim() ? location.trim() : 'Virtual Stage';
    const cleanCategory = category === undefined || category === '' ? 'all-hands' : category;

    if (!cleanTitle || cleanTitle.length > 120) {
      return NextResponse.json({ error: 'Title is required and must be 120 characters or fewer.' }, { status: 400 });
    }

    if (!cleanDate || !/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      return NextResponse.json({ error: 'A valid date in YYYY-MM-DD format is required.' }, { status: 400 });
    }

    if (cleanTime && !/^\d{2}:\d{2}(:\d{2})?$/.test(cleanTime) && cleanTime.length > 32) {
      return NextResponse.json({ error: 'Invalid time format.' }, { status: 400 });
    }

    if (typeof cleanCategory !== 'string' || !VALID_CATEGORIES.has(cleanCategory)) {
      return NextResponse.json({ error: 'Invalid event category.' }, { status: 400 });
    }

    const supabase = await createClient(request);

    const { data: newEvent, error } = await (supabase.from('events') as any)
      .insert({
        tenant_id: tenantId,
        organizer_id: auth.userId,
        title: cleanTitle,
        description: cleanDescription,
        date: cleanDate,
        time: cleanTime,
        location: cleanLocation,
        category: cleanCategory,
        rsvp_count: 1,
      })
      .select(`
        id,
        tenant_id,
        organizer_id,
        title,
        description,
        date,
        time,
        location,
        category,
        rsvp_count,
        created_at
      `)
      .single();

    if (error) {
      return NextResponse.json({ error: 'Failed to create event: ' + error.message }, { status: 500 });
    }

    // Notify workspace members about new all-hands/company events
    await (async () => {
      try {
        const { data: members } = await (supabase.from('memberships') as any)
          .select('user_id')
          .eq('community_id', tenantId);

        const organizerName = auth.fullName || auth.profile?.full_name || 'A team member';
        if (members && Array.isArray(members)) {
          for (const m of members) {
            if (m.user_id && m.user_id !== auth.userId) {
              await createAndDispatchNotification({
                tenantId,
                recipientId: m.user_id,
                actorId: auth.userId,
                type: 'event',
                title: 'New Workspace Event Scheduled',
                description: `${organizerName} scheduled "${newEvent.title}" for ${newEvent.date}${newEvent.time ? ` at ${newEvent.time}` : ''}.`,
                resourceId: newEvent.id,
              });
            }
          }
        }
      } catch (evErr) {
        console.warn('[Events] Failed to dispatch event notifications:', evErr);
      }
    })();

    const organizerName = auth.fullName || auth.profile?.full_name || 'Team Member';
    const organizerRole = auth.role || auth.profile?.role || 'member';

    return NextResponse.json({
      success: true,
      data: formatEventResponse({
        id: newEvent.id,
        tenant_id: newEvent.tenant_id,
        organizer_id: newEvent.organizer_id,
        title: newEvent.title,
        description: newEvent.description,
        date: newEvent.date,
        time: newEvent.time,
        location: newEvent.location,
        category: newEvent.category,
        rsvp_count: newEvent.rsvp_count,
        created_at: newEvent.created_at,
        organizerName,
        organizerRole,
        organizerAvatar: auth.profile?.avatar_url || undefined,
      }),
    }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Malformed request payload.' }, { status: 400 });
  }
}
