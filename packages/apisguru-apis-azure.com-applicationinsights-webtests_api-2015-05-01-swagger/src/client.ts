/**
 * Zero-dependency TypeScript SDK for the Azure Application Insights web tests
 * management API (`apisguru-apis-azure.com-applicationinsights-webtests_api-2015-05-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Insights/webtests";
const RESOURCE_GROUP_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/webtests";
const COMPONENT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{componentName}/webtests";
const ITEM_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/webtests/{webTestName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTION_PATH, operationId: "WebTests_List" },
  { method: "GET", path: COMPONENT_PATH, operationId: "WebTests_ListByComponent" },
  { method: "GET", path: RESOURCE_GROUP_PATH, operationId: "WebTests_ListByResourceGroup" },
  { method: "DELETE", path: ITEM_PATH, operationId: "WebTests_Delete" },
  { method: "GET", path: ITEM_PATH, operationId: "WebTests_Get" },
  { method: "PATCH", path: ITEM_PATH, operationId: "WebTests_UpdateTags" },
  { method: "PUT", path: ITEM_PATH, operationId: "WebTests_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Geo-physical location to run a web test from. */
export interface WebTestGeolocation {
  /** Location ID for the webtest to run from. */
  readonly Id?: string;
}

/** XML configuration specification for a web test. */
export interface WebTestConfiguration {
  /** The XML specification of a WebTest to run against an application. */
  readonly WebTest?: string;
}

/** Metadata describing a web test for an Azure resource. */
export interface WebTestProperties {
  readonly Configuration?: WebTestConfiguration;
  readonly Description?: string;
  readonly Enabled?: boolean;
  readonly Frequency?: number;
  readonly Kind?: "ping" | "multistep";
  readonly Locations?: readonly WebTestGeolocation[];
  readonly Name?: string;
  readonly RetryEnabled?: boolean;
  readonly SyntheticMonitorId?: string;
  readonly Timeout?: number;
  readonly provisioningState?: string;
}

/** An azure resource object. */
export interface WebtestsResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** An Application Insights web test definition. */
export interface WebTest extends WebtestsResource {
  readonly kind?: "ping" | "multistep";
  readonly properties?: WebTestProperties;
}

/** A container holding only the tags for a resource. */
export interface TagsResource {
  readonly tags?: Record<string, string>;
}

/** A list of 0 or more Application Insights web test definitions. */
export interface WebTestListResult {
  readonly nextLink?: string;
  readonly value: readonly WebTest[];
}

/** Path parameters addressed by subscription only. */
export interface SubscriptionScope {
  /** The ID of the target subscription. */
  subscriptionId: string;
}

/** Path parameters addressed by subscription and resource group. */
export interface ResourceGroupScope extends SubscriptionScope {
  /** The name of the resource group. The name is case insensitive. */
  resourceGroupName: string;
}

/** Path parameters addressed by subscription, resource group and component. */
export interface ComponentScope extends ResourceGroupScope {
  /** The name of the Application Insights component resource. */
  componentName: string;
}

/** Path parameters identifying a single web test. */
export interface WebTestScope extends ResourceGroupScope {
  /** The name of the Application Insights webtest resource. */
  webTestName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** API version query value (default `2015-05-01`). */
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
const DEFAULT_API_VERSION = "2015-05-01";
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
 * Typed client for the Azure Application Insights web tests management API.
 *
 * @example
 * const client = new OrchidClient();
 * const tests = await client.listBySubscription({ subscriptionId: "subid" });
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
  buildUrl(pathTemplate: string, pathParams: Record<string, string>, query: Record<string, QueryValue> = {}): URL {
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Insights/webtests` — list web tests in a subscription. */
  async listBySubscription(scope: SubscriptionScope, options: RequestOptions = {}): Promise<WebTestListResult> {
    return this.request<WebTestListResult>("GET", SUBSCRIPTION_PATH, { subscriptionId: scope.subscriptionId }, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/webtests` — list web tests in a resource group. */
  async listByResourceGroup(scope: ResourceGroupScope, options: RequestOptions = {}): Promise<WebTestListResult> {
    return this.request<WebTestListResult>(
      "GET",
      RESOURCE_GROUP_PATH,
      { subscriptionId: scope.subscriptionId, resourceGroupName: scope.resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../components/{componentName}/webtests` — list web tests of a component. */
  async listByComponent(scope: ComponentScope, options: RequestOptions = {}): Promise<WebTestListResult> {
    return this.request<WebTestListResult>(
      "GET",
      COMPONENT_PATH,
      {
        subscriptionId: scope.subscriptionId,
        resourceGroupName: scope.resourceGroupName,
        componentName: scope.componentName,
      },
      undefined,
      options
    );
  }

  /** `GET .../webtests/{webTestName}` — get a specific web test definition. */
  async get(scope: WebTestScope, options: RequestOptions = {}): Promise<WebTest> {
    return this.request<WebTest>("GET", ITEM_PATH, this.itemParams(scope), undefined, options);
  }

  /** `PUT .../webtests/{webTestName}` — create or update a web test definition. */
  async createOrUpdate(scope: WebTestScope, body: WebTest, options: RequestOptions = {}): Promise<WebTest> {
    return this.request<WebTest>("PUT", ITEM_PATH, this.itemParams(scope), body, options);
  }

  /** `PATCH .../webtests/{webTestName}` — update the tags of a web test definition. */
  async updateTags(scope: WebTestScope, body: TagsResource, options: RequestOptions = {}): Promise<WebTest> {
    return this.request<WebTest>("PATCH", ITEM_PATH, this.itemParams(scope), body, options);
  }

  /** `DELETE .../webtests/{webTestName}` — delete a web test definition. */
  async delete(scope: WebTestScope, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", ITEM_PATH, this.itemParams(scope), undefined, options);
  }

  private itemParams(scope: WebTestScope): Record<string, string> {
    return {
      subscriptionId: scope.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      webTestName: scope.webTestName,
    };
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
