/**
 * Zero-dependency TypeScript SDK for the Azure Container Registry Scope Map &
 * Token management API (`Microsoft.ContainerRegistry`, api-version
 * `2019-05-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const REGISTRY_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}";
const SCOPE_MAP_PATH = `${REGISTRY_BASE}/scopeMaps/{scopeMapName}`;
const TOKEN_PATH = `${REGISTRY_BASE}/tokens/{tokenName}`;

/** 100% of the operations defined in the Scope Map OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: `${REGISTRY_BASE}/generateCredentials`,
    operationId: "Registries_GenerateCredentials",
  },
  { method: "GET", path: `${REGISTRY_BASE}/scopeMaps`, operationId: "ScopeMaps_List" },
  { method: "DELETE", path: SCOPE_MAP_PATH, operationId: "ScopeMaps_Delete" },
  { method: "GET", path: SCOPE_MAP_PATH, operationId: "ScopeMaps_Get" },
  { method: "PATCH", path: SCOPE_MAP_PATH, operationId: "ScopeMaps_Update" },
  { method: "PUT", path: SCOPE_MAP_PATH, operationId: "ScopeMaps_Create" },
  { method: "GET", path: `${REGISTRY_BASE}/tokens`, operationId: "Tokens_List" },
  { method: "DELETE", path: TOKEN_PATH, operationId: "Tokens_Delete" },
  { method: "GET", path: TOKEN_PATH, operationId: "Tokens_Get" },
  { method: "PATCH", path: TOKEN_PATH, operationId: "Tokens_Update" },
  { method: "PUT", path: TOKEN_PATH, operationId: "Tokens_Create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state of a container registry child resource. */
export const PROVISIONING_STATES = [
  "Creating",
  "Updating",
  "Deleting",
  "Succeeded",
  "Failed",
  "Canceled",
] as const;

/** Provisioning state of a container registry child resource. */
export type ProvisioningState = (typeof PROVISIONING_STATES)[number];

/** Token status values accepted by the service. */
export const TOKEN_STATUSES = ["enabled", "disabled"] as const;

/** The status of a token. */
export type TokenStatus = (typeof TOKEN_STATUSES)[number];

/** Names of the token passwords. */
export const TOKEN_PASSWORD_NAMES = ["password1", "password2"] as const;

/** The name of a token password. */
export type TokenPasswordName = (typeof TOKEN_PASSWORD_NAMES)[number];

/** Names of the token certificates. */
export const TOKEN_CERTIFICATE_NAMES = ["certificate1", "certificate2"] as const;

/** The name of a token certificate. */
export type TokenCertificateName = (typeof TOKEN_CERTIFICATE_NAMES)[number];

/** The resource model definition for an ARM proxy resource. */
export interface ProxyResource {
  /** The resource ID. */
  readonly id?: string;
  /** The name of the resource. */
  readonly name?: string;
  /** The type of the resource. */
  readonly type?: string;
}

/** The properties of a scope map. */
export interface ScopeMapProperties {
  /** The list of scoped permissions for registry artifacts. */
  actions: string[];
  /** The creation date of the scope map. */
  readonly creationDate?: string;
  /** The user friendly description of the scope map. */
  description?: string;
  /** Provisioning state of the resource. */
  readonly provisioningState?: ProvisioningState;
  /** The type of the scope map, e.g. a built-in scope map. */
  readonly type?: string;
}

/** An object that represents a scope map for a container registry. */
export interface ScopeMap extends ProxyResource {
  properties?: ScopeMapProperties;
}

/** The result of a request to list scope maps for a container registry. */
export interface ScopeMapListResult {
  /** The URI used to request the next list of scope maps. */
  nextLink?: string;
  /** The list of scope maps. */
  value?: ScopeMap[];
}

/** The update parameters for scope map properties. */
export interface ScopeMapPropertiesUpdateParameters {
  /** The list of scope permissions for registry artifacts. */
  actions?: string[];
  /** The user friendly description of the scope map. */
  description?: string;
}

/** The properties for updating a scope map. */
export interface ScopeMapUpdateParameters {
  properties?: ScopeMapPropertiesUpdateParameters;
}

/** The properties of a certificate used for authenticating a token. */
export interface TokenCertificate {
  /** Base64 encoded PEM certificate used for authenticating the token. */
  encodedPemCertificate?: string;
  /** The expiry datetime of the certificate. */
  expiry?: string;
  /** The name of the certificate. */
  name?: TokenCertificateName;
  /** The thumbprint of the certificate. */
  thumbprint?: string;
}

/** The password used for authenticating the token of a container registry. */
export interface TokenPassword {
  /** The creation datetime of the password. */
  creationTime?: string;
  /** The expiry datetime of the password. */
  expiry?: string;
  /** The password name, `password1` or `password2`. */
  name?: TokenPasswordName;
  /** The password value. */
  readonly value?: string;
}

/** The properties of the credentials used for authenticating the token. */
export interface TokenCredentialsProperties {
  certificates?: TokenCertificate[];
  passwords?: TokenPassword[];
}

