import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import { ProxyError, proxyChat } from "./ai-proxy.mjs";

function mockUpstream(handler) {
  return new Promise((resolve) => {
    const server = createServer(handler);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolve({
        url: `http://127.0.0.1:${address.port}`,
        close: () => new Promise((done) => server.close(done)),
      });
    });
  });
}

test("forwards the chat request to an OpenAI-compatible endpoint", async () => {
  let received = null;
  const upstream = await mockUpstream((request, response) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
    });
    request.on("end", () => {
      received = {
        path: request.url,
        auth: request.headers.authorization,
        model: JSON.parse(body).model,
        messages: JSON.parse(body).messages,
      };
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ choices: [{ message: { content: "OK" } }] }));
    });
  });

  const result = await proxyChat({
    baseUrl: upstream.url,
    apiKey: "test-key",
    model: "test-model",
    messages: [{ role: "user", content: "Describe this meal." }],
  });

  assert.equal(received.path, "/chat/completions");
  assert.equal(received.auth, "Bearer test-key");
  assert.equal(received.model, "test-model");
  assert.equal(received.messages[0].content, "Describe this meal.");
  assert.equal(result.choices[0].message.content, "OK");
  await upstream.close();
});

test("keeps an explicit chat path and works without a key", async () => {
  let received = null;
  const upstream = await mockUpstream((request, response) => {
    received = { path: request.url, auth: request.headers.authorization };
    request.resume();
    request.on("end", () => {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ choices: [{ message: { content: "OK" } }] }));
    });
  });

  await proxyChat({
    baseUrl: `${upstream.url}/v1/chat/completions?ignored=yes`,
    apiKey: "",
    model: "local model",
    messages: [{ role: "user", content: "Hi" }],
  });

  assert.equal(received.path, "/v1/chat/completions");
  assert.equal(received.auth, undefined);
  await upstream.close();
});

test("turns provider errors into readable proxy errors", async () => {
  const upstream = await mockUpstream((request, response) => {
    request.resume();
    request.on("end", () => {
      response.writeHead(401, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ error: { message: "Invalid key" } }));
    });
  });

  await assert.rejects(
    proxyChat({
      baseUrl: upstream.url,
      apiKey: "bad",
      model: "test-model",
      messages: [{ role: "user", content: "Hi" }],
    }),
    (error) => error instanceof ProxyError && error.status === 502 && /Invalid key/.test(error.message),
  );
  await upstream.close();
});

test("rejects bad inputs before calling upstream", async () => {
  await assert.rejects(
    proxyChat({ baseUrl: "ftp://example.com", model: "x", messages: [{ role: "user", content: "x" }] }),
    (error) => error instanceof ProxyError && error.status === 400,
  );
  await assert.rejects(
    proxyChat({ baseUrl: "https://example.com", model: "", messages: [{ role: "user", content: "x" }] }),
    (error) => error instanceof ProxyError && error.status === 400,
  );
  await assert.rejects(
    proxyChat({ baseUrl: "https://example.com", model: "x", messages: [] }),
    (error) => error instanceof ProxyError && error.status === 400,
  );
});
