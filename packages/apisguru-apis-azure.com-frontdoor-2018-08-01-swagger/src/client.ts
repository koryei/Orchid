/**
 * Zero-dependency TypeScript SDK for the Azure Front Door Management API
 * (`apisguru-apis-azure.com-frontdoor-2018-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path templates shared by several operations of the OpenAPI document. */
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}";
const FRONT_DOOR_PATH = `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}`;
const FRONTEND_ENDPOINT_PATH = `${FRONT_DOOR_PATH}/frontendEndpoints/{frontendEndpointName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/providers/Microsoft.Network/checkFrontDoorNameAvailability",
    operationId: "CheckFrontDoorNameAvailability",
  },
  {
    method: "POST",
    path: `${SUBSCRIPTION_PATH}/providers/Microsoft.Network/checkFrontDoorNameAvailability`,
    operationId: "CheckFrontDoorNameAvailabilityWithSubscription",
  },
  {
    method: "GET",
    path: `${SUBSCRIPTION_PATH}/providers/Microsoft.Network/frontDoors`,
    operationId: "FrontDoors_List",
  },
  {
    method: "GET",
    path: `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors`,
    operationId: "FrontDoors_ListByResourceGroup",
  },
  { method: "DELETE", path: FRONT_DOOR_PATH, operationId: "FrontDoors_Delete" },
  { method: "GET", path: FRONT_DOOR_PATH, operationId: "FrontDoors_Get" },
  { method: "PUT", path: FRONT_DOOR_PATH, operationId: "FrontDoors_CreateOrUpdate" },
  { method: "GET", path: `${FRONT_DOOR_PATH}/frontendEndpoints`, operationId: "FrontendEndpoints_ListByFrontDoor" },
  { method: "GET", path: FRONTEND_ENDPOINT_PATH, operationId: "FrontendEndpoints_Get" },
  { method: "POST", path: `${FRONTEND_ENDPOINT_PATH}/disableHttps`, operationId: "FrontendEndpoints_DisableHttps" },
  { method: "POST", path: `${FRONTEND_ENDPOINT_PATH}/enableHttps`, operationId: "FrontendEndpoints_EnableHttps" },
  { method: "POST", path: `${FRONT_DOOR_PATH}/purge`, operationId: "Endpoints_PurgeContent" },
  { method: "POST", path: `${FRONT_DOOR_PATH}/validateCustomDomain`, operationId: "FrontDoors_ValidateCustomDomain" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Front Door resource types accepted by the name-availability check. */
export type ResourceType = "Microsoft.Network/frontDoors" | "Microsoft.Network/frontDoors/frontendEndpoints";

/** Input of the name-availability check. */
export interface CheckNameAvailabilityInput {
  readonly name: string;
  readonly type: ResourceType;
}

/** Output of the name-availability check. */
export interface CheckNameAvailabilityOutput {
  readonly nameAvailability?: "Available" | "Unavailable";
  readonly reason?: string;
  readonly message?: string;
}

/** Error envelope returned by the Front Door service. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** A Front Door resource. */
export interface FrontDoor {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** A frontend endpoint of a Front Door. */
export interface FrontendEndpoint {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Paged Front Door listing. */
export interface FrontDoorListResult {
  readonly value?: readonly FrontDoor[];
  readonly nextLink?: string;
}

/** Paged frontend endpoint listing. */
export interface FrontendEndpointsListResult {
  readonly value?: readonly FrontendEndpoint[];
  readonly nextLink?: string;
}

/** HTTPS configuration applied to a frontend endpoint. */
export interface CustomHttpsConfiguration {
  readonly certificateSource?: "AzureKeyVault" | "FrontDoor";
  readonly protocolType?: "ServerNameIndication";
  readonly frontDoorCertificateSourceParameters?: { readonly certificateType?: "Dedicated" };
  readonly keyVaultCertificateSourceParameters?: {
    readonly secretName?: string;
    readonly secretVersion?: string;
    readonly vault?: { readonly id?: string };
  };
}

/** Parameters of the content purge operation. */
export interface PurgeParameters {
  readonly contentPaths: readonly string[];
}

/** Input of the custom domain validation. */
export interface ValidateCustomDomainInput {
  readonly hostName: string;
}

/** Output of the custom domain validation. */
export interface ValidateCustomDomainOutput {
  readonly customDomainValidated?: boolean;
  readonly reason?: string;
  readonly message?: string;
}

/** Constructor options for {@link FrontDoorClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** `api-version` query value (default 2018-08-01). */
  apiVersion?: string;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  apiVersion?: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function retryDelayMs(response: Response, fallback: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return fallback;
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    if (value === "." || value === "..") {
      throw new Error(`Illegal path parameter value for ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/** Optional JSON payload attached to an operation. */
interface RequestPayload {
  readonly body?: unknown;
}

/**
 * Typed client for the Azure Front Door Management API.
 *
 * @example
 * const client = new FrontDoorClient({ token: process.env.AZURE_TOKEN });
 * const doors = await client.listFrontDoors("subscription-id");
 */