/** The properties of a token. */
export interface TokenProperties {
  /** The creation date of the token. */
  readonly creationDate?: string;
  /** The credentials that can be used for authenticating the token. */
  credentials?: TokenCredentialsProperties;
  /** The user/group/application object ID the token is created for. */
  objectId?: string;
  /** Provisioning state of the resource. */
  readonly provisioningState?: ProvisioningState;
  /** The resource ID of the scope map associated with the token. */
  scopeMapId?: string;
  /** The status of the token, enabled or disabled. */
  status?: TokenStatus;
}

/** An object that represents a token for a container registry. */
export interface Token extends ProxyResource {
  properties?: TokenProperties;
}

/** The result of a request to list tokens for a container registry. */
export interface TokenListResult {
  /** The URI used to request the next list of tokens. */
  nextLink?: string;
  /** The list of tokens. */
  value?: Token[];
}

/** The parameters for updating token properties. */
export interface TokenUpdateProperties {
  credentials?: TokenCredentialsProperties;
  /** The resource ID of the scope map associated with the token. */
  scopeMapId?: string;
  /** The status of the token, enabled or disabled. */
  status?: TokenStatus;
}

/** The parameters for updating a token. */
export interface TokenUpdateParameters {
  properties?: TokenUpdateProperties;
}

/** The parameters used to generate credentials for a token or user. */
export interface GenerateCredentialsParameters {
  /** The expiry date after which the credentials become invalid. */
  expiry?: string;
  /** The name of the password to regenerate. */
  name?: TokenPasswordName;
  /** The resource ID of the token to generate credentials for. */
  tokenId?: string;
}

/** The response from the GenerateCredentials operation. */
export interface GenerateCredentialsResult {
  /** The list of passwords for the container registry. */
  passwords?: TokenPassword[];
  /** The username for the container registry. */
  username?: string;
}

/** Path parameters shared by every registry-scoped operation. */
export interface RegistryPathParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly registryName: string;
}

/** Path parameters for scope map operations. */
export interface ScopeMapPathParams extends RegistryPathParams {
  readonly scopeMapName: string;
}

/** Path parameters for token operations. */
export interface TokenPathParams extends RegistryPathParams {
  readonly tokenName: string;
}

/** Constructor options for {@link ContainerRegistryClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI `servers[0].url`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-05-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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
  readonly signal?: AbortSignal;
}

/** Outcome of an ARM long-running delete (202 accepted or 204 gone). */
export interface DeleteResult {
  /** HTTP status returned by the service. */
  readonly status: number;
}

/** Error thrown for non-2xx responses. */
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
const DEFAULT_API_VERSION = "2019-05-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly jsonBody?: unknown;
  readonly accept?: string;
  readonly signal?: AbortSignal;
}

