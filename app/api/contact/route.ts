import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin.ts';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, email, subject, message } = body;

    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return NextResponse.json({ error: 'Full name is required.' }, { status: 400 });
    }

    if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      return NextResponse.json({ error: 'Valid corporate email address is required.' }, { status: 400 });
    }

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return NextResponse.json({ error: 'Inquiry message cannot be empty.' }, { status: 400 });
    }

    const payload = {
      name: name.trim().slice(0, 100),
      email: email.trim().toLowerCase().slice(0, 150),
      subject: (subject || 'General Inquiry').trim().slice(0, 200),
      message: message.trim().slice(0, 2000),
      receivedAt: new Date().toISOString(),
    };

    // Durable audit logging if table is present
    try {
      const adminClient = createAdminClient();
      await adminClient.from('audit_logs').insert({
        action: 'contact_inquiry_received',
        resource_type: 'inquiry',
        resource_id: payload.email,
        details: {
          name: payload.name,
          subject: payload.subject,
          message_length: payload.message.length,
          received_at: payload.receivedAt,
        },
      });
    } catch (dbErr) {
      console.warn('[Contact] Audit log recording bypassed:', dbErr);
    }

    console.log(`[Contact Submission] From: ${payload.name} <${payload.email}> | Topic: ${payload.subject}`);

    return NextResponse.json({
      success: true,
      message: 'Thank you for contacting Syncly. Your inquiry has been received.',
      receivedAt: payload.receivedAt,
    }, { status: 200 });
  } catch (err: any) {
    return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 });
  }
}
