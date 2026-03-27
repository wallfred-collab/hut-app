/**
 * Auth helpers — must only use Web Crypto APIs so they work in both
 * the Edge Runtime (middleware) and the Node.js runtime (API routes).
 */

export const AUTH_COOKIE = 'hut-auth';
export const PASSWORD = 'AlpisSuche';

/**
 * The signing secret.  Set AUTH_SECRET in your Vercel environment variables
 * (or .env.local for local dev) to get a persistent, deployment-specific secret.
 * The default below keeps things working out of the box but is not secret.
 */
function getSecret(): string {
  return process.env.AUTH_SECRET ?? 'hut-app-default-secret-change-me';
}

/** HMAC-SHA-256 of `message` keyed with `secret`, returned as a hex string. */
async function hmac(message: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Generates the expected cookie token for the current password + secret.
 * Re-compute this on every check — if AUTH_SECRET changes, old cookies become invalid.
 */
export async function generateToken(): Promise<string> {
  return hmac(PASSWORD, getSecret());
}

/** Returns true if the provided cookie value is a valid auth token. */
export async function isValidToken(token: string): Promise<boolean> {
  const expected = await generateToken();
  // Constant-time comparison to avoid timing attacks
  if (token.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= token.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}
