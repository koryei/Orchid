/**
 * Zero-dependency TypeScript SDK for the Azure Container Registry data-plane API
 * (`apisguru-apis-azure.com-containerregistry-2019-08-15-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations declared under `paths` in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/acr/v1/_catalog", operationId: "Repository_GetList" },
  { method: "DELETE", path: "/acr/v1/{name}", operationId: "Repository_Delete" },
  { method: "GET", path: "/acr/v1/{name}", operationId: "Repository_GetAttributes" },
  { method: "PATCH", path: "/acr/v1/{name}", operationId: "Repository_UpdateAttributes" },
  { method: "GET", path: "/acr/v1/{name}/_manifests", operationId: "Manifests_GetList" },
  { method: "GET", path: "/acr/v1/{name}/_manifests/{reference}", operationId: "Manifests_GetAttributes" },
  { method: "PATCH", path: "/acr/v1/{name}/_manifests/{reference}", operationId: "Manifests_UpdateAttributes" },
  { method: "GET", path: "/acr/v1/{name}/_tags", operationId: "Tag_GetList" },
  { method: "DELETE", path: "/acr/v1/{name}/_tags/{reference}", operationId: "Tag_Delete" },
  { method: "GET", path: "/acr/v1/{name}/_tags/{reference}", operationId: "Tag_GetAttributes" },
  { method: "PATCH", path: "/acr/v1/{name}/_tags/{reference}", operationId: "Tag_UpdateAttributes" },
  { method: "POST", path: "/oauth2/exchange", operationId: "RefreshTokens_GetFromExchange" },
  { method: "GET", path: "/oauth2/token", operationId: "AccessTokens_GetFromLogin" },
  { method: "POST", path: "/oauth2/token", operationId: "AccessTokens_Get" },
  { method: "GET", path: "/v2/", operationId: "V2Support_Check" },
  { method: "POST", path: "/v2/{name}/blobs/uploads/", operationId: "Blob_Mount" },
  { method: "DELETE", path: "/v2/{name}/blobs/{digest}", operationId: "Blob_Delete" },
  { method: "GET", path: "/v2/{name}/blobs/{digest}", operationId: "Blob_Get" },
  { method: "HEAD", path: "/v2/{name}/blobs/{digest}", operationId: "Blob_Check" },
  { method: "DELETE", path: "/v2/{name}/manifests/{reference}", operationId: "Manifests_Delete" },
  { method: "GET", path: "/v2/{name}/manifests/{reference}", operationId: "Manifests_Get" },
  { method: "PUT", path: "/v2/{name}/manifests/{reference}", operationId: "Manifests_Create" },
  { method: "DELETE", path: "/{nextBlobUuidLink}", operationId: "Blob_CancelUpload" },
  { method: "GET", path: "/{nextBlobUuidLink}", operationId: "Blob_GetStatus" },
  { method: "PATCH", path: "/{nextBlobUuidLink}", operationId: "Blob_Upload" },
  { method: "PUT", path: "/{nextBlobUuidLink}", operationId: "Blob_EndUpload" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a request body. */
export type RequestBody =
  | string
  | Uint8Array
  | ArrayBuffer
  | Blob
  | URLSearchParams
  | Record<string, unknown>;

/** Changeable attributes shared by repositories, manifests and tags. */
export interface ChangeableAttributes {
  deleteEnabled?: boolean;
  listEnabled?: boolean;
  readEnabled?: boolean;
  writeEnabled?: boolean;
}

/** Detailed error entry returned by the registry. */
export interface AcrErrorInfo {
  code?: string;
  detail?: unknown;
  message?: string;
}

/** ACR error envelope describing why an operation failed. */
export interface AcrErrors {
  errors?: AcrErrorInfo[];
}

/** Access token returned by the OAuth2 endpoints. */
export interface AccessToken {
  access_token?: string;
}

/** Refresh token returned by the AAD exchange endpoint. */
export interface RefreshToken {
  refresh_token?: string;
}

/** Repository catalogue. */
export interface Repositories {
  repositories?: string[];
}

/** Repository deletion report. */
export interface DeletedRepository {
  manifestsDeleted?: string[];
  tagsDeleted?: string[];
}

/** Repository attribute details. */
export interface RepositoryAttributes {
  changeableAttributes?: ChangeableAttributes;
  createdTime?: string;
  imageName?: string;
  lastUpdateTime?: string;
  manifestCount?: number;
  registry?: string;
  tagCount?: number;
}

