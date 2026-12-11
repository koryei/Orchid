/**
 * Hardening primitives shared by the Cloud Identity SDK transport and the
 * semantic MCP layer.
 *
 * Every helper here refuses hostile input instead of silently normalising it:
 * origin overrides, dot segments and encoded separators in path parameters,
 * prototype-polluting keys, CR/LF header injection, unbounded payloads and
 * secret leakage into error messages.
 */

/** Keys that can mutate an object prototype when merged into plain objects. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "prototype", "constructor"]);

/** RFC 7230 header field name token. */
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** C0 control characters plus DEL. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Percent-encoded separators, dot segments and NUL. */
const ENCODED_SEPARATOR = /%(?:2e|2f|5c|00)/i;

/** Maximum accepted length of one resource-name path parameter. */
const MAX_PATH_PARAM = 1024;

/** Maximum accepted header value length. */
const MAX_HEADER_VALUE = 8192;

/**
 * Parses and validates a base URL, refusing anything that could redirect
 * traffic to another origin: embedded credentials (`user@host`), backslashes
 * (which WHATWG URL treats as separators), control characters, non-HTTP
 * schemes, query strings and fragments.
 */
export function parseBaseUrl(baseUrl: string): URL {
  if (/[\r\n\u0000\\]/.test(baseUrl)) {
    throw new Error("Base URL must not contain control characters or backslashes");
  }
  let base: URL;
  try {
    base = new URL(baseUrl);
  } catch {
    throw new Error("Base URL is not a valid absolute URL");
  }
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username !== "" || base.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (base.search !== "" || base.hash !== "") {
    throw new Error("Base URL must not contain a query string or fragment");
  }
  if (base.hostname === "") {
    throw new Error("Base URL must include a host");
  }
  return base;
}

/**
 * Encodes one resource-name path parameter segment by segment.
 *
 * Dot segments, empty segments, backslashes, control characters and
 * percent-encoded separators (`%2e`, `%2f`, `%5c`, `%00`) are rejected so the
 * value can never traverse out of the configured base path.
 */
export function encodeResourcePath(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (raw.length > MAX_PATH_PARAM) {
    throw new Error("Path parameter is too long");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (CONTROL_CHARS.test(raw)) {
    throw new Error("Path parameter must not contain control characters");
  }
  if (raw.includes("\\")) {
    throw new Error("Path parameter must not contain backslashes");
  }
  const encoded: string[] = [];
  for (const segment of raw.split("/")) {
    if (segment.length === 0) {
      throw new Error("Path parameter must not contain empty segments");
    }
    if (segment === "." || segment === "..") {
      throw new Error("Path parameter must not contain dot segments");
    }
    if (ENCODED_SEPARATOR.test(segment)) {
      throw new Error("Path parameter must not contain encoded separators or dot segments");
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

/** Validates a query parameter name, refusing reserved and control characters. */
export function assertSafeQueryKey(key: string): string {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Refusing to send a query parameter named "${key}"`);
  }
  if (key.length === 0 || key.length > 256) {
    throw new Error("Query parameter name is invalid");
  }
  if (CONTROL_CHARS.test(key)) {
    throw new Error("Query parameter name must not contain control characters");
  }
  return key;
}

/** Validates one header name/value pair against CRLF injection. */
export function validateHeader(name: string, value: string): void {
  if (name.length === 0 || name.length > 256 || !HEADER_NAME.test(name)) {
    throw new Error("Refusing to send an invalid header name");
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Refusing to send header "${name}" with CR, LF or NUL characters`);
  }
  if (value.length > MAX_HEADER_VALUE) {
    throw new Error(`Refusing to send header "${name}" longer than ${MAX_HEADER_VALUE} characters`);
  }
}

/** Validates every name/value pair of a header bag. */
export function assertValidHeaders(headers: Record<string, string>): void {
  for (const [name, value] of Object.entries(headers)) {
    validateHeader(name, value);
  }
}

/** Bounds applied while walking untrusted structured input. */
export interface DataBounds {
  /** Human readable label used in error messages. */
  readonly label: string;
  /** Maximum accepted nesting depth. */
  readonly maxDepth: number;
  /** Maximum accepted number of visited nodes. */
  readonly maxNodes: number;
}

/** Depth/size bounds for JSON request bodies. */
export const PAYLOAD_BOUNDS: DataBounds = { label: "Request payload", maxDepth: 24, maxNodes: 20_000 };

/** Depth/size bounds for MCP tool arguments. */
export const MCP_ARGUMENT_BOUNDS: DataBounds = { label: "MCP arguments", maxDepth: 12, maxNodes: 5_000 };

/**
 * Walks untrusted structured data and refuses prototype-polluting keys,
 * exotic prototypes, excessive nesting (stack exhaustion) and oversized
 * structures (memory exhaustion).
 */
export function assertBoundedPlainData(value: unknown, bounds: DataBounds): void {
  const budget = { nodes: bounds.maxNodes };
  const visit = (node: unknown, depth: number): void => {
    if (depth > bounds.maxDepth) {
      throw new Error(`${bounds.label} exceed the maximum nesting depth of ${bounds.maxDepth}`);
    }
    budget.nodes -= 1;
    if (budget.nodes < 0) {
      throw new Error(`${bounds.label} exceed the maximum size of ${bounds.maxNodes} nodes`);
    }
    if (node === null || typeof node !== "object") {
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        visit(item, depth + 1);
      }
      return;
    }
    const record = node as Record<string, unknown>;
    const proto: unknown = Object.getPrototypeOf(record);
    if (proto !== Object.prototype && proto !== null) {
      throw new Error(`${bounds.label} must contain only plain objects`);
    }
    for (const key of Object.keys(record)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`${bounds.label} contain a forbidden key "${key}"`);
      }
      visit(record[key], depth + 1);
    }
  };
  visit(value, 0);
}

/** Replaces every secret occurrence in `text` with a fixed marker. */
export function redactSecrets(text: string, secrets: ReadonlyArray<string | undefined>): string {
  let out = text;
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}

/** Wraps an unknown thrown value into an error whose message carries no secret. */
export function sanitizeError(err: unknown, secrets: ReadonlyArray<string | undefined>): Error {
  const message = err instanceof Error ? err.message : String(err);
  return new Error(redactSecrets(message, secrets));
}
