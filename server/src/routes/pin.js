import { createHmac, pbkdf2Sync, randomUUID } from 'node:crypto';
import { getPin, setPin } from '../store.js';
import { sameOrigin } from '../auth.js';

/* Studio PIN: a quick 4-digit lock on top of the Cloudflare sign-in, identical to the live one.
   Only a salted hash is kept (meta.pin), never the PIN, and it is never part of the Studio's records.
   The hash and cookie formats match the live site, so an existing PIN keeps working after the move. */
const TRIES = 5, WAIT_MINUTES = 5, HOURS = 12;
const four = v => /^\d{4}$/.test(String(v ?? ''));
const hash = (pin, salt) => pbkdf2Sync(String(pin), salt, 100000, 32, 'sha256').toString('hex');
const sign = (secret, text) => createHmac('sha256', secret).update(text).digest('hex');
const cookieBase = 'Path=/; HttpOnly; Secure; SameSite=Strict';

export function pinOpen(req, pin) {
  const token = String(req.get('Cookie') || '').match(/(?:^|;\s*)kz_pin=(\d{10,16})\.([0-9a-f]{64})(?:;|$)/);
  if (!token || Number(token[1]) < Date.now()) return false;
  return token[2] === sign(pin.secret, req.studio.email + '|' + token[1]);
}
const pinCookie = (req, pin) => {
  const until = Date.now() + HOURS * 3600000;
  return 'kz_pin=' + until + '.' + sign(pin.secret, req.studio.email + '|' + until) + '; ' + cookieBase;
};
const noCookie = 'kz_pin=; ' + cookieBase + '; Max-Age=0';
/* A forgotten PIN can be replaced only just after signing in afresh (within ten minutes). */
const fresh = req => req.studio.at > 0 && Date.now() / 1000 - req.studio.at < 600;

/* Every /api/admin request except the PIN's own: locked until the PIN is entered. */
export async function pinGate(req, res, next) {
  const pin = await getPin();
  if (pin && !pinOpen(req, pin)) return res.status(423).set('Cache-Control', 'no-store').json({ error: 'Enter your Studio PIN.', locked: true });
  next();
}

export async function pinApi(req, res) {
  const pin = await getPin();
  const reply = (body, status = 200, cookie) => {
    res.status(status).set('Cache-Control', 'no-store');
    if (cookie) res.append('Set-Cookie', cookie);
    return res.json(body);
  };
  if (req.method === 'GET') return reply({ set: !!pin, unlocked: !pin || pinOpen(req, pin), canReset: !!pin && fresh(req) });
  if (req.method !== 'POST' || !sameOrigin(req)) return reply({ error: 'Invalid request origin.' }, 403);
  const a = req.body;
  if (!a || typeof a !== 'object') return reply({ error: 'Invalid request.' }, 400);

  /* Five wrong tries in a row pause the lock for five minutes. Returns an error message, or '' when right. */
  const check = async typed => {
    if (pin.lockedUntil > Date.now()) return 'Too many wrong tries. Wait ' + Math.max(1, Math.ceil((pin.lockedUntil - Date.now()) / 60000)) + ' minutes and try again.';
    if (four(typed) && hash(typed, pin.salt) === pin.hash) {
      if (pin.fails || pin.lockedUntil) { pin.fails = 0; pin.lockedUntil = 0; await setPin(pin); }
      return '';
    }
    pin.fails = (pin.fails || 0) + 1;
    const paused = pin.fails >= TRIES;
    if (paused) { pin.fails = 0; pin.lockedUntil = Date.now() + WAIT_MINUTES * 60000; }
    await setPin(pin);
    return paused ? 'Too many wrong tries. Wait ' + WAIT_MINUTES + ' minutes and try again.'
      : 'Wrong PIN. ' + (TRIES - pin.fails) + (TRIES - pin.fails === 1 ? ' try' : ' tries') + ' left.';
  };
  const allowed = async () => pin && !(a.reset === true && fresh(req)) ? await check(a.current) : '';

  if (a.action === 'unlock') {
    if (!pin) return reply({ ok: true });
    const bad = await check(a.pin);
    return bad ? reply({ error: bad }, 403) : reply({ ok: true }, 200, pinCookie(req, pin));
  }
  if (a.action === 'lock') return reply({ ok: true }, 200, noCookie);
  if (a.action === 'set') {
    if (!four(a.pin)) return reply({ error: 'Choose a PIN of exactly 4 digits.' }, 400);
    const bad = await allowed();
    if (bad) return reply({ error: bad }, 403);
    const salt = randomUUID(), next = { salt, hash: hash(a.pin, salt), secret: randomUUID() + randomUUID(), fails: 0, lockedUntil: 0 };
    await setPin(next);
    return reply({ ok: true, set: true }, 200, pinCookie(req, next));
  }
  if (a.action === 'remove') {
    if (!pin) return reply({ ok: true, set: false });
    const bad = await allowed();
    if (bad) return reply({ error: bad }, 403);
    await setPin(null);
    return reply({ ok: true, set: false }, 200, noCookie);
  }
  return reply({ error: 'Unknown PIN request.' }, 400);
}
