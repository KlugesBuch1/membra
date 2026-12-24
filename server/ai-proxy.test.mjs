import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import { ProxyError, proxyChat, rescueThinkingOnly } from "./ai-proxy.mjs";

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

test("forwards the chat request with the custom key from the environment", async (t) => {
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

  process.env.CUSTOM_BASE_URL = `${upstream.url}/`;
  process.env.CUSTOM_API_KEY = "test-key";
  t.after(() => {
    delete process.env.CUSTOM_BASE_URL;
    delete process.env.CUSTOM_API_KEY;
  });
  const result = await proxyChat({
    baseUrl: upstream.url,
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

test("never sends a key to an endpoint it does not belong to", async (t) => {
  let received = null;
  const upstream = await mockUpstream((request, response) => {
    received = { path: request.url, auth: request.headers.authorization };
    request.resume();
    request.on("end", () => {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ choices: [{ message: { content: "OK" } }] }));
    });
  });

  process.env.OPENAI_API_KEY = "openai-key";
  process.env.CUSTOM_BASE_URL = `${upstream.url}/other`;
  process.env.CUSTOM_API_KEY = "custom-key";
  t.after(() => {
    delete process.env.OPENAI_API_KEY;
    delete process.env.CUSTOM_BASE_URL;
    delete process.env.CUSTOM_API_KEY;
  });
  await proxyChat({
    baseUrl: `${upstream.url}/v1/chat/completions?ignored=yes`,
    apiKey: "sent-by-an-old-client",
    model: "local model",
    messages: [{ role: "user", content: "Hi" }],
  });

  assert.equal(received.path, "/v1/chat/completions");
  assert.equal(received.auth, undefined);
  await upstream.close();
});

test("sends a preset provider its own key and names the variable when it is missing", async (t) => {
  let auth = null;
  t.mock.method(globalThis, "fetch", async (_url, init) => {
    auth = init.headers.Authorization;
    return new Response("{}");
  });
  const saved = process.env.OPENAI_API_KEY;
  t.after(() => {
    if (saved === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = saved;
  });
  const payload = {
    baseUrl: "https://api.openai.com/v1/",
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: "Hi" }],
  };

  process.env.OPENAI_API_KEY = "openai-key";
  await proxyChat(payload);
  assert.equal(auth, "Bearer openai-key");

  process.env.OPENAI_API_KEY = "";
  await assert.rejects(proxyChat(payload), (error) => error.status === 400 && /OPENAI_API_KEY/.test(error.message));
});

test("turns provider errors into readable proxy errors without the key", async (t) => {
  const upstream = await mockUpstream((request, response) => {
    request.resume();
    request.on("end", () => {
      response.writeHead(401, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ error: { message: "Invalid key sk-secret" } }));
    });
  });

  process.env.CUSTOM_BASE_URL = upstream.url;
  process.env.CUSTOM_API_KEY = "sk-secret";
  t.after(() => {
    delete process.env.CUSTOM_BASE_URL;
    delete process.env.CUSTOM_API_KEY;
  });
  await assert.rejects(
    proxyChat({
      baseUrl: upstream.url,
      model: "test-model",
      messages: [{ role: "user", content: "Hi" }],
    }),
    (error) => error instanceof ProxyError && error.status === 502 && error.message === "Invalid key [hidden]",
  );
  await upstream.close();
});

test("asks reasoning models to think before answering", async () => {
  let received = null;
  const upstream = await mockUpstream((request, response) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
    });
    request.on("end", () => {
      received = JSON.parse(body);
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ choices: [{ message: { content: "OK" } }] }));
    });
  });

  await proxyChat({
    baseUrl: `${upstream.url}/v1`,
    model: "deepseek-flash",
    reasoning: true,
    messages: [{ role: "user", content: "Hi" }],
  });
  assert.deepEqual(received.reasoning, { enabled: true });
  assert.equal(received.max_tokens, 4000);

  await proxyChat({
    baseUrl: `${upstream.url}/v1`,
    model: "gpt-4o-mini",
    reasoning: false,
    messages: [{ role: "user", content: "Hi" }],
  });
  assert.deepEqual(received.reasoning, { enabled: false });
  assert.equal(received.max_tokens, 3000);
  await upstream.close();
});

test("turns DeepSeek thinking on and off with its own field", async (t) => {
  let received = null;
  t.mock.method(globalThis, "fetch", async (_url, init) => {
    received = JSON.parse(init.body);
    return new Response("{}");
  });
  const saved = process.env.DEEPSEEK_API_KEY;
  process.env.DEEPSEEK_API_KEY = "deepseek-key";
  t.after(() => {
    if (saved === undefined) delete process.env.DEEPSEEK_API_KEY;
    else process.env.DEEPSEEK_API_KEY = saved;
  });

  for (const [reasoning, type] of [[true, "enabled"], [false, "disabled"]]) {
    await proxyChat({
      baseUrl: "https://api.deepseek.com",
      model: "deepseek-flash",
      reasoning,
      messages: [{ role: "user", content: "Hi" }],
    });
    assert.deepEqual(received.thinking, { type });
    assert.equal(received.reasoning, undefined);
  }
});

test("recovers the meal JSON when a reasoning model runs out of room", async () => {
  const meal = { title: "Oats", items: [{ name: "Oats", grams: 50, calories: 190 }] };
  const upstream = await mockUpstream((request, response) => {
    request.resume();
    request.on("end", () => {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(
        JSON.stringify({
          choices: [
            {
              finish_reason: "length",
              message: {
                content: "",
                reasoning_content: `The plate has oats. Final answer: ${JSON.stringify(meal)}`,
              },
            },
          ],
        }),
      );
    });
  });

  const result = await proxyChat({
    baseUrl: upstream.url,
    model: "deepseek-flash",
    reasoning: true,
    messages: [{ role: "user", content: "Hi" }],
  });

  assert.equal(result.choices[0].finish_reason, "stop");
  assert.deepEqual(JSON.parse(result.choices[0].message.content), meal);
  await upstream.close();
});

test("leaves other answers alone", () => {
  const plain = { choices: [{ finish_reason: "stop", message: { content: "OK" } }] };
  assert.equal(rescueThinkingOnly(plain), plain);
  const chatty = {
    choices: [
      {
        finish_reason: "length",
        message: { content: "", reasoning_content: "I should count the ingredients before answering." },
      },
    ],
  };
  assert.equal(rescueThinkingOnly(chatty), chatty);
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
