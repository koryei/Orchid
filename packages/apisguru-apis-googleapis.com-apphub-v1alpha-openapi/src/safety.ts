/**
 * Higher-level hostile-input guards built on the core primitives:
 * prototype-pollution detection, header validation, bounded payload walking
 * and query encoding.
 */
import { MAX_DEPTH, MAX_NODES, SecurityError } from "./hardening";

export { MAX_DEPTH, MAX_NODES, MAX_PATH_PARAM, MAX_TEXT, SecurityError, redact, safeJsonParse, sanitize } from "./hardening";
export { fillPath, safePathSegment } from "./hardening";

const POISON_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** True when a JSON key attempts prototype pollution. */
export function isPoisonKey(key: string): boolean {
  return POISON_KEYS.has(key);
}

/** Walk a container and report the first poisoning key, if any. */
export function findPoisonKey(value: unknown): string | null {
  const stack: unknown[] = [value];
  const seen = new Set<unknown>();
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === null || typeof current !== "object" || seen.has(current)) {
      continue;
    }
    seen.add(current);
    const record = current as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (isPoisonKey(key)) {
        return key;
      }
      stack.push(record[key]);
    }
  }
  return null;
}

/** Enforce depth and node-count bounds on an already built value. */
export function assertBounded(value: unknown, maxDepth = MAX_DEPTH, maxNodes = MAX_NODES): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > maxNodes) {
      throw new SecurityError(`Payload exceeds ${maxNodes} nodes`);
    }
    if (entry.depth > maxDepth) {
      throw new SecurityError(`Payload exceeds maximum depth of ${maxDepth}`);
    }
    const node = entry.node;
    if (node !== null && typeof node === "object") {
      const children = Array.isArray(node) ? node : Object.values(node as Record<string, unknown>);
      for (const child of children) {
        stack.push({ node: child, depth: entry.depth + 1 });
      }
    }
  }
}

/** Reject CRLF, NUL and other control characters inside a header value. */
export function safeHeaderValue(value: string, label = "header value"): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new SecurityError(`Invalid CRLF sequence in ${label}`);
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens. */
export function safeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new SecurityError("Invalid header name rejected");
  }
  return name;
}

/** Append query parameters, refusing poisoned keys. */
export function appendQuery(
  target: URLSearchParams,
  query: Record<string, unknown>,
  encode: (value: unknown) => string | null
): void {
  for (const key of Object.keys(query)) {
    if (isPoisonKey(key)) {
      throw new SecurityError("Prototype-polluting query key rejected");
    }
    safeHeaderValue(key, "query parameter name");
    const encoded = encode(query[key]);
    if (encoded !== null) {
      target.set(key, encoded);
    }
  }
}
