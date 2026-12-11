/**
 * Hardening primitives shared by the SDK client:
 * strict path-segment encoding, request-path guards, header/query sanitising,
 * prototype-pollution and denial-of-service guards for JSON payloads, host
 * allow-listing for SSRF defence, and secret redaction.
 */

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const CONTROL_CHARS_GLOBAL = /[\u0000-\u001f\u007f]/g;
const ENCODED_SEPARATOR = /%2e|%2f|%5c/i;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]{1,128}$/;
const QUERY_KEY = /^[A-Za-z0-9_.-]{1,64}$/;
const BEARER = /(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi;
/** Traversal segments, including dot-encoded and separator-encoded forms. */
const TRAVERSAL = /(?:^|[/\\])\.\.(?:[/\\]|$)|%2e|%2f|%5c|\.\./i;
/** Cloud metadata services reachable by host name. */
const METADATA_HOST = /(?:^|\.)(?:metadata|instance-data|metadata\.google\.internal)$/i;
const METADATA_IP = "169.254.169.254";

/** Longest accepted value for one path parameter. */
export const MAX_PATH_SEGMENT_LENGTH = 1024;
/** Longest accepted query parameter value. */
export const MAX_QUERY_VALUE_LENGTH = 2048;
/** Deepest accepted JSON payload nesting. */
export const MAX_JSON_DEPTH = 32;
/** Most keys accepted in one JSON object. */
export const MAX_JSON_KEYS = 512;
/** Most items accepted in one JSON array. */
export const MAX_JSON_ITEMS = 2048;
/** Longest accepted JSON string value. */
export const MAX_JSON_STRING_LENGTH = 100_000;

const RESERVED_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** True for keys that can pollute an object prototype. */
export function isReservedKey(key: string): boolean {
  return RESERVED_KEYS.has(key);
}

/**
 * Encode one path parameter, refusing empty values, control characters,
 * separators and traversal sequences (`..`, `%2e`, `%2f`, `%5c`).
 */
export function encodePathSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_PATH_SEGMENT_LENGTH) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Control characters rejected in path parameter: ${label}`);
  }
  if (value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error(`Path traversal rejected in path parameter: ${label}`);
  }
  if (ENCODED_SEPARATOR.test(value)) {
    throw new Error(`Encoded path separator rejected in path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/**
 * Guard the assembled request path: it must stay relative, must not carry
 * control characters or traversal segments, and must not smuggle an
 * authority (`//host`) or a scheme (`https:`).
 */
export function assertSafeRequestPath(path: string): void {
  if (path.length === 0 || path.length > 8192) {
    throw new Error("Invalid request path length");
  }
  if (CONTROL_CHARS.test(path)) {
    throw new Error("Control characters rejected in request path");
  }
  if (!path.startsWith("/") || path.startsWith("//")) {
    throw new Error("Request path must be a single relative path");
  }
  if (TRAVERSAL.test(path)) {
    throw new Error("Path traversal rejected in request path");
  }
  if (/^\/[^/]*:/.test(path)) {
    throw new Error("Absolute URL rejected in request path");
  }
}

/** Refuse header values carrying CRLF or other control characters. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  if (value.length > 8192) {
    throw new Error("Header value too long");
  }
  return value;
}

/** Refuse header names outside the RFC 7230 token grammar. */
export function assertSafeHeaderName(name: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (RESERVED_KEYS.has(name.toLowerCase())) {
    throw new Error("Unsafe header name rejected");
  }
}

/** Refuse query parameter names that are malformed or prototype-polluting. */
export function assertSafeQueryKey(key: string): void {
  if (RESERVED_KEYS.has(key) || !QUERY_KEY.test(key)) {
    throw new Error(`Unsafe query parameter name rejected: ${key.slice(0, 64)}`);
  }
}

/**
 * Refuse query parameter values carrying control characters, traversal
 * sequences or oversized data.
 */
export function assertSafeQueryValue(value: string): void {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Control characters rejected in query parameter value");
  }
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    throw new Error("Query parameter value too long");
  }
  if (TRAVERSAL.test(value)) {
    throw new Error("Path traversal rejected in query parameter value");
  }
}

