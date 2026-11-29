import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin.ts';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isText(value: unknown): value is string {
  return typeof value === 'string';
}

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > 12_288) {
    return NextResponse.json({ error: 'Inquiry is too large.' }, { status: 413 });
  }

  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 });
    }

    const input = body as Record<string, unknown>;
    const name = isText(input.name) ? input.name.trim() : '';
    const email = isText(input.email) ? input.email.trim().toLowerCase() : '';
    const subject = input.subject === undefined || input.subject === ''
      ? 'General Inquiry'
      : isText(input.subject) ? input.subject.trim() : null;
    const message = isText(input.message) ? input.message.trim() : '';

    if (!name || name.length > 100) {
      return NextResponse.json({ error: 'Enter a name between 1 and 100 characters.' }, { status: 400 });
    }

    if (!email || email.length > 150 || !EMAIL_REGEX.test(email)) {
      return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
    }

    if (subject === null || subject.length > 200) {
      return NextResponse.json({ error: 'Subject must be 200 characters or fewer.' }, { status: 400 });
    }

    if (!message || message.length > 2000) {
      return NextResponse.json({ error: 'Message must be between 1 and 2,000 characters.' }, { status: 400 });
    }

    const adminClient = createAdminClient();
    const { error } = await adminClient.from('contact_inquiries').insert({
      name,
      email,
      subject: subject || 'General Inquiry',
      message,
    });

    if (error) {
      console.error('[Contact] Inquiry persistence failed:', error.code || 'DATABASE_ERROR');
      return NextResponse.json(
        { error: 'We could not save your inquiry. Please try again.' },
        { status: 503 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Thank you for contacting Syncly. Your inquiry has been received.',
    }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'We could not process your inquiry. Please try again.' },
      { status: 503 }
    );
  }
}
