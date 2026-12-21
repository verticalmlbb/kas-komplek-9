import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { sendError } from '../utils/errors.js';

export const SESSION_COOKIE_NAME = 'k9ga_session';
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 hari

const EPHEMERAL_DEV_SECRET = randomBytes(32).toString('hex');

export function resolveSessionSecret(explicitSecret) {
  if (explicitSecret) return explicitSecret;
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('SESSION_SECRET wajib dikonfigurasi pada environment production.');
  }
  return EPHEMERAL_DEV_SECRET;
}

function toBase64Url(input) {
  return Buffer.from(input).toString('base64url');
}

function fromBase64Url(input) {
  return Buffer.from(input, 'base64url').toString('utf8');
}

export function signSessionToken(payload, secret, ttlSeconds = SESSION_TTL_SECONDS) {
  const nowSec = Math.floor(Date.now() / 1000);
  const fullPayload = {
    ...payload,
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  };
  const encodedPayload = toBase64Url(JSON.stringify(fullPayload));
  const signature = createHmac('sha256', secret).update(encodedPayload).digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(token, secret) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = createHmac('sha256', secret).update(encodedPayload).digest('base64url');
  const providedBuf = Buffer.from(providedSig);
  const expectedBuf = Buffer.from(expectedSig);
  if (providedBuf.length !== expectedBuf.length || !timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(fromBase64Url(encodedPayload));
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload || !payload.sub || typeof payload.exp !== 'number' || payload.exp <= nowSec) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader) {
  const result = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return result;

  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

export function setSessionCookie(res, user, secret) {
  const token = signSessionToken({ sub: user.id, role: user.role }, secret);
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: process.env.COOKIE_SAME_SITE === 'none' ? 'none' : 'lax',
    path: '/',
    maxAge: SESSION_TTL_SECONDS * 1000,
    secure: process.env.NODE_ENV === 'production',
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: process.env.COOKIE_SAME_SITE === 'none' ? 'none' : 'lax',
    path: '/',
    secure: process.env.NODE_ENV === 'production',
  });
}

export function attachSession(db, sessionSecret) {
  return (req, _res, next) => {
    req.user = null;
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[SESSION_COOKIE_NAME];
    if (!token) return next();

    const payload = verifySessionToken(token, sessionSecret);
    if (!payload) return next();

    const userRow = db
      .prepare('SELECT id, name, house_no, email, role FROM users WHERE id = ?')
      .get(payload.sub);

    if (userRow) {
      req.user = {
        id: userRow.id,
        name: userRow.name,
        houseNo: userRow.house_no,
        email: userRow.email,
        role: userRow.role,
      };
    }
    return next();
  };
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return sendError(res, 401, 'UNAUTHORIZED', 'Silakan masuk ke akun Anda terlebih dahulu.');
  }
  return next();
}

export function requireAdmin(req, res, next) {
  if (!req.user) {
    return sendError(res, 401, 'UNAUTHORIZED', 'Silakan masuk sebagai Admin (Bendahara) terlebih dahulu.');
  }
  if (req.user.role !== 'Admin') {
    return sendError(res, 403, 'FORBIDDEN', 'Aksi ini hanya diperbolehkan untuk Admin (Bendahara RT 09).');
  }
  return next();
}
