/**
 * Request pipeline for signed AWS JSON 1.1 services.
 *
 * Every operation of such a service is an HTTP POST to the service root whose
 * selector travels in the `X-Amz-Target` header and whose payload is a JSON
 * body. This module owns the whole pipeline (origin locking, header
 * validation, bounded payloads and responses, timeouts, abort signals, retry
 * with backoff, optional SigV4 signing and error decoding) so a generated
 * package only declares its operation table and its domain types.
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers, TextDecoder
 * and AbortController.
 */
import { appendQueryParams, type HttpQueryParams } from "./origin-lock";
import {
  MAX_RESPONSE_BYTES,
  MAX_SAFE_DEPTH,
  TOO_DEEP_MESSAGE,
  assertHttpHeader,
  assertHttpHeaders,
  backoffForAttempt,
  jsonDepth,
  resolveServiceOrigin,
  sanitizeErrorBody,
  sanitizeJson,
  sleepMs,
} from "./aws-json-hardening";
import { signAwsRequest, type AwsCredentials } from "./aws-sigv4";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonRecord {
  [key: string]: unknown;
}

/** Per-call options accepted by every signed SDK method. */
export interface SignedRequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration of a {@link AwsJsonSignedClient}. */
export interface SignedClientConfig {
  baseUrl: string;
  region: string;
  /** SigV4 service name, for example `comprehend`. */
  service: string;
  /** `X-Amz-Target` prefix, for example `Comprehend_20171127`. */
  target: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  credentials?: AwsCredentials;
  /** Maximum response body size in bytes; defaults to {@link MAX_RESPONSE_BYTES}. */
  maxResponseBytes?: number;
}

/** Error thrown for every non-2xx response of a signed AWS JSON service. */
export class AwsSignedApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AwsSignedApiError";
    this.status = status;
    this.body = sanitizeErrorBody(body);
  }
}

/** Region values accepted by {@link assertRegion}. */
export function assertRegion(region: string): string {
  if (!/^[a-z0-9-]{1,32}$/.test(region)) {
    throw new Error("Invalid AWS region");
  }
  return region;
}

/** Parses a response body, truncating hostile deep documents. */
function parseBoundedBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(text);
    if (jsonDepth(parsed) > MAX_SAFE_DEPTH) {
      return "[TRUNCATED]";
    }
    return parsed;
  } catch {
    return text.slice(0, 2000);
  }
}

/** Reads a response body with a hard byte ceiling. */
async function readBounded(response: Response, maxBytes: number): Promise<string> {
  if (response.body === null) {
    return "";
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const next = await reader.read();
    if (next.done) {
      break;
    }
    total += next.value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error("Response body exceeds the maximum allowed size");
    }
    chunks.push(next.value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

/**
 * Client for a signed AWS JSON 1.1 service.
 *
 * Transport concerns live in {@link AwsJsonSignedClient.call}; endpoint
 * methods stay declarative wrappers over one operation id.
 */
export class AwsJsonSignedClient {
  protected readonly baseUrl: string;
  protected readonly region: string;
  protected readonly target: string;
  private readonly service: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly credentials: AwsCredentials | undefined;
  private readonly maxResponseBytes: number;

  constructor(config: SignedClientConfig) {
    this.region = assertRegion(config.region);
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
    this.service = config.service;
    this.target = config.target;
    assertHttpHeaders(config.headers ?? {});
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = Math.max(0, Math.min(config.maxRetries ?? 2, 10));
    this.signal = config.signal;
    this.credentials = config.credentials;
    this.maxResponseBytes = config.maxResponseBytes ?? MAX_RESPONSE_BYTES;
  }

  /** Canonical request path of one operation. */
  operationPath(operationId: string): string {
    return `/#X-Amz-Target=${this.target}.${operationId}`;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: HttpQueryParams): string {
    return resolveServiceOrigin(this.baseUrl, appendQueryParams(path, query ?? {}));
  }

  /** Creates the error thrown for a non-2xx response; subclasses may override. */
  protected makeError(message: string, status: number, body: unknown): Error {
    return new AwsSignedApiError(message, status, body);
  }

  /** Query parameters lifted from the body for paginated operations. */
  protected pagingQuery(body: Readonly<JsonRecord>): HttpQueryParams {
    const query: HttpQueryParams = {};
    for (const key of ["MaxResults", "NextToken"]) {
      const value = body[key];
      if (typeof value === "string" || typeof value === "number") {
        query[key] = value;
      }
    }
    return query;
  }

  /**
   * Invokes one operation, retrying throttling and transient failures with
   * `Retry-After` aware backoff while honouring timeouts and abort signals.
   */
  async call<T>(
    operationId: string,
    body: JsonRecord = {},
    options: SignedRequestOptions = {},
    query?: HttpQueryParams
  ): Promise<T> {
    const url = this.buildUrl(this.operationPath(operationId), query);
    const payload = JSON.stringify(sanitizeJson(body));
    if (jsonDepth(JSON.parse(payload)) > MAX_SAFE_DEPTH) {
      throw new Error(TOO_DEEP_MESSAGE);
    }
    const target = `${this.target}.${operationId}`;
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("Content-Type", "application/json");
        headers.set("X-Amz-Target", target);
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          assertHttpHeader(key, value);
          headers.set(key, value);
        }
        if (this.credentials !== undefined) {
          const signed = await signAwsRequest({
            method: "POST",
            url,
            region: this.region,
            service: this.service,
            target,
            body: payload,
            credentials: this.credentials,
          });
          for (const [key, value] of Object.entries(signed)) {
            headers.set(key, value);
          }
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBoundedBody(await readBounded(response, this.maxResponseBytes));
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleepMs(backoffForAttempt(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw this.makeError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof AwsSignedApiError) {
          throw error;
        }
        if (error instanceof Error && error.message.startsWith("Header ")) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleepMs(backoffForAttempt(attempt, 50, null));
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
}
