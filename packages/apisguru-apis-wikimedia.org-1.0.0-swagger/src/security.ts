/**
 * Defensive helpers shared by the SDK client and the MCP server.
 *
 * Everything here neutralises hostile input *before* it reaches the network
 * layer, a header map or a recursive parser:
 *
 * - origin/host overrides (SSRF),
 * - path traversal and control characters in path parameters,
 * - prototype pollution keys (`__proto__`, `constructor`, `prototype`),
 * - CRLF and other control characters in header values,
 * - oversized / deeply nested payloads (denial of service),
 * - accidental leakage of bearer tokens into error messages.
 */

/** Longest accepted path, query or form parameter value. */
export const MAX_PARAM_LENGTH = 2048;

/** Longest accepted string anywhere in a tool input. */
export const MAX_STRING_LENGTH = 100_000;

/** Deepest accepted tool input nesting. */
export const MAX_INPUT_DEPTH = 8;

/** Most values accepted in one tool input. */
export const MAX_INPUT_NODES = 10_000;

/** Keys that mutate an object's prototype chain when assigned. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** C0 control characters plus DEL, which are never valid in headers or paths. */
const CONTROL = /[\u0000-\u001f\u007f]/;

/** Characters that can silently rewrite a URL when it is parsed. */
const URL_HAZARD = /[\s\\\u0000-\u001f\u007f]/;

/** Placeholder substituted for a secret inside a message. */
const REDACTED = "[redacted]";

/** Reject a key that would pollute a prototype if it were assigned. */
export function assertSafeKey(key: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Forbidden prototype key: ${key}`);
  }
}

/**
 * Walk `value` iteratively and reject prototype-polluting keys, excessive
 * nesting, too many nodes or an over-long string.
 *
 * The walk uses an explicit stack, so a pathological payload is rejected
 * without ever exhausting the call stack.
 */
export function assertSafeInput(
  value: unknown,
  maxDepth: number = MAX_INPUT_DEPTH,
  maxNodes: number = MAX_INPUT_NODES
): void {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > maxNodes) {
      throw new Error("Input exceeds the maximum node count");
    }
    if (entry.depth > maxDepth) {
      throw new Error("Input exceeds the maximum nesting depth");
    }
    const current: unknown = entry.value;
    if (typeof current === "string") {
      if (current.length > MAX_STRING_LENGTH) {
        throw new Error("Input exceeds the maximum string length");
      }
    } else if (Array.isArray(current)) {
      for (const item of current) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
    } else if (current !== null && typeof current === "object") {
      for (const [key, item] of Object.entries(current)) {
        assertSafeKey(key);
        stack.push({ value: item, depth: entry.depth + 1 });
      }
    }
  }
}

/** Reject control characters in a path parameter before it is percent-encoded. */
export function assertSafePathValue(value: string): void {
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error("Path parameter exceeds the maximum length");
  }
  if (CONTROL.test(value)) {
    throw new Error("Invalid control character in path parameter");
  }
}

/** Reject a base URL that could be parsed into a different origin than it looks. */
export function assertSafeBaseUrl(base: string): URL {
  if (URL_HAZARD.test(base)) {
    throw new Error("Invalid character in base URL");
  }
  const parsed = new URL(base);
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  return parsed;
}

/** Reject CRLF and other control characters in a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Replace every occurrence of a secret inside `text`. */
export function redactSecrets(text: string, secrets: readonly (string | null | undefined)[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret === null || secret === undefined || secret.length < 4) {
      continue;
    }
    out = out.split(secret).join(REDACTED);
  }
  return out;
}

/** Return `error` with its message redacted, or the original instance when nothing leaked. */
export function redactError(error: unknown, secrets: readonly (string | null | undefined)[]): unknown {
  if (!(error instanceof Error)) {
    return error;
  }
  const message = redactSecrets(error.message, secrets);
  if (message === error.message) {
    return error;
  }
  const replacement = new Error(message);
  replacement.name = error.name;
  return replacement;
}
