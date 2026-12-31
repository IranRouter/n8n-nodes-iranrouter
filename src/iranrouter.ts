export const DEFAULT_BASE_URL = "https://iranrouter.com/v1";
export const DEFAULT_MODEL = "deepseek/deepseek-v4-flash:free";
const MAX_ERROR_MESSAGE_LEN = 500;

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code < 32 || code === 127) return true;
  }
  return false;
}

function replaceControlChars(value: string): string {
  let out = "";
  let inRun = false;
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code < 32 || code === 127) {
      if (!inRun) {
        out += " ";
        inRun = true;
      }
    } else {
      out += value[i];
      inRun = false;
    }
  }
  return out;
}
const WHITESPACE_RE = /\s/;
const IPV4_LOOPBACK_RE = /^127(?:\.\d{1,3}){3}$/;

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatPayloadInput {
  model?: unknown;
  systemPrompt?: unknown;
  prompt: unknown;
  maxTokens?: unknown;
  temperature?: unknown;
  jsonMode?: unknown;
}

export interface ChatPayload {
  model: string;
  messages: ChatMessage[];
  max_tokens?: number;
  temperature?: number;
  response_format?: { type: "json_object" };
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface AssistantResult {
  content: string;
  model: string;
  finishReason: string;
  usage: TokenUsage;
}

function isLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (lower === "localhost" || lower === "::1" || lower === "[::1]") {
    return true;
  }
  if (IPV4_LOOPBACK_RE.test(lower)) {
    return lower.split(".").every((octet) => Number(octet) >= 0 && Number(octet) <= 255);
  }
  return false;
}

export function normalizeBaseUrl(raw?: unknown): string {
  if (raw !== undefined && raw !== null && typeof raw !== "string") {
    throw new Error("Invalid base URL: expected a string.");
  }
  const rawInput = typeof raw === "string" ? raw : DEFAULT_BASE_URL;
  if (hasControlChar(rawInput)) {
    throw new Error("Invalid base URL: control characters are not allowed.");
  }
  const input = rawInput.trim() || DEFAULT_BASE_URL;
  if (input.includes("\\")) {
    throw new Error("Invalid base URL: backslashes are not allowed.");
  }

  let parsed: URL;
  try {
    parsed = new URL(input);
  } catch {
    throw new Error("Invalid base URL: expected a valid HTTPS URL.");
  }

  if (parsed.username || parsed.password) {
    throw new Error("Invalid base URL: embedded credentials are not allowed.");
  }
  if (parsed.search || parsed.hash) {
    throw new Error("Invalid base URL: remove query parameters and fragments.");
  }

  const protocol = parsed.protocol.toLowerCase();
  if (protocol === "http:" && !isLoopbackHost(parsed.hostname)) {
    throw new Error("Insecure base URL: use HTTPS (HTTP is only allowed for loopback hosts).");
  }
  if (protocol !== "https:" && protocol !== "http:") {
    throw new Error("Invalid base URL: must use HTTPS.");
  }

  const path = parsed.pathname.replace(/\/+$/, "");
  if (path.endsWith("/chat/completions") || path.endsWith("/responses") || path.endsWith("/models")) {
    throw new Error("Base URL must stop at /v1 without appending /chat/completions, /responses, or /models.");
  }
  if (path.endsWith("/anthropic")) {
    throw new Error("This node uses the OpenAI-compatible /v1 endpoint, not /anthropic.");
  }
  if (!path.endsWith("/v1")) {
    throw new Error("Base URL must end with /v1 (e.g. https://iranrouter.com/v1).");
  }

  return `${protocol}//${parsed.host}${path}`;
}

export function validateApiKey(raw?: unknown): string {
  if (raw !== undefined && raw !== null && typeof raw !== "string") {
    throw new Error("API key must be a string.");
  }
  const value = typeof raw === "string" ? raw : "";
  if (hasControlChar(value)) {
    throw new Error("API key contains invalid control characters.");
  }
  const key = value.trim();
  if (!key) {
    throw new Error("IranRouter API key is required.");
  }
  if (WHITESPACE_RE.test(key)) {
    throw new Error("API key must not contain internal whitespace.");
  }
  return key;
}

export function redactSecret(text: string, secret?: string): string {
  if (!secret) {
    return text;
  }
  let safe = text.split(secret).join("[REDACTED]");
  const encoded = encodeURIComponent(secret);
  if (encoded !== secret) {
    safe = safe.split(encoded).join("[REDACTED]");
  }
  return safe;
}

function sanitizeErrorText(text: string): string {
  const clean = replaceControlChars(text).trim();
  if (clean.length <= MAX_ERROR_MESSAGE_LEN) {
    return clean;
  }
  return `${clean.slice(0, MAX_ERROR_MESSAGE_LEN)}...`;
}

