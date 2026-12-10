/**
 * Zero-dependency TypeScript SDK for the Azure Container Registry runtime API
 * (`apisguru-apis-azure.com-containerregistry-2019-07-15-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/acr/v1/_catalog", operationId: "GetAcrRepositories" },
  { method: "DELETE", path: "/acr/v1/{name}", operationId: "DeleteAcrRepository" },
  { method: "GET", path: "/acr/v1/{name}", operationId: "GetAcrRepositoryAttributes" },
  { method: "PATCH", path: "/acr/v1/{name}", operationId: "UpdateAcrRepositoryAttributes" },
  { method: "GET", path: "/acr/v1/{name}/_manifests", operationId: "GetAcrManifests" },
  { method: "GET", path: "/acr/v1/{name}/_manifests/{reference}", operationId: "GetAcrManifestAttributes" },
  { method: "PATCH", path: "/acr/v1/{name}/_manifests/{reference}", operationId: "UpdateAcrManifestAttributes" },
  { method: "GET", path: "/acr/v1/{name}/_tags", operationId: "GetAcrTags" },
  { method: "DELETE", path: "/acr/v1/{name}/_tags/{reference}", operationId: "DeleteAcrTag" },
  { method: "GET", path: "/acr/v1/{name}/_tags/{reference}", operationId: "GetAcrTagAttributes" },
  { method: "PATCH", path: "/acr/v1/{name}/_tags/{reference}", operationId: "UpdateAcrTagAttributes" },
  { method: "POST", path: "/oauth2/exchange", operationId: "GetAcrRefreshTokenFromExchange" },
  { method: "GET", path: "/oauth2/token", operationId: "GetAcrAccessTokenFromLogin" },
  { method: "POST", path: "/oauth2/token", operationId: "GetAcrAccessToken" },
  { method: "GET", path: "/v2/", operationId: "GetDockerRegistryV2Support" },
  { method: "GET", path: "/v2/_catalog", operationId: "GetRepositories" },
  { method: "DELETE", path: "/v2/{name}/manifests/{reference}", operationId: "DeleteManifest" },
  { method: "GET", path: "/v2/{name}/manifests/{reference}", operationId: "GetManifest" },
  { method: "PUT", path: "/v2/{name}/manifests/{reference}", operationId: "CreateManifest" },
  { method: "GET", path: "/v2/{name}/tags/list", operationId: "GetTagList" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string or form parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** ACR error detail. */
export interface AcrErrorInfo {
  code?: string;
  detail?: unknown;
  message?: string;
}

/** ACR error envelope returned for failed operations. */
export interface AcrErrors {
  errors?: AcrErrorInfo[];
}

/** Attributes that can be toggled on repositories, manifests and tags. */
export interface ChangeableAttributes {
  deleteEnabled?: boolean;
  listEnabled?: boolean;
  readEnabled?: boolean;
  writeEnabled?: boolean;
}

/** Repository attributes returned by `GET /acr/v1/{name}`. */
export interface RepositoryAttributes {
  changeableAttributes?: ChangeableAttributes;
  createdTime?: string;
  imageName?: string;
  lastUpdateTime?: string;
  manifestCount?: number;
  registry?: string;
  tagCount?: number;
}

/** Result of deleting a repository. */
export interface DeletedRepository {
  manifestsDeleted?: string[];
  tagsDeleted?: string[];
}

/** Repository name list. */
export interface Repositories {
  repositories?: string[];
}

/** Manifest attribute summary. */
export interface AcrManifestAttributesBase {
  architecture?: string;
  changeableAttributes?: ChangeableAttributes;
  configMediaType?: string;
  createdTime?: string;
  digest?: string;
  imageSize?: number;
  lastUpdateTime?: string;
  mediaType?: string;
  os?: string;
  tags?: string[];
}

/** Manifest list of a repository. */
export interface AcrManifests {
  imageName?: string;
  manifests?: AcrManifestAttributesBase[];
  registry?: string;
}

/** Attributes of a single manifest. */
export interface AcrManifestAttributes {
  imageName?: string;
  manifest?: AcrManifestAttributesBase;
  registry?: string;
}

