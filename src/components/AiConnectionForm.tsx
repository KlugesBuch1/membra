import { useState } from "react";
import { Check, Eye, EyeOff, LoaderCircle, PlugZap } from "lucide-react";
import { useMembra } from "../lib/data";
import { AIError, testModel } from "../lib/ai";

const providers = [
  {
    id: "deepseek",
    label: "DeepSeek",
    baseUrl: "https://api.deepseek.com",
    model: "deepseek-flash",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    model: "google/gemini-2.5-flash",
  },
  {
    id: "openai",
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
  },
  {
    id: "gemini",
    label: "Google Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    model: "gemini-2.5-flash",
  },
  {
    id: "ollama",
    label: "Ollama or local",
    baseUrl: "http://localhost:11434/v1",
    model: "llama3.2-vision",
  },
  {
    id: "custom",
    label: "Custom endpoint",
    baseUrl: "",
    model: "",
  },
] as const;

export function AiConnectionForm({
  onSaved,
  submitLabel = "Save connection",
}: {
  onSaved?: () => void;
  submitLabel?: string;
}) {
  const { data, updateSettings, notify } = useMembra();
  const existing = data?.settings.ai;
  const matchingProvider = providers.find(
    (provider) => provider.baseUrl && provider.baseUrl === existing?.baseUrl,
  );
  const initialProvider = matchingProvider?.id ?? "custom";
  const [provider, setProvider] = useState<(typeof providers)[number]["id"]>(initialProvider);
  const [baseUrl, setBaseUrl] = useState(existing?.baseUrl ?? "");
  const [model, setModel] = useState(
    existing?.model || (matchingProvider && matchingProvider.id !== "custom" ? matchingProvider.model : ""),
  );
  const [apiKey, setApiKey] = useState(existing?.apiKey ?? "");
  const [reasoning, setReasoning] = useState(existing?.reasoning ?? true);
  const [showKey, setShowKey] = useState(false);
  const [testState, setTestState] = useState<"idle" | "testing" | "ok" | "error">("idle");
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false);

  const selectProvider = (id: (typeof providers)[number]["id"]) => {
    setProvider(id);
    setTestState("idle");
    setMessage("");
    setSaved(false);
    const next = providers.find((providerOption) => providerOption.id === id);
    if (next && id !== "custom") {
      setBaseUrl(next.baseUrl);
      setModel(next.model);
    }
  };

  const validate = (): string | null => {
    if (!baseUrl.trim()) return "Add the base URL for your provider.";
    try {
      const url = new URL(baseUrl);
      if (url.protocol !== "http:" && url.protocol !== "https:") return "The base URL must use http or https.";
    } catch {
      return "That base URL is not a valid URL.";
    }
    if (!model.trim()) return "Add the model name.";
    if (provider !== "ollama" && provider !== "custom" && !apiKey.trim()) {
      return "Add the API key for this provider.";
    }
    return null;
  };

  const current = () => ({
    baseUrl: baseUrl.trim(),
    model: model.trim(),
    apiKey: apiKey.trim(),
    reasoning,
  });

  const save = () => {
    const problem = validate();
    if (problem) {
      setTestState("error");
      setMessage(problem);
      return;
    }
    updateSettings({ ai: current() });
    setSaved(true);
    setTestState("idle");
    setMessage("");
    notify("Model connection saved.");
    onSaved?.();
  };

  const test = async () => {
    const problem = validate();
    if (problem) {
      setTestState("error");
      setMessage(problem);
      return;
    }
    setTestState("testing");
    setMessage("Asking the model for a short reply…");
    try {
      const answer = await testModel(current());
      setTestState("ok");
      setMessage(answer ? `The model replied: ${answer}` : "The model replied.");
    } catch (error) {
      setTestState("error");
      setMessage(error instanceof AIError ? error.message : "The connection test failed.");
    }
  };

  return (
    <div className="ai-form">
      <div className="ai-form__intro">
        <span className="ai-form__badge">
          <PlugZap size={15} aria-hidden="true" />
          Bring your own model
        </span>
        <p>Any OpenAI-compatible chat endpoint with image support will work.</p>
      </div>

      <label className="field">
        <span className="field-label">Provider</span>
        <select
          value={provider}
          onChange={(event) => selectProvider(event.target.value as typeof provider)}
          data-autofocus
        >
          {providers.map((option) => (
            <option value={option.id} key={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span className="field-label">Base URL</span>
        <input
          type="url"
          value={baseUrl}
          onChange={(event) => {
            setBaseUrl(event.target.value);
            setProvider("custom");
            setSaved(false);
          }}
          placeholder="https://openrouter.ai/api/v1"
          autoComplete="url"
          spellCheck={false}
        />
      </label>

      <label className="field">
        <span className="field-label">Model</span>
        <input
          type="text"
          value={model}
          onChange={(event) => {
            setModel(event.target.value);
            setSaved(false);
          }}
          placeholder="google/gemini-2.5-flash"
          autoComplete="off"
          spellCheck={false}
        />
      </label>

      <div className="field">
        <label className="field-label" htmlFor="ai-api-key">
          API key {provider === "ollama" ? "(usually not needed)" : ""}
        </label>
        <span className="key-field">
          <input
            id="ai-api-key"
            type={showKey ? "text" : "password"}
            value={apiKey}
            onChange={(event) => {
              setApiKey(event.target.value);
              setSaved(false);
            }}
            placeholder={provider === "ollama" ? "Leave empty for a local model" : "sk-…"}
            autoComplete="off"
            spellCheck={false}
          />
          <button
            type="button"
            className="key-field__toggle"
            onClick={() => setShowKey((value) => !value)}
            aria-label={showKey ? "Hide API key" : "Show API key"}
          >
            {showKey ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
          </button>
        </span>
      </div>

      <div className="reasoning-field">
        <div>
          <strong>Reasoning</strong>
          <small>On for DeepSeek and other thinking models. Leave it off for GPT-4o, Gemini and local vision models.</small>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={reasoning}
          className={reasoning ? "switch is-on" : "switch"}
          onClick={() => {
            setReasoning((value) => !value);
            setSaved(false);
          }}
        >
          <span aria-hidden="true" />
          <span className="sr-only">Think before answering</span>
        </button>
      </div>

      <p className="ai-form__privacy">
        The key stays in this browser. Each request passes through your Membra server to the provider you choose.
      </p>

      {message ? (
        <p
          className={`ai-form__message ai-form__message--${testState}`}
          role={testState === "error" ? "alert" : "status"}
        >
          {testState === "ok" ? <Check size={14} aria-hidden="true" /> : null}
          {testState === "testing" ? <LoaderCircle size={14} className="spin" aria-hidden="true" /> : null}
          {message}
        </p>
      ) : null}

      <div className="ai-form__actions">
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={test}
          disabled={testState === "testing"}
        >
          {testState === "testing" ? "Testing…" : "Test"}
        </button>
        <button type="button" className="button button--ink" onClick={save}>
          {saved ? <Check size={17} aria-hidden="true" /> : null}
          {saved ? "Saved" : submitLabel}
        </button>
      </div>
    </div>
  );
}
