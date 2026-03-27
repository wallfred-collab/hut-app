import { NextRequest, NextResponse } from 'next/server';
import { AUTH_COOKIE, PASSWORD, generateToken } from '@/lib/auth';

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 60 * 60 * 24 * 7, // 7 days
};

/** POST /api/auth — validate password and set auth cookie */
export async function POST(request: NextRequest) {
  let body: { password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  if (body.password !== PASSWORD) {
    // Short delay to slow down brute force
    await new Promise((r) => setTimeout(r, 500));
    return NextResponse.json({ error: 'Incorrect password' }, { status: 401 });
  }

  const token = await generateToken();
  const response = NextResponse.json({ ok: true });
  response.cookies.set(AUTH_COOKIE, token, COOKIE_OPTIONS);
  return response;
}

/** DELETE /api/auth — clear auth cookie (logout) */
export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(AUTH_COOKIE, '', { ...COOKIE_OPTIONS, maxAge: 0 });
  return response;
}
