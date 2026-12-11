/**
 * Guards shared by the CodeBuild SDK transport.
 *
 * Every value that can reach a URL, a header or an error is treated as
 * untrusted. Operation ids, regions and base URLs are validated here, header
 * pairs are checked for CRLF smuggling, and credential-shaped fragments are
 * scrubbed from anything attached to a thrown error.
 */
import { assertSafeHeader, encodePathParam, redactBody } from "@factory/core";

/** AWS JSON operation ids: a letter followed by word characters. */
const OPERATION_ID = /^[A-Za-z][A-Za-z0-9]{0,63}$/;

/** AWS region names such as `us-east-1` or `us-gov-west-1`. */
const REGION = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Header names whose values carry credentials. */
const SECRET_HEADER = /(authorization|token|secret|password|credential|api[-_]?key)/i;

/** Keys that can rewrite an object prototype when merged. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Validates an operation id before it is interpolated into the request path or
 * the `X-Amz-Target` header.
 *
 * @throws Error for an empty or hostile id (the id is never echoed back).
 */
export function assertOperationId(operationId: string): string {
  if (!OPERATION_ID.test(operationId)) {
    throw new Error("Unsafe operation id");
  }
  return operationId;
}

/**
 * Encodes one path parameter, refusing traversal and control characters.
 *
 * @throws Error for an empty or hostile value.
 */
export function sanitizePathParam(value: string | number | boolean): string {
  return encodePathParam(value);
}

/**
 * Validates an AWS region before it becomes part of the default host name, so
 * a region like `evil.example.com` cannot redirect requests to a foreign
 * origin.
 *
 * @throws Error for a region containing dots, slashes or other separators.
 */
export function sanitizeRegion(region: string): string {
  if (region.length > 32 || !REGION.test(region)) {
    throw new Error("Unsafe region name");
  }
  return region;
}

/**
 * Normalises a base URL: only `http:`/`https:` origins without embedded
 * credentials are accepted, and trailing slashes are stripped.
 *
 * @throws Error for a non-HTTP scheme or an URL carrying user info.
 */
export function sanitizeBaseUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported base URL protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  return `${url.origin}${url.pathname}`.replace(/\/+$/, "");
}

/**
 * Rejects header names that are not RFC 7230 tokens and values carrying CR,
 * LF or NUL, which would split the request or smuggle a second header.
 *
 * @throws Error for a hostile header pair.
 */
export function assertSafeHeaders(headers: Record<string, string>): void {
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeader(name, value);
  }
}

/**
 * Credential-shaped fragments of the outgoing headers (whole values and their
 * whitespace-separated parts, e.g. the token of `Bearer <token>`), used to
 * scrub a server echo before it is attached to an error.
 */
export function secretFragments(headers: Headers): string[] {
  const out: string[] = [];
  headers.forEach((value, name) => {
    if (!SECRET_HEADER.test(name)) {
      return;
    }
    for (const part of [value, ...value.split(/\s+/)]) {
      if (part.length >= 8) {
        out.push(part);
      }
    }
  });
  return out;
}

function scrubText(text: string, secrets: readonly string[]): string {
  let out = text;
  for (const secret of secrets) {
    out = out.split(secret).join("[REDACTED]");
  }
  return out;
}

function scrub(value: unknown, secrets: readonly string[], depth: number): unknown {
  if (depth > 8) {
    return "[TRUNCATED]";
  }
  if (typeof value === "string") {
    return scrubText(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((item) => scrub(item, secrets, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      out[key] = scrub(child, secrets, depth + 1);
    }
    return out;
  }
  return value;
}

/**
 * Returns a copy of a parsed error body with credential-shaped keys, values
 * and echoed header secrets removed, safe to expose on an error.
 */
export function redactErrorBody(value: unknown, secrets: readonly string[]): unknown {
  return scrub(redactBody(value), secrets, 0);
}
