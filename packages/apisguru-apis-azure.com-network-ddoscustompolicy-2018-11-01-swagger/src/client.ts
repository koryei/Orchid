/**
 * Zero-dependency TypeScript SDK for the Azure DDoS Custom Policy API
 * (`apisguru-apis-azure.com-network-ddoscustompolicy-2018-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const POLICY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosCustomPolicies/{ddosCustomPolicyName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: POLICY_PATH, operationId: "DdosCustomPolicies_Delete" },
  { method: "GET", path: POLICY_PATH, operationId: "DdosCustomPolicies_Get" },
  { method: "PATCH", path: POLICY_PATH, operationId: "DdosCustomPolicies_UpdateTags" },
  { method: "PUT", path: POLICY_PATH, operationId: "DdosCustomPolicies_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Protocol for which the DDoS protection policy is customized. */
export type DdosCustomPolicyProtocol = "Tcp" | "Udp" | "Syn" | (string & {});

/** Trigger rate sensitivity degrees. */
export type DdosCustomPolicyTriggerSensitivityOverride =
  | "Relaxed"
  | "Low"
  | "Default"
  | "High"
  | (string & {});

/** Reference to a public IP address resource. */
export interface PublicIpAddressRef {
  readonly id?: string;
}

/** Protocol specific DDoS policy customization parameters. */
export interface ProtocolCustomSettingsFormat {
  readonly protocol?: DdosCustomPolicyProtocol;
  readonly sourceRateOverride?: string;
  readonly triggerRateOverride?: string;
  readonly triggerSensitivityOverride?: DdosCustomPolicyTriggerSensitivityOverride;
}

/** Properties of a DDoS custom policy. */
export interface DdosCustomPolicyPropertiesFormat {
  readonly protocolCustomSettings?: readonly ProtocolCustomSettingsFormat[];
  readonly provisioningState?: string;
  readonly publicIPAddresses?: readonly PublicIpAddressRef[];
  readonly resourceGuid?: string;
}

/** A DDoS custom policy in a resource group. */
export interface DdosCustomPolicy {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: DdosCustomPolicyPropertiesFormat;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Tags object for PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Error body returned by the Azure network management API. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

/** Error response describing why the operation failed. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Path parameters addressing a single DDoS custom policy. */
export interface DdosCustomPolicyRef {
  /** Subscription credentials which uniquely identify a Microsoft Azure subscription. */
  subscriptionId: string;
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the DDoS custom policy. */
  ddosCustomPolicyName: string;
  /** Client API version, defaults to `2018-11-01`. */
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.createOrUpdate}. */
export interface CreateOrUpdateParams extends DdosCustomPolicyRef {
  /** Parameters supplied to the create or update operation. */
  body: DdosCustomPolicy;
}

/** Parameters accepted by {@link OrchidClient.updateTags}. */
export interface UpdateTagsParams extends DdosCustomPolicyRef {
  /** Parameters supplied to the update tags operation. */
  body: TagsObject;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth bearer token sent as the `Authorization` header. */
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
const DEFAULT_API_VERSION = "2018-11-01";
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

function expandPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure DDoS Custom Policy API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const policy = await client.getDdosCustomPolicy({ subscriptionId, resourceGroupName, ddosCustomPolicyName });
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

  /** `GET /ddosCustomPolicies/{ddosCustomPolicyName}` — gets information about the specified DDoS custom policy. */
  async getDdosCustomPolicy(params: DdosCustomPolicyRef, options: RequestOptions = {}): Promise<DdosCustomPolicy> {
    return this.request<DdosCustomPolicy>(
      "GET",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `PUT /ddosCustomPolicies/{ddosCustomPolicyName}` — creates or updates a DDoS custom policy. */
  async createOrUpdate(params: CreateOrUpdateParams, options: RequestOptions = {}): Promise<DdosCustomPolicy> {
    return this.request<DdosCustomPolicy>(
      "PUT",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      params.body,
      options
    );
  }

  /** `PATCH /ddosCustomPolicies/{ddosCustomPolicyName}` — updates a DDoS custom policy's tags. */
  async updateTags(params: UpdateTagsParams, options: RequestOptions = {}): Promise<DdosCustomPolicy> {
    return this.request<DdosCustomPolicy>(
      "PATCH",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      params.body,
      options
    );
  }

  /** `DELETE /ddosCustomPolicies/{ddosCustomPolicyName}` — deletes the specified DDoS custom policy. */
  async deleteDdosCustomPolicy(params: DdosCustomPolicyRef, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  private policyPath(params: DdosCustomPolicyRef): string {
    return expandPath(POLICY_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      ddosCustomPolicyName: params.ddosCustomPolicyName,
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
