import { scryptSync, timingSafeEqual } from "node:crypto";
import { ProxyError } from "./ai-proxy.mjs";

const windowMs = 15 * 60 * 1000;
const maxFailures = 10;
let failures = 0;
let windowEnds = 0;

// shortcut: every device shares one session derived from the password, add stored sessions to sign out a single device.
export function sessionFor(password) {
  return scryptSync(password, "ryuk-session", 32).toString("base64url");
}

const session = process.env.RYUK_PASSWORD ? sessionFor(process.env.RYUK_PASSWORD) : null;

function isSession(value) {
  if (!session) return false;
  const given = Buffer.from(value);
  const expected = Buffer.from(session);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export function hasSession(request) {
  const cookie = /(?:^|;\s*)ryuk_session=([^;]+)/.exec(request.headers.cookie || "");
  return Boolean(cookie && isSession(cookie[1]));
}

export function logIn(password) {
  if (!session) {
    throw new ProxyError("Add RYUK_PASSWORD to the .env file on the Ryuk server, then restart it.", 503);
  }
  if (Date.now() > windowEnds) {
    failures = 0;
    windowEnds = Date.now() + windowMs;
  }
  // shortcut: one limit for everyone, count per address if strangers keep locking you out of new logins.
  if (failures >= maxFailures) {
    throw new ProxyError("Too many wrong passwords. Try again in 15 minutes.", 429);
  }
  if (typeof password !== "string" || !isSession(sessionFor(password))) {
    failures += 1;
    throw new ProxyError("Wrong password.", 401);
  }
  return session;
}
