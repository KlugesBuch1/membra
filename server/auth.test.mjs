import assert from "node:assert/strict";
import test from "node:test";

process.env.RYUK_PASSWORD = "correct horse";
const { hasSession, logIn } = await import("./auth.mjs");

const withCookie = (cookie) => ({ headers: { cookie } });

test("accepts only the session that the right password gives", () => {
  const session = logIn("correct horse");
  assert.equal(hasSession(withCookie(`theme=dark; ryuk_session=${session}`)), true);
  assert.equal(hasSession(withCookie(`ryuk_session=${session}x`)), false);
  assert.equal(hasSession(withCookie(`not_ryuk_session=${session}`)), false);
  assert.equal(hasSession(withCookie("ryuk_session=null")), false);
  assert.equal(hasSession({ headers: {} }), false);
});

test("stays locked when no password is set", async () => {
  delete process.env.RYUK_PASSWORD;
  const unset = await import("./auth.mjs?unset");
  assert.throws(() => unset.logIn(""), { status: 503 });
  assert.equal(unset.hasSession(withCookie("ryuk_session=null")), false);
});

test("blocks guessing after ten wrong passwords and opens again later", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 60 * 60 * 1000 });
  assert.throws(() => logIn(undefined), { status: 401 });
  for (let i = 1; i < 10; i += 1) assert.throws(() => logIn("wrong"), { status: 401 });
  assert.throws(() => logIn("correct horse"), { status: 429 });
  t.mock.timers.tick(16 * 60 * 1000);
  assert.ok(logIn("correct horse"));
});
