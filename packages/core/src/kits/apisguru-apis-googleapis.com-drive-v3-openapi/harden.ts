/**
 * Hostile-input hardening primitives shared by the Drive SDK client and the
 * MCP server.
 *
 * Every helper is intentionally total: it either returns a safe value or throws a
 * descriptive error, and it never trusts caller-provided objects, strings or URLs.
 */

/** Maximum accepted length of a single path/query/header value. */
export const MAX_VALUE_LENGTH = 8192;

/** Maximum accepted JSON nesting depth for MCP tool bodies. */
export const MAX_JSON_DEPTH = 16;

/** Maximum accepted number of nodes in a JSON payload. */
export const MAX_JSON_NODES = 20000;

const CRLF = /[\r\n\u0000]/;

const DANGEROUS_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

/**
 * Reject CR/LF/NUL sequences that would allow header or response splitting.
 */
export function assertSafeHeaderValue(name: string, value: string): string {
  if (CRLF.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value for ${name}`);
  }
  return value;
}

/**
 * Reject values that try to escape the origin through an absolute URL,
 * a protocol-relative URL, a backslash authority or a userinfo `@` segment.
 */
export function assertSafeOriginValue(name: string, value: string): string {
  if (value.length > MAX_VALUE_LENGTH) {
    throw new Error(`Value too long for ${name}`);
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value) || value.startsWith("//") || value.includes("\\")) {
    throw new Error(`Absolute URL not allowed in ${name}`);
  }
  if (value.includes("@")) {
    throw new Error(`Userinfo segment not allowed in ${name}`);
  }
  return value;
}

/**
 * Normalize one path parameter: reject traversal segments (raw, encoded, or
 * double-encoded), encoded slashes/NULs, then percent-encode the value.
 */
export function encodePathParam(name: string, raw: string): string {
  if (raw === undefined || raw === null || raw === "") {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  assertSafeOriginValue(name, raw);
  let probe = raw.toLowerCase();
  for (let pass = 0; pass < 3; pass += 1) {
    probe = probe.replace(/%25/g, "%");
    if (
      probe.includes("../") ||
      probe.includes("..\\") ||
      probe.includes("%2e%2e") ||
      probe.includes("%2f") ||
      probe.includes("%5c") ||
      probe.includes("%00") ||
      probe.includes("/../") ||
      probe.endsWith("/..") ||
      probe === ".."
    ) {
      throw new Error(`Path traversal blocked in parameter: ${name}`);
    }
  }
  return encodeURIComponent(raw);
}

/**
 * Reject dangerous query parameter names used for prototype pollution.
 */
export function assertSafeQueryKey(key: string): string {
  if (DANGEROUS_KEYS.has(key)) {
    throw new Error(`Prototype pollution attempt in query parameter: ${key}`);
  }
  if (key.length > MAX_VALUE_LENGTH) {
    throw new Error("Query parameter name too long");
  }
  return key;
}

/**
 * Reject query values containing dangerous keys or CR/LF injection.
 */
export function assertSafeQueryValue(key: string, value: string): string {
  if (CRLF.test(value)) {
    throw new Error(`Invalid CRLF sequence in query parameter: ${key}`);
  }
  if (value.length > MAX_VALUE_LENGTH) {
    throw new Error(`Query parameter too long: ${key}`);
  }
  return value;
}

/**
 * Deep-scan a JSON-like value for prototype-pollution keys and excessive
 * size/depth before it is serialized or handed to a schema.
 */
export function assertSafeJson(value: unknown): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    const { node, depth } = entry;
    nodes += 1;
    if (nodes > MAX_JSON_NODES) {
      throw new Error("JSON payload too large");
    }
    if (depth > MAX_JSON_DEPTH) {
      throw new Error("JSON payload nested too deeply");
    }
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (Array.isArray(node)) {
      if (node.length > MAX_JSON_NODES) {
        throw new Error("JSON array too large");
      }
      for (const item of node) {
        stack.push({ node: item, depth: depth + 1 });
      }
      continue;
    }
    for (const key of Object.keys(node)) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error(`Prototype pollution key rejected: ${key}`);
      }
      stack.push({ node: (node as Record<string, unknown>)[key], depth: depth + 1 });
    }
  }
}

/**
 * Redact bearer credentials, API keys and OAuth tokens from a message
 * before it can be surfaced in an MCP error result or a log line.
 */
export function redactSecrets(message: string): string {
  return message
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/-]+=*/gi, "$1[redacted]")
    .replace(/(access_token=)[^&\s]+/gi, "$1[redacted]")
    .replace(/(ya29\.[A-Za-z0-9._-]+)/g, "[redacted]")
    .replace(/(1\/\/[A-Za-z0-9._-]+)/g, "[redacted]")
    .replace(/([?&]key=)[^&\s]+/gi, "$1[redacted]");
}

/**
 * Validate a fully built URL stays on the expected origin and protocol.
 * Guards against SSRF through base-URL override or redirect-style input.
 */
export function assertSameOrigin(url: URL, expectedOrigin: string): URL {
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== expectedOrigin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("URL userinfo is not allowed (SSRF blocked)");
  }
  return url;
}
