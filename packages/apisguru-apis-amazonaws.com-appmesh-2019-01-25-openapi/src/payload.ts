/**
 * JSON payload schema for MCP tool inputs.
 *
 * The bound check runs on the *raw* input, before Zod copies it, so a
 * `__proto__` key is still visible as an own property and can be rejected
 * instead of silently becoming the prototype of the parsed result.
 */
import { z } from "zod";
import { isPollutingKey } from "./security";

/** Maximum nesting depth accepted in a tool payload. */
export const MAX_DEPTH = 8;

/** Maximum number of values accepted in a tool payload. */
export const MAX_NODES = 10_000;

/** Maximum length accepted for one string in a tool payload. */
export const MAX_STRING = 65_536;

/** Maximum number of keys or items accepted in one container. */
export const MAX_ITEMS = 512;

/**
 * Reports the first problem with `value`, walking it with an explicit stack so
 * a hostile payload can never exhaust the call stack, and rejecting the keys
 * that would reach an object prototype.
 */
export function payloadProblem(value: unknown): string | null {
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 0 }];
  let budget = MAX_NODES;
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) {
      break;
    }
    const { node, depth } = item;
    if (depth > MAX_DEPTH) {
      return "payload is nested too deeply";
    }
    budget -= 1;
    if (budget < 0) {
      return "payload has too many values";
    }
    if (typeof node === "string") {
      if (node.length > MAX_STRING) {
        return "payload contains an oversized string";
      }
      continue;
    }
    if (Array.isArray(node)) {
      if (node.length > MAX_ITEMS) {
        return "payload contains an oversized array";
      }
      for (const child of node) {
        stack.push({ node: child, depth: depth + 1 });
      }
      continue;
    }
    if (node !== null && typeof node === "object") {
      const entries = Object.entries(node as Record<string, unknown>);
      if (entries.length > MAX_ITEMS) {
        return "payload contains an oversized object";
      }
      for (const [key, child] of entries) {
        if (isPollutingKey(key)) {
          return "payload contains a prototype-pollution key";
        }
        stack.push({ node: child, depth: depth + 1 });
      }
    }
  }
  return null;
}

function isJsonObject(value: unknown): boolean {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** Strict, bounded JSON object schema. */
export const jsonObjectSchema = z
  .custom<Record<string, unknown>>(
    (value) => isJsonObject(value) && payloadProblem(value) === null,
    { message: "Payload must be a bounded JSON object without pollution keys." }
  )
  .describe("JSON request payload exactly as documented by the App Mesh API operation.");
