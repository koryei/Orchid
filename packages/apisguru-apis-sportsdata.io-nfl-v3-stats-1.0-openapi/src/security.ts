/**
 * Hardening helpers shared by the SDK client and the semantic MCP server.
 *
 * Every helper is deliberately linear-time (no nested quantifiers) so hostile
 * input can never trigger catastrophic backtracking.
 */

/** Error thrown when caller input could escape the origin, inject headers or exhaust the parser. */
export class NflStatsSecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NflStatsSecurityError";
  }
}

/** Placeholder written in place of a secret. */
export const REDACTED = "[REDACTED]";

const CONTROL = /[\u0000-\u001f\u007f]/;
const CONTROL_ALL = /[\u0000-\u001f\u007f]/g;
const TOKEN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const DANGEROUS = ["__proto__", "constructor", "prototype"];

/** Returns true for keys that can mutate an object prototype. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS.includes(key);
}

/** Validates and normalizes a client base URL. */
export function normalizeBaseUrl(raw: string): string {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new NflStatsSecurityError("baseUrl must be an absolute HTTP(S) URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new NflStatsSecurityError("baseUrl must use http or https");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new NflStatsSecurityError("baseUrl must not embed credentials");
  }
  return raw.replace(/\/+$/, "");
}

/** Rejects path parameter values that could traverse directories or smuggle separators. */
export function assertSafePathValue(name: string, value: string): void {
  if (value.length === 0 || value.length > 256) {
    throw new NflStatsSecurityError(`Path parameter "${name}" has an unsupported length`);
  }
  if (value.includes("..") || value.includes("%") || value.includes("/") || value.includes("\\") || CONTROL.test(value)) {
    throw new NflStatsSecurityError(`Path parameter "${name}" contains a forbidden sequence`);
  }
}

/** Rejects a header name or value that could inject extra header lines. */
export function assertSafeHeader(name: string, value: string): void {
  if (!TOKEN.test(name) || CONTROL.test(value)) {
    throw new NflStatsSecurityError(`Header "${name}" is not safe to send`);
  }
}

/** Validates one query parameter entry. */
export function assertSafeQueryEntry(key: string, value: string): void {
  if (isDangerousKey(key) || !TOKEN.test(key) || CONTROL.test(value)) {
    throw new NflStatsSecurityError(`Query parameter "${key}" is not safe to send`);
  }
}

function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Collapses a caller supplied path into plain segments.
 *
 * Dot segments (raw or percent-encoded, single or double encoded) are dropped
 * so neither `..` nor `%2e%2e` can escape the configured API base path.
 */
export function normalizeRelativePath(raw: string): string {
  const segments: string[] = [];
  for (const segment of raw.replace(CONTROL_ALL, "").split(/[\\/]+/)) {
    let probe = segment;
    for (let round = 0; round < 4; round += 1) {
      probe = decodeOnce(probe);
    }
    const normalized = probe.trim();
    if (normalized === "" || normalized === "." || normalized === "..") {
      continue;
    }
    if (normalized.includes("..") || normalized.includes("/") || normalized.includes("\\")) {
      continue;
    }
    segments.push(segment);
  }
  return `/${segments.join("/")}`;
}

/** Replaces every known secret inside a text. */
export function redactText(text: string, secrets: readonly (string | undefined)[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join(REDACTED);
    }
  }
  return out;
}

/**
 * Recursively redacts every string inside a parsed JSON value.
 *
 * Keys are installed with `defineProperty` so a hostile `__proto__` key can
 * never mutate the prototype of the returned object.
 */
export function redactValue(value: unknown, secrets: readonly (string | undefined)[]): unknown {
  if (typeof value === "string") {
    return redactText(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, secrets));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      Object.defineProperty(out, key, {
        value: redactValue(item, secrets),
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    return out;
  }
  return value;
}

/**
 * Bounds MCP tool input before it reaches a Zod schema.
 *
 * Rejects prototype-polluting keys, excessive nesting, huge strings and huge
 * collections so a hostile caller cannot exhaust the parser.
 */
export function assertSafeToolInput(value: unknown, depth = 0): void {
  if (depth > 6) {
    throw new NflStatsSecurityError("MCP input is nested too deeply");
  }
  if (typeof value === "string") {
    if (value.length > 512 || CONTROL.test(value)) {
      throw new NflStatsSecurityError("MCP input string is not safe");
    }
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > 64) {
      throw new NflStatsSecurityError("MCP input array is too long");
    }
    for (const item of value) {
      assertSafeToolInput(item, depth + 1);
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > 32) {
    throw new NflStatsSecurityError("MCP input object has too many keys");
  }
  for (const [key, item] of entries) {
    if (isDangerousKey(key)) {
      throw new NflStatsSecurityError(`MCP input contains a forbidden key "${key}"`);
    }
    if (key.length > 64 || CONTROL.test(key)) {
      throw new NflStatsSecurityError("MCP input contains an invalid key");
    }
    assertSafeToolInput(item, depth + 1);
  }
}