function rejectUnsafe(value: string, what: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${what}`);
  }
  if (value.split(/[/\\]/).includes("..")) {
    throw new Error(`Path traversal segment rejected in ${what}`);
  }
  return value;
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(rejectUnsafe(value, `path parameter ${key}`));
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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

/**
 * Typed client for the Azure Container Registry scope map and token API.
 *
 * @example
 * const client = new ContainerRegistryClient({ token });
 * const maps = await client.listScopeMaps({
 *   subscriptionId: "0000",
 *   resourceGroupName: "myResourceGroup",
 *   registryName: "myRegistry",
 * });
 */
export class ContainerRegistryClient {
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = rejectUnsafe(path.startsWith("/") ? path : `/${path}`, "path");
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, rejectUnsafe(String(value), "query"));
      }
    }
    return url;
  }

  /** `POST .../generateCredentials` - generate keys for a token of a registry. */
  async generateCredentials(
    params: RegistryPathParams,
    body: GenerateCredentialsParameters,
    options: RequestOptions = {}
  ): Promise<GenerateCredentialsResult | undefined> {
    return this.sendMaybe<GenerateCredentialsResult>(
      "POST",
      fillPath(`${REGISTRY_BASE}/generateCredentials`, toPathParams(params)),
      { jsonBody: body, signal: options.signal }
    );
  }

  /** `GET .../scopeMaps` - list all scope maps of a registry. */
  async listScopeMaps(
    params: RegistryPathParams,
    options: RequestOptions = {}
  ): Promise<ScopeMapListResult> {
    return this.send<ScopeMapListResult>("GET", fillPath(`${REGISTRY_BASE}/scopeMaps`, toPathParams(params)), {
      signal: options.signal,
    });
  }

  /** `GET .../scopeMaps/{scopeMapName}` - get a scope map. */
  async getScopeMap(params: ScopeMapPathParams, options: RequestOptions = {}): Promise<ScopeMap> {
    return this.send<ScopeMap>("GET", fillPath(SCOPE_MAP_PATH, toPathParams(params)), {
      signal: options.signal,
    });
  }

  /** `PUT .../scopeMaps/{scopeMapName}` - create or replace a scope map. */
  async createScopeMap(
    params: ScopeMapPathParams,
    body: ScopeMap,
    options: RequestOptions = {}
  ): Promise<ScopeMap> {
    return this.send<ScopeMap>("PUT", fillPath(SCOPE_MAP_PATH, toPathParams(params)), {
      jsonBody: body,
      signal: options.signal,
    });
  }

  /** `PATCH .../scopeMaps/{scopeMapName}` - update a scope map. */
  async updateScopeMap(
    params: ScopeMapPathParams,
    body: ScopeMapUpdateParameters,
    options: RequestOptions = {}
  ): Promise<ScopeMap> {
    return this.send<ScopeMap>("PATCH", fillPath(SCOPE_MAP_PATH, toPathParams(params)), {
      jsonBody: body,
      signal: options.signal,
    });
  }

  /** `DELETE .../scopeMaps/{scopeMapName}` - delete a scope map. */
  async deleteScopeMap(params: ScopeMapPathParams, options: RequestOptions = {}): Promise<DeleteResult> {
    const result = await this.sendRaw("DELETE", fillPath(SCOPE_MAP_PATH, toPathParams(params)), {
      signal: options.signal,
    });
    return { status: result.status };
  }

  /** `GET .../tokens` - list all tokens of a registry. */
  async listTokens(params: RegistryPathParams, options: RequestOptions = {}): Promise<TokenListResult> {
    return this.send<TokenListResult>("GET", fillPath(`${REGISTRY_BASE}/tokens`, toPathParams(params)), {
      signal: options.signal,
    });
  }

  /** `GET .../tokens/{tokenName}` - get a token. */
  async getToken(params: TokenPathParams, options: RequestOptions = {}): Promise<Token> {
    return this.send<Token>("GET", fillPath(TOKEN_PATH, toPathParams(params)), {
      signal: options.signal,
    });
  }

  /** `PUT .../tokens/{tokenName}` - create or replace a token. */
  async createToken(params: TokenPathParams, body: Token, options: RequestOptions = {}): Promise<Token> {
    return this.send<Token>("PUT", fillPath(TOKEN_PATH, toPathParams(params)), {
      jsonBody: body,
      signal: options.signal,
    });
  }

  /** `PATCH .../tokens/{tokenName}` - update a token. */
  async updateToken(
    params: TokenPathParams,
    body: TokenUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Token> {
    return this.send<Token>("PATCH", fillPath(TOKEN_PATH, toPathParams(params)), {
      jsonBody: body,
      signal: options.signal,
    });
  }

  /** `DELETE .../tokens/{tokenName}` - delete a token. */
  async deleteToken(params: TokenPathParams, options: RequestOptions = {}): Promise<DeleteResult> {
    const result = await this.sendRaw("DELETE", fillPath(TOKEN_PATH, toPathParams(params)), {
      signal: options.signal,
    });
    return { status: result.status };
  }

  /** Follow every `nextLink` of a scope map listing. */
  async listAllScopeMaps(params: RegistryPathParams, options: RequestOptions = {}): Promise<ScopeMap[]> {
    const items: ScopeMap[] = [];
    let page = await this.listScopeMaps(params, options);
    items.push(...(page.value ?? []));
    let next = page.nextLink;
    while (next !== undefined && next.length > 0) {
      page = await this.getPage<ScopeMapListResult>(next, options);
      items.push(...(page.value ?? []));
      next = page.nextLink;
    }
    return items;
  }

  /** Follow every `nextLink` of a token listing. */
  async listAllTokens(params: RegistryPathParams, options: RequestOptions = {}): Promise<Token[]> {
    const items: Token[] = [];
    let page = await this.listTokens(params, options);
    items.push(...(page.value ?? []));
    let next = page.nextLink;
    while (next !== undefined && next.length > 0) {
      page = await this.getPage<TokenListResult>(next, options);
      items.push(...(page.value ?? []));
      next = page.nextLink;
    }
    return items;
  }

  private async getPage<T>(nextLink: string, options: RequestOptions): Promise<T> {
    const url = new URL(nextLink);
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("nextLink origin mismatch (SSRF blocked)");
    }
    const query: Record<string, QueryValue> = {};
    url.searchParams.forEach((value: string, key: string) => {
      query[key] = value;
    });
    return this.send<T>("GET", url.pathname, { query, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendMaybe<T>(method: string, path: string, options: SendOptions): Promise<T | undefined> {
    const result = await this.sendRaw(method, path, options);
    if (result.data === undefined) {
      return undefined;
    }
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.jsonBody === undefined ? undefined : JSON.stringify(options.jsonBody);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, rejectUnsafe(value, "header"));
        }
        headers.set("Accept", options.accept ?? "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${rejectUnsafe(this.token, "header")}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          return { status: response.status, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

function toPathParams(params: RegistryPathParams | ScopeMapPathParams | TokenPathParams): Record<string, string> {
  const out: Record<string, string> = {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    registryName: params.registryName,
  };
  if ("scopeMapName" in params) {
    out.scopeMapName = params.scopeMapName;
  }
  if ("tokenName" in params) {
    out.tokenName = params.tokenName;
  }
  return out;
}

/** Convenience factory mirroring `new ContainerRegistryClient(options)`. */
export function createClient(options: ClientOptions = {}): ContainerRegistryClient {
  return new ContainerRegistryClient(options);
}
