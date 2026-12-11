/**
 * Zero-dependency TypeScript SDK for Amazon Route 53 Domains (2014-05-15).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests follow the AWS JSON 1.1 protocol: every operation
 * is a POST to the service root with an `X-Amz-Target` header naming the
 * operation and a JSON body.
 *
 * The 34 operations are described once in `operations.ts`; one generic request
 * function serves them all, which keeps the shipped bundle tiny.
 */
import { OPERATION_IDS, PAGINATED, methodName } from "./operations";
import { appendQuery } from "./query";
import {
  collectSecrets,
  redactJson,
  redactSecrets,
  sanitizeHeaders,
  sanitizeJson,
} from "./security";
import type {
  ApiResult,
  EndpointSpec,
  JsonObject,
  RequestOptions,
  Route53DomainsClientConfig,
  SdkMethods,
} from "./types";
import { resolveSameOrigin } from "./url";

export { OPERATION_IDS } from "./operations";
export type { OperationName } from "./operations";
export type {
  ApiResult,
  CheckDomainAvailabilityRequest,
  EndpointSpec,
  JsonObject,
  RenewDomainRequest,
  RequestOptions,
  Route53DomainsClientConfig,
  SdkMethods,
} from "./types";

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://route53domains.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "Route53Domains_v20140515";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Longest backoff a single retry may wait, in milliseconds. */
const MAX_BACKOFF_MS = 2000;

/** Error thrown for every non-2xx response. */
export class Route53DomainsApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "Route53DomainsApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

/** Path of one operation, including its `X-Amz-Target` selector. */
export function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: targetPath(operationId),
  operationId,
}));

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && "__type" in body) {
    const raw = (body as Record<string, unknown>)["__type"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return at < 0 ? raw : raw.slice(at + 1);
    }
  }
  return undefined;
}

/** Sleeps for `ms`, rejecting immediately when `signal` aborts. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted === true) {
      reject(new Error("The operation was aborted"));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error("The operation was aborted"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Converts a `Retry-After` header to milliseconds.
 *
 * Accepts both documented forms: delay-seconds (`"1"`) and an HTTP-date
 * (`"Wed, 21 Oct 2015 07:28:00 GMT"`). Anything unparsable or negative yields
 * `null`, and everything is clamped to `MAX_BACKOFF_MS` so a hostile header
 * cannot stall a caller.
 */
export function parseRetryAfter(raw: string | null, nowMs: number = Date.now()): number | null {
  if (raw === null) {
    return null;
  }
  const text = raw.trim();
  if (text.length === 0) {
    return null;
  }
  const seconds = Number(text);
  if (Number.isFinite(seconds)) {
    if (seconds < 0) {
      return null;
    }
    return Math.min(seconds * 1000, MAX_BACKOFF_MS);
  }
  const at = Date.parse(text);
  if (Number.isNaN(at)) {
    return null;
  }
  return Math.min(Math.max(at - nowMs, 0), MAX_BACKOFF_MS);
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const hinted = parseRetryAfter(retryAfter);
  if (hinted !== null) {
    return hinted;
  }
  return Math.min(baseDelayMs * (attempt + 1), MAX_BACKOFF_MS);
}

/**
 * Bounds-checks a request payload and drops prototype-polluting keys.
 *
 * @throws Error when the payload is too deep, too large or not JSON.
 */
export function preparePayload(body: JsonObject): JsonObject {
  return sanitizeJson(body) as JsonObject;
}

/**
 * Normalises caller headers: forbidden hop-by-hop names and prototype keys are
 * dropped, and CRLF-injected names or values are refused.
 *
 * @throws Error when a header name or value carries a control character.
 */
export function prepareHeaders(headers?: Record<string, string>): Record<string, string> {
  return sanitizeHeaders(headers);
}

/** Builds an error message and body that never contain a credential. */
export function safeErrorDetails(
  status: number,
  operationId: string,
  body: unknown,
  headers: Record<string, string>
): { message: string; body: unknown } {
  const secrets = collectSecrets(headers);
  return {
    message: redactSecrets(`HTTP ${status} for ${operationId}`, secrets),
    body: redactJson(body, secrets),
  };
}

function queryValue(value: unknown): string | number | undefined {
  return typeof value === "string" || typeof value === "number" ? value : undefined;
}

/**
 * Client for Amazon Route 53 Domains.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place; every operation method is a thin wrapper around {@link call}.
 */
export class Route53DomainsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: Route53DomainsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://route53domains.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...prepareHeaders(config.headers),
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = Math.max(0, Math.trunc(config.maxRetries ?? 2));
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: string): string {
    return targetPath(operationId);
  }

  /**
   * Dispatches one operation by id.
   *
   * Operations that document `MaxItems`/`Marker` query parameters carry them on
   * the URL in addition to the JSON body.
   */
  call(
    operationId: string,
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<ApiResult> {
    const query: Record<string, string | number | undefined> = {};
    if (PAGINATED.has(operationId)) {
      query["MaxItems"] = queryValue(body["MaxItems"]);
      query["Marker"] = queryValue(body["Marker"]);
    }
    return this.send<ApiResult>(operationId, body, options, query);
  }

  private async send<T>(
    operationId: string,
    body: JsonObject | undefined,
    options?: RequestOptions,
    query?: Record<string, string | number | undefined>
  ): Promise<T> {
    const path = appendQuery(this.operationPath(operationId), query ?? {});
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(preparePayload(body));
    const extraHeaders = prepareHeaders(options?.headers);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")), controller.signal);
          continue;
        }
        const details = safeErrorDetails(
          response.status,
          operationId,
          parsed,
          this.mergedHeaders(extraHeaders)
        );
        throw new Route53DomainsApiError(
          details.message,
          response.status,
          details.body,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof Route53DomainsApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null), external);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  private mergedHeaders(extra: Record<string, string>): Record<string, string> {
    return { ...this.defaultHeaders, ...extra };
  }
}

/** Instance surface of the client: transport core plus one method per operation. */
export interface Route53DomainsClient extends SdkMethods {}

type OperationMethod = (
  this: Route53DomainsClient,
  body?: JsonObject,
  options?: RequestOptions
) => Promise<ApiResult>;

const prototype = Route53DomainsClient.prototype as unknown as Record<string, unknown>;
for (const operationId of OPERATION_IDS) {
  const method: OperationMethod = function (body, options) {
    return this.call(operationId, body, options);
  };
  prototype[methodName(operationId)] = method;
}

/** Creates a client with the given configuration. */
export function createClient(config: Route53DomainsClientConfig = {}): Route53DomainsClient {
  return new Route53DomainsClient(config);
}
