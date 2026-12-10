/**
 * Zero-dependency TypeScript SDK for the Firebase Hosting API
 * (`apisguru-apis-googleapis.com-firebasehosting-v1beta1-openapi`).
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
  { method: "GET", path: "/v1beta1/{name}/operations", operationId: "firebasehosting.projects.sites.customDomains.operations.list" },
  { method: "POST", path: "/v1beta1/{name}:undelete", operationId: "firebasehosting.projects.sites.customDomains.undelete" },
  { method: "GET", path: "/v1beta1/{parent}/channels", operationId: "firebasehosting.sites.channels.list" },
  { method: "POST", path: "/v1beta1/{parent}/channels", operationId: "firebasehosting.sites.channels.create" },
  { method: "GET", path: "/v1beta1/{parent}/customDomains", operationId: "firebasehosting.projects.sites.customDomains.list" },
  { method: "POST", path: "/v1beta1/{parent}/customDomains", operationId: "firebasehosting.projects.sites.customDomains.create" },
  { method: "GET", path: "/v1beta1/{parent}/domains", operationId: "firebasehosting.sites.domains.list" },
  { method: "POST", path: "/v1beta1/{parent}/domains", operationId: "firebasehosting.sites.domains.create" },
  { method: "GET", path: "/v1beta1/{parent}/files", operationId: "firebasehosting.sites.versions.files.list" },
  { method: "GET", path: "/v1beta1/{parent}/releases", operationId: "firebasehosting.sites.releases.list" },
  { method: "POST", path: "/v1beta1/{parent}/releases", operationId: "firebasehosting.sites.releases.create" },
  { method: "GET", path: "/v1beta1/{parent}/sites", operationId: "firebasehosting.projects.sites.list" },
  { method: "POST", path: "/v1beta1/{parent}/sites", operationId: "firebasehosting.projects.sites.create" },
  { method: "GET", path: "/v1beta1/{parent}/versions", operationId: "firebasehosting.sites.versions.list" },
  { method: "POST", path: "/v1beta1/{parent}/versions", operationId: "firebasehosting.sites.versions.create" },
  { method: "POST", path: "/v1beta1/{parent}/versions:clone", operationId: "firebasehosting.sites.versions.clone" },
  { method: "POST", path: "/v1beta1/{parent}:populateFiles", operationId: "firebasehosting.sites.versions.populateFiles" },
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "firebasehosting.sites.versions.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "firebasehosting.sites.versions.get" },
  { method: "PATCH", path: "/v1beta1/{name}", operationId: "firebasehosting.sites.versions.patch" },
  { method: "PUT", path: "/v1beta1/{name}", operationId: "firebasehosting.sites.domains.update" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON payload exchanged with the API. */
export type Json = Record<string, unknown>;

/** A generic empty message. */
export type Empty = Record<string, unknown>;

/** A long-running operation. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly error?: Json;
  readonly metadata?: Json;
  readonly response?: Json;
}

/** A Firebase Hosting site. */
export interface Site {
  readonly name?: string;
  readonly appId?: string;
  readonly defaultUrl?: string;
  readonly labels?: Record<string, string>;
  readonly type?: string;
}

/** A channel: a stream of releases for a site. */
export interface Channel {
  readonly name?: string;
  readonly url?: string;
  readonly createTime?: string;
  readonly expireTime?: string;
  readonly updateTime?: string;
  readonly ttl?: string;
  readonly retainedReleaseCount?: number;
  readonly labels?: Record<string, string>;
  readonly release?: Release;
}

/** A collection of configurations and files made public at a point in time. */
export interface Release {
  readonly name?: string;
  readonly message?: string;
  readonly releaseTime?: string;
  readonly type?: string;
  readonly version?: Version;
  readonly releaseUser?: Json;
}

/** A configuration plus static files that determine how a site displays. */
export interface Version {
  readonly name?: string;
  readonly status?: string;
  readonly config?: Json;
  readonly createTime?: string;
  readonly deleteTime?: string;
  readonly finalizeTime?: string;
  readonly fileCount?: string;
  readonly versionBytes?: string;
  readonly labels?: Record<string, string>;
  readonly createUser?: Json;
  readonly deleteUser?: Json;
  readonly finalizeUser?: Json;
}

/** A static content file that is part of a version. */
export interface VersionFile {
  readonly path?: string;
  readonly hash?: string;
  readonly status?: string;
}

/** A domain association with a site. */
export interface Domain {
  readonly domainName?: string;
  readonly site?: string;
  readonly status?: string;
  readonly updateTime?: string;
  readonly domainRedirect?: Json;
  readonly provisioning?: Json;
}

