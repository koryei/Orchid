/**
 * Request shaping and hardening helpers used by the SDK client.
 */
import type { LayerListParams, PagingParams, QueryValue } from "./options";
import { P } from "./spec";

const TD = /(?:^|[\\/])(?:\.{1,2})(?:[\\/]|$)|%2e|%2f|%5c|%252e/i;
const US = /[\\/\u0000-\u001f\u007f]/;
const HN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CR = /[\r\n\u0000]/;
const RD = "[redacted]";
const MAX_DEPTH = 32;
const MAX_NODES = 20_000;
const MAX_BYTES = 8 * 1024 * 1024;

/** Keys that would pollute a prototype if they were merged into an object. */
export const UK: ReadonlySet<string> = new Set<string>(["__proto__", "constructor", "prototype"]);

/** Reject CRLF (and NUL) injection in any header value. */
export function hv(value: string): string {
  if (CR.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens. */
export function hn(name: string): string {
  if (!HN.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Replace every occurrence of a live credential with a placeholder so that
 * error messages, logs and MCP tool results can never leak a token.
 */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join(RD);
    }
  }
  return out;
}

/** Resolve after `ms` milliseconds, or reject as soon as `signal` aborts. */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (ms <= 0) {
      resolve();
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error("Request aborted"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    if (signal?.aborted) {
      clearTimeout(timer);
      reject(new Error("Request aborted"));
      return;
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Parse a response body as JSON, falling back to the raw text. */
export function parseBody(text: string): unknown {
  try {
    return text ? (JSON.parse(text) as unknown) : undefined;
  } catch {
    return text;
  }
}

/**
 * Reject prototype-pollution payloads (`__proto__`, `constructor`,
 * `prototype`) and oversized / deeply nested JSON before anything is
 * serialised or merged into an object.
 */
export function assertSafeJson(value: unknown, label = "payload"): void {
  const bytes = JSON.stringify(value) ?? "";
  if (bytes.length > MAX_BYTES) {
    throw new Error(`Refusing oversized ${label} (${bytes.length} bytes)`);
  }
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let seen = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const { node, depth } = entry;
    seen += 1;
    if (seen > MAX_NODES) {
      throw new Error(`Refusing oversized ${label} (too many nodes)`);
    }
    if (depth > MAX_DEPTH) {
      throw new Error(`Refusing deeply nested ${label}`);
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: depth + 1 });
      }
    } else if (node !== null && typeof node === "object") {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (UK.has(key)) {
          throw new Error(`Refusing unsafe key in ${label}: ${key}`);
        }
        stack.push({ node: record[key], depth: depth + 1 });
      }
    }
  }
}

/** Validate and decode one path parameter into a single safe segment. */
export function safeSegment(key: string, value: string): string {
  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    throw new Error(`Malformed path parameter: ${key}`);
  }
  if (TD.test(value) || US.test(decoded) || TD.test(decoded) || decoded === "." || decoded === "..") {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  return decoded;
}

/** Validate the configured API root (credentials, protocol, query, fragment). */
export function parseBaseUrl(baseUrl: string): void {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  if (url.search.length > 0 || url.hash.length > 0) {
    throw new Error("Base URL must not carry a query string or fragment");
  }
}

function limitHeader(limit: number | undefined): string | undefined {
  if (limit === undefined) {
    return undefined;
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new Error("xLimit must be an integer between 1 and 100");
  }
  return String(limit);
}

function pagingHeaders(p: PagingParams): Record<string, string | undefined> {
  return { "X-Next-Token": p.xNextToken, "X-Limit": limitHeader(p.xLimit) };
}

/** Everything one request needs beyond method and path. */
export interface SendOptions {
  q?: Record<string, QueryValue>;
  h?: Record<string, string | undefined>;
  j?: unknown;
  b?: BodyInit;
  s?: AbortSignal;
}

/**
 * Build one request from a table row.
 *
 * `args` are the positional arguments of the generated method: path
 * parameters in template order, then an optional JSON body, an optional
 * `BodyInit` (chunked upload only), an optional params object and finally an
 * optional `RequestOptions`.
 */
export function shape(flags: number, template: string, args: readonly unknown[]): { path: string; o: SendOptions } {
  const o: SendOptions = {};
  let index = 0;
  const path = template.replace(P, (_match, key: string) => {
    const value = String(args[index]);
    index += 1;
    if (value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(safeSegment(key, hv(value)));
  });
  if (flags & 1) {
    o.j = args[index];
    index += 1;
  }
  if (flags & 64) {
    o.b = args[index] as BodyInit;
    index += 1;
  }
  const hasParams = (flags & 238) !== 0;
  const p = (hasParams ? (args[index] ?? {}) : {}) as Record<string, unknown>;
  if (hasParams) {
    index += 1;
  }
  if (flags & 2) {
    o.h = pagingHeaders(p as PagingParams);
    o.q = { fieldName: p.fieldName as string | undefined };
  } else if (flags & 4) {
    o.h = { Accept: (p.accept as string | undefined) ?? "application/json", ...pagingHeaders(p as LayerListParams) };
    o.q = {
      resourceOwnerId: p.resourceOwnerId as string | undefined,
      occurredAfter: p.occurredAfter as string | undefined,
      occurredBefore: p.occurredBefore as string | undefined,
      updatedAfter: p.updatedAfter as string | undefined,
    };
  } else if (flags & 8) {
    o.h = { Accept: (p.accept as string | undefined) ?? "*/*", Range: p.range as string | undefined };
  } else if (flags & 128) {
    o.q = p as Record<string, QueryValue>;
  } else if (flags & 32) {
    o.h = { "X-Recipient-Email": p.recipientEmail as string | undefined };
  }
  if (flags & 64) {
    o.h = {
      "Content-Range": p.contentRange as string,
      "Content-Type": (p.contentType as string | undefined) ?? "application/octet-stream",
    };
    o.s = p.signal as AbortSignal | undefined;
  } else {
    o.s = (args[index] as { signal?: AbortSignal } | undefined)?.signal;
  }
  return { path, o };
}
