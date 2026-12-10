/**
 * Zero-dependency TypeScript SDK for the Amazon API Gateway Management API
 * (2018-11-29).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation targets a websocket connection under `/@connections/{connectionId}`,
 * matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-apigatewaymanagementapi-2018-11-29-openapi.json`.
 */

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
  signal?: AbortSignal;
}

/** Configuration for {@link ApiGatewayManagementClient}. */
export interface ApiGatewayManagementClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ApiGatewayManagementApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiGatewayManagementApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default AWS region used when none is configured. */
export const DEFAULT_REGION = "us-east-1";
/** Default service endpoint for {@link DEFAULT_REGION}. */
export const DEFAULT_BASE_URL = `https://execute-api.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Identifier of a websocket connection. */
export type ConnectionId = string;
/** ISO 8601 timestamp string. */
export type TimestampIso8601 = string;
/** Source of the connection identity. */
export interface Identity {
  SourceIp: string;
  UserAgent: string;
}

/** Information about a live connection. */
export interface GetConnectionResponse extends JsonObject {
  ConnectedAt?: TimestampIso8601;
  Identity?: Identity;
  LastActiveAt?: TimestampIso8601;
}

/** Body of a post-to-connection request. */
export interface PostToConnectionRequest extends JsonObject {
  Data: string;
}

/** Normalises a path segment used inside a request path. */
function segment(value: string): string {
  return encodeURIComponent(value);
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "DELETE",
    path: "/@connections/{connectionId}",
    operationId: "DeleteConnection",
  },
  {
    method: "GET",
    path: "/@connections/{connectionId}",
    operationId: "GetConnection",
  },
  {
    method: "POST",
    path: "/@connections/{connectionId}",
    operationId: "PostToConnection",
  },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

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

/**
 * Client for the Amazon API Gateway Management API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class ApiGatewayManagementClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ApiGatewayManagementClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://execute-api.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path of the connection resource for `connectionId`. */
  connectionPath(connectionId: ConnectionId): string {
    if (connectionId.length === 0) {
      throw new Error("connectionId must not be empty");
    }
    return `/@connections/${segment(connectionId)}`;
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    body: string | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new ApiGatewayManagementApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ApiGatewayManagementApiError) {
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

  /** Deletes the connection with the provided id. */
  deleteConnection(
    connectionId: ConnectionId,
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>(
      "DeleteConnection",
      "DELETE",
      this.connectionPath(connectionId),
      undefined,
      options
    );
  }

  /** Gets information about the connection with the provided id. */
  getConnection(
    connectionId: ConnectionId,
    options?: RequestOptions
  ): Promise<GetConnectionResponse> {
    return this.request<GetConnectionResponse>(
      "GetConnection",
      "GET",
      this.connectionPath(connectionId),
      undefined,
      options
    );
  }

  /** Sends the provided data to the specified connection. */
  postToConnection(
    connectionId: ConnectionId,
    body: PostToConnectionRequest,
    options?: RequestOptions
  ): Promise<void> {
    if (typeof body.Data !== "string") {
      throw new Error("Data must be a string");
    }
    return this.request<void>(
      "PostToConnection",
      "POST",
      this.connectionPath(connectionId),
      JSON.stringify({ Data: body.Data }),
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: ApiGatewayManagementClientConfig = {}
): ApiGatewayManagementClient {
  return new ApiGatewayManagementClient(config);
}