/**
 * Walk a JSON payload before serialisation, refusing prototype-polluting
 * keys, cycles, over-deep nesting and oversized collections or strings.
 */
export function assertSafeJson(value: unknown, depth = 0, seen: Set<object> = new Set()): void {
  if (value === null || typeof value !== "object") {
    if (typeof value === "string" && value.length > MAX_JSON_STRING_LENGTH) {
      throw new Error("JSON string value too long");
    }
    return;
  }
  if (depth >= MAX_JSON_DEPTH) {
    throw new Error("JSON payload nesting too deep");
  }
  const container = value as object;
  if (seen.has(container)) {
    throw new Error("Cyclic JSON payload rejected");
  }
  seen.add(container);
  if (Array.isArray(value)) {
    if (value.length > MAX_JSON_ITEMS) {
      throw new Error("JSON array too large");
    }
    for (const item of value) {
      assertSafeJson(item, depth + 1, seen);
    }
    seen.delete(container);
    return;
  }
  const record = value as unknown as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length > MAX_JSON_KEYS) {
    throw new Error("JSON object has too many keys");
  }
  for (const key of keys) {
    if (RESERVED_KEYS.has(key)) {
      throw new Error(`Unsafe JSON key rejected: ${key}`);
    }
    assertSafeJson(record[key], depth + 1, seen);
  }
  seen.delete(container);
}

