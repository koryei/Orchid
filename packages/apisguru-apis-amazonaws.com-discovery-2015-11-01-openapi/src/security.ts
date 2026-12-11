/**
 * Hardening helpers shared by the SDK client and the MCP server.
 *
 * Every guard is fail-closed: hostile input raises a generic error that never
 * echoes the offending value (which could be a credential or a header payload).
 */

/** Keys that can mutate an object prototype when merged or assigned. */
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Headers a caller may never override on an outbound request. */
const FORBIDDEN_HEADERS = new Set(["host", "content-length", "transfer-encoding", "connection"]);

/** Hosts that resolve to the local machine or a cloud metadata service. */
const BLOCKED_HOSTS = new Set([
  "localhost",
  "localhost.localdomain",
  "169.254.169.254",
  "metadata.google.internal",
  "metadata",
  "0.0.0.0",
  "::1",
  "[::1]",
]);

/** Bounds applied to untrusted structured input. */
export interface InputLimits {
  readonly maxDepth: number;
  readonly maxStringLength: number;
  readonly maxNodes: number;
}

/** Defaults used for SDK request bodies. */
export const DEFAULT_INPUT_LIMITS: InputLimits = {
  maxDepth: 12,
  maxStringLength: 10_000,
  maxNodes: 5_000,
};

/** Slightly tighter defaults used for MCP tool arguments. */
export const MCP_INPUT_LIMITS: InputLimits = {
  maxDepth: 8,
  maxStringLength: 10_000,
  maxNodes: 2_000,
};

/**
 * Walks `value` looking for prototype-polluting keys, cycles, oversized
 * strings and excessive nesting. Returns a reason string, or `null` when safe.
 */
export function findUnsafeValue(
  value: unknown,
  limits: InputLimits = DEFAULT_INPUT_LIMITS
): string | null {
  const seen = new WeakSet<object>();
  let nodes = 0;

  const walk = (node: unknown, depth: number): string | null => {
    nodes += 1;
    if (nodes > limits.maxNodes) {
      return "input exceeds the maximum node count";
    }
    if (depth > limits.maxDepth) {
      return "input exceeds the maximum nesting depth";
    }
    if (typeof node === "string") {
      return node.length > limits.maxStringLength ? "input contains an oversized string" : null;
    }
    if (node === null || typeof node !== "object") {
      return null;
    }
    if (seen.has(node)) {
      return "input contains a cycle";
    }
    seen.add(node);
    const record = node as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (DANGEROUS_KEYS.has(key)) {
        return "input contains a forbidden prototype key";
      }
      const reason = walk(record[key], depth + 1);
      if (reason !== null) {
        return reason;
      }
    }
    return null;
  };

  return walk(value, 0);
}

/** Throws unless `value` is free of prototype keys, cycles and oversized data. */
export function assertSafeJson(value: unknown, limits: InputLimits = DEFAULT_INPUT_LIMITS): void {
  const reason = findUnsafeValue(value, limits);
  if (reason !== null) {
    throw new Error(`Refusing to send unsafe JSON: ${reason}`);
  }
}

/** True when `value` is a URL the SDK is willing to contact. */
export function isSafeOutboundUrl(value: string): boolean {
  try {
    assertSafeOutboundUrl(value);
    return true;
  } catch {
    return false;
  }
}

/**
 * Validates an outbound URL against SSRF: only `https:`/`s3:` schemes, no
 * embedded credentials, no control characters and no private or metadata host.
 */
export function assertSafeOutboundUrl(raw: string): string {
  if (/[\r\n\0]/.test(raw)) {
    throw new Error("Refusing a URL containing control characters");
  }
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Refusing an unparseable URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "s3:") {
    throw new Error("Refusing a URL with a non-HTTPS/S3 scheme");
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Refusing a URL with embedded credentials");
  }
  const host = url.hostname.toLowerCase();
  if (
    BLOCKED_HOSTS.has(host) ||
    host.endsWith(".localhost") ||
    host.endsWith(".internal") ||
    host.endsWith(".local")
  ) {
    throw new Error("Refusing a URL that targets a private or metadata host");
  }
  if (
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  ) {
    throw new Error("Refusing a URL that targets a private address");
  }
  return url.toString();
}

/**
 * Sets one header after rejecting CRLF injection, invalid names and headers
 * that could redirect the request to another origin.
 */
export function setSafeHeader(headers: Headers, name: string, value: string): void {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error("Refusing to send a header with an invalid name");
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Refusing to override the ${name.toLowerCase()} header`);
  }
  if (/[\r\n\0]/.test(value)) {
    throw new Error(`Refusing to send the ${name.toLowerCase()} header with control characters`);
  }
  headers.set(name, value);
}

/** Validates one path parameter against traversal and separator smuggling. */
export function sanitizePathParam(name: string, value: string): string {
  if (!/^[A-Za-z0-9._~-]+$/.test(value)) {
    throw new Error(`Refusing an unsafe path parameter: ${name}`);
  }
  if (value.includes("..") || value === ".") {
    throw new Error(`Refusing an unsafe path parameter: ${name}`);
  }
  return value;
}

/** Collects credential-like header values so they can be redacted later. */
export function collectSecrets(headers: Record<string, string>): string[] {
  const secrets: string[] = [];
  for (const [name, value] of Object.entries(headers)) {
    const lower = name.toLowerCase();
    const sensitive =
      lower === "authorization" ||
      lower === "cookie" ||
      lower.includes("token") ||
      lower.includes("secret") ||
      lower.includes("key");
    if (!sensitive || value.length < 4) {
      continue;
    }
    secrets.push(value);
    const parts = value.split(/\s+/);
    const last = parts[parts.length - 1];
    if (last !== undefined && last.length >= 4 && last !== value) {
      secrets.push(last);
    }
  }
  return secrets;
}

/** Replaces every known secret inside `text` with a fixed marker. */
export function redactSecrets(text: string, secrets: readonly string[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}

/**
 * Deep-copies `value` while redacting secrets and dropping prototype keys, so
 * error bodies and logs can be inspected without leaking credentials.
 */
export function redactDeep(value: unknown, secrets: readonly string[]): unknown {
  if (typeof value === "string") {
    return redactSecrets(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactDeep(item, secrets));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (DANGEROUS_KEYS.has(key)) {
        continue;
      }
      out[key] = redactDeep(item, secrets);
    }
    return out;
  }
  return value;
}
