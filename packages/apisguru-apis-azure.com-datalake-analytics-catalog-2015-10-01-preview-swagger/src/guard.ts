import { DEFAULT_LIMITS, assertBoundedInput, truncate } from "./security";

/** Largest raw MCP tool input accepted, in characters. */
export const MAX_INPUT_CHARS = 64 * 1024;

/** Outcome of preparing an untrusted MCP tool input. */
export interface PreparedInput {
  readonly ok: boolean;
  readonly value: unknown;
  readonly error?: string;
}

/**
 * Reject oversized, deeply nested, prototype-polluting or non-JSON tool input
 * before it ever reaches a Zod schema or a handler.
 */
export function prepareInput(input: unknown): PreparedInput {
  const raw = typeof input === "string" ? input : safeStringify(input);
  if (raw === undefined) {
    return { ok: false, value: undefined, error: "Input is not serialisable" };
  }
  if (raw.length > MAX_INPUT_CHARS) {
    return { ok: false, value: undefined, error: "Input exceeds maximum size" };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, value: undefined, error: "Input is not valid JSON" };
  }
  try {
    assertBoundedInput(parsed, DEFAULT_LIMITS);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid input";
    return { ok: false, value: undefined, error: truncate(message) };
  }
  return { ok: true, value: parsed };
}

function safeStringify(value: unknown): string | undefined {
  try {
    const text = JSON.stringify(value);
    return typeof text === "string" ? text : undefined;
  } catch {
    return undefined;
  }
}

/** Redact secret-bearing fields from tool output before it is echoed. */
export function redactOutput(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => redactOutput(item));
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") {
      continue;
    }
    out[key] = /^(?:password|token|access_token|refresh_token|client_secret)$/i.test(key)
      ? "[REDACTED]"
      : redactOutput(item);
  }
  return out;
}
