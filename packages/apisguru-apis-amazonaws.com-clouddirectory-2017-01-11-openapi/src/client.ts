/**
 * Zero-dependency TypeScript SDK for Amazon Cloud Directory (2017-01-11).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is one row of the route table; the client
 * methods are generated from that table so the bundle stays tiny.
 *
 * Hostile input is refused before it reaches the network: paths are
 * canonicalised against the configured origin, header names and values are
 * validated, prototype-polluting keys are stripped from bodies, oversized or
 * deeply nested payloads are rejected, and error messages are redacted.
 */
import type { TokenProvider } from "./auth";
import type { QueryValue } from "./query";
import { RETRYABLE_STATUS, isAborted, retryDelayMs, sleep } from "./retry";
import { API_PREFIX, OPERATIONS, SDK_ENDPOINTS, type OperationId, type OperationRow } from "./routes";
import {
  CloudDirectorySecurityError,
  assertHeaderSafe,
  assertInputLimits,
  assertRelativePath,
  assertSameOrigin,
  redactSecrets,
  redactValue,
  stripUnsafeKeys,
} from "./safety";
import type { OperationRequest, OperationResponse } from "./shapes";
import type { CallOptions, CloudDirectoryClientConfig, JsonObject } from "./types";

/** Default AWS region used when the configuration omits one. */
export const DEFAULT_REGION = "us-east-1";
/** First backoff delay for retried requests. */
export const DEFAULT_RETRY_BASE_DELAY_MS = 50;
/** Header carrying the directory ARN. */
export const DATA_PARTITION_HEADER = "x-amz-data-partition";
/** Header carrying the read consistency level. */
export const CONSISTENCY_HEADER = "x-amz-consistency-level";

/** Error thrown for every non-2xx response. */
export class CloudDirectoryApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CloudDirectoryApiError";
    this.status = status;
    this.body = body;
  }
}

/** Fully typed signature of one generated operation method. */
export interface OperationMethod<O extends OperationId> {
  (body: OperationRequest<O>, options?: CallOptions): Promise<OperationResponse<O>>;
}

/** Every generated operation method, keyed by its camelCase method name. */
export type OperationMethods = {
  readonly [O in OperationId as Uncapitalize<O>]: OperationMethod<O>;
};

/** Cloud Directory client: generated operation methods plus transport helpers. */
export interface CloudDirectoryClient extends OperationMethods {}

/** camelCase method name of an operation id (`GetFacet` becomes `getFacet`). */
export function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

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

/** Pagination fields mirrored from the body into the query string. */
const QUERY_KEYS = ["MaxResults", "NextToken"] as const;

/** Validates and normalises the configured endpoint, rejecting userinfo. */
function normaliseBaseUrl(raw: string): string {
  const trimmed = raw.replace(/\/+$/, "");
  const parsed = new URL(trimmed);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new CloudDirectorySecurityError("Base URL must use http or https");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new CloudDirectorySecurityError("Base URL must not embed credentials");
  }
  return trimmed;
}

/**
 * Transport for Amazon Cloud Directory.
 *
 * Timeouts, abort signals, retry with backoff, pagination query forwarding and
 * directory headers live in one place; every operation method is generated
 * from the route table.
 */
export class CloudDirectoryClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly retryBaseDelayMs: number;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CloudDirectoryClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = normaliseBaseUrl(
      config.baseUrl ?? `https://clouddirectory.${region}.amazonaws.com`
    );
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.retryBaseDelayMs = config.retryBaseDelayMs ?? DEFAULT_RETRY_BASE_DELAY_MS;
    this.tokenProvider = config.tokenProvider;
    this.signal = config.signal;
  }

  /**
   * Resolves an API path against the configured base URL.
   *
   * Rejects absolute URLs, protocol-relative paths and any traversal segment
   * (plain or percent-encoded) so a caller-supplied path can neither escape
   * the API prefix nor retarget the request origin.
   */
  buildUrl(pathname: string, query: Record<string, QueryValue> = {}): URL {
    assertRelativePath(pathname);
    const base = new URL(`${this.baseUrl}/`);
    const url = new URL(pathname.replace(/^\//, ""), base);
    assertSameOrigin(url, base);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Sends one operation request, retrying transient failures. */
  private async request(
    row: OperationRow,
    body: JsonObject,
    options?: CallOptions
  ): Promise<unknown> {
    const { maxRetries, retryBaseDelayMs } = this;
    const safeBody = stripUnsafeKeys(body) as JsonObject;
    assertInputLimits(safeBody);
    const url = this.buildUrl(`${API_PREFIX}${row[2]}`);
    for (const key of QUERY_KEYS) {
      const value = safeBody[key];
      if (typeof value === "string" || typeof value === "number") {
        url.searchParams.set(key, String(value));
      }
    }
    const payload = JSON.stringify(safeBody);
    const external = options?.signal ?? this.signal;
    const extraHeaders = options?.headers ?? {};
    const authorization =
      this.tokenProvider === undefined ? undefined : await this.tokenProvider.getToken();
    const secrets: string[] = authorization === undefined ? [] : [authorization];

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      if (isAborted(external)) {
        throw new DOMException("The operation was aborted.", "AbortError");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.defaultHeaders)) {
          assertHeaderSafe(name, value);
          headers.set(name, value);
        }
        if (authorization !== undefined) {
          headers.set("Authorization", `Bearer ${authorization}`);
        }
        if (options?.directoryArn !== undefined) {
          assertHeaderSafe(DATA_PARTITION_HEADER, options.directoryArn);
          headers.set(DATA_PARTITION_HEADER, options.directoryArn);
        }
        if (options?.consistencyLevel !== undefined) {
          assertHeaderSafe(CONSISTENCY_HEADER, options.consistencyLevel);
          headers.set(CONSISTENCY_HEADER, options.consistencyLevel);
        }
        for (const [name, value] of Object.entries(extraHeaders)) {
          assertHeaderSafe(name, value);
          headers.set(name, value);
        }
        const response = await this.fetchImpl(url, {
          method: row[1],
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          await sleep(retryDelayMs(attempt, retryBaseDelayMs, response.headers.get("Retry-After")));
          continue;
        }
        throw new CloudDirectoryApiError(
          redactSecrets(`HTTP ${response.status} for ${row[0]}`, secrets),
          response.status,
          redactValue(parsed, secrets)
        );
      } catch (error) {
        if (
          error instanceof CloudDirectoryApiError ||
          error instanceof CloudDirectorySecurityError ||
          isAborted(external) ||
          controller.signal.aborted
        ) {
          throw error;
        }
        if (attempt < maxRetries) {
          await sleep(retryDelayMs(attempt, retryBaseDelayMs, null));
          continue;
        }
        if (error instanceof Error) {
          throw new Error(redactSecrets(error.message, secrets));
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw new Error(`Retries exhausted for ${row[0]}`);
  }
}

interface Transport {
  request(row: OperationRow, body: JsonObject, options?: CallOptions): Promise<unknown>;
}

const generated = CloudDirectoryClient.prototype as unknown as Record<string, unknown>;

for (const row of OPERATIONS) {
  generated[methodName(row[0])] = function operation(
    this: CloudDirectoryClient,
    body: JsonObject = {},
    options?: CallOptions
  ): Promise<unknown> {
    return (this as unknown as Transport).request(row, body, options);
  };
}

/** Creates a client with the given configuration. */
export function createClient(config: CloudDirectoryClientConfig = {}): CloudDirectoryClient {
  return new CloudDirectoryClient(config);
}

export { API_PREFIX, SDK_ENDPOINTS };
