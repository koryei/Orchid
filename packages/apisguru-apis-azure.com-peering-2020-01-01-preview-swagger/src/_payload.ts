/**
 * Payload hardening: prototype-pollution-safe JSON copying, safe reviving and
 * credential redaction shared by the SDK client and the MCP server.
 */
import { FORBIDDEN_KEYS, fail } from "./_header";

const SECRET_PATTERNS: readonly (readonly [RegExp, string])[] = [
  [/(bearer\s+)[\w.~+/-]{8,}=*/gi, "$1[REDACTED]"],
  [
    /((?:api[-_]?key|access[-_]?token|refresh[-_]?token|token|secret|password|sig|sharedaccesskey|authorization)[=:\s"']+)[\w.~+/=-]{8,}/gi,
    "$1[REDACTED]",
  ],
];

/** Mask credential-looking substrings before a message reaches a log. */
export function redactSecrets(input: string): string {
  let output = input;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    output = output.replace(pattern, replacement);
  }
  return output;
}

/**
 * Deep-copy a JSON value while rejecting prototype-polluting keys, excessive
 * nesting depth and oversized arrays.
 */
export function sanitizeJsonValue(value: unknown, maxDepth: number = 24): unknown {
  const walk = (current: unknown, depth: number): unknown => {
    if (depth > maxDepth) {
      fail("JSON payload nesting too deep");
    }
    if (current === null || typeof current !== "object") {
      return current;
    }
    if (Array.isArray(current)) {
      if (current.length > 1000) {
        fail("JSON payload array too large");
      }
      return current.map((entry) => walk(entry, depth + 1));
    }
    const source: Record<string, unknown> = current as Record<string, unknown>;
    const copy: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (FORBIDDEN_KEYS.has(key)) {
        fail(`Forbidden payload key "${key}"`);
      }
      copy[key] = walk(source[key], depth + 1);
    }
    return copy;
  };
  return walk(value, 0);
}

/** `JSON.parse` reviver that drops polluting keys instead of honouring them. */
export function reviveSafely(key: string, value: unknown): unknown {
  return FORBIDDEN_KEYS.has(key) ? undefined : value;
}

/** Resolve after a delay, used by the retry policy. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