/** Parse one IPv4 part written as decimal, octal (`0177`) or hex (`0x7f`). */
function parseOctet(text: string): number | null {
  let value: number;
  if (/^0[xX][0-9a-fA-F]+$/.test(text)) {
    value = Number.parseInt(text.slice(2), 16);
  } else if (/^0[0-7]+$/.test(text)) {
    value = Number.parseInt(text.slice(1), 8);
  } else if (/^\d+$/.test(text)) {
    value = Number.parseInt(text, 10);
  } else {
    return null;
  }
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

/**
 * Expand an IPv4 address written in any legacy notation (`127.1`,
 * `0x7f.0.0.1`, `0177.0.0.1`, `2130706433`) into four dotted octets.
 * Returns null when the text is not an IPv4 address.
 */
export function expandIpv4(raw: string): number[] | null {
  const parts = raw.split(".");
  if (parts.length === 0 || parts.length > 4) {
    return null;
  }
  let value = 0;
  for (let i = 0; i < parts.length; i += 1) {
    const octet = parseOctet(parts[i] ?? "");
    if (octet === null) {
      return null;
    }
    const remaining = 256 ** (4 - i);
    if (i === parts.length - 1) {
      if (octet >= remaining) {
        return null;
      }
      value = value * remaining + octet;
    } else {
      if (octet > 255) {
        return null;
      }
      value = value * 256 + octet;
    }
  }
  return [
    Math.floor(value / 16777216) % 256,
    Math.floor(value / 65536) % 256,
    Math.floor(value / 256) % 256,
    value % 256,
  ];
}

/** True for IPv4 ranges that are loopback, private, link-local or otherwise non-public. */
export function isNonPublicIpv4(octets: readonly number[]): boolean {
  const a = octets[0] ?? 0;
  const b = octets[1] ?? 0;
  const c = octets[2] ?? 0;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return a >= 224;
}

/** Parse the grouped form of an IPv6 address into eight 16-bit words. */
function expandIpv6(raw: string): number[] | null {
  const text = raw.replace(/%.*$/, "");
  const halves = text.split("::");
  if (halves.length > 2) {
    return null;
  }
  const groups = (part: string): string[] => (part.length === 0 ? [] : part.split(":"));
  const parseGroup = (group: string): number[] | null => {
    if (/^[0-9a-fA-F]{1,4}$/.test(group)) {
      return [Number.parseInt(group, 16)];
    }
    const v4 = expandIpv4(group);
    if (v4 === null) {
      return null;
    }
    return [((v4[0] ?? 0) << 8) | (v4[1] ?? 0), ((v4[2] ?? 0) << 8) | (v4[3] ?? 0)];
  };
  const words = (source: readonly string[]): number[] | null => {
    const out: number[] = [];
    for (const group of source) {
      const parsed = parseGroup(group);
      if (parsed === null) {
        return null;
      }
      out.push(...parsed);
    }
    return out;
  };
  const headWords = words(groups(halves[0] ?? ""));
  if (headWords === null) {
    return null;
  }
  if (halves.length === 1) {
    return headWords.length === 8 ? headWords : null;
  }
  const tailWords = words(groups(halves[1] ?? ""));
  if (tailWords === null) {
    return null;
  }
  const total = headWords.length + tailWords.length;
  if (total > 8) {
    return null;
  }
  return [...headWords, ...new Array<number>(8 - total).fill(0), ...tailWords];
}

/**
 * True for IPv6 ranges that are loopback, unspecified, link-local, ULA,
 * documentation space, or carry a non-public embedded IPv4 address.
 */
export function isNonPublicIpv6(words: readonly number[]): boolean {
  const [w0 = 0, w1 = 0, w2 = 0, w3 = 0, w4 = 0, w5 = 0, w6 = 0, w7 = 0] = words;
  const zeroPrefix = w0 === 0 && w1 === 0 && w2 === 0 && w3 === 0 && w4 === 0;
  if (zeroPrefix && w5 === 0 && w6 === 0 && (w7 === 0 || w7 === 1)) {
    return true;
  }
  if (zeroPrefix && (w5 === 0 || w5 === 0xffff)) {
    return isNonPublicIpv4([w6 >> 8, w6 & 0xff, w7 >> 8, w7 & 0xff]);
  }
  if ((w0 & 0xfe00) === 0xfc00) return true;
  if ((w0 & 0xffc0) === 0xfe80) return true;
  if ((w0 & 0xffc0) === 0xfec0) return true;
  if (w0 === 0x2001 && w1 === 0x0db8) return true;
  return false;
}

/** Split a hostname into its address family, or null for a DNS name. */
function parseHostAddress(host: string): { v4: number[] } | { v6: number[] } | null {
  const trimmed = host.replace(/^\[/, "").replace(/\]$/, "");
  if (trimmed.includes(":")) {
    const words = expandIpv6(trimmed);
    return words === null ? null : { v6: words };
  }
  const octets = expandIpv4(trimmed);
  return octets === null ? null : { v4: octets };
}

/**
 * True when the host is a loopback, private, link-local, unspecified or
 * cloud-metadata address written in any IPv4 or IPv6 notation.
 */
export function isInternalHost(host: string): boolean {
  const lower = host.toLowerCase().replace(/\.$/, "");
  if (lower.length === 0 || lower === "localhost" || lower.endsWith(".localhost")) {
    return true;
  }
  if (METADATA_HOST.test(lower)) {
    return true;
  }
  const parsed = parseHostAddress(lower);
  if (parsed === null) {
    return false;
  }
  if ("v4" in parsed) {
    return parsed.v4.join(".") === METADATA_IP || isNonPublicIpv4(parsed.v4);
  }
  return isNonPublicIpv6(parsed.v6);
}

/** Parse an API root, refusing embedded credentials, non-HTTP protocols and internal hosts. */
export function assertSafeBaseUrl(raw: string): URL {
  const url = new URL(raw);
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Base URL must not embed credentials (SSRF blocked)");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  const host = url.hostname.toLowerCase();
  if (host.length === 0) {
    throw new Error("Base URL must include a host (SSRF blocked)");
  }
  if (isInternalHost(host)) {
    throw new Error("Private, loopback or metadata host rejected (SSRF blocked)");
  }
  return url;
}

/**
 * Validate a credential before it is stored or sent: no whitespace or control
 * characters, printable ASCII only, and a sane length.
 */
export function assertSafeCredential(token: string): string {
  if (token.length === 0) {
    throw new Error("Credential must not be empty");
  }
  if (token.length > 8192) {
    throw new Error("Credential too long");
  }
  if (!/^[\x21-\x7e]+$/.test(token)) {
    throw new Error("Invalid character in credential");
  }
  return token;
}

/** Strip known secrets, bearer credentials and control characters from text. */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[] = []): string {
  let out = text;
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out.replace(BEARER, "$1[redacted]").replace(CONTROL_CHARS_GLOBAL, " ");
}
