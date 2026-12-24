import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { ProxyError, proxyChat, readJsonBody } from "./ai-proxy.mjs";
import { hasSession, logIn } from "./auth.mjs";

const here = resolve(fileURLToPath(new URL(".", import.meta.url)));
const root = resolve(here, "..", "dist");
const port = Number(process.env.PORT || 8787);
const host = process.env.HOST || "0.0.0.0";

const types = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

const compressible = new Set([".css", ".html", ".js", ".json", ".svg", ".webmanifest"]);

function sendJson(response, status, value) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(JSON.stringify(value));
}

function baseHeaders() {
  return {
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Permissions-Policy": "camera=(self), microphone=(), geolocation=()",
    "Content-Security-Policy":
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self' blob:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  };
}

async function resolveFile(pathname, serveIndex) {
  let safePath;
  try {
    safePath = normalize(decodeURIComponent(pathname)).replace(/^([/\\])+/, "");
  } catch {
    return { status: "forbidden" };
  }
  let filePath = resolve(root, safePath || "index.html");
  if (filePath !== root && !filePath.startsWith(root + sep)) {
    return { status: "forbidden" };
  }
  try {
    const info = await stat(filePath);
    if (info.isDirectory()) {
      filePath = join(filePath, "index.html");
    }
    await stat(filePath);
    return { status: "ok", filePath };
  } catch {
    if (serveIndex) return { status: "ok", filePath: join(root, "index.html") };
    return { status: "missing" };
  }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);

  if (url.pathname === "/api/health") {
    sendJson(response, 200, { ok: true });
    return;
  }

  if (request.method === "POST") {
    const origin = request.headers.origin;
    if (origin) {
      let originHost = "";
      try {
        originHost = new URL(origin).host;
      } catch {
        sendJson(response, 403, { error: "Forbidden origin" });
        return;
      }
      if (originHost !== request.headers.host) {
        sendJson(response, 403, { error: "Forbidden origin" });
        return;
      }
    }
  }

  if (url.pathname === "/api/login") {
    if (request.method === "GET") {
      const loggedIn = hasSession(request);
      sendJson(response, loggedIn ? 200 : 401, { ok: loggedIn });
      return;
    }
    if (request.method !== "POST") {
      sendJson(response, 405, { error: "Method not allowed" });
      return;
    }
    try {
      const session = logIn((await readJsonBody(request))?.password);
      const secure = request.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
      response.setHeader(
        "Set-Cookie",
        `ryuk_session=${session}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000${secure}`,
      );
      sendJson(response, 200, { ok: true });
    } catch (error) {
      if (error instanceof ProxyError) {
        sendJson(response, error.status, { error: error.message });
      } else {
        sendJson(response, 500, { error: "The login failed." });
      }
    }
    return;
  }

  if (url.pathname === "/api/ai/chat") {
    if (request.method !== "POST") {
      sendJson(response, 405, { error: "Method not allowed" });
      return;
    }
    if (!hasSession(request)) {
      sendJson(response, 401, { error: "You are logged out. Close and reopen Ryuk to log in." });
      return;
    }
    try {
      const payload = await readJsonBody(request);
      const result = await proxyChat(payload);
      sendJson(response, 200, result);
    } catch (error) {
      if (error instanceof ProxyError) {
        sendJson(response, error.status, { error: error.message });
      } else {
        sendJson(response, 500, { error: "The model request failed." });
      }
    }
    return;
  }

  if (url.pathname.startsWith("/api/")) {
    sendJson(response, 404, { error: "Not found" });
    return;
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    sendJson(response, 405, { error: "Method not allowed" });
    return;
  }

  const acceptsHtml = String(request.headers.accept || "").includes("text/html");
  const resolved = await resolveFile(url.pathname, acceptsHtml);
  if (resolved.status === "forbidden") {
    sendJson(response, 403, { error: "Forbidden" });
    return;
  }
  if (resolved.status === "missing") {
    sendJson(response, 404, { error: "Not found" });
    return;
  }
  const filePath = resolved.filePath;

  let body;
  try {
    body = await readFile(filePath);
  } catch {
    sendJson(response, 404, { error: "Not found" });
    return;
  }

  const extension = extname(filePath);
  const headers = {
    ...baseHeaders(),
    "Content-Type": types[extension] || "application/octet-stream",
    "Cache-Control": filePath.endsWith("index.html")
      ? "no-cache"
      : filePath.endsWith("sw.js")
        ? "no-cache"
        : "public, max-age=31536000, immutable",
  };

  if (compressible.has(extension) && String(request.headers["accept-encoding"] || "").includes("gzip")) {
    body = gzipSync(body);
    headers["Content-Encoding"] = "gzip";
  }

  headers["Content-Length"] = String(body.byteLength);
  response.writeHead(200, headers);
  response.end(request.method === "HEAD" ? undefined : body);
});

server.listen(port, host, () => {
  console.log(`ryuk is running at http://${host === "0.0.0.0" ? "127.0.0.1" : host}:${port}`);
});
