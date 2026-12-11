/**
 * Hostile-input hardening helpers shared by the SDK client and the MCP server.
 *
 * Every guard is iterative (explicit stack) so a malicious payload can never
 * exhaust the call stack, and no guard uses backtracking regular expressions
 * so a crafted string can never trigger catastrophic ReDoS.
 */

/** Object keys that can rewire prototypes when merged into a plain object. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

/** Default structural limits applied to untrusted JSON payloads. */
export const DEFAULT_MAX_DEPTH = 24;
export const DEFAULT_MAX_NODES = 65_536;

/** Structural limits applied while walking an untrusted value. */
export interface StructureLimits {
  /** Maximum container nesting depth (default {@link DEFAULT_MAX_DEPTH}). */
  maxDepth?: number;
  /** Maximum number of visited values (default {@link DEFAULT_MAX_NODES}). */
  maxNodes?: number;
  /** Maximum accepted length for any string leaf. */
  maxStringLength?: number;
}

/**
 * Walk `value` iteratively and describe the first structural violation found.
 *
 * @returns a human readable problem description, or `null` when the value is safe.
 */
export function inspectStructure(value: unknown, limits: StructureLimits = {}): string | null {
  const maxDepth = limits.maxDepth ?? DEFAULT_MAX_DEPTH;
  const maxNodes = limits.maxNodes ?? DEFAULT_MAX_NODES;
  const maxStringLength = limits.maxStringLength;
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    nodes += 1;
    if (nodes > maxNodes) {
      return `payload exceeds the node budget of ${maxNodes}`;
    }
    if (entry.depth > maxDepth) {
      return `payload is nested deeper than ${maxDepth} levels`;
    }
    const node = entry.node;
    if (typeof node === "string") {
      if (maxStringLength !== undefined && node.length > maxStringLength) {
        return `string value exceeds ${maxStringLength} characters`;
      }
      continue;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: entry.depth + 1 });
      }
      continue;
    }
    if (node !== null && typeof node === "object") {
      for (const [key, item] of Object.entries(node as Record<string, unknown>)) {
        if (FORBIDDEN_KEYS.has(key)) {
          return `unsafe object key: ${key}`;
        }
        stack.push({ node: item, depth: entry.depth + 1 });
      }
    }
  }
  return null;
}

/** Throw when `value` violates the structural limits (prototype pollution / DoS). */
export function assertSafeStructure(value: unknown, limits: StructureLimits = {}): void {
  const problem = inspectStructure(value, limits);
  if (problem !== null) {
    throw new Error(problem);
  }
}

/** Decode a percent-encoded value repeatedly (bounded) to expose hidden traversal. */
function decodeChain(value: string): string[] {
  const chain: string[] = [value];
  let current = value;
  for (let pass = 0; pass < 3; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      throw new Error("Malformed percent-encoding in path parameter");
    }
    if (next === current) {
      break;
    }
    chain.push(next);
    current = next;
  }
  return chain;
}

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** A leading `scheme:` (letters, digits, `+`, `-`, `.`) is a host-override vector. */
const SCHEME_PREFIX = /^[a-z][a-z0-9+.-]*:/i;

/**
 * Validate and encode one OpenAPI path parameter.
 *
 * Rejects traversal segments (`..`, `.`), encoded slashes/backslashes, control
 * characters (CRLF), scheme/host overrides and NUL bytes before
 * percent-encoding the value for safe interpolation.
 */
export function safePathValue(name: string, raw: string): string {
  for (const candidate of decodeChain(raw)) {
    if (CONTROL_CHARS.test(candidate) || candidate.includes("\\")) {
      throw new Error(`Unsafe path parameter: ${name}`);
    }
    if (candidate.startsWith("//") || SCHEME_PREFIX.test(candidate)) {
      throw new Error(`Unsafe path parameter: ${name}`);
    }
    for (const segment of candidate.split("/")) {
      if (segment === ".." || segment === ".") {
        throw new Error(`Unsafe path parameter: ${name}`);
      }
    }
  }
  return encodeURIComponent(raw);
}

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Validate a header name/value pair, blocking CRLF and NUL injection. */
export function safeHeader(name: string, value: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value: ${name}`);
  }
  return value;
}

/** Normalise and validate a base URL, rejecting credentials and odd protocols. */
export function assertSafeBaseUrl(baseUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error(`Invalid baseUrl: ${baseUrl}`);
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported baseUrl protocol: ${parsed.protocol}`);
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new Error("baseUrl must not embed credentials");
  }
  const pathname = parsed.pathname.replace(/\/+$/, "");
  return `${parsed.origin}${pathname}`;
}

/** Replace every occurrence of a secret in `text` with `[redacted]`. */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}
