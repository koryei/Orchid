/**
 * Hostile-input hardening shared by the SDK client and the MCP server.
 *
 * Every exported guard is pure and throws a descriptive `Error` for input it
 * refuses; no guard ever echoes a secret (authorization value, api key or
 * password) back into its message.
 */

/** Maximum accepted length of a single path or query value. */
export const MAX_PATH_VALUE_LENGTH = 256;

/** Maximum accepted size (in characters) of a JSON payload handed to a tool. */
export const MAX_PAYLOAD_LENGTH = 32_768;

/** Maximum accepted nesting depth of a JSON payload handed to a tool. */
export const MAX_PAYLOAD_DEPTH = 16;

const UNSAFE_KEY = new Set(["__proto__", "prototype", "constructor"]);

/**
 * Refuse request/response payloads that are oversized or too deeply nested.
 * Runs before any parser sees the value, which keeps stack exhaustion and
 * quadratic scanning out of reach (denial of service hardening).
 */
export function assertSafePayload(value: unknown): void {
  if (typeof value === "string") {
    if (value.length > MAX_PAYLOAD_LENGTH) {
      throw new Error("Payload too large");
    }
    return;
  }
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let visited = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const { node, depth } = entry;
    visited += 1;
    if (visited > MAX_PAYLOAD_LENGTH) {
      throw new Error("Payload too large");
    }
    if (depth > MAX_PAYLOAD_DEPTH) {
      throw new Error("Payload nesting too deep");
    }
    if (typeof node === "string" && node.length > MAX_PAYLOAD_LENGTH) {
      throw new Error("Payload too large");
    }
    if (Array.isArray(node)) {
      for (const child of node) {
        stack.push({ node: child, depth: depth + 1 });
      }
    } else if (node !== null && typeof node === "object") {
      for (const [key, child] of Object.entries(node)) {
        if (UNSAFE_KEY.has(key)) {
          throw new Error(`Prototype pollution attempt blocked: ${key}`);
        }
        stack.push({ node: child, depth: depth + 1 });
      }
    }
  }
}

/**
 * Reject prototype-pollution keys (`__proto__`, `constructor`, `prototype`)
 * anywhere in a structured input.
 */
export function assertNoPrototypePollution(value: unknown): void {
  if (value === null || typeof value !== "object") {
    return;
  }
  const seen = new Set<unknown>();
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const node = stack.pop();
    if (node === null || typeof node !== "object" || seen.has(node)) {
      continue;
    }
    seen.add(node);
    if (Array.isArray(node)) {
      for (const child of node) {
        stack.push(child);
      }
      continue;
    }
    for (const key of Object.getOwnPropertyNames(node)) {
      if (UNSAFE_KEY.has(key)) {
        throw new Error(`Prototype pollution attempt blocked: ${key}`);
      }
      const descriptor = Object.getOwnPropertyDescriptor(node, key);
      stack.push(descriptor?.value);
    }
  }
}

const TRAVERSAL_PATTERN = /(?:\.\.|%2e|%252e|%c0%ae|%00|\0)/i;

/**
 * Refuse path parameters that try to escape the endpoint segment they belong
 * to (`../`, `%2e%2e`, double-encoded dots, encoded NUL, overlong values).
 * Slashes are allowed because they are percent-encoded before they reach the
 * URL, so they can never introduce a new path segment.
 */
export function assertSafePathParam(name: string, value: string): string {
  if (value.length === 0 || value.length > MAX_PATH_VALUE_LENGTH) {
    throw new Error(`Invalid path parameter length: ${name}`);
  }
  if (TRAVERSAL_PATTERN.test(value)) {
    throw new Error(`Path traversal blocked in parameter: ${name}`);
  }
  return value;
}

/** Refuse header names/values containing CR, LF, NUL or other controls. */
export function assertSafeHeader(name: string, value: string): string {
  if (/[^\t\x20-\x7e\x80-\xff]/.test(name)) {
    throw new Error("Invalid header name");
  }
  if (/[\r\n\0]/.test(value)) {
    throw new Error(`CRLF injection blocked in header: ${name}`);
  }
  return value;
}

/**
 * Validate a configured base URL: absolute http(s) origin only, no embedded
 * credentials, query or fragment (origin-override / SSRF hardening).
 */
export function assertSafeBaseUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Credentials are not allowed in the base URL");
  }
  if (url.search !== "" || url.hash !== "") {
    throw new Error("Query and fragment are not allowed in the base URL");
  }
  return value;
}

/** Redact every known secret from a message before it is surfaced. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let output = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length > 0) {
      output = output.split(secret).join("[REDACTED]");
    }
  }
  return output;
}
