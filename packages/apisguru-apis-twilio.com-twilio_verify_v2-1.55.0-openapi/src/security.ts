import { redactSecrets } from "./redact";
import { POLLUTION_KEYS } from "./patch-note";

/**
 * Hostile-input guards shared by the SDK and the MCP server.
 *
 * These helpers bound untrusted input (size, depth, width, control
 * characters), reject prototype-pollution keys and scrub credential-shaped
 * substrings, so hostile data can neither amplify work nor leak a token into a
 * log line or a tool result. Kept separate from `client.ts` so the MCP server
 * can reuse them without pulling extra code into the SDK bundle.
 */

/** Maximum length accepted for any free-form string argument. */
export const MAX_TEXT_LENGTH = 4_096;

/** Maximum number of entries accepted for any array argument. */
export const MAX_ARRAY_LENGTH = 64;

/** Maximum nesting depth accepted for any structured argument. */
export const MAX_DEPTH = 24;

/** Maximum number of nodes visited while walking an argument. */
export const MAX_NODES = 10_000;

/** True when a string contains a CR, LF or NUL character. */
export function hasControlChars(value: string): boolean {
  return /[\r\n\u0000]/.test(value);
}

/** True when a value exceeds the accepted free-form text budget. */
export function isOversized(value: string): boolean {
  return value.length > MAX_TEXT_LENGTH;
}

/** Scrub credentials from a message before it becomes a tool result. */
export function scrub(text: string): string {
  return redactSecrets(text);
}

/**
 * Deep-copy an untrusted value into a plain structure: prototype-pollution
 * keys are dropped, arrays are capped and nesting is bounded, so downstream
 * validation always runs on a small, ordinary object.
 */
export function sanitizeInput(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    return null;
  }
  if (Array.isArray(value)) {
    return value.slice(0, MAX_ARRAY_LENGTH).map((item) => sanitizeInput(item, depth + 1));
  }
  if (typeof value === "object" && value !== null) {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (POLLUTION_KEYS.includes(key)) {
        continue;
      }
      out[key] = sanitizeInput(item, depth + 1);
    }
    return out;
  }
  return value;
}

/**
 * True when a value is too large, too deep, too wide or carries control
 * characters. Runs in linear time with a hard node budget, so a hostile
 * payload is rejected before any schema walks it.
 */
export function exceedsBudget(value: unknown, depth = 0, budget = { nodes: 0 }): boolean {
  budget.nodes += 1;
  if (budget.nodes > MAX_NODES || depth > MAX_DEPTH) {
    return true;
  }
  if (typeof value === "string") {
    return isOversized(value) || hasControlChars(value);
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_ARRAY_LENGTH) {
      return true;
    }
    return value.some((item) => exceedsBudget(item, depth + 1, budget));
  }
  if (typeof value === "object" && value !== null) {
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (POLLUTION_KEYS.includes(key) || exceedsBudget(item, depth + 1, budget)) {
        return true;
      }
    }
  }
  return false;
}