/** A domain name linked to a Hosting site. */
export interface CustomDomain {
  readonly name?: string;
  readonly etag?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly deleteTime?: string;
  readonly expireTime?: string;
  readonly hostState?: string;
  readonly ownershipState?: string;
  readonly certPreference?: string;
  readonly reconciling?: boolean;
  readonly redirectTarget?: string;
  readonly labels?: Record<string, string>;
  readonly annotations?: Record<string, string>;
  readonly cert?: Json;
  readonly issues?: Json[];
  readonly requiredDnsUpdates?: Json;
}

/** Response envelope of the list operations. */
export interface ListResponse<T> {
  readonly nextPageToken?: string;
  readonly items?: readonly T[];
  readonly [collection: string]: unknown;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

/** Path parameter `name` of a fully-qualified resource. */
export interface NameParams {
  name: string;
}

/** Path parameter `parent` of a collection resource. */
export interface ParentParams {
  parent: string;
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

const DEFAULT_BASE_URL = "https://firebasehosting.googleapis.com/";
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

/**
 * Substitute `{param}` placeholders in a path template.
 *
 * Google resource names embed `/` separators (`sites/SITE/versions/1`), so each
 * segment is encoded individually and the separators are preserved.
 */
function expand(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return value
      .split("/")
      .map((segment: string): string => encodeURIComponent(segment))
      .join("/");
  });
}

