/**
 * Security guards, redaction and URL helpers of the AWS Route 53 Recovery
 * Readiness SDK.
 */
import type { CallOptions, PagedParams, PathParam, QueryValue } from "./types";

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Error thrown when a request target, header or payload fails a security check. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

/** Error thrown when a request is aborted by the caller or by the timeout. */
export class AbortError extends Error {
  readonly timedOut: boolean;

  constructor(message: string, timedOut: boolean) {
    super(message);
    this.name = "AbortError";
    this.timedOut = timedOut;
  }
}

/** Per-request knobs of the generic send function. */
export interface SendOptions extends CallOptions {
  readonly path?: Readonly<Record<string, PathParam>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
}

/** One path template split into literal parts and parameter names. */
export interface CompiledTemplate {
  readonly parts: readonly string[];
  readonly params: readonly string[];
}

/** Default AWS host suffix for commercial partitions. */
export const DEFAULT_HOST_SUFFIX = ".amazonaws.com";
/** AWS host suffix for the China partition. */
export const DEFAULT_HOST_SUFFIX_CN = ".amazonaws.com.cn";
/** Host label prefix of the Recovery Readiness service. */
export const READINESS_HOST_PREFIX = "route53-recovery-readiness.";
/** Shape of a valid AWS region name. */
export const REGION_PATTERN = /^[a-z]{2}(?:-gov|-iso[a-z]?)?-[a-z]+-\d$/;
/** Control characters that must never reach a header, path or query. */
export const CRLF_PATTERN = /[\r\n\0]/;
/** Traversal sequences (plain or percent-encoded) rejected in path values. */
export const ENCODED_TRAVERSAL_PATTERN = /(?:%2e|%2f|%5c|\.\.)/i;
/** Characters allowed in an HTTP header name. */
export const HEADER_NAME_PATTERN = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
/** Maximum accepted object nesting depth of a request payload. */
export const MAX_NESTING = 16;
/** Maximum serialized request payload size in bytes. */
export const MAX_BODY_BYTES = 1_048_576;
/** Maximum characters of a redacted text preview. */
export const MAX_TEXT_PREVIEW = 512;
/** Maximum length of a single query parameter value. */
export const MAX_QUERY_VALUE = 2_048;
/** Upper bound of a server-provided `Retry-After` delay in milliseconds. */
export const MAX_RETRY_AFTER_MS = 2_000;
/** Keys that would enable prototype pollution when copied. */
export const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
/** Field names whose values are treated as credentials. */
export const SENSITIVE_KEY_PATTERN =
  /(token|secret|password|passwd|credential|authorization|signature|api[-_]?key|cookie)/i;
/** Marker written in place of a credential. */
export const REDACTED = "[REDACTED]";

const TEMPLATES = new Map<string, CompiledTemplate>();
const KEYS = new Map<string, string>();

/** Percent-encodes `key` once and reuses the result. */
export function encodedKey(key: string): string {
  const cached = KEYS.get(key);
  if (cached !== undefined) {
    return cached;
  }
  const encoded = encodeURIComponent(key);
  KEYS.set(key, encoded);
  return encoded;
}

/** Splits `{name}` placeholders of a template (dropping any `#fragment`). */
export function compileTemplate(template: string): CompiledTemplate {
  const hash = template.indexOf("#");
  const raw = hash >= 0 ? template.slice(0, hash) : template;
  const parts: string[] = [];
  const params: string[] = [];
  let last = 0;
  let index = 0;
  while (index < raw.length) {
    if (raw.charCodeAt(index) === 123) {
      const close = raw.indexOf("}", index + 1);
      if (close > index) {
        parts.push(raw.slice(last, index));
        params.push(raw.slice(index + 1, close));
        last = close + 1;
        index = close + 1;
        continue;
      }
    }
    index += 1;
  }
  parts.push(raw.slice(last));
  return { parts, params };
}

/** Cached {@link compileTemplate}. */
export function templateFor(template: string): CompiledTemplate {
  const cached = TEMPLATES.get(template);
  if (cached !== undefined) {
    return cached;
  }
  const compiled = compileTemplate(template);
  TEMPLATES.set(template, compiled);
  return compiled;
}

/** True when `host` is a Recovery Readiness endpoint of any AWS partition. */
export function isDefaultHost(host: string): boolean {
  const name = host.toLowerCase();
  if (!name.endsWith(DEFAULT_HOST_SUFFIX) && !name.endsWith(DEFAULT_HOST_SUFFIX_CN)) {
    return false;
  }
  const suffix = name.endsWith(DEFAULT_HOST_SUFFIX_CN) ? DEFAULT_HOST_SUFFIX_CN : DEFAULT_HOST_SUFFIX;
  const label = name.slice(0, name.length - suffix.length);
  if (!label.startsWith(READINESS_HOST_PREFIX)) {
    return false;
  }
  const region = label.slice(READINESS_HOST_PREFIX.length);
  return region.length > 0 && REGION_PATTERN.test(region);
}

/** True when `host` is the service endpoint or an explicitly trusted host. */
export function hostAllowed(host: string, extra: readonly string[]): boolean {
  if (isDefaultHost(host)) {
    return true;
  }
  const name = host.toLowerCase();
  for (const entry of extra) {
    if (entry.toLowerCase() === name) {
      return true;
    }
  }
  return false;
}

/** Returns `region` when it is well formed, else throws. */
export function regionCheck(region: string): string {
  if (!REGION_PATTERN.test(region)) {
    throw new SecurityError(`Invalid AWS region: ${region}`);
  }
  return region;
}

/** Rejects keys that would pollute a prototype. */
export function keySafe(key: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new SecurityError(`Prototype pollution attempt blocked: ${key}`);
  }
}

