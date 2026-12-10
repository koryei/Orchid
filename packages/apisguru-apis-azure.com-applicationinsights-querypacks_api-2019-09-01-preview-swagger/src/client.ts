/**
 * Zero-dependency TypeScript SDK for the Azure Log Analytics Query Packs
 * management API (`apisguru-apis-azure.com-applicationinsights-querypacks_api-2019-09-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PACKS_BY_SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/microsoft.insights/queryPacks";
const PACKS_BY_RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks";
const PACK_ITEM_PATH = `${PACKS_BY_RESOURCE_GROUP_PATH}/{queryPackName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PACKS_BY_SUBSCRIPTION_PATH, operationId: "QueryPacks_List" },
  { method: "GET", path: PACKS_BY_RESOURCE_GROUP_PATH, operationId: "QueryPacks_ListByResourceGroup" },
  { method: "DELETE", path: PACK_ITEM_PATH, operationId: "QueryPacks_Delete" },
  { method: "GET", path: PACK_ITEM_PATH, operationId: "QueryPacks_Get" },
  { method: "PATCH", path: PACK_ITEM_PATH, operationId: "QueryPacks_UpdateTags" },
  { method: "PUT", path: PACK_ITEM_PATH, operationId: "QueryPacks_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Properties that define a Log Analytics QueryPack resource. */
export interface LogAnalyticsQueryPackProperties {
  readonly provisioningState?: string;
  readonly queryPackId?: string;
  readonly timeCreated?: string;
  readonly timeModified?: string;
}

/** An Azure resource object. */
export interface QueryPacksResource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** An Log Analytics QueryPack definition. */
export interface LogAnalyticsQueryPack extends QueryPacksResource {
  readonly properties: LogAnalyticsQueryPackProperties;
}

/** Describes the list of Log Analytics QueryPack resources. */
export interface LogAnalyticsQueryPackListResult {
  readonly nextLink?: string;
  readonly value: readonly LogAnalyticsQueryPack[];
}

/** A container holding only the Tags for a resource. */
export interface TagsResource {
  readonly tags?: Record<string, string>;
}

/** Describe the format of an Error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Path parameters identifying a subscription. */
export interface SubscriptionScope {
  /** The ID of the target subscription. */
  subscriptionId: string;
}

/** Path parameters identifying a resource group inside a subscription. */
export interface ResourceGroupScope extends SubscriptionScope {
  /** The name of the resource group. The name is case insensitive. */
  resourceGroupName: string;
}

/** Path parameters identifying a single QueryPack resource. */
export interface QueryPackScope extends ResourceGroupScope {
  /** The name of the Log Analytics QueryPack resource. */
  queryPackName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** API version query value (default `2019-09-01-preview`). */
  apiVersion?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (
    raw.includes("..") ||
    raw.includes("/") ||
    raw.includes("\\") ||
    raw.includes("%2e") ||
    raw.includes("%2E") ||
    raw.includes("\r") ||
    raw.includes("\n")
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Log Analytics Query Packs management API.
 *
 * @example
 * const client = new OrchidClient();
 * const packs = await client.listQueryPacks({ subscriptionId: "subid" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build an absolute URL for an endpoint template and its path parameters. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/microsoft.insights/queryPacks` — list all QueryPacks in a subscription. */
  async listQueryPacks(
    scope: SubscriptionScope,
    options: RequestOptions = {}
  ): Promise<LogAnalyticsQueryPackListResult> {
    return this.request<LogAnalyticsQueryPackListResult>(
      "GET",
      PACKS_BY_SUBSCRIPTION_PATH,
      { subscriptionId: scope.subscriptionId },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/microsoft.insights/queryPacks` — list QueryPacks in a resource group. */
  async listQueryPacksByResourceGroup(
    scope: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<LogAnalyticsQueryPackListResult> {
    return this.request<LogAnalyticsQueryPackListResult>(
      "GET",
      PACKS_BY_RESOURCE_GROUP_PATH,
      { subscriptionId: scope.subscriptionId, resourceGroupName: scope.resourceGroupName },
      undefined,
      options
    );
  }

  /** `DELETE .../queryPacks/{queryPackName}` — delete a QueryPack. */
  async deleteQueryPack(scope: QueryPackScope, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      PACK_ITEM_PATH,
      {
        subscriptionId: scope.subscriptionId,
        resourceGroupName: scope.resourceGroupName,
        queryPackName: scope.queryPackName,
      },
      undefined,
      options
    );
  }

  /** `GET .../queryPacks/{queryPackName}` — return a QueryPack. */
  async getQueryPack(scope: QueryPackScope, options: RequestOptions = {}): Promise<LogAnalyticsQueryPack> {
    return this.request<LogAnalyticsQueryPack>(
      "GET",
      PACK_ITEM_PATH,
      {
        subscriptionId: scope.subscriptionId,
        resourceGroupName: scope.resourceGroupName,
        queryPackName: scope.queryPackName,
      },
      undefined,
      options
    );
  }

  /** `PATCH .../queryPacks/{queryPackName}` — update an existing QueryPack's tags. */
  async updateQueryPackTags(
    scope: QueryPackScope,
    body: TagsResource,
    options: RequestOptions = {}
  ): Promise<LogAnalyticsQueryPack> {
    return this.request<LogAnalyticsQueryPack>(
      "PATCH",
      PACK_ITEM_PATH,
      {
        subscriptionId: scope.subscriptionId,
        resourceGroupName: scope.resourceGroupName,
        queryPackName: scope.queryPackName,
      },
      body,
      options
    );
  }

  /** `PUT .../queryPacks/{queryPackName}` — create or update a QueryPack. */
  async createOrUpdateQueryPack(
    scope: QueryPackScope,
    body: LogAnalyticsQueryPack,
    options: RequestOptions = {}
  ): Promise<LogAnalyticsQueryPack> {
    return this.request<LogAnalyticsQueryPack>(
      "PUT",
      PACK_ITEM_PATH,
      {
        subscriptionId: scope.subscriptionId,
        resourceGroupName: scope.resourceGroupName,
        queryPackName: scope.queryPackName,
      },
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams);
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

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
