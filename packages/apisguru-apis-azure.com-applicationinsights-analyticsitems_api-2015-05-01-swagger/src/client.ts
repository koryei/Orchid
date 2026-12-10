/**
 * Zero-dependency TypeScript SDK for the Azure Application Insights Analytics
 * Items API (`apisguru-apis-azure.com-applicationinsights-analyticsitems_api-2015-05-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path template shared by every operation of this API. */
const ITEM_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/components/{resourceName}/{scopePath}/item";

/** Collection path (list operation). */
const LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/components/{resourceName}/{scopePath}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: LIST_PATH, operationId: "AnalyticsItems_List" },
  { method: "DELETE", path: ITEM_PATH, operationId: "AnalyticsItems_Delete" },
  { method: "GET", path: ITEM_PATH, operationId: "AnalyticsItems_Get" },
  { method: "PUT", path: ITEM_PATH, operationId: "AnalyticsItems_Put" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Scope of an analytics item: owned by a user or shared with the component. */
export type ItemScope = "shared" | "user";

/** Kind of an analytics item. */
export type ItemType = "none" | "query" | "function" | "folder" | "recent";

/** Path segment selecting the shared or the caller-owned item collection. */
export type ItemScopePath = "analyticsItems" | "myanalyticsItems";

/** Extra properties depending on the item type. */
export interface AnalyticsItemProperties {
  readonly functionAlias?: string;
}

/** An analytics item stored on an Application Insights component. */
export interface AnalyticsItem {
  readonly Content?: string;
  readonly Id?: string;
  readonly Name?: string;
  readonly Properties?: AnalyticsItemProperties;
  readonly Scope?: ItemScope;
  readonly TimeCreated?: string;
  readonly TimeModified?: string;
  readonly Type?: Exclude<ItemType, "none">;
  readonly Version?: string;
}

/** Path parameters identifying the Application Insights component. */
export interface ComponentPathParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly resourceName: string;
  readonly scopePath: ItemScopePath;
}

/** Filters accepted by the list operation. */
export interface ListItemsParams extends ComponentPathParams {
  readonly scope?: ItemScope;
  readonly type?: ItemType;
  readonly includeContent?: boolean;
}

/** Identifiers accepted by the get/delete operations. */
export interface ItemIdParams extends ComponentPathParams {
  readonly id?: string;
  readonly name?: string;
}

/** Body and flags accepted by the put operation. */
export interface PutItemParams extends ComponentPathParams {
  readonly item: AnalyticsItem;
  readonly overrideItem?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API version query parameter (default `2015-05-01`). */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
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
const DEFAULT_API_VERSION = "2015-05-01";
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

function segment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Application Insights Analytics Items API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const items = await client.listItems({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   resourceName: "component",
 *   scopePath: "analyticsItems",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** Expand the component path template shared by every operation. */
  private componentPath(params: ComponentPathParams, leaf?: "item"): string {
    const base = `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}/resourceGroups/${segment(
      params.resourceGroupName,
      "resourceGroupName"
    )}/providers/microsoft.insights/components/${segment(params.resourceName, "resourceName")}/${segment(
      params.scopePath,
      "scopePath"
    )}`;
    return leaf === "item" ? `${base}/item` : base;
  }

  /** `GET` on the item collection — list analytics items of a component. */
  async listItems(params: ListItemsParams, options: RequestOptions = {}): Promise<AnalyticsItem[]> {
    const result = await this.request<AnalyticsItem[]>(
      "GET",
      this.componentPath(params),
      {
        "api-version": this.apiVersion,
        scope: params.scope,
        type: params.type,
        includeContent: params.includeContent,
      },
      options
    );
    return Array.isArray(result) ? result : [];
  }

  /** `GET` on a single item. */
  async getItem(params: ItemIdParams, options: RequestOptions = {}): Promise<AnalyticsItem> {
    return this.request<AnalyticsItem>(
      "GET",
      this.componentPath(params, "item"),
      { "api-version": this.apiVersion, id: params.id, name: params.name },
      options
    );
  }

  /** `DELETE` a single item. */
  async deleteItem(params: ItemIdParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.componentPath(params, "item"),
      { "api-version": this.apiVersion, id: params.id, name: params.name },
      options
    );
  }

  /** `PUT` (add or update) a single item and return the stored item. */
  async putItem(params: PutItemParams, options: RequestOptions = {}): Promise<AnalyticsItem> {
    return this.request<AnalyticsItem>(
      "PUT",
      this.componentPath(params, "item"),
      { "api-version": this.apiVersion, overrideItem: params.overrideItem },
      options,
      params.item
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: body === undefined ? undefined : JSON.stringify(body),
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