/** Rejects CRLF injection and malformed header names. */
export function checkHeader(name: string, value: string): void {
  if (CRLF_PATTERN.test(name) || CRLF_PATTERN.test(value)) {
    throw new SecurityError("Invalid CRLF sequence in header value");
  }
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new SecurityError(`Invalid header name: ${name}`);
  }
}

/** Replace credential-bearing fields of a parsed response with a marker. */
export function redact(value: unknown, depth = 0): unknown {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (depth > 4) {
    return REDACTED;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 32).map((item) => redact(item, depth + 1));
  }
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    out[key] = SENSITIVE_KEY_PATTERN.test(key) ? REDACTED : redact(item, depth + 1);
  }
  return out;
}

/** Scrub credentials from free-form text, then truncate what is left. */
export function redactText(text: string): string {
  const scrubbed = text
    .replace(/(X-Amz-(?:Security-Token|Credential|Signature)=?)[^\s&,;"']+/gi, `$1${REDACTED}`)
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/-]+=*/gi, `$1${REDACTED}`)
    .replace(/(AKIA[0-9A-Z]{12})[0-9A-Z]{4}/g, `$1${REDACTED}`)
    .replace(
      /("\w*(?:token|secret|password|credential|authorization|signature)\w*"\s*:\s*)"?[^",}]*/gi,
      `$1"${REDACTED}"`
    );
  return scrubbed.length > MAX_TEXT_PREVIEW
    ? `${scrubbed.slice(0, MAX_TEXT_PREVIEW)}[TRUNCATED ${scrubbed.length - MAX_TEXT_PREVIEW}]`
    : scrubbed;
}

/** Rejects forbidden keys and over-deep payloads. */
export function deepKeys(value: unknown, depth = 0): void {
  if (depth > MAX_NESTING) {
    throw new SecurityError(`Payload nesting exceeds ${MAX_NESTING} levels`);
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      deepKeys(value[index], depth + 1);
    }
    return;
  }
  for (const key in value as Record<string, unknown>) {
    keySafe(key);
    deepKeys((value as Record<string, unknown>)[key], depth + 1);
  }
}

/** Validates and serializes a request body, or returns undefined. */
export function bodyOf(body: unknown): string | undefined {
  if (body === undefined) {
    return undefined;
  }
  deepKeys(body);
  const text = JSON.stringify(body);
  if (text.length > MAX_BODY_BYTES) {
    throw new RangeError(`Request payload exceeds ${MAX_BODY_BYTES} bytes`);
  }
  return text;
}

/** Encodes one path parameter, rejecting empty, long and unsafe values. */
export function segment(key: string, value: PathParam): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new TypeError(`${key} is required`);
  }
  if (key.endsWith("Name") && raw.length > 64) {
    throw new RangeError(`${key} must be at most 64 characters`);
  }
  if (CRLF_PATTERN.test(raw)) {
    throw new SecurityError("Invalid CRLF sequence in path parameter");
  }
  if (raw.indexOf("\\") >= 0 || ENCODED_TRAVERSAL_PATTERN.test(raw)) {
    throw new SecurityError(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Validates one query parameter value. */
export function queryValue(key: string, value: string): string {
  if (CRLF_PATTERN.test(value)) {
    throw new SecurityError(`Invalid CRLF sequence in query parameter: ${key}`);
  }
  if (value.length > MAX_QUERY_VALUE) {
    throw new RangeError(`Query parameter ${key} is too long`);
  }
  return value;
}

/** Throws unless `value` is non-empty and within `max` characters. */
export function required(label: string, value: string, max = 0): void {
  if (value.length === 0) {
    throw new TypeError(`${label} is required`);
  }
  if (max > 0 && value.length > max) {
    throw new RangeError(`${label} must be at most ${max} characters`);
  }
}

/** Validates the `AWS::<service>::<type>` shape of a resource set type. */
export function setType(value: string): void {
  if (!/^AWS::[A-Za-z0-9]+::[A-Za-z0-9]+$/.test(value)) {
    throw new TypeError("resourceSetType must match AWS::<service>::<type>");
  }
}

/** Turns the tag keys of `UntagResource` into a repeated query parameter. */
export function tagQuery(tagKeys: readonly string[]): Record<string, QueryValue> {
  if (tagKeys.length === 0) {
    throw new TypeError("tagKeys is required");
  }
  return { tagKeys };
}

/** Validates the paging window of a list or status call. */
export function checkPage(p: PagedParams): void {
  if (p.maxResults !== undefined && (!Number.isInteger(p.maxResults) || p.maxResults < 1 || p.maxResults > 1e3)) {
    throw new RangeError("maxResults must be an integer between 1 and 1000");
  }
}

/** Appends one query parameter, repeating arrays and dropping empty values. */
export function appendQuery(target: string, key: string, value: QueryValue): string {
  if (value === undefined || value === null || value === "") {
    return target;
  }
  keySafe(key);
  const separator = target.indexOf("?") >= 0 ? "&" : "?";
  const name = encodedKey(key);
  if (Array.isArray(value)) {
    let next = target;
    for (const item of value) {
      next += `${next.indexOf("?") >= 0 ? "&" : "?"}${name}=${encodeURIComponent(
        queryValue(key, String(item))
      )}`;
    }
    return next;
  }
  return `${target}${separator}${name}=${encodeURIComponent(queryValue(key, String(value)))}`;
}

/** Per-call options: paging query (validated), path parameters, headers and signal. */
export function opts(p: PagedParams, path?: Readonly<Record<string, PathParam>>): SendOptions {
  checkPage(p);
  return {
    path,
    query: {
      maxResults: p.maxResults,
      nextToken: p.nextToken,
      MaxResults: p.MaxResults,
      NextToken: p.NextToken,
    },
    headers: p.headers,
    signal: p.signal,
  };
}
