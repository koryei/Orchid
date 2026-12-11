/**
 * Hardening primitives shared by the SDK client and the semantic MCP server.
 *
 * Every helper here is pure, dependency-free and linear in the size of its
 * input: no backtracking-prone regular expressions, no unbounded recursion.
 */

/** Object keys that can rewrite a prototype chain when assigned. */
export const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** C0 control characters plus DEL, which must never reach a wire format. */
export const CONTROL_CHARS: RegExp = /[\u0000-\u001f\u007f]/;

/** RFC 7230 `token` production, the only legal shape of a header name. */
export const HEADER_NAME_PATTERN: RegExp = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** Longest accepted single path parameter. */
export const MAX_PATH_PARAM_LENGTH = 512;

/** Longest accepted string inside a request payload. */
export const MAX_PAYLOAD_STRING = 1_000_000;

/** Deepest accepted request payload. */
export const MAX_PAYLOAD_DEPTH = 32;

/** Largest accepted request payload node count. */
export const MAX_PAYLOAD_NODES = 10_000;

/** Longest accepted string inside an MCP tool input. */
export const MAX_INPUT_STRING = 8_192;

/** Deepest accepted MCP tool input. */
export const MAX_INPUT_DEPTH = 24;

/** Largest accepted MCP tool input node count. */
export const MAX_INPUT_NODES = 5_000;

/** Number of percent-decoding passes inspected for traversal payloads. */
const DECODE_PASSES = 3;

/**
 * Reject a header name that is not a valid RFC 7230 token or that could
 * mutate an object prototype when used as a record key.
 */
export function sanitizeHeaderName(name: string): string {
  if (DANGEROUS_KEYS.has(name) || !HEADER_NAME_PATTERN.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Reject a header value containing CR, LF or any other control character
 * (header injection / response splitting). The value is never echoed back,
 * so a leaked credential cannot travel through the error message.
 */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/**
 * Validate a path parameter against traversal and encoding tricks
 * (`../`, `%2e%2e`, `%2f`, backslashes, NUL bytes) before percent-encoding it.
 */
export function sanitizePathParam(value: string): string {
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter too long");
  }
  let decoded = value;
  for (let pass = 0; pass < DECODE_PASSES; pass += 1) {
    if (CONTROL_CHARS.test(decoded)) {
      throw new Error("Invalid control character in path parameter");
    }
    if (decoded.includes("..") || decoded.includes("/") || decoded.includes("\\")) {
      throw new Error("Unsafe path parameter");
    }
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      return encodeURIComponent(value);
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  return encodeURIComponent(value);
}

/** Reject a query parameter name that could pollute a prototype. */
export function sanitizeQueryName(name: string): string {
  if (DANGEROUS_KEYS.has(name) || CONTROL_CHARS.test(name)) {
    throw new Error("Unsafe query parameter");
  }
  return name;
}

/** Reject a query parameter value containing control characters. */
export function sanitizeQueryValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in query parameter");
  }
  return value;
}

/**
 * Confirm that a resolved URL still points at the configured origin, so a
 * crafted path template or parameter can never redirect the request
 * elsewhere (SSRF / origin override).
 */
export function assertSafeOrigin(base: URL, resolved: URL, basePath: string): void {
  if (resolved.protocol !== base.protocol || resolved.host !== base.host || resolved.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (basePath !== "" && !resolved.pathname.startsWith(basePath)) {
    throw new Error("URL path escape blocked");
  }
}

/**
 * Walk a JSON payload and reject prototype-polluting keys, oversized strings,
 * excessive depth or an excessive node count before it is serialised.
 */
export function assertSafePayload(value: unknown): void {
  const state = { nodes: 0 };
  const walk = (node: unknown, depth: number): void => {
    if (depth > MAX_PAYLOAD_DEPTH) {
      throw new Error("Payload nesting too deep");
    }
    if (typeof node === "string") {
      if (node.length > MAX_PAYLOAD_STRING) {
        throw new Error("Payload string too long");
      }
      return;
    }
    if (typeof node !== "object" || node === null) {
      return;
    }
    state.nodes += 1;
    if (state.nodes > MAX_PAYLOAD_NODES) {
      throw new Error("Payload too large");
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, depth + 1);
      }
      return;
    }
    for (const key of Object.keys(node)) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error("Unsafe payload key");
      }
      walk((node as Record<string, unknown>)[key], depth + 1);
    }
  };
  walk(value, 0);
}

/**
 * Budget check for untrusted MCP tool input: returns a human readable problem
 * description, or `null` when the input is within the accepted limits.
 */
export function checkInputBudget(value: unknown): string | null {
  const state = { nodes: 0 };
  const walk = (node: unknown, depth: number): string | null => {
    if (depth > MAX_INPUT_DEPTH) {
      return "Input nesting too deep";
    }
    if (typeof node === "string") {
      return node.length > MAX_INPUT_STRING ? "Input string too long" : null;
    }
    if (typeof node !== "object" || node === null) {
      return null;
    }
    state.nodes += 1;
    if (state.nodes > MAX_INPUT_NODES) {
      return "Input too large";
    }
    const children: readonly unknown[] = Array.isArray(node)
      ? node
      : Object.values(node as Record<string, unknown>);
    for (const child of children) {
      const problem = walk(child, depth + 1);
      if (problem !== null) {
        return problem;
      }
    }
    return null;
  };
  return walk(value, 0);
}

/**
 * Collapse concurrent calls into a single in-flight task, which is how a
 * token refresh race (many parallel requests, one refresh) is prevented.
 */
export function createSingleFlight<Task>(task: () => Promise<Task>): () => Promise<Task> {
  let pending: Promise<Task> | null = null;
  return (): Promise<Task> => {
    if (pending === null) {
      const started = task();
      pending = started.finally(() => {
        pending = null;
      });
      return pending;
    }
    return pending;
  };
}

/**
 * Remove credentials from a message before it is surfaced to a caller.
 * Both the literal secrets and any `Bearer` credential are masked.
 */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out.replace(/Bearer\s+[\w.~+/=-]+/gi, "Bearer [REDACTED]");
}

/**
 * Key-level guard for untrusted MCP input objects: rejects prototype-polluting
 * keys (`__proto__`, `constructor`, `prototype`) at any depth.
 */
export function checkInputKeys(value: unknown): string | null {
  const walk = (node: unknown, depth: number): string | null => {
    if (depth > MAX_INPUT_DEPTH || typeof node !== "object" || node === null) {
      return null;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        const problem = walk(item, depth + 1);
        if (problem !== null) {
          return problem;
        }
      }
      return null;
    }
    for (const key of Object.keys(node)) {
      if (DANGEROUS_KEYS.has(key)) {
        return "Input contains an unsafe key";
      }
      const problem = walk((node as Record<string, unknown>)[key], depth + 1);
      if (problem !== null) {
        return problem;
      }
    }
    return null;
  };
  return walk(value, 0);
}

/** Guard applied to every untrusted MCP tool input before schema parsing. */
export function guardInput(input: unknown): string | null {
  const budgetProblem = checkInputBudget(input);
  if (budgetProblem !== null) {
    return budgetProblem;
  }
  return checkInputKeys(input);
}
