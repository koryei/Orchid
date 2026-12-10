/**
 * Zero-dependency TypeScript SDK for Amazon SageMaker (2017-07-24).
 *
 * Every operation of the OpenAPI document is an AWS JSON 1.1 style `POST` to
 * `/#X-Amz-Target=SageMaker.<OperationId>`. The SDK therefore keeps one generic,
 * fully typed transport and exposes the complete operation surface through
 * {@link SDK_ENDPOINTS} and {@link SageMakerClient.call}.
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { resolveSameOrigin, stripFragment } from "./_origin";
import {
  OPERATION_IDS,
  OPERATION_METHODS,
  operationPath,
  type OperationId,
} from "./operations";

export { OPERATION_IDS, operationPath, resolveSameOrigin, stripFragment, type OperationId };

/** Loose JSON object shape used for free-form AWS request and response payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Query string parameters accepted by a request. */
export interface QueryParams {
  readonly [key: string]: string | number | boolean | undefined;
}

/** Per-call options accepted by {@link SageMakerClient.call}. */
export interface RequestOptions {
  headers?: Record<string, string>;
  query?: QueryParams;
  signal?: AbortSignal;
}

/** Configuration for {@link SageMakerClient}. */
export interface SageMakerClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class SageMakerApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly body: unknown;

  constructor(message: string, status: number, code: string, body: unknown) {
    super(message);
    this.name = "SageMakerApiError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

/** Default AWS region used when none is supplied. */
export const DEFAULT_REGION = "us-east-1";

/** Default regional endpoint for {@link DEFAULT_REGION}. */
export const DEFAULT_BASE_URL = `https://api.sagemaker.${DEFAULT_REGION}.amazonaws.com`;

/** Header carrying the AWS JSON operation selector. */
export const TARGET_HEADER = "X-Amz-Target";

/** Service prefix of the `X-Amz-Target` header. */
export const TARGET_PREFIX = "SageMaker";

/** Every (method, path) pair exposed by this SDK, one per OpenAPI operation. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_IDS.map((id) => ({
  method: OPERATION_METHODS[id] ?? "POST",
  path: operationPath(id),
  operationId: id,
}));

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function errorCode(body: unknown, status: number): string {
  if (body !== null && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const raw = record.__type ?? record.code ?? record.Code;
    if (typeof raw === "string" && raw.length > 0) {
      return raw.includes("#") ? raw.slice(raw.lastIndexOf("#") + 1) : raw;
    }
  }
  return `HTTP_${status}`;
}

/** Builds the `X-Amz-Target` header value for an operation. */
export function buildTarget(operationId: string): string {
  return `${TARGET_PREFIX}.${operationId}`;
}

/**
 * Client for Amazon SageMaker.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so every operation stays a thin typed wrapper.
 */
export class SageMakerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SageMakerClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://api.sagemaker.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /**
   * Resolves a concrete request path against the configured base URL.
   *
   * Documentation fragments (the `#X-Amz-Target=...` selector carries the
   * operation, which is sent as a header) are dropped before resolution.
   */
  buildUrl(path: string, query?: QueryParams): string {
    const resolved = resolveSameOrigin(this.baseUrl, stripFragment(path));
    if (query === undefined) {
      return resolved;
    }
    const url = new URL(resolved);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  /**
   * Invokes one OpenAPI operation by id.
   *
   * @param operationId One of {@link OPERATION_IDS}.
   * @param input JSON request body; defaults to an empty object.
   * @param options Extra headers, query parameters and an abort signal.
   */
  call<T = JsonObject>(
    operationId: OperationId,
    input?: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const path = operationPath(operationId);
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      [TARGET_HEADER]: buildTarget(operationId),
      ...options?.headers,
    };
    return this.send<T>(OPERATION_METHODS[operationId] ?? "POST", path, {
      body: JSON.stringify(input ?? {}),
      headers,
      query: options?.query,
      signal: options?.signal,
    });
  }

  /**
   * Low-level escape hatch for operations or paths outside the catalog.
   *
   * @throws Error when `path` would leave the configured origin.
   */
  async send<T = unknown>(
    method: string,
    path: string,
    init: {
      body?: string;
      headers?: Record<string, string>;
      query?: QueryParams;
      signal?: AbortSignal;
    } = {}
  ): Promise<T> {
    const url = this.buildUrl(path, init.query);
    const external = init.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external?.aborted === true) {
        controller.abort();
      }
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(init.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: init.body,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new SageMakerApiError(
          `HTTP ${response.status} for ${path}`,
          response.status,
          errorCode(parsed, response.status),
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof SageMakerApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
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

/** Creates a client with the given configuration. */
export function createClient(config: SageMakerClientConfig = {}): SageMakerClient {
  return new SageMakerClient(config);
}