export function buildChatPayload(input: ChatPayloadInput): ChatPayload {
  if (input.model !== undefined && input.model !== null && typeof input.model !== "string") {
    throw new Error("Model ID must be a string.");
  }
  const rawModel = typeof input.model === "string" ? input.model : "";
  if (hasControlChar(rawModel)) {
    throw new Error("Model ID contains invalid control characters.");
  }
  const model = rawModel.trim() || DEFAULT_MODEL;
  if (WHITESPACE_RE.test(model)) {
    throw new Error("Model ID must not contain whitespace.");
  }

  if (typeof input.prompt !== "string") {
    throw new Error("Prompt must be a string.");
  }
  const prompt = input.prompt.trim();
  if (!prompt) {
    throw new Error("Prompt is required.");
  }

  if (input.systemPrompt !== undefined && input.systemPrompt !== null && typeof input.systemPrompt !== "string") {
    throw new Error("System prompt must be a string.");
  }
  const systemPrompt = typeof input.systemPrompt === "string" ? input.systemPrompt.trim() : "";

  const messages: ChatMessage[] = [];
  if (systemPrompt) {
    messages.push({ role: "system", content: systemPrompt });
  }
  messages.push({ role: "user", content: prompt });

  const payload: ChatPayload = { model, messages };

  if (input.maxTokens !== undefined && input.maxTokens !== null) {
    if (typeof input.maxTokens !== "number" || !Number.isSafeInteger(input.maxTokens) || input.maxTokens <= 0) {
      throw new Error("maxTokens must be a positive integer.");
    }
    payload.max_tokens = input.maxTokens;
  }

  if (input.temperature !== undefined && input.temperature !== null) {
    if (
      typeof input.temperature !== "number" ||
      !Number.isFinite(input.temperature) ||
      input.temperature < 0 ||
      input.temperature > 2
    ) {
      throw new Error("temperature must be a number between 0 and 2.");
    }
    payload.temperature = input.temperature;
  }

  if (input.jsonMode === true) {
    payload.response_format = { type: "json_object" };
  }

  return payload;
}

function parseOptionalNonNegativeInt(value: unknown): number | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) {
    return null;
  }
  return Math.floor(num);
}

export function extractAssistantMessage(data: unknown): AssistantResult {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Unexpected IranRouter API response: expected a JSON object.");
  }

  const record = data as Record<string, unknown>;
  if (!Array.isArray(record.choices)) {
    throw new Error("Unexpected IranRouter API response: missing 'choices' array.");
  }

  const first = record.choices[0] as Record<string, unknown> | undefined;
  const message = (first?.message ?? {}) as Record<string, unknown>;
  const content = typeof message.content === "string" ? message.content : "";
  const finishReason = typeof first?.finish_reason === "string" ? first.finish_reason : "";
  const model = typeof record.model === "string" ? record.model : "";

  const usageRaw = (record.usage ?? {}) as Record<string, unknown>;
  const promptTokens = parseOptionalNonNegativeInt(usageRaw.prompt_tokens) ?? 0;
  const completionTokens = parseOptionalNonNegativeInt(usageRaw.completion_tokens) ?? 0;
  const totalTokens = parseOptionalNonNegativeInt(usageRaw.total_tokens) ?? promptTokens + completionTokens;

  return {
    content,
    model,
    finishReason,
    usage: { promptTokens, completionTokens, totalTokens },
  };
}

export function extractModelIds(data: unknown): string[] {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Unexpected /models response: expected a JSON object.");
  }
  const record = data as Record<string, unknown>;
  if (!Array.isArray(record.data)) {
    throw new Error("Unexpected /models response: missing 'data' array.");
  }

  const ids = new Set<string>();
  for (const item of record.data) {
    if (item && typeof item === "object" && !Array.isArray(item)) {
      const id = (item as Record<string, unknown>).id;
      if (typeof id === "string" && id.trim()) {
        ids.add(id.trim());
      }
    }
  }
  return [...ids].sort();
}

export function explainIranRouterError(statusCode: number, body: unknown, apiKey?: string): string {
  let parsedBody: unknown = body;
  if (typeof body === "string") {
    try {
      parsedBody = JSON.parse(body);
    } catch {
      parsedBody = undefined;
    }
  }

  const errObj =
    parsedBody && typeof parsedBody === "object" && !Array.isArray(parsedBody)
      ? ((parsedBody as Record<string, unknown>).error as Record<string, unknown> | undefined)
      : undefined;
  const code = typeof errObj?.code === "string" ? sanitizeErrorText(redactSecret(errObj.code, apiKey)) : "";
  const rawMessage =
    typeof errObj?.message === "string" ? sanitizeErrorText(redactSecret(errObj.message, apiKey)) : "";

  let summary: string;
  if (statusCode === 401) {
    summary = "IranRouter API error (HTTP 401): invalid or revoked API key. Create a new ir- key in the IranRouter dashboard.";
  } else if (statusCode === 403 && code === "model_plan_only") {
    summary = "IranRouter API error (HTTP 403, model_plan_only): drop ':free' from the model ID when using a pay-as-you-go key.";
  } else if (statusCode === 403 && code === "model_not_in_free_tier") {
    summary = "IranRouter API error (HTTP 403, model_not_in_free_tier): this model is not included in the free plan.";
  } else if (statusCode === 429) {
    summary = "IranRouter API error (HTTP 429): rate limit or daily budget cap reached.";
  } else if (rawMessage) {
    summary = code
      ? `IranRouter API error (HTTP ${statusCode}, ${code}): ${rawMessage}`
      : `IranRouter API error (HTTP ${statusCode}): ${rawMessage}`;
  } else {
    summary = `IranRouter API error (HTTP ${statusCode}).`;
  }

  return sanitizeErrorText(redactSecret(summary, apiKey));
}

export function formatCaughtError(error: unknown, apiKey?: string): string {
  const err = (error ?? {}) as {
    httpCode?: number | string;
    statusCode?: number | string;
    response?: { status?: number; statusCode?: number; data?: unknown; body?: unknown };
    message?: string;
  };
  const rawStatus = err.statusCode ?? err.httpCode ?? err.response?.status ?? err.response?.statusCode;
  const statusNum = typeof rawStatus === "number" ? rawStatus : typeof rawStatus === "string" ? Number(rawStatus) : NaN;
  if (Number.isInteger(statusNum) && statusNum >= 100 && statusNum <= 599) {
    return explainIranRouterError(statusNum, err.response?.data ?? err.response?.body, apiKey);
  }
  const msg = typeof err.message === "string" && err.message ? err.message : "Unknown IranRouter error.";
  return sanitizeErrorText(redactSecret(msg, apiKey));
}
