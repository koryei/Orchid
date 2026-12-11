/**
 * Zero-dependency TypeScript SDK for the AWS IoT Wireless API (2020-11-22).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation of the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-iotwireless-2020-11-22-openapi.json`
 * is reachable through {@link IotWirelessClient.call} and declared in
 * {@link SDK_ENDPOINTS}.
 */
import { findOperation, OPERATION_ROWS } from "./operations";
import { appendQuery, expandPath, resolveSameOrigin } from "./url";

/** Loose JSON object shape used for free-form request and response payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK call. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Structured input for one operation, mirroring its OpenAPI parameters. */
export interface OperationInput {
  path?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
  body?: JsonObject;
}

/** Configuration for {@link IotWirelessClient}. */
export interface IotWirelessClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class IotWirelessApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly operationId: string;

  constructor(operationId: string, status: number, body: unknown) {
    super(`HTTP ${status} for ${operationId}`);
    this.name = "IotWirelessApiError";
    this.operationId = operationId;
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://api.iotwireless.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_ROWS.map((row) => ({
  operationId: row[0],
  method: row[1],
  path: row[2],
}));

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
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
  if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds * 1000, 2000);
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the AWS IoT Wireless API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place, so each operation is a thin, table-driven dispatch.
 */
export class IotWirelessClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: IotWirelessClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://api.iotwireless.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Expands a path template and appends its query string. */
  buildPath(template: string, input: OperationInput = {}): string {
    const hashAt = template.indexOf("#");
    const clean = hashAt < 0 ? template : template.slice(0, hashAt);
    return appendQuery(expandPath(clean, input.path ?? {}), input.query ?? {});
  }

  /** Invokes one operation by its OpenAPI operation id. */
  async call<T = JsonObject>(
    operationId: string,
    input: OperationInput = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const row = findOperation(operationId);
    if (row === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(
      row[0],
      row[1],
      this.buildPath(row[2], input),
      input.body,
      { ...input.headers, ...options.headers },
      options
    );
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    body: JsonObject | undefined,
    operationHeaders: Record<string, string>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) headers.set("Content-Type", "application/json");
        for (const [key, value] of Object.entries(operationHeaders)) headers.set(key, value);
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) return parsed as T;
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new IotWirelessApiError(operationId, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof IotWirelessApiError) throw error;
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
export function createClient(config: IotWirelessClientConfig = {}): IotWirelessClient {
  return new IotWirelessClient(config);
}
