/**
 * Zero-dependency TypeScript SDK for the Azure API Management Tags API
 * (`apisguru-apis-azure.com-apimanagement-apimtags-2018-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path template shared by every Tag operation. */
const TAGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tags";
/** Path template of a single Tag entity. */
const TAG_PATH = `${TAGS_PATH}/{tagId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: TAGS_PATH, operationId: "Tag_ListByService" },
  { method: "DELETE", path: TAG_PATH, operationId: "Tag_Delete" },
  { method: "GET", path: TAG_PATH, operationId: "Tag_Get" },
  { method: "HEAD", path: TAG_PATH, operationId: "Tag_GetEntityState" },
  { method: "PATCH", path: TAG_PATH, operationId: "Tag_Update" },
  { method: "PUT", path: TAG_PATH, operationId: "Tag_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The Resource definition shared by every API Management entity. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Tag contract properties. */
export interface TagContractProperties {
  /** Tag name. */
  readonly displayName: string;
}

/** Tag Contract details. */
export interface TagContract extends Resource {
  readonly properties?: TagContractProperties;
}

/** Paged Tag list representation. */
export interface TagCollection {
  readonly value?: readonly TagContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Parameters supplied to Create/Update Tag operations. */
export interface TagCreateParameters {
  readonly properties?: TagContractProperties;
}

/** Entity state metadata returned by the HEAD operation. */
export interface EntityState {
  readonly status: number;
  /** Current entity state version from the `ETag` response header. */
  readonly etag: string | null;
}

/** Path/query parameters common to every Tag operation. */
export interface TagBaseParams {
  /** The name of the resource group. */
  readonly resourceGroupName: string;
  /** The name of the API Management service. */
  readonly serviceName: string;
  /** Version of the API to be used with the client request. */
  readonly apiVersion?: string;
}

/** Parameters accepted by the list operation. */
export interface TagListParams extends TagBaseParams {
  /** OData filter expression. */
  readonly filter?: string;
  /** Number of records to return (minimum 1). */
  readonly top?: number;
  /** Number of records to skip (minimum 0). */
  readonly skip?: number;
  /** Scope like 'apis', 'products' or 'apis/{apiId}'. */
  readonly scope?: string;
}

/** Parameters identifying a single Tag entity. */
export interface TagEntityParams extends TagBaseParams {
  /** Tag identifier, unique in the service instance. */
  readonly tagId: string;
}

/** Parameters for conditional (If-Match) Tag writes. */
export interface TagConditionalParams extends TagEntityParams {
  /** ETag of the entity, or `*` for an unconditional request. */
  readonly ifMatch: string;
}

/** Parameters for the create-or-update operation. */
export interface TagCreateOrUpdateParams extends TagEntityParams {
  /** ETag of the entity; not required when creating. */
  readonly ifMatch?: string;
  /** Create parameters. */
  readonly body: TagCreateParameters;
}

/** Parameters for the update operation. */
export interface TagUpdateParams extends TagConditionalParams {
  /** Update parameters. */
  readonly body: TagCreateParameters;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  readonly baseUrl?: string;
  /** Azure subscription id used to fill `{subscriptionId}`. */
  readonly subscriptionId?: string;
  /** Bearer token sent in the `Authorization` header. */
  readonly accessToken?: string;
  /** Default `api-version` query value (default `2018-06-01-preview`). */
  readonly apiVersion?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2018-06-01-preview";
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

function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

interface SendResult {
  readonly status: number;
  readonly etag: string | null;
  readonly data: unknown;
}

/**
 * Typed client for the Azure API Management Tags API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const page = await client.tagListByService({ resourceGroupName: "rg1", serviceName: "apimService1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Fill `{placeholder}` segments of an OpenAPI path template. */
  resolvePath(template: string, values: Record<string, string>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, key: string): string => {
      const value = values[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return segment(value);
    });
  }

  /** `GET .../tags` (`Tag_ListByService`) — lists tags in a service instance. */
  async tagListByService(params: TagListParams, options: RequestOptions = {}): Promise<TagCollection> {
    const path = this.resolvePath(TAGS_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    const result = await this.send("GET", path, {
      query: {
        "$filter": params.filter,
        "$top": params.top,
        "$skip": params.skip,
        scope: params.scope,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      signal: options.signal,
    });
    return result.data as TagCollection;
  }

  /** `GET .../tags/{tagId}` (`Tag_Get`) — gets a Tag by identifier. */
  async tagGet(params: TagEntityParams, options: RequestOptions = {}): Promise<TagContract> {
    const result = await this.send("GET", this.tagPath(params), {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      signal: options.signal,
    });
    return result.data as TagContract;
  }

  /** `HEAD .../tags/{tagId}` (`Tag_GetEntityState`) — reads the entity ETag. */
  async tagGetEntityState(params: TagEntityParams, options: RequestOptions = {}): Promise<EntityState> {
    const result = await this.send("HEAD", this.tagPath(params), {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      signal: options.signal,
    });
    return { status: result.status, etag: result.etag };
  }

  /** `PUT .../tags/{tagId}` (`Tag_CreateOrUpdate`) — creates or updates a Tag. */
  async tagCreateOrUpdate(
    params: TagCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<TagContract> {
    const result = await this.send("PUT", this.tagPath(params), {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      headers: params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch },
      body: params.body,
      signal: options.signal,
    });
    return result.data as TagContract;
  }

  /** `PATCH .../tags/{tagId}` (`Tag_Update`) — updates an existing Tag. */
  async tagUpdate(params: TagUpdateParams, options: RequestOptions = {}): Promise<void> {
    await this.send("PATCH", this.tagPath(params), {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      headers: { "If-Match": params.ifMatch },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `DELETE .../tags/{tagId}` (`Tag_Delete`) — deletes a Tag. */
  async tagDelete(params: TagConditionalParams, options: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", this.tagPath(params), {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
  }

  private tagPath(params: TagEntityParams): string {
    return this.resolvePath(TAG_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      tagId: params.tagId,
    });
  }

  private async send(method: string, path: string, options: SendOptions = {}): Promise<SendResult> {
    const url = this.buildUrl(path, options.query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let bodyText: string | undefined;
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          bodyText = JSON.stringify(options.body);
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return {
            status: response.status,
            etag: response.headers.get("ETag"),
            data: parsed,
          };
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
