import { createRemoteJWKSet, jwtVerify } from 'jose';

/* Studio sign-in, as on the live site: Cloudflare Access signs the owner in and sends a signed token
   (Cf-Access-Jwt-Assertion); the server checks it and that the email is on the allowed list.

   On your own computer (no Access settings, not production) a STUDIO_DEV_EMAIL stands in for the
   signed-in owner so the Studio can be tried locally. That shortcut is refused in production. */
const keySets = new Map();

export function accessSettings(env = process.env) {
  const team = String(env.CF_ACCESS_TEAM_DOMAIN || '').replace(/\/$/, '');
  const audience = String(env.CF_ACCESS_AUD || '').trim();
  if (!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(team) || !audience) return null;
  return { team, audience };
}

export async function verifyAccess(token, settings, keys) {
  if (!keys) {
    if (!keySets.has(settings.team)) keySets.set(settings.team, createRemoteJWKSet(new URL(settings.team + '/cdn-cgi/access/certs')));
    keys = keySets.get(settings.team);
  }
  const { payload } = await jwtVerify(token, keys, {
    issuer: settings.team, audience: settings.audience, algorithms: ['RS256'],
    requiredClaims: ['exp', 'iat', 'sub', 'email'], clockTolerance: 5
  });
  if (typeof payload.email !== 'string' || !payload.email.trim() || typeof payload.sub !== 'string' || !payload.sub) throw Error('Missing identity');
  return { email: payload.email.trim().toLowerCase(), id: payload.sub, at: Number(payload.iat) || 0 };
}

const allowedEmails = (env = process.env) => [env.KEZETUH_OWNER_EMAIL, env.KEZETUH_STUDIO_EMAILS].filter(Boolean).join(',')
  .split(',').map(s => s.trim().toLowerCase()).filter(Boolean);

/* Express middleware for the Studio page and every /api/admin request. */
export function studioOnly({ page = false } = {}) {
  return async (req, res, next) => {
    const fail = (status, error) => page
      ? res.status(status).type('text/plain').set('Cache-Control', 'no-store').send(error)
      : res.status(status).set('Cache-Control', 'no-store').json({ error });
    const settings = accessSettings();
    if (!settings) {
      const dev = process.env.STUDIO_DEV_EMAIL;
      if (dev && process.env.NODE_ENV !== 'production') {
        req.studio = { email: dev.toLowerCase(), id: 'dev', at: Math.floor(Date.now() / 1000) };
        return next();
      }
      return fail(503, 'Studio access is not configured yet.');
    }
    const token = req.get('Cf-Access-Jwt-Assertion');
    if (!token) return fail(401, 'Sign in through Cloudflare Access to open Studio.');
    let identity;
    try { identity = await verifyAccess(token, settings); }
    catch { return fail(401, 'Your Studio session has expired. Sign in again.'); }
    if (!allowedEmails().includes(identity.email)) return fail(403, 'This account does not have Studio access.');
    req.studio = identity;
    next();
  };
}

/* Requests that change things must come from this site's own pages. */
export const sameOrigin = req => req.get('Origin') === `${req.protocol}://${req.get('host')}`;
