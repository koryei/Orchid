/**
 * Zero-dependency TypeScript SDK for the Amazon AppIntegrations Service API
 * (version 2020-07-29).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** Free-form JSON object used for AppIntegrations request and response payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call overrides accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Pagination query parameters shared by the list operations. */
export interface PaginationQuery {
  maxResults?: number;
  nextToken?: string;
}

/** Configuration for {@link AppIntegrationsClient}. */
export interface AppIntegrationsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class AppIntegrationsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AppIntegrationsApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default region used when none is supplied. */
export const DEFAULT_REGION = "us-east-1";

/** Default service endpoint for {@link DEFAULT_REGION}. */
export const DEFAULT_BASE_URL = `https://app-integrations.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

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

function retryDelayMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? 0 : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Map of tag keys to tag values. */
export interface TagMap {
  [key: string]: string;
}

/** Schedule configuration for a data integration. */
export interface ScheduleConfiguration {
  FirstExecutionFrom?: string;
  Object?: string;
  ScheduleExpression: string;
}

/** File configuration for a data integration. */
export interface FileConfiguration {
  Folders: string[];
  Filters?: Record<string, string[]>;
}

/** Object configuration for a data integration. */
export interface ObjectConfiguration {
  [key: string]: Record<string, string[]>;
}

/** Event filter for an event integration. */
export interface EventFilter {
  Source: string;
}

/** Request body for CreateDataIntegration. */
export interface CreateDataIntegrationRequest extends JsonObject {
  Name: string;
  KmsKey: string;
  SourceURI: string;
  ScheduleConfig: ScheduleConfiguration;
  Description?: string;
  Tags?: TagMap;
  ClientToken?: string;
  FileConfiguration?: FileConfiguration;
  ObjectConfiguration?: ObjectConfiguration;
}

/** Request body for UpdateDataIntegration. */
export interface UpdateDataIntegrationRequest extends JsonObject {
  Name?: string;
  Description?: string;
}

/** Request body for CreateEventIntegration. */
export interface CreateEventIntegrationRequest extends JsonObject {
  Name: string;
  EventFilter: EventFilter;
  EventBridgeBus: string;
  Description?: string;
  ClientToken?: string;
  Tags?: TagMap;
}

/** Request body for UpdateEventIntegration. */
export interface UpdateEventIntegrationRequest extends JsonObject {
  Description?: string;
}

/** Request body for TagResource. */
export interface TagResourceRequest extends JsonObject {
  tags: TagMap;
}

/** Generic AppIntegrations response payload. */
export type AppIntegrationsResponse = JsonObject;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/dataIntegrations", operationId: "CreateDataIntegration" },
  { method: "GET", path: "/dataIntegrations", operationId: "ListDataIntegrations" },
  { method: "POST", path: "/eventIntegrations", operationId: "CreateEventIntegration" },
  { method: "GET", path: "/eventIntegrations", operationId: "ListEventIntegrations" },
  { method: "DELETE", path: "/dataIntegrations/{Identifier}", operationId: "DeleteDataIntegration" },
  { method: "GET", path: "/dataIntegrations/{Identifier}", operationId: "GetDataIntegration" },
  { method: "PATCH", path: "/dataIntegrations/{Identifier}", operationId: "UpdateDataIntegration" },
  { method: "DELETE", path: "/eventIntegrations/{Name}", operationId: "DeleteEventIntegration" },
  { method: "GET", path: "/eventIntegrations/{Name}", operationId: "GetEventIntegration" },
  { method: "PATCH", path: "/eventIntegrations/{Name}", operationId: "UpdateEventIntegration" },
  {
    method: "GET",
    path: "/dataIntegrations/{Identifier}/associations",
    operationId: "ListDataIntegrationAssociations",
  },
  {
    method: "GET",
    path: "/eventIntegrations/{Name}/associations",
    operationId: "ListEventIntegrationAssociations",
  },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Client for the AppIntegrations REST API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in a
 * single private helper so each endpoint method remains a one-liner.
 */
export class AppIntegrationsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AppIntegrationsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://app-integrations.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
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

  /** Fills `{name}` placeholders in a path template from `params`. */
  static fillPath(pathTemplate: string, params: Record<string, string>): string {
    return pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    query?: Record<string, unknown>
  ): string {
    const withoutFragment = pathTemplate.split("#")[0] ?? pathTemplate;
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = AppIntegrationsClient.fillPath(withoutFragment, pathParams);
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value === undefined || value === null) continue;
        if (Array.isArray(value)) {
          for (const item of value) {
            url.searchParams.append(key, String(item));
          }
        } else {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    options: {
      pathParams?: Record<string, string>;
      query?: Record<string, unknown>;
      body?: unknown;
      headers?: Record<string, string>;
      signal?: AbortSignal;
    } = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, options.pathParams, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          if (/[\r\n]/.test(value)) {
            throw new Error("Invalid CRLF sequence in header value");
          }
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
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
          await sleep(retryDelayMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new AppIntegrationsApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof AppIntegrationsApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(retryDelayMs(attempt, 50, null));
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

  createDataIntegration(
    body: CreateDataIntegrationRequest,
    options?: RequestOptions
  ): Promise<AppIntegrationsResponse> {
    return this.request("POST", "/dataIntegrations", { body, ...options });
  }

  listDataIntegrations(
    query: PaginationQuery = {},
    options?: RequestOptions
  ): Promise<AppIntegrationsResponse> {
    return this.request("GET", "/dataIntegrations", { query: { ...query }, ...options });
  }

  createEventIntegration(
    body: CreateEventIntegrationRequest,
    options?: RequestOptions
  ): Promise<AppIntegrationsResponse> {
    return this.request("POST", "/eventIntegrations", { body, ...options });
  }

  listEventIntegrations(
    query: PaginationQuery = {},
    options?: RequestOptions
  ): Promise<AppIntegrationsResponse> {
    return this.request("GET", "/eventIntegrations", { query: { ...query }, ...options });
  }

  deleteDataIntegration(
    identifier: string,
    options?: RequestOptions
  ): Promise<AppIntegrationsResponse> {
    return this.request("DELETE", "/dataIntegrations/{Identifier}", {
      pathParams: { Identifier: identifier },
      ...options,
    });
  }

  getDataIntegration(identifier: string, options?: RequestOptions): Promise<AppIntegrationsResponse> {
    return this.request("GET", "/dataIntegrations/{Identifier}", {
      pathParams: { Identifier: identifier },
      ...options,
    });
  }

  updateDataIntegration(
    identifier: string,
    body: UpdateDataIntegrationRequest,
    options?: RequestOptions
  ): Promise<AppIntegrationsResponse> {
    return this.request("PATCH", "/dataIntegrations/{Identifier}", {
      pathParams: { Identifier: identifier },
      body,
      ...options,
    });
  }

  deleteEventIntegration(name: string, options?: RequestOptions): Promise<AppIntegrationsResponse> {
    return this.request("DELETE", "/eventIntegrations/{Name}", {
      pathParams: { Name: name },
      ...options,
    });
  }

  getEventIntegration(name: string, options?: RequestOptions): Promise<AppIntegrationsResponse> {
    return this.request("GET", "/eventIntegrations/{Name}", {
      pathParams: { Name: name },
      ...options,
    });
  }

  updateEventIntegration(
    name: string,
    body: UpdateEventIntegrationRequest,
    options?: RequestOptions
  ): Promise<AppIntegrationsResponse> {
    return this.request("PATCH", "/eventIntegrations/{Name}", {
      pathParams: { Name: name },
      body,
      ...options,
    });
  }

  listDataIntegrationAssociations(
    identifier: string,
    query: PaginationQuery = {},
    options?: RequestOptions
  ): Promise<AppIntegrationsResponse> {
    return this.request("GET", "/dataIntegrations/{Identifier}/associations", {
      pathParams: { Identifier: identifier },
      query: { ...query },
      ...options,
    });
  }

  listEventIntegrationAssociations(
    name: string,
    query: PaginationQuery = {},
    options?: RequestOptions
  ): Promise<AppIntegrationsResponse> {
    return this.request("GET", "/eventIntegrations/{Name}/associations", {
      pathParams: { Name: name },
      query: { ...query },
      ...options,
    });
  }

  listTagsForResource(resourceArn: string, options?: RequestOptions): Promise<AppIntegrationsResponse> {
    return this.request("GET", "/tags/{resourceArn}", {
      pathParams: { resourceArn },
      ...options,
    });
  }

  tagResource(
    resourceArn: string,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<AppIntegrationsResponse> {
    return this.request("POST", "/tags/{resourceArn}", {
      pathParams: { resourceArn },
      body,
      ...options,
    });
  }

  untagResource(
    resourceArn: string,
    tagKeys: string[],
    options?: RequestOptions
  ): Promise<AppIntegrationsResponse> {
    return this.request("DELETE", "/tags/{resourceArn}#tagKeys", {
      pathParams: { resourceArn },
      query: { tagKeys },
      ...options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: AppIntegrationsClientConfig = {}
): AppIntegrationsClient {
  return new AppIntegrationsClient(config);
}
