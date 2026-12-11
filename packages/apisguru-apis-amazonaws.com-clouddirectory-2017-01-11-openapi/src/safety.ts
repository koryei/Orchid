/**
 * Defensive helpers shared by the SDK transport and the MCP tools.
 *
 * Covers origin pinning, path canonicalisation, header validation,
 * prototype-pollution stripping, input size/depth limits and secret redaction
 * so hostile input is refused before it reaches fetch or JSON.parse.
 */

/** Error raised when input would escape the SDK's safety envelope. */
export class CloudDirectorySecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CloudDirectorySecurityError";
  }
}

/** RFC 7230 token grammar for header names. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Keys that can mutate an object's prototype chain. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting accepted for request bodies and MCP tool input. */
export const MAX_INPUT_DEPTH = 24;

/** Maximum serialised size accepted for one request body or tool input. */
export const MAX_INPUT_BYTES = 1_048_576;

/** Maximum number of values visited while measuring input depth. */
const MAX_VISITED_NODES = 100_000;

/** True when a key could be used for prototype pollution. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

/**
 * Rejects header names outside the token grammar and values carrying CR, LF
 * or NUL, which would otherwise split the header or inject a new one.
 */
export function assertHeaderSafe(name: string, value: string): void {
  if (!HEADER_NAME.test(name) || isUnsafeKey(name)) {
    throw new CloudDirectorySecurityError(`Illegal header name: ${name.slice(0, 32)}`);
  }
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code === 10 || code === 13 || code === 0) {
      throw new CloudDirectorySecurityError(`Illegal header value for ${name}`);
    }
  }
}

const SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*:/;

function decodeRepeatedly(value: string): string {
  let current = value;
  for (let round = 0; round < 4; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/**
 * Rejects absolute URLs, protocol-relative paths, backslashes, NUL bytes and
 * any `.`/`..` segment (plain or percent-encoded) so a path can never escape
 * its API prefix or retarget the request origin.
 */
export function assertRelativePath(pathname: string): void {
  if (pathname.length === 0) {
    throw new CloudDirectorySecurityError("Empty request path");
  }
  if (
    SCHEME.test(pathname) ||
    pathname.startsWith("//") ||
    pathname.includes("\\") ||
    pathname.includes("\0")
  ) {
    throw new CloudDirectorySecurityError("Absolute or malformed request path rejected");
  }
  const decoded = decodeRepeatedly(pathname);
  if (
    SCHEME.test(decoded) ||
    decoded.startsWith("//") ||
    decoded.includes("\\") ||
    decoded.includes("\0")
  ) {
    throw new CloudDirectorySecurityError("Absolute or malformed request path rejected");
  }
  for (const segment of decoded.split("/")) {
    if (segment === "." || segment === "..") {
      throw new CloudDirectorySecurityError("Path traversal rejected");
    }
  }
}

/** Rejects a resolved URL whose origin differs from the configured base. */
export function assertSameOrigin(url: URL, base: URL): void {
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new CloudDirectorySecurityError("Cross-origin request rejected");
  }
}

/**
 * Returns a copy of `value` without `__proto__`, `constructor` or `prototype`
 * keys at any depth. Arrays keep their order; primitives pass through.
 */
export function stripUnsafeKeys(value: unknown, depth = 0): unknown {
  if (depth > MAX_INPUT_DEPTH) {
    throw new CloudDirectorySecurityError("Input nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => stripUnsafeKeys(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (isUnsafeKey(key)) {
        continue;
      }
      clean[key] = stripUnsafeKeys(entry, depth + 1);
    }
    return clean;
  }
  return value;
}

function assertDepth(value: unknown): void {
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 0 }];
  let visited = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) {
      continue;
    }
    visited += 1;
    if (visited > MAX_VISITED_NODES || item.depth > MAX_INPUT_DEPTH) {
      throw new CloudDirectorySecurityError("Input nesting too deep");
    }
    const node = item.node;
    if (Array.isArray(node)) {
      for (const child of node) {
        stack.push({ node: child, depth: item.depth + 1 });
      }
    } else if (node !== null && typeof node === "object") {
      for (const child of Object.values(node as Record<string, unknown>)) {
        stack.push({ node: child, depth: item.depth + 1 });
      }
    }
  }
}

/**
 * Rejects inputs that are too deep or too large to process safely, before any
 * recursive walk or regular expression touches them.
 */
export function assertInputLimits(value: unknown): void {
  assertDepth(value);
  let text: string;
  try {
    text = JSON.stringify(value) ?? "";
  } catch {
    throw new CloudDirectorySecurityError("Input is not serialisable");
  }
  if (text.length > MAX_INPUT_BYTES) {
    throw new CloudDirectorySecurityError("Input payload too large");
  }
}

const BEARER = /(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi;

/** Masks bearer credentials and any explicitly known secret in a string. */
export function redactSecrets(text: string, secrets: readonly string[] = []): string {
  let out = text.replace(BEARER, "$1[REDACTED]");
  for (const secret of secrets) {
    if (secret.length >= 8) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}

/** Recursively redacts strings inside a parsed JSON value. */
export function redactValue(value: unknown, secrets: readonly string[] = []): unknown {
  if (typeof value === "string") {
    return redactSecrets(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => redactValue(entry, secrets));
  }
  if (value !== null && typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      clean[key] = redactValue(entry, secrets);
    }
    return clean;
  }
  return value;
}
