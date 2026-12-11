import { z } from "zod";

/**
 * Defensive helpers shared by the MCP schema layer.
 *
 * They neutralise prototype pollution, denial-of-service payloads (deep
 * nesting, oversized strings) and secret leakage in tool error messages.
 */

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const MAX_DEPTH = 32;
const MAX_NODES = 5000;
const MAX_KEY_LENGTH = 256;
const MAX_STRING_LENGTH = 8192;

/** Outcome of a structural JSON inspection. */
export interface GuardResult {
  readonly ok: boolean;
  readonly reason?: string;
}

interface Frame {
  readonly value: unknown;
  readonly depth: number;
}

/**
 * Walk a JSON-ish value iteratively (never recursively, so a hostile payload
 * cannot blow the stack) and reject forbidden keys, excessive nesting, too
 * many nodes or oversized strings.
 */
export function inspectJson(value: unknown): GuardResult {
  const stack: Frame[] = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const frame = stack.pop();
    if (frame === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_NODES) {
      return { ok: false, reason: "Input exceeds the maximum number of JSON nodes" };
    }
    if (frame.depth > MAX_DEPTH) {
      return { ok: false, reason: "Input exceeds the maximum nesting depth" };
    }
    const current = frame.value;
    if (typeof current === "string" && current.length > MAX_STRING_LENGTH) {
      return { ok: false, reason: "Input string exceeds the maximum length" };
    }
    if (Array.isArray(current)) {
      for (const item of current) {
        stack.push({ value: item, depth: frame.depth + 1 });
      }
      continue;
    }
    if (typeof current === "object" && current !== null) {
      const record = current as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (FORBIDDEN_KEYS.has(key)) {
          return { ok: false, reason: `Forbidden object key: ${key}` };
        }
        if (key.length > MAX_KEY_LENGTH) {
          return { ok: false, reason: "Object key exceeds the maximum length" };
        }
        stack.push({ value: record[key], depth: frame.depth + 1 });
      }
    }
  }
  return { ok: true };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A string dictionary that cannot carry prototype-polluting keys. */
export const safeStringMap: z.ZodType<Record<string, string>> = z.custom<Record<string, string>>(
  (value) => {
    if (!isRecord(value)) {
      return false;
    }
    for (const key of Object.keys(value)) {
      if (FORBIDDEN_KEYS.has(key) || key.length > MAX_KEY_LENGTH) {
        return false;
      }
      const entry = value[key];
      if (typeof entry !== "string" || entry.length > MAX_STRING_LENGTH) {
        return false;
      }
    }
    return true;
  },
  { message: "Unsafe dictionary: forbidden key, non-string value or oversized entry" }
);

/** A free-form JSON object bounded in depth, size and key set. */
export const boundedJsonRecord: z.ZodType<Record<string, unknown>> = z.custom<Record<string, unknown>>(
  (value) => isRecord(value) && inspectJson(value).ok,
  { message: "Unsafe JSON object: forbidden key, excessive depth or oversized payload" }
);

/** A string bounded to a maximum length (denial-of-service guard). */
export function boundedText(max: number): z.ZodString {
  return z.string().max(max);
}

/** Strip bearer tokens and labelled secrets from a diagnostic message. */
export function scrubSecrets(message: string): string {
  return message
    .replace(/Bearer\s+[^\s"',;]+/gi, "Bearer [redacted]")
    .replace(/(authorization|access[_-]?token|refresh[_-]?token|api[_-]?key|secret)\s*[:=]\s*[^\s,;"']+/gi, "$1: [redacted]");
}
