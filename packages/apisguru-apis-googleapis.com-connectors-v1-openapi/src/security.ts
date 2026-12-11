/**
 * Input-hardening helpers shared by the Connectors SDK client and MCP server.
 *
 * Every helper refuses hostile input instead of silently normalising it:
 * origin overrides, path traversal, prototype pollution, header injection,
 * oversized or deeply nested JSON payloads, and secret leakage in messages.
 */

const FORBIDDEN_JSON_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
const SENSITIVE_PARAMETER =
  /^(?:key|api_?key|access_?token|id_?token|refresh_?token|oauth_?token|token|authorization|password|secret|client_secret)$/i;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Limits applied to untrusted JSON accepted by the MCP tool schemas. */
export interface JsonLimits {
  readonly maxDepth: number;
  readonly maxNodes: number;
  readonly maxStringLength: number;
}

/**
 * Parses and validates an API root. Only `http:`/`https:` origins are allowed
 * and embedded credentials are refused so a base URL can never smuggle a
 * different origin (`https://user@evil.example/`).
 */
export function assertSafeBaseUrl(baseUrl: string): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username.length > 0 || base.password.length > 0) {
    throw new Error("Base URL must not embed user credentials");
  }
  return base;
}

/** Refuses header values containing CR, LF or any other control character. */
export function rejectHeaderInjection(value: string): string {
  if (CONTROL_CHARACTERS.test(value)) {
    throw new Error("Refusing to send a header value containing control characters");
  }
  return value;
}

/** Refuses header names outside the RFC 7230 token grammar. */
export function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid HTTP header name");
  }
  return name;
}

/**
 * Encodes one path parameter. Resource-name slashes are preserved, but every
 * segment is percent-encoded and traversal segments, encoded separators,
 * backslashes and control characters are refused.
 */
export function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (CONTROL_CHARACTERS.test(raw)) {
    throw new Error("Path parameter must not contain control characters");
  }
  if (raw.includes("\\") || raw.includes("%")) {
    throw new Error("Unsafe path parameter");
  }
  const segments = raw.split("/");
  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      throw new Error("Unsafe path parameter");
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

/**
 * Walks a JSON value and refuses prototype-polluting keys
 * (`__proto__`, `constructor`, `prototype`) or excessive nesting.
 */
export function assertSafeJson(value: unknown, depth = 0): void {
  if (depth > 32) {
    throw new Error("JSON payload exceeds the maximum nesting depth");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeJson(item, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (FORBIDDEN_JSON_KEYS.has(key)) {
        throw new Error("Refusing to send a JSON payload with a prototype-polluting key");
      }
      assertSafeJson(record[key], depth + 1);
    }
  }
}

/** Validates a query parameter name before it is written to the URL. */
export function assertSafeQueryKey(key: string): string {
  if (FORBIDDEN_JSON_KEYS.has(key)) {
    throw new Error("Refusing to send a prototype-polluting query parameter");
  }
  if (CONTROL_CHARACTERS.test(key)) {
    throw new Error("Query parameter names must not contain control characters");
  }
  return key;
}

/** Replaces credential-bearing query values so URLs can be logged safely. */
export function redactUrl(raw: string): string {
  try {
    const url = new URL(raw);
    for (const key of [...url.searchParams.keys()]) {
      if (SENSITIVE_PARAMETER.test(key)) {
        url.searchParams.set(key, "REDACTED");
      }
    }
    return url.toString();
  } catch {
    return raw.replace(/([?&][^=&#]+=)[^&#]*/g, "$1REDACTED");
  }
}

/** Removes known secrets from a message before it is surfaced to callers. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret && secret.length >= 4) {
      out = out.split(secret).join("REDACTED");
    }
  }
  return out;
}

/**
 * Bounds an untrusted JSON tree by depth, node count and string length.
 * Returns a human readable issue message, or `null` when the value is safe.
 */
export function checkBoundedJson(value: unknown, limits: JsonLimits): string | null {
  const budget = { nodes: limits.maxNodes };
  const walk = (node: unknown, depth: number): string | null => {
    budget.nodes -= 1;
    if (budget.nodes < 0) {
      return "JSON payload exceeds the maximum node count";
    }
    if (depth > limits.maxDepth) {
      return "JSON payload exceeds the maximum nesting depth";
    }
    if (typeof node === "string") {
      return node.length > limits.maxStringLength ? "JSON string exceeds the maximum length" : null;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        const issue = walk(item, depth + 1);
        if (issue) return issue;
      }
      return null;
    }
    if (node !== null && typeof node === "object") {
      for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
        if (FORBIDDEN_JSON_KEYS.has(key)) {
          return "JSON payload contains a prototype-polluting key";
        }
        const issue = walk(child, depth + 1);
        if (issue) return issue;
      }
    }
    return null;
  };
  return walk(value, 0);
}
