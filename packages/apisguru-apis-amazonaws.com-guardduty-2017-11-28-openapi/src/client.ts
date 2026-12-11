/**
 * Zero-dependency TypeScript SDK for Amazon GuardDuty (2017-11-28).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation of the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-guardduty-2017-11-28-openapi.json`
 * is described by one row of {@link ENDPOINT_TABLE}; this module turns that
 * table into typed operations through a single generic request function.
 */
import { ENDPOINT_TABLE, type EndpointRow } from "./endpoints/table";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  signal?: AbortSignal;
}

/** Configuration for {@link GuardDutyClient}. */
export interface GuardDutyClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response from GuardDuty. */
export class GuardDutyApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "GuardDutyApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";

/** Builds the regional GuardDuty endpoint URL. */
export function regionEndpoint(region: string = DEFAULT_REGION): string {
  return `https://guardduty.${region}.amazonaws.com`;
}

export const DEFAULT_BASE_URL = regionEndpoint();

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Every (method, path, operationId) triple of the OpenAPI document. */
export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = ENDPOINT_TABLE.map(
  ([method, path, operationId]) => ({ method, path, operationId })
);

export type SdkEndpoint = EndpointSpec;

/** Names of the path placeholders used by an endpoint, e.g. `detectorId`. */
export function pathParams(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/** Looks up an endpoint row by operation id. */
export function endpointFor(operationId: string): EndpointRow | undefined {
  return ENDPOINT_TABLE.find((row) => row[2] === operationId);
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

/** Substitutes `{name}` placeholders of a path template. */
export function fillPath(path: string, params: Record<string, string>): string {
  return path.replace(/\{([^}]+)\}/g, (_whole, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`missing path parameter "${name}" for ${path}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Client for the Amazon GuardDuty API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so every operation stays a thin table-driven wrapper.
 */
export class GuardDutyClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: GuardDutyClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? regionEndpoint(region)).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /**
   * Performs one GuardDuty operation: substitutes path parameters, serialises
   * the JSON body, retries transient failures and parses the response.
   */
  async request<T = JsonObject>(
    method: string,
    path: string,
    params: Record<string, string> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const [rawPath, fragment] = path.split("#");
    const filled = fillPath(rawPath ?? "", params);
    const url = new URL(`${this.baseUrl}${filled}`);
    if (fragment !== undefined && fragment.length > 0) {
      url.hash = fragment;
    }
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url.toString(), {
          method,
          headers,
          body: payload,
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
        throw new GuardDutyApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof GuardDutyApiError) {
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

  /** Invokes an operation by its OpenAPI operation id. */
  invoke<T = JsonObject>(
    operationId: string,
    params: Record<string, string> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const row = endpointFor(operationId);
    if (row === undefined) {
      throw new Error(`unknown operation "${operationId}"`);
    }
    return this.request<T>(row[0], row[1], params, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: GuardDutyClientConfig = {}): GuardDutyClient {
  return new GuardDutyClient(config);
}

/** Convenience alias for the request input of a table row. */
export type EndpointRequest = {
  method: string;
  path: string;
  params?: Record<string, string>;
  options?: RequestOptions;
};
