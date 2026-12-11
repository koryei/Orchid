/**
 * Shared input hardening for the SDK transport and the MCP tool schemas.
 *
 * Every helper is fail-closed and its messages never echo the rejected value,
 * so hostile input (and any credential it carries) cannot leak into logs.
 */

/** Keys that can rewrite a JavaScript prototype chain when merged into an object. */
const POLLUTION_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting depth accepted for a free-form JSON value. */
export const MAX_JSON_DEPTH = 10;

/** Maximum number of values accepted for a free-form JSON payload. */
export const MAX_JSON_NODES = 2000;

/** Maximum serialized request body size, in bytes. */
export const MAX_BODY_BYTES = 5 * 1024 * 1024;

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const HEADER_VALUE_FORBIDDEN = /[\r\n\u0000]/;
const FORBIDDEN_KEY = "Payload contains a forbidden object key";

/** Whether `key` is a prototype-mutating object key. */
export function isPollutionKey(key: string): boolean {
  return POLLUTION_KEYS.has(key);
}

/**
 * Whether `value` still carries the plain object prototype. A payload that
 * assigned a `__proto__` key somewhere has already swapped its prototype, so
 * the mutation is detected even though the key itself is no longer own.
 */
function hasPlainPrototype(value: object): boolean {
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Describes the first structural problem found in `value` (prototype-mutating
 * key, swapped prototype, excessive depth or excessive node count), or `null`
 * when it is clean. The returned message never contains the inspected data.
 */
export function structuralProblem(
  value: unknown,
  maxDepth: number = MAX_JSON_DEPTH,
  maxNodes: number = MAX_JSON_NODES
): string | null {
  let nodes = 0;
  const walk = (current: unknown, depth: number): string | null => {
    nodes += 1;
    if (nodes > maxNodes) {
      return "Payload has too many values";
    }
    if (depth > maxDepth) {
      return "Payload is nested too deeply";
    }
    if (current === null || typeof current !== "object") {
      return null;
    }
    if (Array.isArray(current)) {
      for (const item of current) {
        const problem = walk(item, depth + 1);
        if (problem !== null) {
          return problem;
        }
      }
      return null;
    }
    if (!hasPlainPrototype(current)) {
      return FORBIDDEN_KEY;
    }
    const record = current as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (isPollutionKey(key)) {
        return FORBIDDEN_KEY;
      }
      const problem = walk(record[key], depth + 1);
      if (problem !== null) {
        return problem;
      }
    }
    return null;
  };
  return walk(value, 0);
}

/**
 * Throws when `value` carries a prototype-mutating key, a swapped prototype or
 * exceeds the depth and node budget.
 */
export function assertPlainJson(value: unknown): void {
  const problem = structuralProblem(value);
  if (problem !== null) {
    throw new Error(problem);
  }
}

/** Removes prototype-mutating keys from a parsed JSON tree, in place. */
export function dropPollutionKeys(value: unknown): void {
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      dropPollutionKeys(item);
    }
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (isPollutionKey(key)) {
      delete record[key];
      continue;
    }
    dropPollutionKeys(record[key]);
  }
}

/**
 * Rejects header names and values that would smuggle extra header lines or NUL
 * bytes into the request. The message never repeats the rejected value.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (HEADER_VALUE_FORBIDDEN.test(value)) {
    throw new Error(`Invalid header value for ${name}`);
  }
}

/** Rejects a serialized body that exceeds {@link MAX_BODY_BYTES}. */
export function assertBodySize(payload: string): void {
  if (payload.length > MAX_BODY_BYTES) {
    throw new Error("Request body is too large");
  }
}
