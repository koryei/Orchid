/**
 * Zero-dependency TypeScript SDK for the Azure API Management Tag API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-28`).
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

/** Tag contract returned by the Tag endpoints. */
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

/** Request body for create/update tag operations. */
export interface TagCreateUpdateParameters {
  readonly properties?: {
    readonly displayName?: string;
  };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription id used by every path. */
  subscriptionId?: string;
  /** API version query value (default `2021-04-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization`. */
  accessToken?: string;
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

/** Path-scoped parameters shared by every tag operation. */
export interface ServiceScope {
  subscriptionId?: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters for {@link OrchidClient.tagListByService}. */
export interface TagListParams extends ServiceScope {
  filter?: string;
  top?: number;
  skip?: number;
  scope?: string;
  signal?: AbortSignal;
}

/** Parameters for the single-tag read/delete operations. */
export interface TagParams extends ServiceScope {
  tagId: string;
  ifMatch?: string;
  signal?: AbortSignal;
}

/** Parameters for the single-tag write operations. */
export interface TagWriteParams extends TagParams {
  body: TagCreateUpdateParameters;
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
const DEFAULT_API_VERSION = "2021-04-01-preview";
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure API Management Tag API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "sub", accessToken: token });
 * const tags = await client.tagListByService({ resourceGroupName: "rg", serviceName: "apim" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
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

  /**
   * `GET .../tags` (Tag_ListByService) — lists a collection of tags within a
   * service instance.
   */
  async tagListByService(params: TagListParams): Promise<TagCollection> {
    const response = await this.send(
      "GET",
      TAGS_PATH,
      this.scopeParams(params),
      {
        "$filter": params.filter,
        "$top": params.top,
        "$skip": params.skip,
        scope: params.scope,
      },
      undefined,
      params.signal
    );
    return parseBody(await response.text(), true) as TagCollection;
  }

  /** `HEAD .../tags/{tagId}` (Tag_GetEntityState) — returns the entity ETag. */
  async tagGetEntityState(params: TagParams): Promise<string | undefined> {
    const response = await this.send(
      "HEAD",
      TAG_PATH,
      this.tagParams(params),
      { ifMatch: params.ifMatch },
      undefined,
      params.signal
    );
    return response.headers.get("ETag") ?? undefined;
  }

  /** `GET .../tags/{tagId}` (Tag_Get) — details of the tag. */
  async tagGet(params: TagParams): Promise<TagContract> {
    const response = await this.send(
      "GET",
      TAG_PATH,
      this.tagParams(params),
      { ifMatch: params.ifMatch },
      undefined,
      params.signal
    );
    return parseBody(await response.text(), true) as TagContract;
  }

  /** `PUT .../tags/{tagId}` (Tag_CreateOrUpdate) — creates or updates a tag. */
  async tagCreateOrUpdate(params: TagWriteParams): Promise<TagContract> {
    const response = await this.send(
      "PUT",
      TAG_PATH,
      this.tagParams(params),
      { ifMatch: params.ifMatch },
      params.body,
      params.signal
    );
    return parseBody(await response.text(), true) as TagContract;
  }

  /** `PATCH .../tags/{tagId}` (Tag_Update) — updates the tag details. */
  async tagUpdate(params: TagWriteParams): Promise<TagContract> {
    const response = await this.send(
      "PATCH",
      TAG_PATH,
      this.tagParams(params),
      { ifMatch: params.ifMatch },
      params.body,
      params.signal
    );
    return parseBody(await response.text(), true) as TagContract;
  }

  /** `DELETE .../tags/{tagId}` (Tag_Delete) — deletes the tag. */
  async tagDelete(params: TagParams): Promise<void> {
    await this.send(
      "DELETE",
      TAG_PATH,
      this.tagParams(params),
      { ifMatch: params.ifMatch },
      undefined,
      params.signal
    );
  }

  private scopeParams(scope: ServiceScope): Record<string, string> {
    const subscriptionId = scope.subscriptionId ?? this.subscriptionId;
    return {
      subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      serviceName: scope.serviceName,
    };
  }

  private tagParams(params: TagParams): Record<string, string> {
    return { ...this.scopeParams(params), tagId: params.tagId };
  }

  private async send(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<Response> {
    const path = fillPath(template, pathParams);
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const ifMatch = query["ifMatch"];
        if (typeof ifMatch === "string" && ifMatch.length > 0) {
          headers.set("If-Match", sanitizeHeaderValue(ifMatch));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const parsed = parseBody(await response.text(), false);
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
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
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
