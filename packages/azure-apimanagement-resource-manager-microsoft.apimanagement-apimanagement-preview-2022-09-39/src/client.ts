/**
 * Zero-dependency TypeScript SDK for the Azure API Management OpenID Connect
 * Provider resource-manager API (2022-09-01-preview).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** Loose JSON object shape used for free-form ARM payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call transport overrides. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link ApiManagementClient}. */
export interface ApiManagementClientConfig {
  baseUrl?: string;
  apiVersion?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Entity tag returned by HEAD requests. */
export interface EntityTag {
  readonly etag: string | null;
  readonly status: number;
}

/** Error thrown for every non-2xx response. */
export class ApiManagementError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly retryAfterSeconds: number | null;

  constructor(
    message: string,
    status: number,
    body: unknown,
    retryAfterSeconds: number | null = null
  ) {
    super(message);
    this.name = "ApiManagementError";
    this.status = status;
    this.body = body;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export const DEFAULT_BASE_URL = "https://management.azure.com";
export const DEFAULT_API_VERSION = "2022-09-01-preview";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PROVIDERS_PATH = `${SERVICE_PATH}/openidConnectProviders`;
const PROVIDER_PATH = `${PROVIDERS_PATH}/{opid}`;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "GET", path: PROVIDERS_PATH, operationId: "OpenIdConnectProvider_ListByService" },
  { method: "HEAD", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_GetEntityTag" },
  { method: "GET", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_Get" },
  { method: "PUT", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_CreateOrUpdate" },
  { method: "PATCH", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_Update" },
  { method: "DELETE", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_Delete" },
  {
    method: "POST",
    path: `${PROVIDER_PATH}/listSecrets`,
    operationId: "OpenIdConnectProvider_ListSecrets",
  },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Properties of an OpenID Connect provider. */
export interface OpenIdConnectProviderProperties extends JsonObject {
  displayName?: string;
  description?: string;
  metadataEndpoint?: string;
  clientId?: string;
  clientSecret?: string;
}

/** OpenID Connect provider resource as returned by the service. */
export interface OpenIdConnectProviderContract extends JsonObject {
  id?: string;
  name?: string;
  type?: string;
  properties?: OpenIdConnectProviderProperties;
}

/** Paged collection of OpenID Connect providers. */
export interface OpenIdConnectProviderCollection extends JsonObject {
  value: OpenIdConnectProviderContract[];
  nextLink?: string;
  count?: number;
}

/** Client secret payload returned by `listSecrets`. */
export interface ClientSecretContract extends JsonObject {
  clientSecret?: string;
}

/** Path parameters shared by every operation on the service. */
export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters for operations targeting a single provider. */
export interface ProviderRequest extends ServiceScope {
  opid: string;
  options?: RequestOptions;
}

/** Parameters for `listByService`. */
export interface ListProvidersRequest extends ServiceScope {
  filter?: string;
  top?: number;
  skip?: number;
  options?: RequestOptions;
}

/** Parameters for `createOrUpdate`. */
export interface CreateOrUpdateProviderRequest extends ProviderRequest {
  body: OpenIdConnectProviderContract;
  ifMatch?: string;
}

/** Parameters for `update`. */
export interface UpdateProviderRequest extends ProviderRequest {
  body: OpenIdConnectProviderContract;
  ifMatch: string;
}

/** Parameters for `remove`. */
export interface DeleteProviderRequest extends ProviderRequest {
  ifMatch: string;
}

interface RawResponse {
  status: number;
  etag: string | null;
  body: unknown;
}

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);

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

function parseRetryAfter(raw: string | null): number | null {
  if (raw === null) {
    return null;
  }
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds;
  }
  const timestamp = Date.parse(raw);
  if (Number.isFinite(timestamp)) {
    return Math.max(0, (timestamp - Date.now()) / 1000);
  }
  return null;
}

function backoffMs(attempt: number, retryAfterSeconds: number | null): number {
  if (retryAfterSeconds !== null) {
    return Math.min(retryAfterSeconds * 1000, 2_000);
  }
  return 50 * (attempt + 1);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value === "." || value === ".." || value.includes("..") || /[\/\\\u0000-\u001f]/.test(value)) {
    throw new Error("Path parameter contains illegal characters");
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, key: string) => {
    const value = values[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(value);
  });
}

function assertHeaderSafety(headers: Record<string, string>): void {
  for (const [key, value] of Object.entries(headers)) {
    if (/[\r\n]/.test(key) || /[\r\n]/.test(value)) {
      throw new Error("Header names and values must not contain CR or LF characters");
    }
  }
}

function asProvider(body: unknown): OpenIdConnectProviderContract {
  if (body !== null && typeof body === "object" && !Array.isArray(body)) {
    return body as OpenIdConnectProviderContract;
  }
  return {};
}

function asCollection(body: unknown): OpenIdConnectProviderCollection {
  if (body !== null && typeof body === "object" && !Array.isArray(body)) {
    const record = body as JsonObject;
    const rawValue = record.value;
    const value = Array.isArray(rawValue)
      ? rawValue.filter(
          (entry): entry is OpenIdConnectProviderContract =>
            entry !== null && typeof entry === "object"
        )
      : [];
    const nextLink = typeof record.nextLink === "string" ? record.nextLink : undefined;
    const count = typeof record.count === "number" ? record.count : undefined;
    return { value, nextLink, count };
  }
  return { value: [] };
}

function asClientSecret(body: unknown): ClientSecretContract {
  if (body !== null && typeof body === "object" && !Array.isArray(body)) {
    return body as ClientSecretContract;
  }
  return {};
}

function scopeOf(params: ServiceScope): Record<string, string> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function providerScopeOf(params: ProviderRequest): Record<string, string> {
  return { ...scopeOf(params), opid: params.opid };
}

function withHeaders(options: RequestOptions | undefined, extra: Record<string, string>): RequestOptions {
  return { ...options, headers: { ...options?.headers, ...extra } };
}

/**
 * Client for the API Management OpenID Connect Provider API.
 *
 * All transport concerns (timeouts, abort signals, retry with backoff) live in
 * one place so each endpoint method stays a one-liner.
 */
export class ApiManagementClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ApiManagementClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = config.apiVersion ?? DEFAULT_API_VERSION;
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative operation path plus query values against the base URL. */
  buildUrl(path: string, query: Record<string, string | number | boolean | undefined> = {}): string {
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) {
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url.toString();
  }

  private async send(
    method: string,
    pathTemplate: string,
    pathValues: Record<string, string>,
    query: Record<string, string | number | boolean | undefined>,
    body: JsonObject | undefined,
    options: RequestOptions | undefined
  ): Promise<RawResponse> {
    const path = fillPath(pathTemplate, pathValues);
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    const extraHeaders = options?.headers ?? {};
    assertHeaderSafety(extraHeaders);
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = method === "HEAD" ? "" : await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return { status: response.status, etag: response.headers.get("ETag"), body: parsed };
        }
        const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, retryAfter));
          continue;
        }
        throw new ApiManagementError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed,
          retryAfter
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ApiManagementError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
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

  /** Lists all OpenID Connect providers of the service. */
  async listByService(params: ListProvidersRequest): Promise<OpenIdConnectProviderCollection> {
    const response = await this.send(
      "GET",
      PROVIDERS_PATH,
      scopeOf(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      undefined,
      params.options
    );
    return asCollection(response.body);
  }

  /** Gets the entity state (ETag) version of a provider. */
  async getEntityTag(params: ProviderRequest): Promise<EntityTag> {
    const response = await this.send(
      "HEAD",
      PROVIDER_PATH,
      providerScopeOf(params),
      {},
      undefined,
      params.options
    );
    return { etag: response.etag, status: response.status };
  }

  /** Gets a provider without secrets. */
  async get(params: ProviderRequest): Promise<OpenIdConnectProviderContract> {
    const response = await this.send(
      "GET",
      PROVIDER_PATH,
      providerScopeOf(params),
      {},
      undefined,
      params.options
    );
    return asProvider(response.body);
  }

  /** Creates or updates a provider. */
  async createOrUpdate(params: CreateOrUpdateProviderRequest): Promise<OpenIdConnectProviderContract> {
    const options =
      params.ifMatch === undefined
        ? params.options
        : withHeaders(params.options, { "If-Match": params.ifMatch });
    const response = await this.send(
      "PUT",
      PROVIDER_PATH,
      providerScopeOf(params),
      {},
      params.body,
      options
    );
    return asProvider(response.body);
  }

  /** Updates an existing provider. `If-Match` is mandatory. */
  async update(params: UpdateProviderRequest): Promise<OpenIdConnectProviderContract> {
    const response = await this.send(
      "PATCH",
      PROVIDER_PATH,
      providerScopeOf(params),
      {},
      params.body,
      withHeaders(params.options, { "If-Match": params.ifMatch })
    );
    return asProvider(response.body);
  }

  /** Deletes a provider. `If-Match` is mandatory. */
  async remove(params: DeleteProviderRequest): Promise<void> {
    await this.send(
      "DELETE",
      PROVIDER_PATH,
      providerScopeOf(params),
      {},
      undefined,
      withHeaders(params.options, { "If-Match": params.ifMatch })
    );
  }

  /** Gets the client secret of a provider. */
  async listSecrets(params: ProviderRequest): Promise<ClientSecretContract> {
    const response = await this.send(
      "POST",
      `${PROVIDER_PATH}/listSecrets`,
      providerScopeOf(params),
      {},
      undefined,
      params.options
    );
    return asClientSecret(response.body);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ApiManagementClientConfig = {}): ApiManagementClient {
  return new ApiManagementClient(config);
}
