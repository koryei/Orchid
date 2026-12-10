/**
 * Zero-dependency TypeScript SDK for the Azure Media Services Content Key
 * Policies API (`apisguru-apis-azure.com-mediaservices-contentkeypolicies-2018-03-30-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CONTENT_KEY_POLICIES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.Media/mediaServices/{accountName}/contentKeyPolicies";

const CONTENT_KEY_POLICY_PATH = `${CONTENT_KEY_POLICIES_PATH}/{contentKeyPolicyName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CONTENT_KEY_POLICIES_PATH, operationId: "ContentKeyPolicies_List" },
  { method: "DELETE", path: CONTENT_KEY_POLICY_PATH, operationId: "ContentKeyPolicies_Delete" },
  { method: "GET", path: CONTENT_KEY_POLICY_PATH, operationId: "ContentKeyPolicies_Get" },
  { method: "PATCH", path: CONTENT_KEY_POLICY_PATH, operationId: "ContentKeyPolicies_Update" },
  { method: "PUT", path: CONTENT_KEY_POLICY_PATH, operationId: "ContentKeyPolicies_CreateOrUpdate" },
  {
    method: "POST",
    path: `${CONTENT_KEY_POLICY_PATH}/getPolicyPropertiesWithSecrets`,
    operationId: "ContentKeyPolicies_GetPolicyPropertiesWithSecrets",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base of the polymorphic content key policy configuration hierarchy. */
export interface ContentKeyPolicyConfiguration {
  readonly "@odata.type": string;
  readonly [key: string]: unknown;
}

/** Base of the polymorphic content key policy restriction hierarchy. */
export interface ContentKeyPolicyRestriction {
  readonly "@odata.type": string;
  readonly [key: string]: unknown;
}

/** Base of the polymorphic token verification key hierarchy. */
export interface ContentKeyPolicyRestrictionTokenKey {
  readonly "@odata.type": string;
  readonly [key: string]: unknown;
}

/** One policy option: a configuration paired with a restriction. */
export interface ContentKeyPolicyOption {
  readonly configuration: ContentKeyPolicyConfiguration;
  readonly name?: string;
  readonly policyOptionId?: string;
  readonly restriction: ContentKeyPolicyRestriction;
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

/** One detail entry of the OData error envelope. */
export interface ODataErrorDetail {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** The error payload returned by the service on failure. */
export interface ODataErrorBody {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly target?: string;
    readonly details?: readonly ODataErrorDetail[];
  };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Path parameters shared by every operation of the account scope. */
export interface AccountPathParams {
  /** The unique identifier for a Microsoft Azure subscription. */
  subscriptionId: string;
  /** The name of the resource group within the Azure subscription. */
  resourceGroupName: string;
  /** The Media Services account name. */
  accountName: string;
}

/** Path parameters addressing a single Content Key Policy. */
export interface ContentKeyPolicyPathParams extends AccountPathParams {
  /** The Content Key Policy name. */
  contentKeyPolicyName: string;
}

/** Options accepted by `ContentKeyPolicies_List`. */
export interface ListParams extends AccountPathParams {
  /** Restricts the set of items returned. */
  filter?: string;
  /** Limits the number of items returned from a collection. */
  top?: number;
  /** Specifies the key by which the result collection should be ordered. */
  orderby?: string;
  apiVersion?: string;
}

/** Options accepted by the single-policy read operations. */
export interface PolicyParams extends ContentKeyPolicyPathParams {
  apiVersion?: string;
}

/** Options accepted by `ContentKeyPolicies_CreateOrUpdate` and `_Update`. */
export interface PolicyWriteParams extends ContentKeyPolicyPathParams {
  /** The request parameters. */
  body: ContentKeyPolicy;
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2018-03-30-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure Media Services Content Key Policies API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const policies = await client.contentKeyPoliciesList({
 *   subscriptionId: "00000000-0000-0000-0000-000000000000",
 *   resourceGroupName: "contoso",
 *   accountName: "contosomedia",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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
    if (url.origin !== new URL(base).origin) {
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
  async contentKeyPoliciesList(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<ContentKeyPolicyCollection> {
    return this.request<ContentKeyPolicyCollection>(
      "GET",
      this.accountPath(params),
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        $filter: params.filter,
        $top: params.top,
        $orderby: params.orderby,
      },
      undefined,
      options
    );
  }

  /** `GET .../contentKeyPolicies/{contentKeyPolicyName}` — gets one Content Key Policy. */
  async contentKeyPoliciesGet(
    params: PolicyParams,
    options: RequestOptions = {}
  ): Promise<ContentKeyPolicy> {
    return this.request<ContentKeyPolicy>(
      "GET",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../contentKeyPolicies/{contentKeyPolicyName}` — creates or updates a policy. */
  async contentKeyPoliciesCreateOrUpdate(
    params: PolicyWriteParams,
    options: RequestOptions = {}
  ): Promise<ContentKeyPolicy> {
    return this.request<ContentKeyPolicy>(
      "PUT",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../contentKeyPolicies/{contentKeyPolicyName}` — updates an existing policy. */
  async contentKeyPoliciesUpdate(
    params: PolicyWriteParams,
    options: RequestOptions = {}
  ): Promise<ContentKeyPolicy> {
    return this.request<ContentKeyPolicy>(
      "PATCH",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../contentKeyPolicies/{contentKeyPolicyName}` — deletes a policy. */
  async contentKeyPoliciesDelete(
    params: PolicyParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `POST .../contentKeyPolicies/{contentKeyPolicyName}/getPolicyPropertiesWithSecrets`
   * — gets a Content Key Policy including secret values.
   */
  async contentKeyPoliciesGetPolicyPropertiesWithSecrets(
    params: PolicyParams,
    options: RequestOptions = {}
  ): Promise<ContentKeyPolicyProperties> {
    return this.request<ContentKeyPolicyProperties>(
      "POST",
      `${this.policyPath(params)}/getPolicyPropertiesWithSecrets`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private accountPath(params: AccountPathParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Media/mediaServices/" +
      `${encodeSegment(params.accountName, "accountName")}/contentKeyPolicies`
    );
  }

  private policyPath(params: ContentKeyPolicyPathParams): string {
    return `${this.accountPath(params)}/${encodeSegment(
      params.contentKeyPolicyName,
      "contentKeyPolicyName"
    )}`;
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
