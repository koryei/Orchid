/**
 * Defence-in-depth helpers shared by the SDK client and the MCP server.
 *
 * They implement the hostile-input classes covered by the red-team suite:
 * SSRF host allow-listing, path traversal rejection, header (CRLF) injection
 * rejection, prototype-pollution stripping, secret redaction in error text and
 * bounded-size inspection of untrusted payloads.
 */

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const OPERATION_ID = /^[A-Za-z][A-Za-z0-9.]*$/;
const IPv4_PART = /^(?:0x[0-9a-f]+|\d+)$/i;
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const MAX_SANITIZE_DEPTH = 64;
const MAX_DECODE_ROUNDS = 3;

/** Statistics gathered from an untrusted payload before it is parsed. */
export interface InputStats {
  /** Maximum nesting depth observed. */
  readonly depth: number;
  /** Approximate size in characters. */
  readonly bytes: number;
  /** TRUE when a cycle or an excessive node count was detected. */
  readonly unbounded: boolean;
}

/**
 * Parse a host the way `inet_aton` does, so every textual spelling of an
 * address (`2130706433`, `127.1`, `0177.0.0.1`, `0x7f000001`) maps to the same
 * octets. Returns null when the host is not a numeric IPv4 address.
 */
function parseIPv4(host: string): number[] | null {
  const parts = host.split(".");
  if (parts.length === 0 || parts.length > 4) {
    return null;
  }
  const values: number[] = [];
  for (const part of parts) {
    if (!IPv4_PART.test(part)) {
      return null;
    }
    let value: number;
    if (/^0x/i.test(part)) {
      value = parseInt(part.slice(2), 16);
    } else if (part.length > 1 && part.startsWith("0")) {
      value = parseInt(part, 8);
    } else {
      value = Number(part);
    }
    if (!Number.isFinite(value) || value < 0) {
      return null;
    }
    values.push(value);
  }
  const last = values[values.length - 1] ?? 0;
  const head = values.slice(0, -1);
  const remaining = 4 - head.length;
  if (remaining < 1 || last >= 256 ** remaining) {
    return null;
  }
  const octets: number[] = [...head];
  for (let i = remaining - 1; i >= 0; i -= 1) {
    octets.push(Math.floor(last / 256 ** i) % 256);
  }
  return octets;
}

/** TRUE for loopback, private, link-local and metadata-service hostnames. */
export function isPrivateHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[/, "").replace(/\]$/, "");
  if (host === "") {
    return true;
  }
  if (host === "localhost" || host.endsWith(".localhost")) {
    return true;
  }
  if (host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".home.arpa")) {
    return true;
  }
  if (host === "::1" || host === "::" || host === "0.0.0.0") {
    return true;
  }
  if (host.startsWith("::ffff:")) {
    return isPrivateHost(host.slice("::ffff:".length));
  }
  if (host.includes(":")) {
    return host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80");
  }
  const octets = parseIPv4(host);
  if (octets) {
    const first = octets[0] ?? 0;
    const second = octets[1] ?? 0;
    if (first === 0 || first === 10 || first === 127) {
      return true;
    }
    if (first === 169 && second === 254) {
      return true;
    }
    if (first === 192 && second === 168) {
      return true;
    }
    if (first === 172 && second >= 16 && second <= 31) {
      return true;
    }
    if (first === 100 && second >= 64 && second <= 127) {
      return true;
    }
  }
  return false;
}

/** Throw when the host resolves to a private, loopback or metadata address. */
export function assertPublicHost(hostname: string, allowPrivate = false): void {
  if (allowPrivate) {
    return;
  }
  if (isPrivateHost(hostname)) {
    throw new Error("Private, loopback or link-local host blocked (SSRF)");
  }
}

/**
 * Reject traversal, encoded traversal, backslashes and control characters.
 * The original (non-decoded) path is returned so callers keep exact bytes.
 */
export function assertSafePath(path: string): string {
  if (CONTROL_CHARS.test(path)) {
    throw new Error("Control characters are not allowed in a request path");
  }
  if (path.includes("\\")) {
    throw new Error("Backslashes are not allowed in a request path");
  }
  let decoded = path;
  for (let round = 0; round < MAX_DECODE_ROUNDS; round += 1) {
    let next = decoded;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      throw new Error("Malformed percent-encoding in request path");
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  for (const segment of decoded.split("/")) {
    if (segment === "..") {
      throw new Error("Path traversal is not allowed in a request path");
    }
  }
  return path;
}

/** Reject header names outside the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject CR/LF/NUL sequences so header values cannot be injected. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Validate an operation id or a dotted `Service.Operation` target. */
export function assertOperationId(operationId: string): string {
  if (!OPERATION_ID.test(operationId)) {
    throw new Error("Invalid operation id");
  }
  return operationId;
}

/**
 * Deep-copy a payload while dropping `__proto__`, `constructor` and
 * `prototype` keys, so untrusted JSON cannot pollute object prototypes.
 */
export function sanitizePayload(value: unknown, depth = 0): unknown {
  if (depth > MAX_SANITIZE_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizePayload(item, depth + 1));
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (UNSAFE_KEYS.has(key)) {
        continue;
      }
      out[key] = sanitizePayload(source[key], depth + 1);
    }
    return out;
  }
  return value;
}

/** Replace a known secret with a placeholder so it never reaches a log. */
export function redactSecret(text: string, secret: string | null | undefined): string {
  if (!secret || secret.length < 4) {
    return text;
  }
  return text.split(secret).join("[REDACTED]");
}

/**
 * Walk an untrusted payload iteratively (never recursively, so a hostile
 * payload cannot blow the stack) gathering depth and size statistics.
 */
export function inspectInput(value: unknown, maxNodes = 200_000): InputStats {
  let depth = 0;
  let bytes = 0;
  let nodes = 0;
  let unbounded = false;
  const seen = new Set<object>();
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    nodes += 1;
    if (nodes >= maxNodes) {
      unbounded = true;
      break;
    }
    if (entry.depth > depth) {
      depth = entry.depth;
    }
    const current = entry.value;
    if (typeof current === "string") {
      bytes += current.length;
    } else if (typeof current === "number" || typeof current === "boolean" || current === null) {
      bytes += 8;
    } else if (typeof current === "object") {
      if (seen.has(current)) {
        continue;
      }
      seen.add(current);
      const record = current as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        bytes += key.length;
        stack.push({ value: record[key], depth: entry.depth + 1 });
      }
    }
  }
  return { depth, bytes, unbounded };
}
