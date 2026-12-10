/**
 * Zero-dependency TypeScript SDK for the Azure Media Services Content Key
 * Policies API (`apisguru-apis-azure.com-mediaservices-contentkeypolicies-2018-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const POLICIES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/contentKeyPolicies";
const POLICY_PATH = `${POLICIES_PATH}/{contentKeyPolicyName}`;
const POLICY_SECRETS_PATH = `${POLICY_PATH}/getPolicyPropertiesWithSecrets`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: POLICIES_PATH, operationId: "ContentKeyPolicies_List" },
  { method: "DELETE", path: POLICY_PATH, operationId: "ContentKeyPolicies_Delete" },
  { method: "GET", path: POLICY_PATH, operationId: "ContentKeyPolicies_Get" },
  { method: "PATCH", path: POLICY_PATH, operationId: "ContentKeyPolicies_Update" },
  { method: "PUT", path: POLICY_PATH, operationId: "ContentKeyPolicies_CreateOrUpdate" },
  { method: "POST", path: POLICY_SECRETS_PATH, operationId: "ContentKeyPolicies_GetPolicyPropertiesWithSecrets" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A Content Key Policy option (configuration + restriction pair). */
export interface ContentKeyPolicyOption {
  readonly name?: string;
  readonly policyOptionId?: string;
  readonly configuration?: Record<string, unknown>;
  readonly restriction?: Record<string, unknown>;
}

/** The properties of a Content Key Policy. */
export interface ContentKeyPolicyProperties {
  readonly created?: string;
  readonly description?: string;
  readonly lastModified?: string;
  readonly options: readonly ContentKeyPolicyOption[];
  readonly policyId?: string;
}

/** A Content Key Policy resource. */
export interface ContentKeyPolicy {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: ContentKeyPolicyProperties;
}

/** A collection of Content Key Policy items. */
export interface ContentKeyPolicyCollection {
  readonly "@odata.nextLink"?: string;
  readonly value?: readonly ContentKeyPolicy[];
}

/** Information about an error. */
export interface ODataError {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly ODataError[];
}

/** Detailed error information returned by the service. */
export interface ApiErrorBody {
  readonly error?: ODataError;
}

/** Path parameters shared by every operation. */
export interface AccountParams {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
  /** API version, defaults to `2018-07-01`. */
  apiVersion?: string;
}

/** Path parameters of operations addressing a single policy. */
export interface PolicyParams extends AccountParams {
  contentKeyPolicyName: string;
}

/** Query parameters accepted by the list operation. */
export interface ListParams extends AccountParams {
  /** Restricts the set of items returned (`$filter`). */
  filter?: string;
  /** Limits the number of items returned (`$top`). */
  top?: number;
  /** Orders the result collection (`$orderby`). */
  orderby?: string;
}

/** Request body of create/update operations. */
export interface ContentKeyPolicyInput {
  readonly properties?: ContentKeyPolicyProperties;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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
const DEFAULT_API_VERSION = "2018-07-01";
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

function fillPath(template: string, values: Record<string, string>): string {
  let out = template;
  for (const [key, value] of Object.entries(values)) {
    out = out.split(`{${key}}`).join(encodeURIComponent(value));
  }
  if (out.includes("{")) {
    throw new Error(`Unresolved path parameter in ${template}`);
  }
  return out;
}

/**
 * Typed client for the Azure Media Services Content Key Policies API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const policies = await client.listContentKeyPolicies({
 *   subscriptionId, resourceGroupName, accountName,
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `GET .../contentKeyPolicies` — lists the Content Key Policies in the account. */
  async listContentKeyPolicies(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<ContentKeyPolicyCollection> {
    const path = fillPath(POLICIES_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      accountName: params.accountName,
    });
    return this.request<ContentKeyPolicyCollection>(
      "GET",
      path,
      {
        "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
        $filter: params.filter,
        $top: params.top,
        $orderby: params.orderby,
      },
      undefined,
      options
    );
  }

  /** `GET .../contentKeyPolicies/{contentKeyPolicyName}` — gets one policy. */
  async getContentKeyPolicy(params: PolicyParams, options: RequestOptions = {}): Promise<ContentKeyPolicy> {
    return this.request<ContentKeyPolicy>(
      "GET",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `DELETE .../contentKeyPolicies/{contentKeyPolicyName}` — deletes a policy. */
  async deleteContentKeyPolicy(params: PolicyParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `PATCH .../contentKeyPolicies/{contentKeyPolicyName}` — updates a policy. */
  async updateContentKeyPolicy(
    params: PolicyParams,
    body: ContentKeyPolicyInput,
    options: RequestOptions = {}
  ): Promise<ContentKeyPolicy> {
    return this.request<ContentKeyPolicy>(
      "PATCH",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      body,
      options
    );
  }

  /** `PUT .../contentKeyPolicies/{contentKeyPolicyName}` — creates or updates a policy. */
  async createOrUpdateContentKeyPolicy(
    params: PolicyParams,
    body: ContentKeyPolicyInput,
    options: RequestOptions = {}
  ): Promise<ContentKeyPolicy> {
    return this.request<ContentKeyPolicy>(
      "PUT",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      body,
      options
    );
  }

  /** `POST .../contentKeyPolicies/{contentKeyPolicyName}/getPolicyPropertiesWithSecrets`. */
  async getPolicyPropertiesWithSecrets(
    params: PolicyParams,
    options: RequestOptions = {}
  ): Promise<ContentKeyPolicyProperties> {
    const path = fillPath(POLICY_SECRETS_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      accountName: params.accountName,
      contentKeyPolicyName: params.contentKeyPolicyName,
    });
    return this.request<ContentKeyPolicyProperties>(
      "POST",
      path,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  private policyPath(params: PolicyParams): string {
    return fillPath(POLICY_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      accountName: params.accountName,
      contentKeyPolicyName: params.contentKeyPolicyName,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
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
        if (this.accessToken) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
