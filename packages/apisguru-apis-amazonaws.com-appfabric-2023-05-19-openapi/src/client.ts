/**
 * Zero-dependency TypeScript SDK for the Amazon Web Services AppFabric API
 * (version 2023-05-19).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** Free-form JSON object used for AppFabric request and response payloads. */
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

/** Configuration for {@link AppFabricClient}. */
export interface AppFabricClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class AppFabricApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AppFabricApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default region used when none is supplied. */
export const DEFAULT_REGION = "us-east-1";

/** Default service endpoint for {@link DEFAULT_REGION}. */
export const DEFAULT_BASE_URL = `https://appfabric.${DEFAULT_REGION}.amazonaws.com`;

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

/** A tag key/value pair assigned to an AppFabric resource. */
export interface Tag {
  key: string;
  value: string;
}

/** Credential payload for an app authorization. */
export interface Credential {
  oauth2Credential?: { clientId: string; clientSecret: string };
  apiKeyCredential?: { apiKey: string };
}

/** Application tenant information. */
export interface Tenant {
  tenantIdentifier: string;
  tenantDisplayName: string;
}

/** Request body for CreateAppAuthorization. */
export interface CreateAppAuthorizationRequest extends JsonObject {
  app: string;
  credential: Credential;
  tenant: Tenant;
  authType: "oauth2" | "apiKey";
  clientToken?: string;
  tags?: Tag[];
}

/** Request body for UpdateAppAuthorization. */
export interface UpdateAppAuthorizationRequest extends JsonObject {
  credential?: Credential;
  tenant?: Tenant;
}

/** Request body for ConnectAppAuthorization. */
export interface ConnectAppAuthorizationRequest extends JsonObject {
  authRequest?: { redirectUri: string; code: string };
}

/** Request body for CreateAppBundle. */
export interface CreateAppBundleRequest extends JsonObject {
  clientToken?: string;
  customerManagedKeyIdentifier?: string;
  tags?: Tag[];
}

/** Request body for CreateIngestion. */
export interface CreateIngestionRequest extends JsonObject {
  app: string;
  tenantId: string;
  ingestionType: "auditLog";
  clientToken?: string;
  tags?: Tag[];
}

/** Request body for CreateIngestionDestination. */
export interface CreateIngestionDestinationRequest extends JsonObject {
  processingConfiguration: JsonObject;
  destinationConfiguration: JsonObject;
  clientToken?: string;
  tags?: Tag[];
}

/** Request body for UpdateIngestionDestination. */
export interface UpdateIngestionDestinationRequest extends JsonObject {
  destinationConfiguration: JsonObject;
}

/** Request body for BatchGetUserAccessTasks. */
export interface BatchGetUserAccessTasksRequest extends JsonObject {
  appBundleIdentifier: string;
  taskIdList: string[];
}

/** Request body for StartUserAccessTasks. */
export interface StartUserAccessTasksRequest extends JsonObject {
  appBundleIdentifier: string;
  email: string;
}

/** Request body for TagResource. */
export interface TagResourceRequest extends JsonObject {
  tags: Tag[];
}