/** Tag attribute summary. */
export interface AcrTagAttributesBase {
  changeableAttributes?: ChangeableAttributes;
  createdTime?: string;
  digest?: string;
  lastUpdateTime?: string;
  name?: string;
  signed?: boolean;
}

/** Tag list of a repository. */
export interface AcrRepositoryTags {
  imageName?: string;
  registry?: string;
  tags?: AcrTagAttributesBase[];
}

/** Attributes of a single tag. */
export interface AcrTagAttributes {
  imageName?: string;
  registry?: string;
  tag?: AcrTagAttributesBase;
}

/** ACR refresh token. */
export interface RefreshToken {
  refresh_token?: string;
}

/** ACR access token. */
export interface AccessToken {
  access_token?: string;
}

/** Docker V2 descriptor for config and layers. */
export interface V2Descriptor {
  digest?: string;
  mediaType?: string;
  size?: number;
}

/** Image manifest payload. */
export interface Manifest {
  architecture?: string;
  config?: V2Descriptor;
  fsLayers?: { blobSum?: string }[];
  history?: { v1Compatibility?: string }[];
  layers?: V2Descriptor[];
  mediaType?: string;
  name?: string;
  schemaVersion?: number;
  signatures?: unknown[];
  tag?: string;
}

/** Result of the tag listing endpoint. */
export interface RepositoryTags {
  name?: string;
  tags?: string[];
}

/** Body of `POST /oauth2/exchange`. */
export interface RefreshTokenRequest {
  grant_type: "access_token_refresh_token" | "access_token" | "refresh_token";
  service: string;
  tenant?: string;
  refresh_token?: string;
  access_token?: string;
}

/** Body of `POST /oauth2/token`. */
export interface AccessTokenRequest {
  grant_type: "refresh_token";
  service: string;
  scope: string;
  refresh_token: string;
}

/** Query parameters shared by the paginated listing endpoints. */
export interface PagingParams {
  last?: string;
  n?: number;
}

/** Query parameters of the ACR manifest and tag listings. */
export interface OrderedPagingParams extends PagingParams {
  orderby?: string;
}

/** Query parameters of the ACR tag listing. */
export interface TagListParams extends OrderedPagingParams {
  digest?: string;
}

/** Constructor options for {@link RegistryClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Basic-auth user name. */
  username?: string;
  /** Basic-auth password. */
  password?: string;
  /** Bearer token sent as `Authorization`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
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

const DEFAULT_BASE_URL = "https://azure.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function noCrlf(value: string, label: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${label}`);
  }
  return value;
}

function pathParam(value: string): string {
  const clean = noCrlf(value, "path parameter");
  const segments = clean.split("/");
  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      throw new Error("Path traversal blocked");
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/").replace(/%3A/gi, ":");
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

function encodeBasic(username: string, password: string): string {
  return `Basic ${btoa(`${noCrlf(username, "user name")}:${noCrlf(password, "password")}`)}`;
}

function toScope(scope: string | readonly string[]): string {
  return typeof scope === "string" ? scope : scope.join(" ");
}

interface RequestInitOptions extends RequestOptions {
  query?: Record<string, QueryValue>;
  json?: unknown;
  form?: Record<string, QueryValue>;
  raw?: { body: string; contentType: string };
  accept?: string;
}

/**
 * Typed client for the Azure Container Registry runtime API.
 *
 * @example
 * const client = new RegistryClient({ username: "user", password: "secret" });
 * const repositories = await client.getAcrRepositories({ n: 10 });
 */
