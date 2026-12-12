/**
 * Input hardening shared by the CloudFront SDK and its MCP server: header
 * validation, prototype-pollution and DoS checks on JSON payloads, and secret
 * redaction for error messages.
 */

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const FORBIDDEN_HEADERS: ReadonlySet<string> = new Set([
  "connection",
  "content-length",
  "host",
  "keep-alive",
  "proxy-authorization",
  "proxy-connection",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);
const HEADER_NAME_PATTERN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const HEADER_VALUE_UNSAFE = /[\u0000-\u0008\u000a-\u001f\u007f]/;
const MAX_JSON_DEPTH = 12;
const MAX_JSON_NODES = 50_000;
const MAX_JSON_STRING = 4 * 1024 * 1024;
const MAX_JSON_KEY = 256;

const SECRET_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/(bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]"],
  [/(signature=)[A-Fa-f0-9]+/gi, "$1[REDACTED]"],
  [/(AWS4-HMAC-SHA256[^,\n]*?)Credential=[^,\s]+/g, "$1Credential=[REDACTED]"],
  [
    /("?(?:authorization|x-amz-security-token|access_token|refresh_token|id_token|sessiontoken|password|secret|secret_access_key)"?\s*[:=]\s*"?)[^"\s,&}]+/gi,
    "$1[REDACTED]",
  ],
];

/** Masks credentials that could otherwise leak into logs or error messages. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/** Validates one header name/value pair against CRLF and host-override abuse. */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error(`invalid header name: ${JSON.stringify(name.slice(0, 64))}`);
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`header "${name}" may not be overridden`);
  }
  if (HEADER_VALUE_UNSAFE.test(value)) {
    throw new Error(`header "${name}" contains control characters`);
  }
}

/** Returns a problem description when a JSON-like value is unsafe, else null. */
export function checkSafeJson(value: unknown): string | null {
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 0 }];
  const seen = new Set<object>();
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) break;
    nodes += 1;
    if (nodes > MAX_JSON_NODES) return "payload exceeds the maximum node count";
    if (entry.depth > MAX_JSON_DEPTH) return "payload exceeds the maximum nesting depth";
    const node = entry.node;
    if (typeof node === "string") {
      if (node.length > MAX_JSON_STRING) return "payload contains an oversized string";
      continue;
    }
    if (node === null || typeof node !== "object") continue;
    if (seen.has(node)) return "payload contains a repeated or cyclic reference";
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) stack.push({ node: item, depth: entry.depth + 1 });
      continue;
    }
    for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) return `payload contains a forbidden key: ${key}`;
      if (key.length > MAX_JSON_KEY) return "payload contains an oversized key";
      stack.push({ node: child, depth: entry.depth + 1 });
    }
  }
  return null;
}

/** Throws when a JSON-like value carries prototype-pollution or DoS shapes. */
export function assertSafeJson(value: unknown, label = "payload"): void {
  const problem = checkSafeJson(value);
  if (problem !== null) throw new Error(`${label} rejected: ${problem}`);
}
