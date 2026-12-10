/**
 * Zero-dependency TypeScript SDK for the Azure API Management
 * AuthorizationServer resource (api-version 2022-09-01-preview).
 *
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface TokenBodyParameterContract {
  name?: string;
  value?: string;
}

export interface AuthorizationServerContractProperties {
  description?: string;
  displayName?: string;
  clientRegistrationEndpoint?: string;
  authorizationEndpoint?: string;
  tokenEndpoint?: string;
  supportState?: boolean;
  defaultScope?: string;
  clientId?: string;
  clientSecret?: string;
  grantTypes?: string[];
  authorizationMethods?: string[];
  clientAuthenticationMethod?: string[];
  tokenBodyParameters?: TokenBodyParameterContract[];
  url?: string;
}

export interface AuthorizationServerContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: AuthorizationServerContractProperties;
}

export interface AuthorizationServerUpdateContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: AuthorizationServerContractProperties;
}

export interface AuthorizationServerSecretsContract {
  clientSecret?: string;
}

export interface AuthorizationServerCollection {
  value?: AuthorizationServerContract[];
  count?: number;
  nextLink?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiVersion?: string;
  subscriptionId?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export interface ServiceScope {
  subscriptionId?: string;
  resourceGroupName: string;
  serviceName: string;
}

export interface AuthorizationServerRef extends ServiceScope {
  authsid: string;
}

export interface ListByServiceParams extends ServiceScope {
  filter?: string;
  top?: number;
  skip?: number;
}

export interface CreateOrUpdateParams extends AuthorizationServerRef {
  ifMatch?: string;
  body: AuthorizationServerContract;
}

export interface UpdateParams extends AuthorizationServerRef {
  ifMatch: string;
  body: AuthorizationServerUpdateContract;
}

export interface DeleteParams extends AuthorizationServerRef {
  ifMatch: string;
}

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

const API_VERSION = "2022-09-01-preview";
const DEFAULT_BASE_URL = "https://management.azure.com";
const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const SERVER_PATH = `${SERVICE_PATH}/authorizationServers`;
const SERVER_ITEM_PATH = `${SERVER_PATH}/{authsid}`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: SERVER_PATH, operationId: "AuthorizationServer_ListByService" },
  { method: "HEAD", path: SERVER_ITEM_PATH, operationId: "AuthorizationServer_GetEntityTag" },
  { method: "GET", path: SERVER_ITEM_PATH, operationId: "AuthorizationServer_Get" },
  { method: "PUT", path: SERVER_ITEM_PATH, operationId: "AuthorizationServer_CreateOrUpdate" },
  { method: "PATCH", path: SERVER_ITEM_PATH, operationId: "AuthorizationServer_Update" },
  { method: "DELETE", path: SERVER_ITEM_PATH, operationId: "AuthorizationServer_Delete" },
  { method: "POST", path: `${SERVER_ITEM_PATH}/listSecrets`, operationId: "AuthorizationServer_ListSecrets" },
];

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function pathSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`${label} is required`);
  }
  if (value === "." || value === ".." || /[/\\]/.test(value) || /[\u0000-\u001f]/.test(value)) {
    throw new Error(`Invalid ${label}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([A-Za-z]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return pathSegment(value, key);
  });
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | number | undefined>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${path}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface RequestResult<T> {
  data: T;
  etag?: string;
  status: number;
}

export class ApiManagementClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly subscriptionId: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.subscriptionId = options.subscriptionId ?? "";
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 3;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private subscription(scope: ServiceScope): string {
    const id = scope.subscriptionId ?? this.subscriptionId;
    if (!id) {
      throw new Error("subscriptionId is required");
    }
    return id;
  }

  private itemPath(ref: AuthorizationServerRef): string {
    return fillPath(SERVER_ITEM_PATH, {
      subscriptionId: this.subscription(ref),
      resourceGroupName: ref.resourceGroupName,
      serviceName: ref.serviceName,
      authsid: ref.authsid,
    });
  }

  private async send<T>(
    method: string,
    path: string,
    options: {
      query?: Record<string, string | number | undefined>;
      body?: unknown;
      extraHeaders?: Record<string, string>;
    } = {}
  ): Promise<RequestResult<T>> {
    const query: Record<string, string | number | undefined> = {
      "api-version": this.apiVersion,
      ...(options.query ?? {}),
    };
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.extraHeaders ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = {
          method,
          headers,
          signal: controller.signal,
        };
        if (options.body !== undefined) {
          init.body = JSON.stringify(options.body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          const etag = response.headers.get("ETag");
          const result: RequestResult<T> = {
            data: parsed as T,
            status: response.status,
          };
          if (etag !== null) {
            result.etag = etag;
          }
          return result;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** GET /authorizationServers - List a collection of authorization servers. */
  async listByService(params: ListByServiceParams): Promise<AuthorizationServerCollection> {
    const path = fillPath(SERVER_PATH, {
      subscriptionId: this.subscription(params),
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    const result = await this.send<AuthorizationServerCollection>("GET", path, {
      query: { $filter: params.filter, $top: params.top, $skip: params.skip },
    });
    return result.data;
  }

  /** HEAD /authorizationServers/{authsid} - Get the entity tag of a server. */
  async getEntityTag(params: AuthorizationServerRef): Promise<string | undefined> {
    const result = await this.send<undefined>("HEAD", this.itemPath(params));
    return result.etag;
  }

  /** GET /authorizationServers/{authsid} - Get an authorization server. */
  async get(params: AuthorizationServerRef): Promise<AuthorizationServerContract> {
    const result = await this.send<AuthorizationServerContract>("GET", this.itemPath(params));
    return result.data;
  }

  /** PUT /authorizationServers/{authsid} - Create or update a server. */
  async createOrUpdate(params: CreateOrUpdateParams): Promise<AuthorizationServerContract> {
    const extraHeaders: Record<string, string> = {};
    if (params.ifMatch) {
      extraHeaders["If-Match"] = params.ifMatch;
    }
    const result = await this.send<AuthorizationServerContract>("PUT", this.itemPath(params), {
      body: params.body,
      extraHeaders,
    });
    return result.data;
  }

  /** PATCH /authorizationServers/{authsid} - Update a server. */
  async update(params: UpdateParams): Promise<AuthorizationServerContract> {
    const result = await this.send<AuthorizationServerContract>("PATCH", this.itemPath(params), {
      body: params.body,
      extraHeaders: { "If-Match": params.ifMatch },
    });
    return result.data;
  }

  /** DELETE /authorizationServers/{authsid} - Delete a server. */
  async deleteAuthorizationServer(params: DeleteParams): Promise<void> {
    await this.send<undefined>("DELETE", this.itemPath(params), {
      extraHeaders: { "If-Match": params.ifMatch },
    });
  }

  /** POST /authorizationServers/{authsid}/listSecrets - Get client secret. */
  async listSecrets(params: AuthorizationServerRef): Promise<AuthorizationServerSecretsContract> {
    const result = await this.send<AuthorizationServerSecretsContract>(
      "POST",
      `${this.itemPath(params)}/listSecrets`
    );
    return result.data;
  }
}

export function createClient(options: ClientOptions = {}): ApiManagementClient {
  return new ApiManagementClient(options);
}
