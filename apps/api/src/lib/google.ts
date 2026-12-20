import { OAuth2Client } from 'google-auth-library';

export type GoogleProfile = { sub: string; email: string; name: string };

/** Checks a Google ID token and returns who it belongs to. */
export type GoogleVerifier = (idToken: string) => Promise<GoogleProfile | null>;

export function createGoogleVerifier(clientIds: string[]): GoogleVerifier | null {
  if (clientIds.length === 0) return null;
  const client = new OAuth2Client();

  return async (idToken) => {
    try {
      const ticket = await client.verifyIdToken({ idToken, audience: clientIds });
      const payload = ticket.getPayload();
      if (!payload?.sub || !payload.email || payload.email_verified !== true) return null;
      return { sub: payload.sub, email: payload.email.toLowerCase(), name: payload.name ?? payload.email };
    } catch {
      return null;
    }
  };
}
