import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

import {
  DEFAULT_BASE_URL,
  DEFAULT_MODEL,
  buildChatPayload,
  explainIranRouterError,
  extractAssistantMessage,
  extractModelIds,
  formatCaughtError,
  normalizeBaseUrl,
  redactSecret,
  validateApiKey,
} from "../src/iranrouter.ts";

test("normalizeBaseUrl validates HTTPS, full 127.0.0.0/8 loopback, suffixes, and injection", () => {
  assert.equal(normalizeBaseUrl(undefined), DEFAULT_BASE_URL);
  assert.equal(normalizeBaseUrl("https://iranrouter.com/v1///"), DEFAULT_BASE_URL);
  assert.equal(normalizeBaseUrl("http://127.0.0.1:8080/v1"), "http://127.0.0.1:8080/v1");
  assert.equal(normalizeBaseUrl("http://127.0.1.5:8080/v1"), "http://127.0.1.5:8080/v1");
  assert.equal(normalizeBaseUrl("http://localhost:8080/v1"), "http://localhost:8080/v1");
  assert.equal(normalizeBaseUrl("http://[::1]:8080/v1"), "http://[::1]:8080/v1");

  assert.throws(() => normalizeBaseUrl(123), /string/);
  assert.throws(() => normalizeBaseUrl("http://iranrouter.com/v1"), /HTTPS/);
  assert.throws(() => normalizeBaseUrl("http://0.0.0.0:8080/v1"), /HTTPS/);
  assert.throws(() => normalizeBaseUrl("ftp://iranrouter.com/v1"), /HTTPS/);
  assert.throws(() => normalizeBaseUrl("https://user:pass@iranrouter.com/v1"), /credentials/);
  assert.throws(() => normalizeBaseUrl("https://iranrouter.com/v1?x=1"), /query/);
  assert.throws(() => normalizeBaseUrl("https://iranrouter.com/v1#frag"), /query|fragment/);
  assert.throws(() => normalizeBaseUrl("https://iranrouter.com/v1\r\n"), /control/);
  assert.throws(() => normalizeBaseUrl("https://iranrouter.com\\@evil.com/v1"), /backslash/);
  assert.throws(() => normalizeBaseUrl("https://iranrouter.com/v1/chat/completions"), /\/v1/);
  assert.throws(() => normalizeBaseUrl("https://iranrouter.com/anthropic"), /\/anthropic/);
  assert.throws(() => normalizeBaseUrl("https://iranrouter.com"), /\/v1/);
});

test("validateApiKey and redactSecret guard raw and URL-encoded secrets", () => {
  assert.equal(validateApiKey("ir-valid-test-key"), "ir-valid-test-key");
  assert.throws(() => validateApiKey(42), /string/);
  assert.throws(() => validateApiKey(""), /required/);
  assert.throws(() => validateApiKey("   "), /required/);
  assert.throws(() => validateApiKey("ir-bad\r\nX-Evil: 1"), /control/);
  assert.throws(() => validateApiKey("ir-bad key"), /whitespace/);

  const secret = "ir-super+secret/token=123";
  const redacted = redactSecret(`raw=${secret} enc=${encodeURIComponent(secret)}`, secret);
  assert.equal(redacted.includes(secret), false);
  assert.equal(redacted.includes(encodeURIComponent(secret)), false);
  assert.equal(redacted.includes("[REDACTED]"), true);
});

test("buildChatPayload validates types, whitespace, bounds, and builds payload", () => {
  const payload = buildChatPayload({
    model: "  ",
    systemPrompt: "Answer in Persian.",
    prompt: "سلام!",
    maxTokens: 256,
    temperature: 0.4,
    jsonMode: true,
  });

  assert.equal(payload.model, DEFAULT_MODEL);
  assert.deepEqual(payload.messages, [
    { role: "system", content: "Answer in Persian." },
    { role: "user", content: "سلام!" },
  ]);
  assert.equal(payload.max_tokens, 256);
  assert.equal(payload.temperature, 0.4);
  assert.deepEqual(payload.response_format, { type: "json_object" });

  const minimal = buildChatPayload({ model: "deepseek/deepseek-v4-flash", prompt: "Hi" });
  assert.deepEqual(minimal.messages, [{ role: "user", content: "Hi" }]);
  assert.equal(minimal.response_format, undefined);

  assert.throws(() => buildChatPayload({ model: "m", prompt: 123 }), /string/);
  assert.throws(() => buildChatPayload({ model: "m", prompt: "Hi", systemPrompt: {} }), /string/);
  assert.throws(() => buildChatPayload({ model: 123, prompt: "Hi" }), /string/);
  assert.throws(() => buildChatPayload({ model: "gpt 4", prompt: "Hi" }), /whitespace/);
  assert.throws(() => buildChatPayload({ model: "m", prompt: "   " }), /Prompt/);
  assert.throws(() => buildChatPayload({ model: "m", prompt: "Hi", temperature: 3 }), /temperature/);
  assert.throws(() => buildChatPayload({ model: "m", prompt: "Hi", maxTokens: 0 }), /maxTokens/);
  assert.throws(() => buildChatPayload({ model: "m", prompt: "Hi", maxTokens: 1.5 }), /maxTokens/);
  assert.throws(() => buildChatPayload({ model: "m\r\n", prompt: "Hi" }), /control/);
});

