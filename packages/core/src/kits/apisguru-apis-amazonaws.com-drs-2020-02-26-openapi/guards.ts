/**
 * Input hardening shared by the SDK client, the MCP server and the auth helper.
 *
 * Every value that can reach a URL, an HTTP header or an object merge is
 * validated here first: path parameters are screened for traversal and control
 * characters, headers for CRLF injection, and untrusted JSON for prototype
 * pollution, excessive depth and oversized payloads.
 */

/** Maximum nesting depth accepted from untrusted JSON input. */
export const MAX_JSON_DEPTH = 32;
/** Maximum number of JSON values accepted from untrusted input. */
export const MAX_JSON_NODES = 5_000;
/** Maximum length of a single untrusted string. */
export const MAX_STRING_LENGTH = 8_192;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

const TRAVERSAL_TOKEN = /(?:^|[\\/])\.\.(?:[\\/]|$)/;
const ENCODED_TRAVERSAL = /%(?:2e|00|0[ad])/i;

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

const REGION_NAME = /^[a-z0-9-]+$/;

/** Whether a raw path parameter could escape the operation path. */
function isTraversal(value: string): boolean {
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    decoded = value;
  }
  return (
    TRAVERSAL_TOKEN.test(value) ||
    TRAVERSAL_TOKEN.test(decoded) ||
    ENCODED_TRAVERSAL.test(value)
  );
}

/**
 * Rejects path parameter values that could traverse outside the operation path
 * or smuggle CRLF / NUL bytes into the request line.
 */
export function assertSafePathParam(name: string, value: string): string {
  if (CONTROL_CHARS.test(value) || isTraversal(value)) {
    throw new Error(`Rejected unsafe path parameter: ${name}`);
  }
  return value;
}

/** Rejects query values carrying control characters (CRLF / NUL injection). */
export function assertSafeQueryValue(name: string, value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Rejected unsafe query parameter: ${name}`);
  }
  return value;
}

/** Rejects header names and values that could split the header block. */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name) || CONTROL_CHARS.test(value)) {
    throw new Error(`Rejected unsafe header: ${name}`);
  }
}

/** Rejects an AWS region that could rewrite the service host. */
export function assertSafeRegion(region: string): string {
  if (!REGION_NAME.test(region)) {
    throw new Error(`Rejected unsafe region: ${region}`);
  }
  return region;
}

interface WalkBudget {
  nodes: number;
}

function walkJson(value: unknown, depth: number, budget: WalkBudget): void {
  budget.nodes += 1;
  if (budget.nodes > MAX_JSON_NODES) {
    throw new Error("Rejected oversized payload: too many values");
  }
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Rejected deeply nested payload");
  }
  if (typeof value === "string") {
    if (value.length > MAX_STRING_LENGTH) {
      throw new Error("Rejected oversized payload: string too long");
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      walkJson(item, depth + 1, budget);
    }
    return;
  }
  if (typeof value !== "object" || value === null) {
    return;
  }
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Rejected unsafe object key: ${key}`);
    }
    walkJson((value as Record<string, unknown>)[key], depth + 1, budget);
  }
}

/**
 * Walks untrusted JSON and rejects prototype polluting keys, overly deep
 * nesting, huge strings and unbounded node counts.
 */
export function assertSafeJson(value: unknown): void {
  walkJson(value, 0, { nodes: 0 });
}

/** Whether `text` carries no control characters. */
export function isControlFree(text: string): boolean {
  return !CONTROL_CHARS.test(text);
}

const SECRET_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 REDACTED"],
  [
    /\b(access_token|refresh_token|id_token|token|secret|password|api-?key|signature|x-amz-signature|x-amz-security-token|credential)=[^&\s"',]+/gi,
    "$1=REDACTED",
  ],
  [/\b(AKIA|ASIA)[0-9A-Z]{16}\b/g, "REDACTED"],
];

/** Strips credential material from a message before it is surfaced or logged. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}