/** Manifest attribute details. */
export interface ManifestAttributesBase {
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

/** Paginated manifest list. */
export interface AcrManifests {
  imageName?: string;
  manifests?: ManifestAttributesBase[];
  registry?: string;
}

/** Single manifest attribute document. */
export interface ManifestAttributes {
  imageName?: string;
  manifest?: ManifestAttributesBase;
  registry?: string;
}

/** Tag attribute details. */
export interface TagAttributesBase {
  changeableAttributes?: ChangeableAttributes;
  createdTime?: string;
  digest?: string;
  lastUpdateTime?: string;
  name?: string;
  signed?: boolean;
}

/** Paginated tag list. */
export interface TagList {
  imageName?: string;
  registry?: string;
  tags?: TagAttributesBase[];
}

/** Single tag attribute document. */
export interface TagAttributes {
  imageName?: string;
  registry?: string;
  tag?: TagAttributesBase;
}

/** Docker V2 layer/config descriptor. */
export interface Descriptor {
  annotations?: Record<string, unknown>;
  digest?: string;
  mediaType?: string;
  size?: number;
  urls?: string[];
}

/** Platform of a referenced manifest. */
export interface Platform {
  architecture?: string;
  features?: string[];
  os?: string;
  variant?: string;
}

/** Manifest list entry. */
export interface ManifestListAttributes {
  digest?: string;
  mediaType?: string;
  platform?: Platform;
  size?: number;
}

/** Requested manifest document (V1, V2, OCI or manifest list). */
export interface ManifestWrapper {
  schemaVersion?: number;
  mediaType?: string;
  config?: Descriptor;
  layers?: Descriptor[];
  manifests?: ManifestListAttributes[];
  architecture?: string;
  name?: string;
  tag?: string;
}

/** Manifest payload accepted by the create operation. */
export interface Manifest {
  schemaVersion?: number;
  mediaType?: string;
  [key: string]: unknown;
}

/** Raw registry response for endpoints without a JSON contract. */
export interface RegistryResult {
  readonly status: number;
  readonly headers: Headers;
  readonly text: string;
  readonly bytes: Uint8Array;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Registry login URL, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Basic-auth user name. */
  username?: string;
  /** Basic-auth password. */
  password?: string;
  /** Bearer token, takes precedence over basic auth. */
  bearerToken?: string;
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

/** Low-level request description used by every typed method. */
export interface CallParams {
  path?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: RequestBody;
  contentType?: string;
  accept?: string;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Pagination parameters shared by the list endpoints. */
export interface PageParams {
  last?: string;
  n?: number;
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

const DEFAULT_BASE_URL = "https://azure.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SKIP_ENCODE = new Set<string>(["nextBlobUuidLink"]);
const RAW_SEGMENT_CHARS = new Map<string, string>([
  ["%3A", ":"],
  ["%40", "@"],
]);

function headerValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(segment: string): string {
  if (segment === "." || segment === "..") {
    throw new Error("Path traversal blocked");
  }
  return encodeURIComponent(segment).replace(/%(?:3A|40)/g, (match: string) => {
    const raw = RAW_SEGMENT_CHARS.get(match);
    return raw === undefined ? match : raw;
  });
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (SKIP_ENCODE.has(key)) {
      const trimmed = value.replace(/^\/+/, "");
      const pathPart = trimmed.split("?")[0] ?? "";
      if (pathPart.split("/").includes("..")) {
        throw new Error("Path traversal blocked");
      }
      return trimmed;
    }
    return value.split("/").map(encodeSegment).join("/");
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseMaybeJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function copyBytes(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

function toPayload(
  body: RequestBody | undefined,
  headers: Headers,
  contentType?: string
): BodyInit | undefined {
  if (body === undefined) {
    return undefined;
  }
  if (typeof body === "string") {
    if (contentType !== undefined) {
      headers.set("Content-Type", contentType);
    }
    return body;
  }
  if (body instanceof URLSearchParams) {
    headers.set("Content-Type", "application/x-www-form-urlencoded");
    return body.toString();
  }
  if (body instanceof Uint8Array) {
    headers.set("Content-Type", contentType ?? "application/octet-stream");
    return copyBytes(body);
  }
  if (body instanceof ArrayBuffer || body instanceof Blob) {
    headers.set("Content-Type", contentType ?? "application/octet-stream");
    return body;
  }
  headers.set("Content-Type", contentType ?? "application/json");
  return JSON.stringify(body);
}

/**
 * Typed client for the Azure Container Registry data-plane API.
 *
 * @example
 * const client = new OrchidClient({ username, password });
 * const repos = await client.getCatalog();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly username: string | undefined;
  private readonly password: string | undefined;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.username = options.username;
    this.password = options.password;
    this.bearerToken = options.bearerToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint template. */
  buildUrl(
    template: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const filled = fillPath(template, pathParams);
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${filled.startsWith("/") ? filled : `/${filled}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private authHeader(): string | undefined {
    if (this.bearerToken !== undefined) {
      return headerValue(`Bearer ${this.bearerToken}`);
    }
    if (this.username !== undefined) {
      return headerValue(`Basic ${btoa(`${this.username}:${this.password ?? ""}`)}`);
    }
    return undefined;
  }

  /** Execute one registry operation and return the raw response. */
  async send(method: string, template: string, params: CallParams = {}): Promise<RegistryResult> {
    const url = this.buildUrl(template, params.path, params.query);
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, headerValue(value));
    }
    for (const [key, value] of Object.entries(params.headers ?? {})) {
      headers.set(key, headerValue(value));
    }
    const authorization = this.authHeader();
    if (authorization !== undefined && !headers.has("Authorization")) {
      headers.set("Authorization", authorization);
    }
    headers.set("Accept", params.accept ?? "application/json");
    const payload = toPayload(params.body, headers, params.contentType);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const bytes = new Uint8Array(await response.arrayBuffer());
        const text = new TextDecoder().decode(bytes);
        if (response.ok) {
          return { status: response.status, headers: response.headers, text, bytes };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${template}`,
          response.status,
          parseMaybeJson(text)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error instanceof Error ? error : new Error(`Request failed: ${method} ${template}`);
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        params.signal?.removeEventListener("abort", forwardAbort);
      }
    }
    throw new Error(`Request failed: ${method} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async sendJson<T>(method: string, template: string, params: CallParams = {}): Promise<T> {
    const result = await this.send(method, template, params);
    return (result.text.length === 0 ? undefined : JSON.parse(result.text)) as T;
  }

  /** `GET /acr/v1/_catalog` - list repositories. */
  getCatalog(params: PageParams = {}, options: RequestOptions = {}): Promise<Repositories> {
    return this.sendJson<Repositories>("GET", "/acr/v1/_catalog", {
      query: { last: params.last, n: params.n },
      signal: options.signal,
    });
  }

  /** `DELETE /acr/v1/{name}` - delete a repository. */
  deleteRepository(name: string, options: RequestOptions = {}): Promise<DeletedRepository> {
    return this.sendJson<DeletedRepository>("DELETE", "/acr/v1/{name}", {
      path: { name },
      signal: options.signal,
    });
  }

  /** `GET /acr/v1/{name}` - repository attributes. */
  getRepositoryAttributes(name: string, options: RequestOptions = {}): Promise<RepositoryAttributes> {
    return this.sendJson<RepositoryAttributes>("GET", "/acr/v1/{name}", {
      path: { name },
      signal: options.signal,
    });
  }

  /** `PATCH /acr/v1/{name}` - update repository attributes. */
  updateRepositoryAttributes(
    name: string,
    attributes: ChangeableAttributes,
    options: RequestOptions = {}
  ): Promise<RegistryResult> {
    return this.send("PATCH", "/acr/v1/{name}", {
      path: { name },
      body: { ...attributes },
      signal: options.signal,
    });
  }

  /** `GET /acr/v1/{name}/_manifests` - list manifests of a repository. */
  listManifests(
    name: string,
    params: PageParams & { orderby?: string } = {},
    options: RequestOptions = {}
  ): Promise<AcrManifests> {
    return this.sendJson<AcrManifests>("GET", "/acr/v1/{name}/_manifests", {
      path: { name },
      query: { last: params.last, n: params.n, orderby: params.orderby },
      signal: options.signal,
    });
  }

  /** `GET /acr/v1/{name}/_manifests/{reference}` - manifest attributes. */
  getManifestAttributes(
    name: string,
    reference: string,
    options: RequestOptions = {}
  ): Promise<ManifestAttributes> {
    return this.sendJson<ManifestAttributes>("GET", "/acr/v1/{name}/_manifests/{reference}", {
      path: { name, reference },
      signal: options.signal,
    });
  }

  /** `PATCH /acr/v1/{name}/_manifests/{reference}` - update manifest attributes. */
  updateManifestAttributes(
    name: string,
    reference: string,
    attributes: ChangeableAttributes,
    options: RequestOptions = {}
  ): Promise<RegistryResult> {
    return this.send("PATCH", "/acr/v1/{name}/_manifests/{reference}", {
      path: { name, reference },
      body: { ...attributes },
      signal: options.signal,
    });
  }

  /** `GET /acr/v1/{name}/_tags` - list tags of a repository. */
  listTags(
    name: string,
    params: PageParams & { orderby?: string; digest?: string } = {},
    options: RequestOptions = {}
  ): Promise<TagList> {
    return this.sendJson<TagList>("GET", "/acr/v1/{name}/_tags", {
      path: { name },
      query: { last: params.last, n: params.n, orderby: params.orderby, digest: params.digest },
      signal: options.signal,
    });
  }

  /** `DELETE /acr/v1/{name}/_tags/{reference}` - delete a tag. */
  deleteTag(name: string, reference: string, options: RequestOptions = {}): Promise<RegistryResult> {
    return this.send("DELETE", "/acr/v1/{name}/_tags/{reference}", {
      path: { name, reference },
      signal: options.signal,
    });
  }

  /** `GET /acr/v1/{name}/_tags/{reference}` - tag attributes. */
  getTagAttributes(name: string, reference: string, options: RequestOptions = {}): Promise<TagAttributes> {
    return this.sendJson<TagAttributes>("GET", "/acr/v1/{name}/_tags/{reference}", {
      path: { name, reference },
      signal: options.signal,
    });
  }

  /** `PATCH /acr/v1/{name}/_tags/{reference}` - update tag attributes. */
  updateTagAttributes(
    name: string,
    reference: string,
    attributes: ChangeableAttributes,
    options: RequestOptions = {}
  ): Promise<RegistryResult> {
    return this.send("PATCH", "/acr/v1/{name}/_tags/{reference}", {
      path: { name, reference },
      body: { ...attributes },
      signal: options.signal,
    });
  }

  /** `POST /oauth2/exchange` - exchange AAD tokens for an ACR refresh token. */
  exchangeAadToken(
    form: {
      grant_type: "access_token_refresh_token" | "access_token" | "refresh_token";
      service: string;
      tenant?: string;
      refresh_token?: string;
      access_token?: string;
    },
    options: RequestOptions = {}
  ): Promise<RefreshToken> {
    const body = new URLSearchParams();
    body.set("grant_type", form.grant_type);
    body.set("service", form.service);
    if (form.tenant !== undefined) body.set("tenant", form.tenant);
    if (form.refresh_token !== undefined) body.set("refresh_token", form.refresh_token);
    if (form.access_token !== undefined) body.set("access_token", form.access_token);
    return this.sendJson<RefreshToken>("POST", "/oauth2/exchange", { body, signal: options.signal });
  }

  /** `GET /oauth2/token` - exchange username/password and scope for an access token. */
  getAccessTokenFromLogin(
    params: { service: string; scope: string },
    options: RequestOptions = {}
  ): Promise<AccessToken> {
    return this.sendJson<AccessToken>("GET", "/oauth2/token", {
      query: { service: params.service, scope: params.scope },
      signal: options.signal,
    });
  }

  /** `POST /oauth2/token` - exchange a refresh token for an access token. */
  getAccessToken(
    form: { grant_type: "refresh_token"; service: string; scope: string; refresh_token: string },
    options: RequestOptions = {}
  ): Promise<AccessToken> {
    const body = new URLSearchParams();
    body.set("grant_type", form.grant_type);
    body.set("service", form.service);
    body.set("scope", form.scope);
    body.set("refresh_token", form.refresh_token);
    return this.sendJson<AccessToken>("POST", "/oauth2/token", { body, signal: options.signal });
  }

  /** `GET /v2/` - check Docker Registry HTTP API v2 support. */
  checkV2Support(options: RequestOptions = {}): Promise<RegistryResult> {
    return this.send("GET", "/v2/", { signal: options.signal });
  }

  /** `POST /v2/{name}/blobs/uploads/` - mount a blob from another repository. */
  mountBlob(
    name: string,
    params: { from: string; mount: string },
    options: RequestOptions = {}
  ): Promise<RegistryResult> {
    return this.send("POST", "/v2/{name}/blobs/uploads/", {
      path: { name },
      query: { from: params.from, mount: params.mount },
      signal: options.signal,
    });
  }

  /** `DELETE /v2/{name}/blobs/{digest}` - remove an uploaded blob. */
  deleteBlob(name: string, digest: string, options: RequestOptions = {}): Promise<RegistryResult> {
    return this.send("DELETE", "/v2/{name}/blobs/{digest}", {
      path: { name, digest },
      accept: "application/octet-stream",
      signal: options.signal,
    });
  }

  /** `GET /v2/{name}/blobs/{digest}` - download a blob. */
  getBlob(name: string, digest: string, options: RequestOptions = {}): Promise<RegistryResult> {
    return this.send("GET", "/v2/{name}/blobs/{digest}", {
      path: { name, digest },
      accept: "application/octet-stream",
      signal: options.signal,
    });
  }

  /** `HEAD /v2/{name}/blobs/{digest}` - blob existence and headers. */
  checkBlob(name: string, digest: string, options: RequestOptions = {}): Promise<RegistryResult> {
    return this.send("HEAD", "/v2/{name}/blobs/{digest}", {
      path: { name, digest },
      accept: "application/octet-stream",
      signal: options.signal,
    });
  }

  /** `DELETE /v2/{name}/manifests/{reference}` - delete a manifest. */
  deleteManifest(name: string, reference: string, options: RequestOptions = {}): Promise<RegistryResult> {
    return this.send("DELETE", "/v2/{name}/manifests/{reference}", {
      path: { name, reference },
      signal: options.signal,
    });
  }

  /** `GET /v2/{name}/manifests/{reference}` - get a manifest by tag or digest. */
  getManifest(
    name: string,
    reference: string,
    accept?: string,
    options: RequestOptions = {}
  ): Promise<ManifestWrapper> {
    return this.sendJson<ManifestWrapper>("GET", "/v2/{name}/manifests/{reference}", {
      path: { name, reference },
      accept: accept ?? "application/json",
      signal: options.signal,
    });
  }

  /** `PUT /v2/{name}/manifests/{reference}` - create or update a manifest. */
  createManifest(
    name: string,
    reference: string,
    manifest: Manifest,
    options: RequestOptions = {}
  ): Promise<RegistryResult> {
    return this.send("PUT", "/v2/{name}/manifests/{reference}", {
      path: { name, reference },
      body: { ...manifest },
      contentType: "application/vnd.docker.distribution.manifest.v2+json",
      signal: options.signal,
    });
  }

  /** `DELETE /{nextBlobUuidLink}` - cancel an outstanding upload. */
  cancelBlobUpload(location: string, options: RequestOptions = {}): Promise<RegistryResult> {
    return this.send("DELETE", "/{nextBlobUuidLink}", {
      path: { nextBlobUuidLink: location },
      signal: options.signal,
    });
  }

  /** `GET /{nextBlobUuidLink}` - resumable upload status. */
  getBlobUploadStatus(location: string, options: RequestOptions = {}): Promise<RegistryResult> {
    return this.send("GET", "/{nextBlobUuidLink}", {
      path: { nextBlobUuidLink: location },
      signal: options.signal,
    });
  }

  /** `PATCH /{nextBlobUuidLink}` - stream a chunk of a blob upload. */
  uploadBlobChunk(
    location: string,
    data: Uint8Array | string,
    options: RequestOptions = {}
  ): Promise<RegistryResult> {
    return this.send("PATCH", "/{nextBlobUuidLink}", {
      path: { nextBlobUuidLink: location },
      body: data,
      contentType: "application/octet-stream",
      signal: options.signal,
    });
  }

  /** `PUT /{nextBlobUuidLink}` - complete a blob upload. */
  endBlobUpload(
    location: string,
    params: { digest: string; data?: Uint8Array | string },
    options: RequestOptions = {}
  ): Promise<RegistryResult> {
    return this.send("PUT", "/{nextBlobUuidLink}", {
      path: { nextBlobUuidLink: location },
      query: { digest: params.digest },
      body: params.data,
      contentType: "application/octet-stream",
      signal: options.signal,
    });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