export class FrontDoorClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /providers/Microsoft.Network/checkFrontDoorNameAvailability` */
  async checkFrontDoorNameAvailability(
    body: CheckNameAvailabilityInput,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityOutput> {
    return this.request<CheckNameAvailabilityOutput>(
      "POST",
      "/providers/Microsoft.Network/checkFrontDoorNameAvailability",
      { body },
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Network/checkFrontDoorNameAvailability` */
  async checkFrontDoorNameAvailabilityWithSubscription(
    subscriptionId: string,
    body: CheckNameAvailabilityInput,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityOutput> {
    return this.request<CheckNameAvailabilityOutput>(
      "POST",
      fillPath(`${SUBSCRIPTION_PATH}/providers/Microsoft.Network/checkFrontDoorNameAvailability`, { subscriptionId }),
      { body },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/frontDoors` */
  async listFrontDoors(subscriptionId: string, options: RequestOptions = {}): Promise<FrontDoorListResult> {
    return this.request<FrontDoorListResult>(
      "GET",
      fillPath(`${SUBSCRIPTION_PATH}/providers/Microsoft.Network/frontDoors`, { subscriptionId }),
      {},
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors` */
  async listFrontDoorsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<FrontDoorListResult> {
    return this.request<FrontDoorListResult>(
      "GET",
      fillPath(`${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors`, {
        subscriptionId,
        resourceGroupName,
      }),
      {},
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}` */
  async deleteFrontDoor(
    subscriptionId: string,
    resourceGroupName: string,
    frontDoorName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      fillPath(FRONT_DOOR_PATH, { subscriptionId, resourceGroupName, frontDoorName }),
      {},
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}` */
  async getFrontDoor(
    subscriptionId: string,
    resourceGroupName: string,
    frontDoorName: string,
    options: RequestOptions = {}
  ): Promise<FrontDoor> {
    return this.request<FrontDoor>(
      "GET",
      fillPath(FRONT_DOOR_PATH, { subscriptionId, resourceGroupName, frontDoorName }),
      {},
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}` */
  async createOrUpdateFrontDoor(
    subscriptionId: string,
    resourceGroupName: string,
    frontDoorName: string,
    body: FrontDoor,
    options: RequestOptions = {}
  ): Promise<FrontDoor> {
    return this.request<FrontDoor>(
      "PUT",
      fillPath(FRONT_DOOR_PATH, { subscriptionId, resourceGroupName, frontDoorName }),
      { body },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints` */
  async listFrontendEndpointsByFrontDoor(
    subscriptionId: string,
    resourceGroupName: string,
    frontDoorName: string,
    options: RequestOptions = {}
  ): Promise<FrontendEndpointsListResult> {
    return this.request<FrontendEndpointsListResult>(
      "GET",
      fillPath(`${FRONT_DOOR_PATH}/frontendEndpoints`, { subscriptionId, resourceGroupName, frontDoorName }),
      {},
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}` */
  async getFrontendEndpoint(
    subscriptionId: string,
    resourceGroupName: string,
    frontDoorName: string,
    frontendEndpointName: string,
    options: RequestOptions = {}
  ): Promise<FrontendEndpoint> {
    return this.request<FrontendEndpoint>(
      "GET",
      fillPath(FRONTEND_ENDPOINT_PATH, { subscriptionId, resourceGroupName, frontDoorName, frontendEndpointName }),
      {},
      options
    );
  }

  /** `POST .../frontendEndpoints/{frontendEndpointName}/disableHttps` */
  async disableHttps(
    subscriptionId: string,
    resourceGroupName: string,
    frontDoorName: string,
    frontendEndpointName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      fillPath(`${FRONTEND_ENDPOINT_PATH}/disableHttps`, {
        subscriptionId,
        resourceGroupName,
        frontDoorName,
        frontendEndpointName,
      }),
      {},
      options
    );
  }

  /** `POST .../frontendEndpoints/{frontendEndpointName}/enableHttps` */
  async enableHttps(
    subscriptionId: string,
    resourceGroupName: string,
    frontDoorName: string,
    frontendEndpointName: string,
    body: CustomHttpsConfiguration,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      fillPath(`${FRONTEND_ENDPOINT_PATH}/enableHttps`, {
        subscriptionId,
        resourceGroupName,
        frontDoorName,
        frontendEndpointName,
      }),
      { body },
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/purge` */
  async purgeContent(
    subscriptionId: string,
    resourceGroupName: string,
    frontDoorName: string,
    body: PurgeParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      fillPath(`${FRONT_DOOR_PATH}/purge`, { subscriptionId, resourceGroupName, frontDoorName }),
      { body },
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/validateCustomDomain` */
  async validateCustomDomain(
    subscriptionId: string,
    resourceGroupName: string,
    frontDoorName: string,
    body: ValidateCustomDomainInput,
    options: RequestOptions = {}
  ): Promise<ValidateCustomDomainOutput> {
    return this.request<ValidateCustomDomainOutput>(
      "POST",
      fillPath(`${FRONT_DOOR_PATH}/validateCustomDomain`, { subscriptionId, resourceGroupName, frontDoorName }),
      { body },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    payload: RequestPayload,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion });
    let attempt = 0;

    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      let delay: number | null = null;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload.body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload.body !== undefined) {
          init.body = JSON.stringify(payload.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          delay = retryDelayMs(response, this.baseDelayMs * (attempt + 1));
        } else {
          throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
        }
      } catch (error) {
        if (error instanceof ApiError || options.signal?.aborted === true || attempt >= this.maxRetries) {
          throw error;
        }
        delay = this.baseDelayMs * (attempt + 1);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }

      attempt += 1;
      await sleep(delay ?? 0);
    }
  }
}

/** Convenience factory mirroring `new FrontDoorClient(options)`. */
export function createClient(options: ClientOptions = {}): FrontDoorClient {
  return new FrontDoorClient(options);
}