export class RegistryClient {
  readonly baseUrl: string;
  private readonly authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.authorization = options.token
      ? `Bearer ${noCrlf(options.token, "token")}`
      : options.username !== undefined && options.password !== undefined
        ? encodeBasic(options.username, options.password)
        : undefined;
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
    const baseUrl = new URL(base);
    const url = new URL(`${baseUrl.origin}${baseUrl.pathname.replace(/\/$/, "")}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /acr/v1/_catalog` — list repositories in the registry. */
  async getAcrRepositories(params: PagingParams = {}, options: RequestOptions = {}): Promise<Repositories> {
    return this.request<Repositories>("GET", "/acr/v1/_catalog", {
      query: { last: params.last, n: params.n },
      signal: options.signal,
    });
  }

  /** `DELETE /acr/v1/{name}` — delete a repository. */
  async deleteAcrRepository(name: string, options: RequestOptions = {}): Promise<DeletedRepository> {
    return this.request<DeletedRepository>("DELETE", `/acr/v1/${pathParam(name)}`, { signal: options.signal });
  }

  /** `GET /acr/v1/{name}` — repository attributes. */
  async getAcrRepositoryAttributes(name: string, options: RequestOptions = {}): Promise<RepositoryAttributes> {
    return this.request<RepositoryAttributes>("GET", `/acr/v1/${pathParam(name)}`, { signal: options.signal });
  }

  /** `PATCH /acr/v1/{name}` — update repository attributes. */
  async updateAcrRepositoryAttributes(
    name: string,
    attributes: ChangeableAttributes,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("PATCH", `/acr/v1/${pathParam(name)}`, {
      json: attributes,
      signal: options.signal,
    });
  }

  /** `GET /acr/v1/{name}/_manifests` — list manifests of a repository. */
  async getAcrManifests(
    name: string,
    params: OrderedPagingParams = {},
    options: RequestOptions = {}
  ): Promise<AcrManifests> {
    return this.request<AcrManifests>("GET", `/acr/v1/${pathParam(name)}/_manifests`, {
      query: { last: params.last, n: params.n, orderby: params.orderby },
      signal: options.signal,
    });
  }

  /** `GET /acr/v1/{name}/_manifests/{reference}` — manifest attributes. */
  async getAcrManifestAttributes(
    name: string,
    reference: string,
    options: RequestOptions = {}
  ): Promise<AcrManifestAttributes> {
    return this.request<AcrManifestAttributes>(
      "GET",
      `/acr/v1/${pathParam(name)}/_manifests/${pathParam(reference)}`,
      { signal: options.signal }
    );
  }

  /** `PATCH /acr/v1/{name}/_manifests/{reference}` — update manifest attributes. */
  async updateAcrManifestAttributes(
    name: string,
    reference: string,
    attributes: ChangeableAttributes,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("PATCH", `/acr/v1/${pathParam(name)}/_manifests/${pathParam(reference)}`, {
      json: attributes,
      signal: options.signal,
    });
  }

  /** `GET /acr/v1/{name}/_tags` — list tags of a repository. */
  async getAcrTags(name: string, params: TagListParams = {}, options: RequestOptions = {}): Promise<AcrRepositoryTags> {
    return this.request<AcrRepositoryTags>("GET", `/acr/v1/${pathParam(name)}/_tags`, {
      query: { last: params.last, n: params.n, orderby: params.orderby, digest: params.digest },
      signal: options.signal,
    });
  }

  /** `DELETE /acr/v1/{name}/_tags/{reference}` — delete a tag. */
  async deleteAcrTag(name: string, reference: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", `/acr/v1/${pathParam(name)}/_tags/${pathParam(reference)}`, {
      signal: options.signal,
    });
  }

  /** `GET /acr/v1/{name}/_tags/{reference}` — tag attributes. */
  async getAcrTagAttributes(name: string, reference: string, options: RequestOptions = {}): Promise<AcrTagAttributes> {
    return this.request<AcrTagAttributes>("GET", `/acr/v1/${pathParam(name)}/_tags/${pathParam(reference)}`, {
      signal: options.signal,
    });
  }

  /** `PATCH /acr/v1/{name}/_tags/{reference}` — update tag attributes. */
  async updateAcrTagAttributes(
    name: string,
    reference: string,
    attributes: ChangeableAttributes,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("PATCH", `/acr/v1/${pathParam(name)}/_tags/${pathParam(reference)}`, {
      json: attributes,
      signal: options.signal,
    });
  }

  /** `POST /oauth2/exchange` — exchange AAD tokens for an ACR refresh token. */
  async getAcrRefreshTokenFromExchange(
    body: RefreshTokenRequest,
    options: RequestOptions = {}
  ): Promise<RefreshToken> {
    return this.request<RefreshToken>("POST", "/oauth2/exchange", { form: { ...body }, signal: options.signal });
  }

  /** `GET /oauth2/token` — exchange user name, password and scope for an access token. */
  async getAcrAccessTokenFromLogin(
    params: { service: string; scope: string | readonly string[] },
    options: RequestOptions = {}
  ): Promise<AccessToken> {
    return this.request<AccessToken>("GET", "/oauth2/token", {
      query: { service: params.service, scope: toScope(params.scope) },
      signal: options.signal,
    });
  }

  /** `POST /oauth2/token` — exchange a refresh token for an access token. */
  async getAcrAccessToken(body: AccessTokenRequest, options: RequestOptions = {}): Promise<AccessToken> {
    return this.request<AccessToken>("POST", "/oauth2/token", { form: { ...body }, signal: options.signal });
  }

  /** `GET /v2/` — check Docker Registry HTTP API v2 support. */
  async getDockerRegistryV2Support(options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("GET", "/v2/", { signal: options.signal });
  }

  /** `GET /v2/_catalog` — list repositories. */
  async getRepositories(params: PagingParams = {}, options: RequestOptions = {}): Promise<Repositories> {
    return this.request<Repositories>("GET", "/v2/_catalog", {
      query: { last: params.last, n: params.n },
      signal: options.signal,
    });
  }

  /** `DELETE /v2/{name}/manifests/{reference}` — delete a manifest by digest. */
  async deleteManifest(name: string, reference: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", `/v2/${pathParam(name)}/manifests/${pathParam(reference)}`, {
      signal: options.signal,
    });
  }

  /** `GET /v2/{name}/manifests/{reference}` — pull a manifest. */
  async getManifest(
    name: string,
    reference: string,
    params: { accept?: string } = {},
    options: RequestOptions = {}
  ): Promise<Manifest> {
    return this.request<Manifest>("GET", `/v2/${pathParam(name)}/manifests/${pathParam(reference)}`, {
      accept: params.accept,
      signal: options.signal,
    });
  }

  /** `PUT /v2/{name}/manifests/{reference}` — push a manifest. */
  async createManifest(
    name: string,
    reference: string,
    manifest: Manifest,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("PUT", `/v2/${pathParam(name)}/manifests/${pathParam(reference)}`, {
      raw: { body: JSON.stringify(manifest), contentType: "application/vnd.docker.distribution.manifest.v2+json" },
      signal: options.signal,
    });
  }

  /** `GET /v2/{name}/tags/list` — list tags of a repository. */
  async getTagList(name: string, options: RequestOptions = {}): Promise<RepositoryTags> {
    return this.request<RepositoryTags>("GET", `/v2/${pathParam(name)}/tags/list`, { signal: options.signal });
  }

  private async request<T>(method: string, path: string, init: RequestInitOptions = {}): Promise<T> {
    const url = this.buildUrl(path, init.query);
    let body: string | undefined;
    let contentType: string | undefined;
    if (init.json !== undefined) {
      body = JSON.stringify(init.json);
      contentType = "application/json";
    } else if (init.form !== undefined) {
      const form = new URLSearchParams();
      for (const [key, value] of Object.entries(init.form)) {
        if (value !== undefined && value !== null) {
          form.set(key, String(value));
        }
      }
      body = form.toString();
      contentType = "application/x-www-form-urlencoded";
    } else if (init.raw !== undefined) {
      body = init.raw.body;
      contentType = init.raw.contentType;
    }

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, noCrlf(value, "header value"));
        }
        if (this.authorization !== undefined) {
          headers.set("Authorization", this.authorization);
        }
        headers.set("Accept", noCrlf(init.accept ?? "application/json", "accept header"));
        if (contentType !== undefined) {
          headers.set("Content-Type", contentType);
        }

        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          requestInit.body = body;
        }
        const response = await this.fetchFn(url, requestInit);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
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
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        init.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new RegistryClient(options)`. */
export function createClient(options: ClientOptions = {}): RegistryClient {
  return new RegistryClient(options);
}
