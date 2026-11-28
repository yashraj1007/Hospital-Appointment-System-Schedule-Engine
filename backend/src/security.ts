import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from './paths.js';

const TOKEN_TTL_MS = 8 * 60 * 60 * 1000;
const SESSIONS_PATH = path.join(DATA_DIR, 'sessions.dat');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt.toString('hex')}:${derived}`;
}

/**
 * Verifies "scrypt:<saltHex>:<hashHex>".
 * Primary format: salt is the raw bytes of <saltHex> (compatible with the shipped .dat files).
 * Legacy fallback: salt is the hex string used as text (hashes written by older versions of this API).
 */
export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [algorithm, saltHex, expectedHex] = stored.split(':');
    if (algorithm !== 'scrypt' || !saltHex || !expectedHex) return false;
    const expected = Buffer.from(expectedHex, 'hex');
    for (const salt of [Buffer.from(saltHex, 'hex'), saltHex]) {
      const actual = crypto.scryptSync(password, salt, 64);
      if (expected.length === actual.length && crypto.timingSafeEqual(actual, expected)) return true;
    }
    return false;
  } catch {
    return false;
  }
}

export interface Session { userId: string; expiresAt: number; }

/**
 * Sessions are persisted to sessions.dat (keyed by SHA-256 of the token, never the raw token)
 * so users stay logged in across server restarts.
 */
const sha = (token: string) => crypto.createHash('sha256').update(token).digest('hex');
const sessions = new Map<string, Session>();

function loadSessions() {
  if (!fs.existsSync(SESSIONS_PATH)) return;
  for (const line of fs.readFileSync(SESSIONS_PATH, 'utf8').split(/\r?\n/)) {
    if (!line.trim()) continue;
    try {
      const r = JSON.parse(line) as { tokenHash: string; userId: string; expiresAt: number };
      if (r.expiresAt > Date.now()) sessions.set(r.tokenHash, { userId: r.userId, expiresAt: r.expiresAt });
    } catch { /* skip bad line */ }
  }
}
function saveSessions() {
  const now = Date.now();
  for (const [k, v] of sessions) if (v.expiresAt <= now) sessions.delete(k);
  const content = [...sessions].map(([tokenHash, s]) => JSON.stringify({ tokenHash, ...s })).join('\n') + (sessions.size ? '\n' : '');
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${SESSIONS_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, content, 'utf8');
  fs.renameSync(tmp, SESSIONS_PATH);
}
loadSessions();

export function createToken(userId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(sha(token), { userId, expiresAt: Date.now() + TOKEN_TTL_MS });
  saveSessions();
  return token;
}

export function getSession(token: string | undefined): Session | null {
  if (!token) return null;
  const key = sha(token);
  const session = sessions.get(key);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) { sessions.delete(key); saveSessions(); return null; }
  return session;
}

export function revokeToken(token: string | undefined): void {
  if (token && sessions.delete(sha(token))) saveSessions();
}

/** Invalidate every session of a user (used after password change / account deletion). */
export function revokeUserSessions(userId: string): void {
  let changed = false;
  for (const [k, v] of sessions) if (v.userId === userId) { sessions.delete(k); changed = true; }
  if (changed) saveSessions();
}

export function listUserSessions(userId: string, currentToken?: string) {
  const now = Date.now();
  const currentHash = currentToken ? sha(currentToken) : null;
  const result: { id: string; expiresAt: number; isCurrent: boolean }[] = [];
  for (const [tokenHash, s] of sessions) {
    if (s.userId === userId && s.expiresAt > now) {
      result.push({
        id: tokenHash.slice(0, 12),
        expiresAt: s.expiresAt,
        isCurrent: currentHash === tokenHash,
      });
    }
  }
  return result.sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent) || b.expiresAt - a.expiresAt);
}

export function revokeSessionById(userId: string, sessionIdPrefix: string): boolean {
  for (const [tokenHash, s] of sessions) {
    if (s.userId === userId && tokenHash.startsWith(sessionIdPrefix)) {
      sessions.delete(tokenHash);
      saveSessions();
      return true;
    }
  }
  return false;
}

export function revokeOtherUserSessions(userId: string, currentToken?: string): number {
  const currentHash = currentToken ? sha(currentToken) : null;
  let count = 0;
  for (const [tokenHash, s] of sessions) {
    if (s.userId === userId && tokenHash !== currentHash) {
      sessions.delete(tokenHash);
      count++;
    }
  }
  if (count > 0) saveSessions();
  return count;
}
