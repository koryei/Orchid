/**
 * Zero-dependency TypeScript SDK for the AWS Elastic Beanstalk API
 * (2010-12-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Elastic Beanstalk speaks the AWS query protocol: the
 * operation is selected by the `Action` query parameter and the API version by
 * `Version`. The OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-elasticbeanstalk-2010-12-01-openapi.json`
 * documents every operation under the path `/#Action=<Action>`, so requests
 * keep that action fragment while carrying the real parameters in the query
 * string that precedes it.
 */
import { OPERATIONS, type EbAction } from "./operations";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Values accepted for a query parameter. */
export type QueryValue = string | number | boolean | undefined;

/** Query parameters for one call, keyed by their OpenAPI parameter name. */
export type QueryParams = Record<string, QueryValue | readonly QueryValue[]>;

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link ElasticBeanstalkClient}. */
export interface ElasticBeanstalkClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ElasticBeanstalkApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "ElasticBeanstalkApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const API_VERSION = "2010-12-01";
export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://elasticbeanstalk.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATIONS.flatMap((operation) =>
  operation.methods.map((method) => ({
    method,
    path: `/#Action=${operation.action}`,
    operationId: `${method}_${operation.action}`,
  }))
);

export type SdkEndpoint = EndpointSpec;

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

function errorCode(body: unknown, fallback: string | undefined): string | undefined {
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    for (const key of ["Code", "code", "__type", "name"]) {
      const value = record[key];
      if (typeof value === "string" && value.length > 0) {
        return value;
      }
    }
  }
  return fallback;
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

function encodeParams(params: QueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) {
      continue;
    }
    if (Array.isArray(value)) {
      value.forEach((entry, index) => {
        if (entry === undefined) {
          return;
        }
        search.append(`${key}.member.${index + 1}`, String(entry));
      });
      continue;
    }
    search.append(key, String(value));
  }
  return search.toString();
}

/**
 * Client for the AWS Elastic Beanstalk API.
 *
 * Transport concerns (timeouts, abort signals and retry with backoff) live in
 * one place so each action stays a thin, typed wrapper.
 */
export class ElasticBeanstalkClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ElasticBeanstalkClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://elasticbeanstalk.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** The service origin every request is locked to. */
  get origin(): string {
    return new URL(this.baseUrl).origin;
  }

  /** Builds the request URL for an action plus query parameters. */
  buildUrl(action: string, params: QueryParams = {}): string {
    const search = encodeParams({ Action: action, Version: API_VERSION, ...params });
    return `${this.origin}/?${search}#Action=${action}`;
  }

  private async request<T>(
    action: EbAction | string,
    params: QueryParams,
    method: "GET" | "POST",
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(action, params);
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new ElasticBeanstalkApiError(
          `HTTP ${response.status} for ${action}`,
          response.status,
          parsed,
          errorCode(parsed, undefined)
        );
      } catch (error) {
        if (error instanceof ElasticBeanstalkApiError) {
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
    throw new ElasticBeanstalkApiError(`Retries exhausted for ${action}`, 0, undefined, undefined);
  }

  /** Invokes an action with the GET variant of the query protocol. */
  get<T = JsonObject>(
    action: EbAction | string,
    params: QueryParams = {},
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(action, params, "GET", options);
  }

  /** Invokes an action with the POST variant of the query protocol. */
  post<T = JsonObject>(
    action: EbAction | string,
    params: QueryParams = {},
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(action, params, "POST", options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: ElasticBeanstalkClientConfig = {}
): ElasticBeanstalkClient {
  return new ElasticBeanstalkClient(config);
}