/** Generic AppFabric response payload. */
export type AppFabricResponse = JsonObject;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/useraccess/batchget", operationId: "BatchGetUserAccessTasks" },
  {
    method: "POST",
    path: "/appbundles/{appBundleIdentifier}/appauthorizations/{appAuthorizationIdentifier}/connect",
    operationId: "ConnectAppAuthorization",
  },
  {
    method: "POST",
    path: "/appbundles/{appBundleIdentifier}/appauthorizations",
    operationId: "CreateAppAuthorization",
  },
  {
    method: "GET",
    path: "/appbundles/{appBundleIdentifier}/appauthorizations",
    operationId: "ListAppAuthorizations",
  },
  { method: "POST", path: "/appbundles", operationId: "CreateAppBundle" },
  { method: "GET", path: "/appbundles", operationId: "ListAppBundles" },
  {
    method: "POST",
    path: "/appbundles/{appBundleIdentifier}/ingestions",
    operationId: "CreateIngestion",
  },
  {
    method: "GET",
    path: "/appbundles/{appBundleIdentifier}/ingestions",
    operationId: "ListIngestions",
  },
  {
    method: "POST",
    path: "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/ingestiondestinations",
    operationId: "CreateIngestionDestination",
  },
  {
    method: "GET",
    path: "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/ingestiondestinations",
    operationId: "ListIngestionDestinations",
  },
  {
    method: "DELETE",
    path: "/appbundles/{appBundleIdentifier}/appauthorizations/{appAuthorizationIdentifier}",
    operationId: "DeleteAppAuthorization",
  },
  {
    method: "GET",
    path: "/appbundles/{appBundleIdentifier}/appauthorizations/{appAuthorizationIdentifier}",
    operationId: "GetAppAuthorization",
  },
  {
    method: "PATCH",
    path: "/appbundles/{appBundleIdentifier}/appauthorizations/{appAuthorizationIdentifier}",
    operationId: "UpdateAppAuthorization",
  },
  { method: "DELETE", path: "/appbundles/{appBundleIdentifier}", operationId: "DeleteAppBundle" },
  { method: "GET", path: "/appbundles/{appBundleIdentifier}", operationId: "GetAppBundle" },
  {
    method: "DELETE",
    path: "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}",
    operationId: "DeleteIngestion",
  },
  {
    method: "GET",
    path: "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}",
    operationId: "GetIngestion",
  },
  {
    method: "DELETE",
    path: "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/ingestiondestinations/{ingestionDestinationIdentifier}",
    operationId: "DeleteIngestionDestination",
  },
  {
    method: "GET",
    path: "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/ingestiondestinations/{ingestionDestinationIdentifier}",
    operationId: "GetIngestionDestination",
  },
  {
    method: "PATCH",
    path: "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/ingestiondestinations/{ingestionDestinationIdentifier}",
    operationId: "UpdateIngestionDestination",
  },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  {
    method: "POST",
    path: "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/start",
    operationId: "StartIngestion",
  },
  { method: "POST", path: "/useraccess/start", operationId: "StartUserAccessTasks" },
  {
    method: "POST",
    path: "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/stop",
    operationId: "StopIngestion",
  },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Client for the AppFabric REST API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in a
 * single private helper so each endpoint method remains a one-liner.
 */
