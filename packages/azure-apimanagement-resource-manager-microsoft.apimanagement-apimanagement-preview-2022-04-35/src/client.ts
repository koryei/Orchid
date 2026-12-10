/**
 * Zero-dependency TypeScript SDK for the Azure API Management Tag API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-35`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const TAGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags";
const TAG_PATH = `${TAGS_PATH}/{tagId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: TAGS_PATH, operationId: "Tag_ListByService" },
  { method: "HEAD", path: TAG_PATH, operationId: "Tag_GetEntityState" },
  { method: "GET", path: TAG_PATH, operationId: "Tag_Get" },
  { method: "PUT", path: TAG_PATH, operationId: "Tag_CreateOrUpdate" },
  { method: "PATCH", path: TAG_PATH, operationId: "Tag_Update" },
  { method: "DELETE", path: TAG_PATH, operationId: "Tag_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted inside a `{placeholder}` path segment. */
export type PathValue = string | number;

/** A tag entity as returned by the API. */
export interface TagContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly displayName?: string;
  };
}

/** Paged collection of tags. */
export interface TagCollection {
  readonly value?: readonly TagContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Request body for tag creation and update. */
export interface TagCreateUpdateParameters {
  readonly properties: {
    readonly displayName: string;
  };
}

/** Resource coordinates shared by every operation. */
export interface TagScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Resource coordinates plus the tag identifier. */
export interface TagTarget extends TagScope {
  tagId: string;
}

/** Parameters accepted by {@link OrchidClient.tagListByService}. */
export interface TagListParams extends TagScope {
  filter?: string;
  top?: number;
  skip?: number;
  scope?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version query value (default `2022-04-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  token?: string;
  /** Lazily resolved bearer token, refreshed per request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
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

/** Entity state metadata returned by `HEAD` requests. */
export interface EntityState {
  readonly etag: string | null;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2022-04-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0 || raw === "." || raw === "..") {
    throw new Error("Invalid path parameter");
  }
  if (raw.includes("/") || raw.includes("\\") || raw.includes("..")) {
    throw new Error("Unsafe path parameter (traversal blocked)");
  }
  return encodeURIComponent(raw);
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
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Typed client for the Azure API Management Tag API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const tags = await client.tagListByService({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly getToken: (() => Promise<string | undefined> | string | undefined) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const clean = relative.startsWith("/") ? relative : `/${relative}`;
    const url = new URL(`${base.origin}${basePath}${clean}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /tags` — lists a collection of tags defined within a service instance. */
  async tagListByService(
    params: TagListParams,
    options: RequestOptions = {}
  ): Promise<TagCollection> {
    const { subscriptionId, resourceGroupName, serviceName, filter, top, skip, scope } = params;
    const result = await this.request<TagCollection>(
      "GET",
      TAGS_PATH,
      { subscriptionId, resourceGroupName, serviceName },
      {
        $filter: filter,
        $top: top,
        $skip: skip,
        scope,
        "api-version": this.apiVersion,
      },
      undefined,
      options
    );
    return result.data ?? {};
  }

  /** `HEAD /tags/{tagId}` — gets the entity state version of a tag. */
  async tagGetEntityState(target: TagTarget, options: RequestOptions = {}): Promise<EntityState> {
    const result = await this.request<unknown>("HEAD", TAG_PATH, pathParamsOf(target), {
      "api-version": this.apiVersion,
    }, undefined, options);
    return { etag: result.etag };
  }

  /** `GET /tags/{tagId}` — gets the details of a tag. */
  async tagGet(target: TagTarget, options: RequestOptions = {}): Promise<TagContract> {
    const result = await this.request<TagContract>("GET", TAG_PATH, pathParamsOf(target), {
      "api-version": this.apiVersion,
    }, undefined, options);
    return result.data ?? {};
  }

  /** `PUT /tags/{tagId}` — creates a tag. */
  async tagCreateOrUpdate(
    target: TagTarget,
    body: TagCreateUpdateParameters,
    options: RequestOptions & { ifMatch?: string } = {}
  ): Promise<TagContract> {
    const result = await this.request<TagContract>(
      "PUT",
      TAG_PATH,
      pathParamsOf(target),
      { "api-version": this.apiVersion },
      body,
      withIfMatch(options)
    );
    return result.data ?? {};
  }

  /** `PATCH /tags/{tagId}` — updates the details of a tag. */
  async tagUpdate(
    target: TagTarget,
    body: TagCreateUpdateParameters,
    options: RequestOptions & { ifMatch: string }
  ): Promise<TagContract> {
    const result = await this.request<TagContract>(
      "PATCH",
      TAG_PATH,
      pathParamsOf(target),
      { "api-version": this.apiVersion },
      body,
      withIfMatch(options)
    );
    return result.data ?? {};
  }

  /** `DELETE /tags/{tagId}` — deletes a specific tag. */
  async tagDelete(
    target: TagTarget,
    options: RequestOptions & { ifMatch: string }
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      TAG_PATH,
      pathParamsOf(target),
      { "api-version": this.apiVersion },
      undefined,
      withIfMatch(options)
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<{ data: T | undefined; etag: string | null; status: number }> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const token = this.getToken ? await this.getToken() : this.token;
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = method === "HEAD" ? "" : await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          return {
            data: parsed as T | undefined,
            etag: response.headers.get("ETag"),
            status: response.status,
          };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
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
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

function pathParamsOf(target: TagTarget): Record<string, PathValue> {
  return {
    subscriptionId: target.subscriptionId,
    resourceGroupName: target.resourceGroupName,
    serviceName: target.serviceName,
    tagId: target.tagId,
  };
}

function withIfMatch(options: RequestOptions & { ifMatch?: string }): RequestOptions {
  const headers: Record<string, string> = { ...(options.headers ?? {}) };
  if (options.ifMatch !== undefined) {
    headers["If-Match"] = options.ifMatch;
  }
  return { signal: options.signal, headers };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
