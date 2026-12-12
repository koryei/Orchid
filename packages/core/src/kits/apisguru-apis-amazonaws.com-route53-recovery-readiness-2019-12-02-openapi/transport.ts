/**
 * Request engine of the AWS Route 53 Recovery Readiness SDK.
 *
 * Owns base URL validation (SSRF), header hygiene, safe path expansion,
 * payload hardening, redaction, timeouts, abort forwarding and retries.
 */
import type { ClientOptions, FetchLike, PathParam, QueryValue } from "./types";
import {
  AbortError,
  ApiError,
  SecurityError,
  appendQuery,
  bodyOf,
  checkHeader,
  hostAllowed,
  MAX_RETRY_AFTER_MS,
  redact,
  redactText,
  regionCheck,
  segment,
  templateFor,
  type SendOptions,
} from "./security";

/** Statuses worth retrying: throttling plus transient server failures. */
const RETRYABLE = new Set([429, 500, 502, 503, 504]);

/** Resolved origin and path prefix of the configured base URL. */
interface BaseInfo {
  readonly origin: string;
  readonly prefix: string;
}

/** Waits `ms`, rejecting early when the caller aborts. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new AbortError("Request aborted during backoff", false));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new AbortError("Request aborted during backoff", false));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Parses a response body, rejecting malformed JSON on a successful status. */
function payload(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, redactText(text));
    }
    return redactText(text);
  }
}

/**
 * Transport for AWS Route 53 Recovery Readiness.
 *
 * One generic {@link send} drives every endpoint, so the per-operation
 * surface stays a thin wrapper instead of a hand-written method.
 */
export class RecoveryReadinessTransport {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly allowedHosts: readonly string[];
  private baseInfoCache: BaseInfo | undefined;
  private headerCache: Record<string, string> | undefined;
  private headerCacheWithBody: Record<string, string> | undefined;

  constructor(options: ClientOptions = {}) {
    this.region = regionCheck(options.region ?? "us-east-1");
    this.baseUrl = options.baseUrl ?? `https://route53-recovery-readiness.${this.region}.amazonaws.com`;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.allowedHosts = options.allowedHosts ?? [];
  }

  private baseInfo(): BaseInfo {
    const cached = this.baseInfoCache;
    if (cached !== undefined) {
      return cached;
    }
    const trimmed = this.baseUrl.replace(/\/+$/, "");
    const origin = new URL(trimmed);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new SecurityError(`Unsupported protocol: ${origin.protocol}`);
    }
    if (origin.username || origin.password) {
      throw new SecurityError("Userinfo in base URL is not allowed");
    }
    if (!hostAllowed(origin.hostname, this.allowedHosts)) {
      throw new SecurityError(`Untrusted host blocked (SSRF): ${origin.hostname}`);
    }
    const info: BaseInfo = { origin: origin.origin, prefix: origin.pathname.replace(/\/+$/, "") };
    this.baseInfoCache = info;
    return info;
  }

  private baseHeaders(): Record<string, string> {
    const cached = this.headerCache;
    if (cached !== undefined) {
      return cached;
    }
    const out: Record<string, string> = {};
    for (const key in this.headers) {
      const value = this.headers[key];
      if (value === undefined) {
        continue;
      }
      checkHeader(key, value);
      out[key] = value;
    }
    out.Accept = "application/json";
    this.headerCache = out;
    return out;
  }

  private headersFor(
    extra: Readonly<Record<string, string>> | undefined,
    hasBody: boolean
  ): Record<string, string> {
    if (extra === undefined) {
      if (!hasBody) {
        return this.baseHeaders();
      }
      let cached = this.headerCacheWithBody;
      if (cached === undefined) {
        cached = { ...this.baseHeaders(), "Content-Type": "application/json" };
        this.headerCacheWithBody = cached;
      }
      return cached;
    }
    const merged: Record<string, string> = { ...this.baseHeaders() };
    for (const key in extra) {
      const value = extra[key];
      if (value === undefined) {
        continue;
      }
      checkHeader(key, value);
      merged[key] = value;
    }
    if (hasBody) {
      merged["Content-Type"] = "application/json";
    }
    return merged;
  }

  /** Expands a path template and appends the query into an absolute URL. */
  target(
    pathTemplate: string,
    path: Readonly<Record<string, PathParam>>,
    query: Readonly<Record<string, QueryValue>>
  ): string {
    const base = this.baseInfo();
    const template = templateFor(pathTemplate);
    const parts = template.parts;
    const params = template.params;
    let rel = parts[0] ?? "";
    for (let index = 0; index < params.length; index += 1) {
      const key = params[index] ?? "";
      const value = path[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      rel += segment(key, value) + (parts[index + 1] ?? "");
    }
    if (!rel.startsWith("/")) {
      rel = `/${rel}`;
    }
    if (rel.charCodeAt(1) === 47) {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    let target = `${base.origin}${base.prefix}${rel}`;
    for (const key in query) {
      target = appendQuery(target, key, query[key]);
    }
    return target;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    path: Readonly<Record<string, PathParam>> = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    return new URL(this.target(pathTemplate, path, query));
  }

  /** Delay before the next attempt: a bounded Retry-After or linear backoff. */
  private retryDelay(attempt: number, retryAfter: string | null): number {
    const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1e3, MAX_RETRY_AFTER_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** Sends one request, retrying transient failures with bounded backoff. */
  async send<T>(method: string, path: string, o: SendOptions = {}): Promise<T> {
    const target = this.target(path, o.path ?? EMPTY_PATH, o.query ?? EMPTY_QUERY);
    const body = bodyOf(o.body);
    const headers = this.headersFor(o.headers, body !== undefined);
    if (o.signal?.aborted) {
      throw new AbortError("Request aborted before dispatch", false);
    }

    for (let attempt = 0; ; attempt += 1) {
      const last = attempt >= this.maxRetries;
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forward = (): void => controller.abort();
      o.signal?.addEventListener("abort", forward, { once: true });
      try {
        const response = await this.fetchFn(target, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const data = payload(await response.text(), response.ok);
        if (response.ok) {
          return data as T;
        }
        if (!last && RETRYABLE.has(response.status)) {
          await sleep(this.retryDelay(attempt, response.headers.get("Retry-After")), o.signal);
          continue;
        }
        throw new ApiError(
          redactText(`HTTP ${response.status} for ${method} ${path}`),
          response.status,
          redact(data)
        );
      } catch (error) {
        if (
          error instanceof ApiError ||
          error instanceof SecurityError ||
          error instanceof AbortError ||
          last
        ) {
          throw error;
        }
        if (o.signal?.aborted) {
          throw new AbortError("Request aborted by caller", false);
        }
        if (timedOut) {
          await sleep(this.retryDelay(attempt, null), o.signal);
          continue;
        }
        await sleep(this.retryDelay(attempt, null), o.signal);
      } finally {
        clearTimeout(timer);
        o.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

const EMPTY_PATH: Readonly<Record<string, PathParam>> = Object.freeze({});
const EMPTY_QUERY: Readonly<Record<string, QueryValue>> = Object.freeze({});
