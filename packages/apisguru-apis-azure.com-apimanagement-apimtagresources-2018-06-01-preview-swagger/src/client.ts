/**
 * Zero-dependency TypeScript SDK for the Azure API Management TagResources API
 * (`apisguru-apis-azure.com-apimanagement-apimtagresources-2018-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { encodePathSegment } from "./path-segment";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const TAG_RESOURCES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tagResources";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: TAG_RESOURCES_PATH,
    operationId: "TagResource_ListByService",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** API base contract details for a tag resource. */
export interface TagApiContract {
  readonly id?: string;
  readonly name?: string;
  readonly path?: string;
  readonly protocols?: readonly string[];
  readonly serviceUrl?: string;
  readonly apiRevision?: string;
  readonly apiRevisionDescription?: string;
  readonly apiVersion?: string;
  readonly apiVersionDescription?: string;
  readonly apiVersionSetId?: string;
  readonly description?: string;
  readonly isCurrent?: boolean;
  readonly isOnline?: boolean;
  readonly subscriptionKeyRequired?: boolean;
  readonly subscriptionRequired?: boolean;
  readonly type?: string;
}

/** Operation contract details for a tag resource. */
export interface TagOperationContract {
  readonly id?: string;
  readonly name?: string;
  readonly method?: string;
  readonly urlTemplate?: string;
  readonly apiName?: string;
  readonly apiRevision?: string;
  readonly apiVersion?: string;
  readonly description?: string;
}

/** Product contract details for a tag resource. */
export interface TagProductContract {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly state?: string;
  readonly approvalRequired?: boolean;
  readonly subscriptionRequired?: boolean;
  readonly subscriptionsLimit?: number;
  readonly terms?: string;
}

/** Tag contract details for a tag resource. */
export interface TagContract {
  readonly id?: string;
  readonly name?: string;
}

/** A single TagResource contract entry returned by the list operation. */
export interface TagResourceContract {
  readonly api?: TagApiContract;
  readonly operation?: TagOperationContract;
  readonly product?: TagProductContract;
  readonly tag?: TagContract;
}

/** Paged collection of TagResource entities. */
export interface TagResourceList {
  readonly value?: readonly TagResourceContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Parameters accepted by {@link OrchidClient.tagResourceListByService}. */
export interface ListByServiceParams {
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
  /** OData filter expression. */
  filter?: string;
  /** Number of records to return (minimum 1). */
  top?: number;
  /** Number of records to skip (minimum 0). */
  skip?: number;
  /** Version of the API to be used with the client request. */
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query value (default `2018-06-01-preview`). */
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
const DEFAULT_API_VERSION = "2018-06-01-preview";
const RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];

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
 * Typed client for the Azure API Management TagResources API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const page = await client.tagResourceListByService({ resourceGroupName: "rg1", serviceName: "apimService1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string;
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
      return value === undefined ? match : encodePathSegment(value);
    });
  }

  /**
   * `GET .../tagResources` (`TagResource_ListByService`) — lists a collection of
   * resources associated with tags.
   */
  async tagResourceListByService(
    params: ListByServiceParams,
    options: RequestOptions = {}
  ): Promise<TagResourceList> {
    const path = this.resolvePath(TAG_RESOURCES_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    return this.request<TagResourceList>(
      "GET",
      path,
      {
        "$filter": params.filter,
        "$top": params.top,
        "$skip": params.skip,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      options
    );
  }

  /** Follow a `nextLink` returned by a paged operation. */
  async listNextPage(nextLink: string, options: RequestOptions = {}): Promise<TagResourceList> {
    const url = new URL(nextLink);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const query: Record<string, QueryValue> = {};
    url.searchParams.forEach((value, key) => {
      query[key] = value;
    });
    return this.request<TagResourceList>("GET", url.pathname, query, options);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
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

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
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
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