test("extractAssistantMessage validates schema and falls back when total_tokens is null", () => {
  const parsed = extractAssistantMessage({
    id: "chatcmpl-1",
    model: "deepseek/deepseek-v4-flash:free",
    choices: [
      {
        message: { role: "assistant", content: "سلام از ایران روتر!" },
        finish_reason: "stop",
      },
    ],
    usage: { prompt_tokens: 10, completion_tokens: 6, total_tokens: null },
  });

  assert.equal(parsed.content, "سلام از ایران روتر!");
  assert.deepEqual(parsed.usage, {
    promptTokens: 10,
    completionTokens: 6,
    totalTokens: 16,
  });

  assert.throws(() => extractAssistantMessage(null), /response/);
  assert.throws(() => extractAssistantMessage({ choices: "bad" }), /choices/);
  assert.equal(extractAssistantMessage({ choices: [] }).content, "");
});

test("extractModelIds returns sorted unique model IDs", () => {
  const ids = extractModelIds({
    data: [{ id: "z/model" }, { id: "a/model" }, { id: "a/model" }, { id: "" }, {}],
  });
  assert.deepEqual(ids, ["a/model", "z/model"]);
  assert.throws(() => extractModelIds({ data: "bad" }), /data/);
});

test("explainIranRouterError and formatCaughtError handle n8n shapes, truncate, and redact", () => {
  const secret = "ir-secret-do-not-leak-999";
  assert.match(explainIranRouterError(401, {}, secret), /401/);
  assert.match(
    explainIranRouterError(403, JSON.stringify({ error: { code: "model_plan_only", message: "drop :free" } }), secret),
    /model_plan_only/,
  );
  assert.match(
    explainIranRouterError(403, { error: { code: "model_not_in_free_tier" } }, secret),
    /model_not_in_free_tier/,
  );
  assert.match(explainIranRouterError(429, {}, secret), /429/);

  const hugeMsg = "x".repeat(1200) + `\r\n${secret}`;
  const safe = explainIranRouterError(500, { error: { message: hugeMsg } }, secret);
  assert.equal(safe.includes(secret), false);
  assert.equal(safe.includes("\r"), false);
  assert.ok(safe.length <= 560);

  // Secret straddling the 500-char truncation boundary must still be fully redacted
  const boundaryMsg = "y".repeat(492) + secret + "zzzz";
  const boundarySafe = explainIranRouterError(500, { error: { message: boundaryMsg } }, secret);
  assert.equal(boundarySafe.includes(secret.slice(0, 4)), false);
  const redactedAt450 = explainIranRouterError(500, { error: { message: "y".repeat(450) + secret } }, secret);
  assert.equal(redactedAt450.includes(secret.slice(0, 4)), false);
  assert.equal(redactedAt450.includes("[REDACTED]"), true);

  // n8n httpCode + response.body shape
  const n8nErr = formatCaughtError(
    { httpCode: "403", response: { body: { error: { code: "model_plan_only" } } } },
    secret,
  );
  assert.match(n8nErr, /model_plan_only/);

  // Non-HTTP error redaction
  const plainErr = formatCaughtError({ message: `boom ${secret}` }, secret);
  assert.equal(plainErr.includes(secret), false);
});

test("node codex metadata, themed icons, required modelMode, and options.systemPrompt", () => {
  const codex = JSON.parse(fs.readFileSync(new URL("../nodes/IranRouter/IranRouter.node.json", import.meta.url), "utf8"));
  assert.deepEqual(codex.subcategories, { AI: ["Language Models", "Root Nodes"] });

  const nodeSrc = fs.readFileSync(new URL("../nodes/IranRouter/IranRouter.node.ts", import.meta.url), "utf8");
  assert.match(nodeSrc, /light:\s*"file:iranrouter\.svg"/);
  assert.match(nodeSrc, /dark:\s*"file:iranrouter\.dark\.svg"/);
  assert.match(nodeSrc, /name:\s*"modelMode"[\s\S]*?required:\s*true/);
  assert.match(nodeSrc, /name:\s*"options"[\s\S]*?name:\s*"systemPrompt"/);
  assert.match(nodeSrc, /systemPrompt:\s*options\.systemPrompt/);
  assert.equal(nodeSrc.includes('getNodeParameter("systemPrompt"'), false);

  const credSrc = fs.readFileSync(new URL("../credentials/IranRouterApi.credentials.ts", import.meta.url), "utf8");
  assert.match(credSrc, /light:\s*"file:\.\.\/nodes\/IranRouter\/iranrouter\.svg"/);
  assert.match(credSrc, /dark:\s*"file:\.\.\/nodes\/IranRouter\/iranrouter\.dark\.svg"/);

  const darkSvg = fs.readFileSync(new URL("../nodes/IranRouter/iranrouter.dark.svg", import.meta.url), "utf8");
  assert.match(darkSvg, /fill="#ffffff"/);
  assert.match(darkSvg, /fill="#27457f"/);
});
