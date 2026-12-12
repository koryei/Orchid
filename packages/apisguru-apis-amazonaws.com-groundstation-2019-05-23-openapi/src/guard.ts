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

/** Maximum length of one string inside a free-form JSON payload. */
export const MAX_STRING_LENGTH = 1_000_000;

/** Maximum serialized request body size, in bytes. */
export const MAX_BODY_BYTES = 5 * 1024 * 1024;

/** Maximum length of one header value. */
export const MAX_HEADER_VALUE_LENGTH = 8192;

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]{1,128}$/;
const HEADER_VALUE_FORBIDDEN = /[\u0000-\u0008\u000a-\u001f\u007f]/;
const FORBIDDEN_KEY = "Payload contains a forbidden object key";
const OVERSIZED_STRING = "Payload contains an oversized string";

/**
 * Connection-level header names a caller must never be able to set: they
 * describe the transport itself and overriding them enables request
 * smuggling or origin (Host) spoofing.
 */
const RESERVED_HEADERS: ReadonlySet<string> = new Set([
  "connection",
  "content-length",
  "expect",
  "host",
  "proxy-authorization",
  "proxy-connection",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);

/** Whether `key` is a prototype-mutating object key. */
export function isPollutionKey(key: string): boolean {
  return POLLUTION_KEYS.has(key);
}

/** Whether `name` is a connection-level header owned by the transport. */
export function isReservedHeader(name: string): boolean {
  return RESERVED_HEADERS.has(name.toLowerCase());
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
 * key, swapped prototype, excessive depth, excessive node count or an
 * oversized string), or `null` when it is clean. The returned message never
 * contains the inspected data.
 */
export function structuralProblem(
  value: unknown,
  maxDepth: number = MAX_JSON_DEPTH,
  maxNodes: number = MAX_JSON_NODES,
  maxStringLength: number = MAX_STRING_LENGTH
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
    if (typeof current === "string") {
      return current.length > maxStringLength ? OVERSIZED_STRING : null;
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
 * exceeds the depth, node and string budget.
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
 * Rejects header names and values that would smuggle extra header lines, NUL
 * or other control bytes into the request, or that would override a
 * connection-level header such as `Host`. The message never repeats the
 * rejected value.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (isReservedHeader(name)) {
    throw new Error(`Reserved header name: ${name.toLowerCase()}`);
  }
  if (
    typeof value !== "string" ||
    value.length > MAX_HEADER_VALUE_LENGTH ||
    HEADER_VALUE_FORBIDDEN.test(value)
  ) {
    throw new Error(`Invalid header value for ${name}`);
  }
}

/** Rejects a serialized body that exceeds {@link MAX_BODY_BYTES}. */
export function assertBodySize(payload: string): void {
  if (payload.length > MAX_BODY_BYTES) {
    throw new Error("Request body is too large");
  }
}