/**
 * Typed client for the Firebase Hosting API.
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: `Bearer ${token}` } });
 * const sites = await client.listSites({ parent: "projects/demo-project" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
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

  /** Lists operations that match the specified filter (`GET /v1beta1/{name}/operations`). */
  listOperations(
    params: NameParams & { filter?: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<ListResponse<Operation>> {
    return this.call<ListResponse<Operation>>(
      "GET",
      "/v1beta1/{name}/operations",
      { name: params.name },
      { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** Restores a soft-deleted custom domain (`POST /v1beta1/{name}:undelete`). */
  undeleteCustomDomain(
    params: NameParams & { etag?: string; validateOnly?: boolean },
    body: Json = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>(
      "POST",
      "/v1beta1/{name}:undelete",
      { name: params.name },
      { etag: params.etag, validateOnly: params.validateOnly },
      body,
      options
    );
  }

  /** Lists the channels of a site (`GET /v1beta1/{parent}/channels`). */
  listChannels(
    params: ParentParams & { pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<ListResponse<Channel>> {
    return this.call<ListResponse<Channel>>(
      "GET",
      "/v1beta1/{parent}/channels",
      { parent: params.parent },
      { pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** Creates a channel in a site (`POST /v1beta1/{parent}/channels`). */
  createChannel(
    params: ParentParams & { channelId?: string },
    body: Json = {},
    options: RequestOptions = {}
  ): Promise<Channel> {
    return this.call<Channel>(
      "POST",
      "/v1beta1/{parent}/channels",
      { parent: params.parent },
      { channelId: params.channelId },
      body,
      options
    );
  }

  /** Lists the custom domains of a site (`GET /v1beta1/{parent}/customDomains`). */
  listCustomDomains(
    params: ParentParams & { pageSize?: number; pageToken?: string; showDeleted?: boolean },
    options: RequestOptions = {}
  ): Promise<ListResponse<CustomDomain>> {
    return this.call<ListResponse<CustomDomain>>(
      "GET",
      "/v1beta1/{parent}/customDomains",
      { parent: params.parent },
      { pageSize: params.pageSize, pageToken: params.pageToken, showDeleted: params.showDeleted },
      undefined,
      options
    );
  }

  /** Creates a custom domain (`POST /v1beta1/{parent}/customDomains`). */
  createCustomDomain(
    params: ParentParams & { customDomainId?: string; validateOnly?: boolean },
    body: Json = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>(
      "POST",
      "/v1beta1/{parent}/customDomains",
      { parent: params.parent },
      { customDomainId: params.customDomainId, validateOnly: params.validateOnly },
      body,
      options
    );
  }

  /** Lists the domains of a site (`GET /v1beta1/{parent}/domains`). */
  listDomains(
    params: ParentParams & { pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<ListResponse<Domain>> {
    return this.call<ListResponse<Domain>>(
      "GET",
      "/v1beta1/{parent}/domains",
      { parent: params.parent },
      { pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** Creates a domain mapping (`POST /v1beta1/{parent}/domains`). */
  createDomain(params: ParentParams, body: Json = {}, options: RequestOptions = {}): Promise<Domain> {
    return this.call<Domain>("POST", "/v1beta1/{parent}/domains", { parent: params.parent }, {}, body, options);
  }

  /** Lists the files remaining to upload for a version (`GET /v1beta1/{parent}/files`). */
  listVersionFiles(
    params: ParentParams & { pageSize?: number; pageToken?: string; status?: string },
    options: RequestOptions = {}
  ): Promise<ListResponse<VersionFile>> {
    return this.call<ListResponse<VersionFile>>(
      "GET",
      "/v1beta1/{parent}/files",
      { parent: params.parent },
      { pageSize: params.pageSize, pageToken: params.pageToken, status: params.status },
      undefined,
      options
    );
  }

  /** Lists the releases of a site or channel (`GET /v1beta1/{parent}/releases`). */
  listReleases(
    params: ParentParams & { pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<ListResponse<Release>> {
    return this.call<ListResponse<Release>>(
      "GET",
      "/v1beta1/{parent}/releases",
      { parent: params.parent },
      { pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** Creates a release (`POST /v1beta1/{parent}/releases`). */
  createRelease(
    params: ParentParams & { versionName?: string },
    body: Json = {},
    options: RequestOptions = {}
  ): Promise<Release> {
    return this.call<Release>(
      "POST",
      "/v1beta1/{parent}/releases",
      { parent: params.parent },
      { versionName: params.versionName },
      body,
      options
    );
  }

  /** Lists the Hosting sites of a Firebase project (`GET /v1beta1/{parent}/sites`). */
  listSites(
    params: ParentParams & { pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<ListResponse<Site>> {
    return this.call<ListResponse<Site>>(
      "GET",
      "/v1beta1/{parent}/sites",
      { parent: params.parent },
      { pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** Creates a Hosting site (`POST /v1beta1/{parent}/sites`). */
  createSite(
    params: ParentParams & { siteId?: string; validateOnly?: boolean },
    body: Json = {},
    options: RequestOptions = {}
  ): Promise<Site> {
    return this.call<Site>(
      "POST",
      "/v1beta1/{parent}/sites",
      { parent: params.parent },
      { siteId: params.siteId, validateOnly: params.validateOnly },
      body,
      options
    );
  }

  /** Lists the versions of a site or channel (`GET /v1beta1/{parent}/versions`). */
  listVersions(
    params: ParentParams & { filter?: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<ListResponse<Version>> {
    return this.call<ListResponse<Version>>(
      "GET",
      "/v1beta1/{parent}/versions",
      { parent: params.parent },
      { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** Creates a version (`POST /v1beta1/{parent}/versions`). */
  createVersion(
    params: ParentParams & { sizeBytes?: string; versionId?: string },
    body: Json = {},
    options: RequestOptions = {}
  ): Promise<Version> {
    return this.call<Version>(
      "POST",
      "/v1beta1/{parent}/versions",
      { parent: params.parent },
      { sizeBytes: params.sizeBytes, versionId: params.versionId },
      body,
      options
    );
  }

  /** Clones a version onto a target site (`POST /v1beta1/{parent}/versions:clone`). */
  cloneVersion(params: ParentParams, body: Json = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.call<Operation>("POST", "/v1beta1/{parent}/versions:clone", { parent: params.parent }, {}, body, options);
  }

  /** Adds content files to a version (`POST /v1beta1/{parent}:populateFiles`). */
  populateVersionFiles(params: ParentParams, body: Json = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("POST", "/v1beta1/{parent}:populateFiles", { parent: params.parent }, {}, body, options);
  }

  /** Deletes a version (`DELETE /v1beta1/{name}`). */
  deleteVersion(
    params: NameParams & { allowMissing?: boolean; etag?: string; validateOnly?: boolean },
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.call<Empty>(
      "DELETE",
      "/v1beta1/{name}",
      { name: params.name },
      { allowMissing: params.allowMissing, etag: params.etag, validateOnly: params.validateOnly },
      undefined,
      options
    );
  }

  /** Gets a version (`GET /v1beta1/{name}`). */
  getVersion(params: NameParams, options: RequestOptions = {}): Promise<Version> {
    return this.call<Version>("GET", "/v1beta1/{name}", { name: params.name }, {}, undefined, options);
  }

  /** Updates version metadata (`PATCH /v1beta1/{name}`). */
  patchVersion(
    params: NameParams & { updateMask?: string; validateOnly?: boolean },
    body: Json = {},
    options: RequestOptions = {}
  ): Promise<Version> {
    return this.call<Version>(
      "PATCH",
      "/v1beta1/{name}",
      { name: params.name },
      { updateMask: params.updateMask, validateOnly: params.validateOnly },
      body,
      options
    );
  }

  /** Updates or creates a domain mapping (`PUT /v1beta1/{name}`). */
  updateDomain(params: NameParams, body: Json = {}, options: RequestOptions = {}): Promise<Domain> {
    return this.call<Domain>("PUT", "/v1beta1/{name}", { name: params.name }, {}, body, options);
  }

  /** Executes one operation with retries, timeouts and typed decoding. */
  private async call<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = expand(template, pathParams);
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
