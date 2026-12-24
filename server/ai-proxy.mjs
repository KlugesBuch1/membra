const maxBodyBytes = 16 * 1024 * 1024;
const maxResponseBytes = 4 * 1024 * 1024;

// Must match the preset base URLs in src/components/AiConnectionForm.tsx.
const keyNames = {
  "https://api.deepseek.com": "DEEPSEEK_API_KEY",
  "https://openrouter.ai/api/v1": "OPENROUTER_API_KEY",
  "https://api.openai.com/v1": "OPENAI_API_KEY",
  "https://generativelanguage.googleapis.com/v1beta/openai": "GEMINI_API_KEY",
};

export class ProxyError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.name = "ProxyError";
    this.status = status;
  }
}

export function readJsonBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let settled = false;

    request.on("data", (chunk) => {
      if (settled) return;
      size += chunk.length;
      if (size > maxBodyBytes) {
        settled = true;
        request.destroy();
        reject(new ProxyError("That image is too large. Try a smaller photo.", 413));
        return;
      }
      chunks.push(chunk);
    });

    request.on("end", () => {
      if (settled) return;
      settled = true;
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new ProxyError("The request was not valid JSON.", 400));
      }
    });

    request.on("error", () => {
      if (settled) return;
      settled = true;
      reject(new ProxyError("The request could not be read.", 400));
    });
  });
}

function endpointFor(baseUrl) {
  let url;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new ProxyError("That model base URL is not a valid URL.", 400);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new ProxyError("Model URLs must use http or https.", 400);
  }
  const path = url.pathname.replace(/\/+$/, "");
  url.pathname = path.endsWith("/chat/completions") ? path : `${path}/chat/completions`;
  url.search = "";
  url.hash = "";
  return url;
}

// The browser picks the URL, so a key only ever goes to the exact endpoint it belongs to.
function keyFor(endpoint) {
  for (const [baseUrl, name] of Object.entries(keyNames)) {
    if (endpointFor(baseUrl).href !== endpoint.href) continue;
    const key = process.env[name]?.trim();
    if (!key) throw new ProxyError(`Add ${name} to the .env file on the Ryuk server, then restart it.`, 400);
    return key;
  }
  const customUrl = process.env.CUSTOM_BASE_URL?.trim();
  if (customUrl && URL.canParse(customUrl) && endpointFor(customUrl).href === endpoint.href) {
    return process.env.CUSTOM_API_KEY?.trim();
  }
  return undefined;
}

function upstreamMessage(payload, fallback) {
  if (payload && typeof payload === "object") {
    const error = payload.error;
    if (error && typeof error === "object" && typeof error.message === "string") {
      return error.message.slice(0, 500);
    }
    if (typeof error === "string") return error.slice(0, 500);
    if (typeof payload.message === "string") return payload.message.slice(0, 500);
  }
  return fallback;
}

export async function proxyChat(payload) {
  if (!payload || typeof payload !== "object") {
    throw new ProxyError("The model request was empty.", 400);
  }
  const { baseUrl, model, messages, reasoning } = payload;
  if (typeof baseUrl !== "string" || !baseUrl.trim()) {
    throw new ProxyError("Add a model base URL first.", 400);
  }
  if (typeof model !== "string" || !model.trim()) {
    throw new ProxyError("Add a model name first.", 400);
  }
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new ProxyError("The model request had no messages.", 400);
  }

  const endpoint = endpointFor(baseUrl.trim());
  const headers = {
    "Content-Type": "application/json",
  };
  const apiKey = keyFor(endpoint);
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const body = {
    model: model.trim(),
    messages,
    temperature: 0.2,
    max_tokens: reasoning === false ? 3000 : 4000,
    stream: false,
  };
  if (typeof reasoning === "boolean") {
    // DeepSeek thinks by default and only documents its own switch.
    if (endpoint.hostname === "api.deepseek.com") body.thinking = { type: reasoning ? "enabled" : "disabled" };
    else body.reasoning = { enabled: reasoning };
  }

  const text = await requestUpstream(endpoint, headers, body, apiKey);
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new ProxyError("The model provider returned something that was not JSON.", 502);
  }

  return rescueThinkingOnly(data);
}

async function requestUpstream(endpoint, headers, body, apiKey) {
  let response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      redirect: "error",
      signal: AbortSignal.timeout(90000),
    });
  } catch (error) {
    if (error && typeof error === "object" && error.name === "TimeoutError") {
      throw new ProxyError("The model took too long to answer. Try again.", 504);
    }
    throw new ProxyError("Ryuk could not reach the model provider. Check the base URL and network.", 502);
  }

  let text;
  try {
    text = await response.text();
  } catch {
    throw new ProxyError("The model provider cut the answer short. Try again.", 502);
  }
  if (Buffer.byteLength(text, "utf8") > maxResponseBytes) {
    throw new ProxyError("The model returned an unexpectedly large response.", 502);
  }

  // Some providers repeat the key in their errors.
  if (apiKey) text = text.replaceAll(apiKey, "[hidden]");

  if (!response.ok) {
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      throw new ProxyError(`The provider returned HTTP ${response.status} without a readable error.`, 502);
    }
    throw new ProxyError(upstreamMessage(data, `The provider returned HTTP ${response.status}.`), 502);
  }

  return text;
}

export function rescueThinkingOnly(data) {
  const choice = data && typeof data === "object" ? data.choices?.[0] : undefined;
  if (!choice || typeof choice !== "object") return data;
  const message = choice.message;
  if (!message || typeof message !== "object") return data;
  if (typeof message.content === "string" && message.content.trim()) return data;
  if (choice.finish_reason !== "length" || typeof message.reasoning_content !== "string") return data;

  const text = message.reasoning_content;
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) return data;

  let parsed;
  try {
    parsed = JSON.parse(text.slice(start, end + 1));
  } catch {
    return data;
  }
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.items) || parsed.items.length === 0) {
    return data;
  }

  return {
    ...data,
    choices: [
      {
        ...choice,
        finish_reason: "stop",
        message: { ...message, content: JSON.stringify(parsed), reasoning_content: undefined },
      },
      ...data.choices.slice(1),
    ],
  };
}
