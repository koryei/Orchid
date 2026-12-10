/**
 * Dependency-free security primitives shared by the SDK client and the MCP
 * server: origin locking (SSRF), path-segment encoding (traversal),
 * prototype-pollution key filtering, CRLF rejection (header injection),
 * bounded-payload guards (ReDoS / deeply nested denial of service) and
 * credential redaction.
 */

/** Keys that must never be copied from untrusted input into plain objects. */
export const FORBIDDEN_OBJECT_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting accepted for tool input payloads. */
export const MAX_INPUT_DEPTH = 12;

/** Maximum nodes accepted for tool input payloads. */
export const MAX_INPUT_NODES = 5_000;

const HEADER_INJECTION = /[\r\n\u0000]/;
const ILLEGAL_PATH_CHARS = /[<>"'`{}|\\^\s\u0000-\u001f\u007f]/;
const BASIC_CREDENTIAL = /Basic\s+[A-Za-z0-9+/=]+/g;
const REDACTED = "[REDACTED]";

/** Reject CRLF/NUL sequences in header names or values (header injection). */
export function assertSafeHeader(name: string, value: string): string {
  if (HEADER_INJECTION.test(name) || HEADER_INJECTION.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Percent-encode one path segment exactly once, rejecting control characters. */
export function encodePathSegment(value: string): string {
  if (ILLEGAL_PATH_CHARS.test(value)) {
    throw new Error("Illegal character in path parameter");
  }
  return encodeURIComponent(value);
}

/** Lock a URL to the configured origin: no userinfo, no host swap, no scheme swap. */
export function assertSameOrigin(url: URL, expectedOrigin: string): void {
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Host override in URL (SSRF blocked)");
  }
  if (url.origin !== expectedOrigin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
}

/** True when a key would mutate a prototype chain if used as an object key. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_OBJECT_KEYS.has(key);
}

/** Redact credentials (and Basic tokens) from a message before it escapes. */
export function redactSecrets(text: string, secrets: readonly string[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length > 0) {
      out = out.split(secret).join(REDACTED);
    }
  }
  return out.replace(BASIC_CREDENTIAL, `Basic ${REDACTED}`);
}

/** Measure nesting depth and node count iteratively (no recursion on hostile input). */
export function measurePayload(value: unknown): { depth: number; nodes: number } {
  let depth = 0;
  let nodes = 0;
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 1 }];
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) {
      break;
    }
    nodes += 1;
    if (current.depth > depth) {
      depth = current.depth;
    }
    if (nodes > MAX_INPUT_NODES) {
      return { depth, nodes };
    }
    const item = current.value;
    if (Array.isArray(item)) {
      for (const child of item) {
        stack.push({ value: child, depth: current.depth + 1 });
      }
    } else if (item !== null && typeof item === "object") {
      const record = item as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        stack.push({ value: record[key], depth: current.depth + 1 });
      }
    }
  }
  return { depth, nodes };
}

/** Throw when a payload is too deep or too large to validate safely. */
export function assertBoundedPayload(value: unknown): void {
  const { depth, nodes } = measurePayload(value);
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error("Input payload nesting too deep");
  }
  if (nodes > MAX_INPUT_NODES) {
    throw new Error("Input payload too large");
  }
}
