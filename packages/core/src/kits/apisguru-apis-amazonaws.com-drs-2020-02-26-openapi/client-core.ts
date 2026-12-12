/**
 * Transport core of the AWS Elastic Disaster Recovery (DRS) SDK.
 *
 * Origin-locked URL building, header and payload hardening, timeouts, abort
 * signals, bounded retry with `Retry-After` support and typed errors live here
 * so each package keeps only its endpoint table and its thin typed wrappers.
 */
import {
  DEFAULT_RETRY_POLICY,
  abortReason,
  abortableSleep,
  backoffDelay,
  parseRetryAfter,
} from "./transport";
import {
  assertSafeHeader,
  assertSafeJson,
  assertSafePathParam,
  assertSafeQueryValue,
  assertSafeRegion,
  redactSecrets,
} from "./guards";
import type {
  DrsClientConfig,
  JsonObject,
  QueryOptions,
  RequestOptions,
  Signer,
} from "./types";

/** Error thrown for every non-2xx response. */
export class DrsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "DrsApiError";
    this.status = status;
    this.body = body;
  }
}

/** Error thrown when a request exceeds `timeoutMs`. */
export class DrsTimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = "DrsTimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://drs.${DEFAULT_REGION}.amazonaws.com`;
export const DEFAULT_TIMEOUT_MS = 15_000;

