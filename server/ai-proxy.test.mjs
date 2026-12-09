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
    apiKey: "k",
    model: "deepseek-flash",
    reasoning: true,
    messages: [{ role: "user", content: "Hi" }],
  });
  assert.deepEqual(received.reasoning, { enabled: true });
  assert.equal(received.max_tokens, 4000);

  await proxyChat({
    baseUrl: `${upstream.url}/v1`,
    apiKey: "k",
    model: "gpt-4o-mini",
    reasoning: false,
    messages: [{ role: "user", content: "Hi" }],
  });
  assert.deepEqual(received.reasoning, { enabled: false });
  assert.equal(received.max_tokens, 3000);
  await upstream.close();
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
    apiKey: "",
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
