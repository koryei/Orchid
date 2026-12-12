/**
 * Input hardening shared by the LetMC SDK transport and its MCP tools:
 * prototype-pollution checks, header and path sanitising, credential
 * redaction and bounded payload validation.
 */

const MAX_PATH_PARAM_LENGTH = 512;
const MAX_DECODE_DEPTH = 3;
const MAX_PAYLOAD_DEPTH = 16;
const MAX_PAYLOAD_NODES = 5_000;

/** Parameter names that could pollute object prototypes. */
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Reject parameter names that could pollute object prototypes. */
export function assertSafeKey(key: string): void {
  if (UNSAFE_KEYS.has(key)) {
    throw new Error(`Unsafe parameter name: ${key}`);
  }
}

/** Reject CRLF and NUL sequences before a value reaches a header. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

const HEADER_NAME_PATTERN = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Validate a header name against injection and prototype pollution. */
export function sanitizeHeaderName(name: string): string {
  assertSafeKey(name);
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  return name;
}

const TRAVERSAL_PATTERN = /\.\.|\\|[\u0000-\u001f\u007f]/;

/**
 * Reject path-traversal and control characters, including repeatedly
 * percent-encoded payloads (`%2e%2e%2f`, `%252e%252e`), then encode the value.
 */
export function sanitizePathParam(value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error("Path parameter must be a non-empty string");
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter exceeds maximum length");
  }
  let probe = value;
  for (let depth = 0; depth < MAX_DECODE_DEPTH; depth += 1) {
    if (TRAVERSAL_PATTERN.test(probe)) {
      throw new Error("Illegal character sequence in path parameter");
    }
    let decoded: string;
    try {
      decoded = decodeURIComponent(probe);
    } catch {
      return encodeURIComponent(value);
    }
    if (decoded === probe) {
      return encodeURIComponent(value);
    }
    probe = decoded;
  }
  if (TRAVERSAL_PATTERN.test(probe)) {
    throw new Error("Illegal character sequence in path parameter");
  }
  return encodeURIComponent(value);
}

/**
 * Credential patterns are ordered so that the `Bearer`/`Basic` scheme token is
 * masked before the generic `Authorization` rule can consume only the scheme.
 */
const REDACTION_RULES: readonly { pattern: RegExp; replacement: string }[] = [
  { pattern: /(Bearer\s+)[A-Za-z0-9._~+/=-]+/g, replacement: "$1[REDACTED]" },
  { pattern: /(Basic\s+)[A-Za-z0-9+/=]+/g, replacement: "$1[REDACTED]" },
  { pattern: /(ApiKey["']?\s*[:=]\s*["']?)[^"',\s}]+/gi, replacement: "$1[REDACTED]" },
  {
    pattern: /(Authorization["']?\s*[:=]\s*["']?)(?!Bearer\b|Basic\b)[^"',\s}]+/gi,
    replacement: "$1[REDACTED]",
  },
];

/** Mask credentials before an error message is surfaced or logged. */
export function redactSecrets(message: string): string {
  let output = message;
  for (const rule of REDACTION_RULES) {
    output = output.replace(rule.pattern, rule.replacement);
  }
  return output;
}

/** Reject oversized or deeply nested payloads before schema validation. */
export function assertSafePayload(
  value: unknown,
  maxDepth = MAX_PAYLOAD_DEPTH,
  maxNodes = MAX_PAYLOAD_NODES
): void {
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > maxNodes) {
      throw new Error("Payload exceeds maximum size");
    }
    if (depth > maxDepth) {
      throw new Error("Payload exceeds maximum nesting depth");
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, depth + 1);
      }
      return;
    }
    if (node !== null && typeof node === "object") {
      for (const [key, child] of Object.entries(node)) {
        assertSafeKey(key);
        walk(child, depth + 1);
      }
    }
  };
  walk(value, 0);
}
