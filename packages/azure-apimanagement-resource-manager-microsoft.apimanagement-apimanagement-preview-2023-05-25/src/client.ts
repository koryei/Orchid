/**
 * Zero-dependency TypeScript SDK for the Azure API Management PolicyFragment
 * REST API (`2023-05-01-preview`).
 *
 * Only Web Standards are used: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. There are no runtime npm dependencies.
 *
 * Endpoint coverage is 100% against
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-05-25.json`.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link PolicyFragmentClient}. */
export interface PolicyFragmentClientOptions {
  /** Management endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Static OAuth2 bearer access token. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** API version query value, defaults to `2023-05-01-preview`. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Properties of a policy fragment. */
export interface PolicyFragmentProperties {
  readonly description?: string;
  readonly value?: string;
  readonly format?: string;
  readonly provisioningState?: string;
}

/** A policy fragment resource as returned by Azure API Management. */
export interface PolicyFragmentContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly properties?: PolicyFragmentProperties;
}

/** Paged collection of policy fragments. */
export interface PolicyFragmentCollection {
  readonly value: PolicyFragmentContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** A reference to a policy resource using a fragment. */
export interface ResourceCollectionValueItem {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Paged collection of policy resources referencing a fragment. */
export interface ResourceCollection {
  readonly value: ResourceCollectionValueItem[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Query options for the paged list operation. */
export interface ListOptions {
  filter?: string;
  orderby?: string;
  top?: number;
  skip?: number;
}

/** Query options for the references listing operation. */
export interface ListReferencesOptions {
  top?: number;
  skip?: number;
}

/** Error thrown for any non-2xx response or transport failure. */
export class ApiManagementError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiManagementError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2023-05-01-preview";
const FRAGMENTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyFragments";

function assertHeaderSafe(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw === "." || raw === ".." || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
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

function isRetryable(err: unknown): boolean {
  if (err instanceof ApiManagementError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Azure API Management PolicyFragment API. */
export class PolicyFragmentClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: PolicyFragmentClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const query = { ...opts.query, "api-version": this.apiVersion };
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof ApiManagementError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, assertHeaderSafe(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, assertHeaderSafe(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", assertHeaderSafe(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new ApiManagementError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- PolicyFragment -----------------------------------------------------

  /** `GET .../policyFragments` - Gets all policy fragments. */
  listByService(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    options: ListOptions = {}
  ): Promise<PolicyFragmentCollection> {
    return this.request<PolicyFragmentCollection>("GET", FRAGMENTS_PATH, {
      pathParams: { subscriptionId, resourceGroupName, serviceName },
      query: { $filter: options.filter, $orderby: options.orderby, $top: options.top, $skip: options.skip },
    });
  }

  /** `HEAD .../policyFragments/{id}` - Gets the entity state (Etag) version. */
  async getEntityTag(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    id: string
  ): Promise<void> {
    await this.request<unknown>("HEAD", `${FRAGMENTS_PATH}/{id}`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, id },
    });
  }

  /** `GET .../policyFragments/{id}` - Gets a policy fragment. */
  get(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    id: string,
    format?: string
  ): Promise<PolicyFragmentContract> {
    return this.request<PolicyFragmentContract>("GET", `${FRAGMENTS_PATH}/{id}`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, id },
      query: { format },
    });
  }

  /** `PUT .../policyFragments/{id}` - Creates or updates a policy fragment. */
  createOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    id: string,
    body: PolicyFragmentContract,
    ifMatch?: string
  ): Promise<PolicyFragmentContract> {
    return this.request<PolicyFragmentContract>("PUT", `${FRAGMENTS_PATH}/{id}`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, id },
      body,
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
    });
  }

  /** `DELETE .../policyFragments/{id}` - Deletes a policy fragment. */
  async delete(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    id: string,
    ifMatch: string
  ): Promise<void> {
    await this.request<unknown>("DELETE", `${FRAGMENTS_PATH}/{id}`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, id },
      headers: { "If-Match": ifMatch },
    });
  }

  /** `POST .../policyFragments/{id}/listReferences` - Lists policy resources referencing the fragment. */
  listReferences(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    id: string,
    options: ListReferencesOptions = {}
  ): Promise<ResourceCollection> {
    return this.request<ResourceCollection>("POST", `${FRAGMENTS_PATH}/{id}/listReferences`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, id },
      query: { $top: options.top, $skip: options.skip },
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: FRAGMENTS_PATH, operationId: "PolicyFragment_ListByService" },
  { method: "HEAD", path: `${FRAGMENTS_PATH}/{id}`, operationId: "PolicyFragment_GetEntityTag" },
  { method: "GET", path: `${FRAGMENTS_PATH}/{id}`, operationId: "PolicyFragment_Get" },
  { method: "PUT", path: `${FRAGMENTS_PATH}/{id}`, operationId: "PolicyFragment_CreateOrUpdate" },
  { method: "DELETE", path: `${FRAGMENTS_PATH}/{id}`, operationId: "PolicyFragment_Delete" },
  { method: "POST", path: `${FRAGMENTS_PATH}/{id}/listReferences`, operationId: "PolicyFragment_ListReferences" },
];
