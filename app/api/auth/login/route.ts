import { NextResponse } from 'next/server';

/**
 * DEPRECATED & DEACTIVATED: /api/auth/login
 * Legacy mock login route permanently disabled. All authentication must proceed through Supabase Auth.
 */
export async function POST() {
  return NextResponse.json(
    {
      error: 'Legacy mock login endpoint has been permanently disabled. Sign in with Supabase Auth.',
      code: 'LEGACY_LOGIN_DISABLED',
    },
    { status: 410 }
  );
}

export async function GET() {
  return NextResponse.json(
    {
      error: 'Legacy mock login endpoint has been permanently disabled.',
      code: 'LEGACY_LOGIN_DISABLED',
    },
    { status: 410 }
  );
}
