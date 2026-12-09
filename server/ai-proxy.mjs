const maxBodyBytes = 16 * 1024 * 1024;
const maxResponseBytes = 4 * 1024 * 1024;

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
  const { baseUrl, apiKey, model, messages } = payload;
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
  if (typeof apiKey === "string" && apiKey.trim()) {
    headers.Authorization = `Bearer ${apiKey.trim()}`;
  }

  let response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: model.trim(),
        messages,
        temperature: 0.2,
        max_tokens: 3000,
        stream: false,
      }),
      redirect: "error",
      signal: AbortSignal.timeout(90000),
    });
  } catch (error) {
    if (error && typeof error === "object" && error.name === "TimeoutError") {
      throw new ProxyError("The model took too long to answer. Try again.", 504);
    }
    throw new ProxyError("Membra could not reach the model provider. Check the base URL and network.", 502);
  }

  const text = await response.text();
  if (Buffer.byteLength(text, "utf8") > maxResponseBytes) {
    throw new ProxyError("The model returned an unexpectedly large response.", 502);
  }

  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new ProxyError("The model provider returned something that was not JSON.", 502);
  }

  if (!response.ok) {
    throw new ProxyError(upstreamMessage(data, `The provider returned HTTP ${response.status}.`), 502);
  }

  return data;
}
