/**
 * Input guards shared by the Cloud SQL Admin SDK and its MCP server.
 *
 * Every untrusted value (path parameter, header name, header value, JSON body,
 * base URL) passes through one of these helpers before it can reach a request.
 */

/** Characters that must never appear in a URL, header or path parameter. */
export const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** RFC 7230 token grammar for header names. */
export const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** Dot-segment, encoded dot, backslash and percent-encoded traversal forms. */
export const TRAVERSAL = /(?:^|[\/\\])\.\.?(?:[\/\\]|$)|%2e|\\/i;

/** Object keys that can rewrite a prototype chain. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Longest path parameter accepted by the encoder. */
export const MAX_PATH_PARAM_LENGTH = 1024;

/** Deepest JSON payload accepted by the body inspector. */
export const MAX_JSON_DEPTH = 32;

/** Largest JSON node count accepted by the body inspector. */
export const MAX_JSON_NODES = 20_000;

/** True when `key` is safe to use as an own property name. */
export function isSafeKey(key: string): boolean {
  return !FORBIDDEN_KEYS.has(key);
}

/** True when `value` holds a control character that could split a header. */
export function hasControlChars(value: string): boolean {
  for (const ch of value) {
    const code = ch.codePointAt(0) ?? 0;
    if (code < 32 || code === 127) {
      return true;
    }
  }
  return false;
}

/** Validate a header name, rejecting CRLF and separator injection. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validate a header value, rejecting CRLF response/request splitting. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value) || CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Return a human readable problem for an unsafe path parameter value, or
 * `null` when the value is safe to percent-encode into a URL path.
 */
export function pathParamProblem(name: string, value: string): string | null {
  if (value.length === 0) {
    return `Empty path parameter: ${name}`;
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    return `Path parameter too long: ${name}`;
  }
  if (CONTROL_CHARS.test(value)) {
    return `Invalid control character in path parameter: ${name}`;
  }
  if (TRAVERSAL.test(value)) {
    return `Path traversal blocked in path parameter: ${name}`;
  }
  return null;
}

/** Percent-encode a path parameter after validating it. */
export function encodePathParam(name: string, value: string): string {
  const problem = pathParamProblem(name, value);
  if (problem !== null) {
    throw new Error(problem);
  }
  return encodeURIComponent(value);
}

/** Strip secrets and token-shaped fragments from a message before it escapes. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[] = []): string {
  let out = message;
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  out = out.replace(/\b(Bearer)\s+[^\s,;]+/gi, "$1 [REDACTED]");
  out = out.replace(/\b(access_token|oauth_token|api_key|key)=([^&\s"']+)/gi, "$1=[REDACTED]");
  return out;
}

/** Re-throw an error with secrets removed while preserving its name. */
export function redactError(error: unknown, secrets: readonly (string | undefined)[]): Error {
  const message = error instanceof Error ? error.message : String(error);
  const safe = redactSecrets(message, secrets);
  if (error instanceof Error && safe === message) {
    return error;
  }
  const replacement = new Error(safe);
  replacement.name = error instanceof Error ? error.name : "Error";
  return replacement;
}

/**
 * Inspect an untrusted JSON payload for prototype-pollution keys, excessive
 * nesting and oversized node counts. Returns a problem description or `null`.
 * Iterative so hostile deep nesting can never overflow the call stack.
 */
export function inspectJsonPayload(
  value: unknown,
  limits: { maxDepth?: number; maxNodes?: number } = {}
): string | null {
  const maxDepth = limits.maxDepth ?? MAX_JSON_DEPTH;
  const maxNodes = limits.maxNodes ?? MAX_JSON_NODES;
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const node = entry.node;
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (entry.depth > maxDepth) {
      return `Maximum JSON depth of ${maxDepth} exceeded`;
    }
    nodes += 1;
    if (nodes > maxNodes) {
      return `Maximum JSON node count of ${maxNodes} exceeded`;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: entry.depth + 1 });
      }
      continue;
    }
    const record = node as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (!isSafeKey(key)) {
        return `Prototype pollution blocked: forbidden key "${key}"`;
      }
      stack.push({ node: record[key], depth: entry.depth + 1 });
    }
  }
  return null;
}