export class AppFabricClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AppFabricClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://appfabric.${region}.amazonaws.com`).replace(/\/+$/, "");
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
    const resolved = AppFabricClient.fillPath(withoutFragment, pathParams);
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
        throw new AppFabricApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof AppFabricApiError) {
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

  batchGetUserAccessTasks(
    body: BatchGetUserAccessTasksRequest,
    options?: RequestOptions
  ): Promise<AppFabricResponse> {
    return this.request("POST", "/useraccess/batchget", { body, ...options });
  }

  connectAppAuthorization(
    appBundleIdentifier: string,
    appAuthorizationIdentifier: string,
    body: ConnectAppAuthorizationRequest,
    options?: RequestOptions
  ): Promise<AppFabricResponse> {
    return this.request(
      "POST",
      "/appbundles/{appBundleIdentifier}/appauthorizations/{appAuthorizationIdentifier}/connect",
      { pathParams: { appBundleIdentifier, appAuthorizationIdentifier }, body, ...options }
    );
  }

  createAppAuthorization(
    appBundleIdentifier: string,
    body: CreateAppAuthorizationRequest,
    options?: RequestOptions
  ): Promise<AppFabricResponse> {
    return this.request("POST", "/appbundles/{appBundleIdentifier}/appauthorizations", {
      pathParams: { appBundleIdentifier },
      body,
      ...options,
    });
  }

  listAppAuthorizations(
    appBundleIdentifier: string,
    query: PaginationQuery = {},
    options?: RequestOptions
  ): Promise<AppFabricResponse> {
    return this.request("GET", "/appbundles/{appBundleIdentifier}/appauthorizations", {
      pathParams: { appBundleIdentifier },
      query: { ...query },
      ...options,
    });
  }

  createAppBundle(body: CreateAppBundleRequest = {}, options?: RequestOptions): Promise<AppFabricResponse> {
    return this.request("POST", "/appbundles", { body, ...options });
  }

  listAppBundles(query: PaginationQuery = {}, options?: RequestOptions): Promise<AppFabricResponse> {
    return this.request("GET", "/appbundles", { query: { ...query }, ...options });
  }

  createIngestion(
    appBundleIdentifier: string,
    body: CreateIngestionRequest,
    options?: RequestOptions
  ): Promise<AppFabricResponse> {
    return this.request("POST", "/appbundles/{appBundleIdentifier}/ingestions", {
      pathParams: { appBundleIdentifier },
      body,
      ...options,
    });
  }

  listIngestions(
    appBundleIdentifier: string,
    query: PaginationQuery = {},
    options?: RequestOptions
  ): Promise<AppFabricResponse> {
    return this.request("GET", "/appbundles/{appBundleIdentifier}/ingestions", {
      pathParams: { appBundleIdentifier },
      query: { ...query },
      ...options,
    });
  }

  createIngestionDestination(
    appBundleIdentifier: string,
    ingestionIdentifier: string,
    body: CreateIngestionDestinationRequest,
    options?: RequestOptions
  ): Promise<AppFabricResponse> {
    return this.request(
      "POST",
      "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/ingestiondestinations",
      { pathParams: { appBundleIdentifier, ingestionIdentifier }, body, ...options }
    );
  }

  listIngestionDestinations(
    appBundleIdentifier: string,
    ingestionIdentifier: string,
    query: PaginationQuery = {},
    options?: RequestOptions
  ): Promise<AppFabricResponse> {
    return this.request(
      "GET",
      "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/ingestiondestinations",
      { pathParams: { appBundleIdentifier, ingestionIdentifier }, query: { ...query }, ...options }
    );
  }

  deleteAppAuthorization(
    appBundleIdentifier: string,
    appAuthorizationIdentifier: string,
    options?: RequestOptions
  ): Promise<AppFabricResponse> {
    return this.request(
      "DELETE",
      "/appbundles/{appBundleIdentifier}/appauthorizations/{appAuthorizationIdentifier}",
      { pathParams: { appBundleIdentifier, appAuthorizationIdentifier }, ...options }
    );
  }

  getAppAuthorization(
    appBundleIdentifier: string,
    appAuthorizationIdentifier: string,
    options?: RequestOptions
  ): Promise<AppFabricResponse> {
    return this.request(
      "GET",
      "/appbundles/{appBundleIdentifier}/appauthorizations/{appAuthorizationIdentifier}",
      { pathParams: { appBundleIdentifier, appAuthorizationIdentifier }, ...options }
    );
  }

  updateAppAuthorization(
    appBundleIdentifier: string,
    appAuthorizationIdentifier: string,
    body: UpdateAppAuthorizationRequest,
    options?: RequestOptions
  ): Promise<AppFabricResponse> {
    return this.request(
      "PATCH",
      "/appbundles/{appBundleIdentifier}/appauthorizations/{appAuthorizationIdentifier}",
      { pathParams: { appBundleIdentifier, appAuthorizationIdentifier }, body, ...options }
    );
  }

  deleteAppBundle(appBundleIdentifier: string, options?: RequestOptions): Promise<AppFabricResponse> {
    return this.request("DELETE", "/appbundles/{appBundleIdentifier}", {
      pathParams: { appBundleIdentifier },
      ...options,
    });
  }

  getAppBundle(appBundleIdentifier: string, options?: RequestOptions): Promise<AppFabricResponse> {
    return this.request("GET", "/appbundles/{appBundleIdentifier}", {
      pathParams: { appBundleIdentifier },
      ...options,
    });
  }

  deleteIngestion(
    appBundleIdentifier: string,
    ingestionIdentifier: string,
    options?: RequestOptions
  ): Promise<AppFabricResponse> {
    return this.request(
      "DELETE",
      "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}",
      { pathParams: { appBundleIdentifier, ingestionIdentifier }, ...options }
    );
  }

  getIngestion(
    appBundleIdentifier: string,
    ingestionIdentifier: string,
    options?: RequestOptions
  ): Promise<AppFabricResponse> {
    return this.request("GET", "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}", {
      pathParams: { appBundleIdentifier, ingestionIdentifier },
      ...options,
    });
  }

  deleteIngestionDestination(
    appBundleIdentifier: string,
    ingestionIdentifier: string,
    ingestionDestinationIdentifier: string,
    options?: RequestOptions
  ): Promise<AppFabricResponse> {
    return this.request(
      "DELETE",
      "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/ingestiondestinations/{ingestionDestinationIdentifier}",
      {
        pathParams: { appBundleIdentifier, ingestionIdentifier, ingestionDestinationIdentifier },
        ...options,
      }
    );
  }

  getIngestionDestination(
    appBundleIdentifier: string,
    ingestionIdentifier: string,
    ingestionDestinationIdentifier: string,
    options?: RequestOptions
  ): Promise<AppFabricResponse> {
    return this.request(
      "GET",
      "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/ingestiondestinations/{ingestionDestinationIdentifier}",
      {
        pathParams: { appBundleIdentifier, ingestionIdentifier, ingestionDestinationIdentifier },
        ...options,
      }
    );
  }

  updateIngestionDestination(
    appBundleIdentifier: string,
    ingestionIdentifier: string,
    ingestionDestinationIdentifier: string,
    body: UpdateIngestionDestinationRequest,
    options?: RequestOptions
  ): Promise<AppFabricResponse> {
    return this.request(
      "PATCH",
      "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/ingestiondestinations/{ingestionDestinationIdentifier}",
      {
        pathParams: { appBundleIdentifier, ingestionIdentifier, ingestionDestinationIdentifier },
        body,
        ...options,
      }
    );
  }

  listTagsForResource(resourceArn: string, options?: RequestOptions): Promise<AppFabricResponse> {
    return this.request("GET", "/tags/{resourceArn}", { pathParams: { resourceArn }, ...options });
  }

  tagResource(
    resourceArn: string,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<AppFabricResponse> {
    return this.request("POST", "/tags/{resourceArn}", {
      pathParams: { resourceArn },
      body,
      ...options,
    });
  }

  startIngestion(
    appBundleIdentifier: string,
    ingestionIdentifier: string,
    options?: RequestOptions
  ): Promise<AppFabricResponse> {
    return this.request(
      "POST",
      "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/start",
      { pathParams: { appBundleIdentifier, ingestionIdentifier }, ...options }
    );
  }

  startUserAccessTasks(
    body: StartUserAccessTasksRequest,
    options?: RequestOptions
  ): Promise<AppFabricResponse> {
    return this.request("POST", "/useraccess/start", { body, ...options });
  }

  stopIngestion(
    appBundleIdentifier: string,
    ingestionIdentifier: string,
    options?: RequestOptions
  ): Promise<AppFabricResponse> {
    return this.request(
      "POST",
      "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/stop",
      { pathParams: { appBundleIdentifier, ingestionIdentifier }, ...options }
    );
  }

  untagResource(
    resourceArn: string,
    tagKeys: string[],
    options?: RequestOptions
  ): Promise<AppFabricResponse> {
    return this.request("DELETE", "/tags/{resourceArn}#tagKeys", {
      pathParams: { resourceArn },
      query: { tagKeys },
      ...options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: AppFabricClientConfig = {}): AppFabricClient {
  return new AppFabricClient(config);
}