/** Parses a response body: JSON when possible, `undefined` when empty. */
function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Fills `{param}` placeholders, validating each value before it is encoded. */
function fillPath(path: string, params: Record<string, string> | undefined): string {
  const filled = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params?.[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(assertSafePathParam(key, value));
  });
  const relative = filled.startsWith("/") ? filled : `/${filled}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return relative;
}

function appendQuery(url: URL, query: QueryOptions | undefined): void {
  if (query === undefined) {
    return;
  }
  if (query.maxResults !== undefined) {
    url.searchParams.set("maxResults", assertSafeQueryValue("maxResults", String(query.maxResults)));
  }
  if (query.nextToken !== undefined && query.nextToken !== "") {
    url.searchParams.set("nextToken", assertSafeQueryValue("nextToken", query.nextToken));
  }
  for (const key of query.tagKeys ?? []) {
    url.searchParams.append("tagKeys", assertSafeQueryValue("tagKeys", key));
  }
}

/**
 * Builds an absolute request URL, refusing anything that escapes the
 * configured origin so a hostile path parameter cannot cause SSRF.
 */
export function buildRequestUrl(
  baseUrl: string,
  path: string,
  pathParams?: Record<string, string>,
  query?: QueryOptions
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username !== "" || base.password !== "") {
    throw new Error("Refusing to send credentials embedded in the base URL");
  }
  const relative = fillPath(path, pathParams);
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  appendQuery(url, query);
  return url.toString();
}

/** Everything a single SDK operation may carry besides the path and method. */
export interface SendOptions {
  pathParams?: Record<string, string>;
  query?: QueryOptions;
  body?: JsonObject;
}

/** Outcome of a single HTTP attempt. */
type AttemptOutcome =
  | { readonly ok: true; readonly value: unknown }
  | { readonly ok: false; readonly error: unknown; readonly retryAfterMs: number | null };

/** Whether a failed attempt may be retried. */
function isRetryable(error: unknown): boolean {
  if (error instanceof DrsApiError) {
    return DEFAULT_RETRY_POLICY.retryableStatuses.includes(error.status);
  }
  if (error instanceof DrsTimeoutError) {
    return true;
  }
  return !(error instanceof Error && (error.name === "AbortError" || error.name === "DrsAbortError"));
}

/** Validates every header of a record before it reaches `Headers`. */
function safeHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeader(name, value);
    out[name] = value;
  }
  return out;
}

/**
 * Client core for AWS Elastic Disaster Recovery.
 *
 * Transport concerns (origin locking, timeouts, abort signals and retry with
 * backoff) live in one place so every endpoint method stays a thin typed
 * wrapper.
 */
export class DrsHttpClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly signer: Signer | undefined;

  constructor(config: DrsClientConfig = {}) {
    const region = assertSafeRegion(config.region ?? DEFAULT_REGION);
    this.baseUrl = (config.baseUrl ?? `https://drs.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = safeHeaders({
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    });
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = Math.max(0, config.maxRetries ?? DEFAULT_RETRY_POLICY.maxRetries);
    this.signal = config.signal;
    this.signer = config.signer;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string, pathParams?: Record<string, string>, query?: QueryOptions): string {
    return buildRequestUrl(this.baseUrl, path, pathParams, query);
  }

  /** Runs one HTTP attempt with its own timeout and abort wiring. */
  private async attempt(
    operationId: string,
    method: string,
    url: string,
    payload: string | undefined,
    options: RequestOptions | undefined,
    external: AbortSignal | undefined
  ): Promise<AttemptOutcome> {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort(new DrsTimeoutError(this.timeoutMs));
    }, this.timeoutMs);
    const onAbort = (): void => {
      controller.abort(external === undefined ? undefined : abortReason(external));
    };
    external?.addEventListener("abort", onAbort, { once: true });
    try {
      const headerRecord: Record<string, string> = { ...this.defaultHeaders };
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        assertSafeHeader(key, value);
        headerRecord[key] = value;
      }
      if (this.signer !== undefined) {
        const signed = await this.signer({ method, url, headers: headerRecord, body: payload });
        for (const [key, value] of Object.entries(signed)) {
          assertSafeHeader(key, value);
          headerRecord[key] = value;
        }
      }
      const response = await this.fetchImpl(url, {
        method,
        headers: new Headers(headerRecord),
        body: payload,
        signal: controller.signal,
      });
      const text = await response.text();
      const parsed = parseBody(text);
      if (!response.ok) {
        return {
          ok: false,
          error: new DrsApiError(
            redactSecrets(`HTTP ${response.status} for ${operationId}`),
            response.status,
            parsed
          ),
          retryAfterMs: parseRetryAfter(response.headers.get("Retry-After")),
        };
      }
      if (text.length > 0 && typeof parsed === "string") {
        return {
          ok: false,
          error: new DrsApiError(`Malformed JSON response for ${operationId}`, response.status, text),
          retryAfterMs: null,
        };
      }
      return { ok: true, value: parsed };
    } catch (error) {
      const reason: unknown = controller.signal.reason;
      if (controller.signal.aborted && reason instanceof DrsTimeoutError) {
        return { ok: false, error: reason, retryAfterMs: null };
      }
      return { ok: false, error, retryAfterMs: null };
    } finally {
      clearTimeout(timer);
      external?.removeEventListener("abort", onAbort);
    }
  }

  /** Executes one operation with the configured retry budget. */
  async invoke<T>(
    operationId: string,
    method: string,
    path: string,
    sendOptions?: SendOptions,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, sendOptions?.pathParams, sendOptions?.query);
    const body = sendOptions?.body;
    if (body !== undefined) {
      assertSafeJson(body);
    }
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external: AbortSignal | undefined = options?.signal ?? this.signal;
    let lastError: unknown = undefined;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (external !== undefined && external.aborted) {
        throw abortReason(external);
      }
      const outcome = await this.attempt(operationId, method, url, payload, options, external);
      if (outcome.ok) {
        return outcome.value as T;
      }
      lastError = outcome.error;
      if (external !== undefined && external.aborted) {
        throw abortReason(external);
      }
      if (attempt >= this.maxRetries || !isRetryable(outcome.error)) {
        break;
      }
      await abortableSleep(
        backoffDelay(attempt, DEFAULT_RETRY_POLICY, outcome.retryAfterMs),
        external
      );
    }
    throw lastError;
  }
}
