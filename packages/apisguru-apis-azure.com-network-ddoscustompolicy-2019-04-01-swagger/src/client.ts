/**
 * Zero-dependency TypeScript SDK for the Azure Network DDoS Custom Policy API
 * (`apisguru-apis-azure.com-network-ddoscustompolicy-2019-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** The single resource path shared by all four DDoS custom policy operations. */
export const POLICY_PATH =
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

/** Path parameters shared by every DDoS custom policy operation. */
export interface PolicyPathParams {
  /** The subscription credentials which uniquely identify the Azure subscription. */
  subscriptionId: string;
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the DDoS custom policy. */
  ddosCustomPolicyName: string;
  /** Client API version, defaults to the client `apiVersion`. */
  apiVersion?: string;
}

/** Tags object accepted by the PATCH operation. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Protocol-specific DDoS policy customization parameters. */
export interface ProtocolCustomSettingsFormat {
  protocol?: "Tcp" | "Udp" | "Syn";
  sourceRateOverride?: string;
  triggerRateOverride?: string;
  triggerSensitivityOverride?: "Relaxed" | "Low" | "Default" | "High";
}

/** Properties of a DDoS custom policy. */
export interface DdosCustomPolicyPropertiesFormat {
  protocolCustomSettings?: ProtocolCustomSettingsFormat[];
  provisioningState?: string;
  publicIPAddresses?: { id?: string }[];
  resourceGuid?: string;
}

/** A DDoS custom policy in a resource group. */
export interface DdosCustomPolicy {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
  etag?: string;
  properties?: DdosCustomPolicyPropertiesFormat;
}

/** Body of an Azure error response. */
export interface CloudErrorBody {
  code?: string;
  message?: string;
  target?: string;
  details?: CloudErrorBody[];
}

/** An error response from the Azure Network service. */
export interface CloudError {
  error?: CloudErrorBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2019-04-01`). */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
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
const DEFAULT_API_VERSION = "2019-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function pathSegment(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (value === "." || value === ".." || /[/\\]/.test(value) || /[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Invalid path parameter ${name}: ${value}`);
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
 * Typed client for the Azure Network DDoS Custom Policy API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const policy = await client.getCustomPolicy({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg1",
 *   ddosCustomPolicyName: "policy1",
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

  /** Expand {@link POLICY_PATH} with validated, URL-encoded path parameters. */
  buildPolicyPath(params: Omit<PolicyPathParams, "apiVersion">): string {
    return POLICY_PATH.replace("{subscriptionId}", pathSegment("subscriptionId", params.subscriptionId))
      .replace("{resourceGroupName}", pathSegment("resourceGroupName", params.resourceGroupName))
      .replace("{ddosCustomPolicyName}", pathSegment("ddosCustomPolicyName", params.ddosCustomPolicyName));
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

  /** `GET` the specified DDoS custom policy. */
  async getCustomPolicy(params: PolicyPathParams, options: RequestOptions = {}): Promise<DdosCustomPolicy> {
    return this.request<DdosCustomPolicy>("GET", this.buildPolicyPath(params), this.versionQuery(params), undefined, options);
  }

  /** `PUT` a DDoS custom policy (create or update). */
  async createOrUpdateCustomPolicy(
    params: PolicyPathParams & { body: DdosCustomPolicy },
    options: RequestOptions = {}
  ): Promise<DdosCustomPolicy> {
    return this.request<DdosCustomPolicy>(
      "PUT",
      this.buildPolicyPath(params),
      this.versionQuery(params),
      params.body,
      options
    );
  }

  /** `PATCH` the tags of a DDoS custom policy. */
  async updateCustomPolicyTags(
    params: PolicyPathParams & { body: TagsObject },
    options: RequestOptions = {}
  ): Promise<DdosCustomPolicy> {
    return this.request<DdosCustomPolicy>(
      "PATCH",
      this.buildPolicyPath(params),
      this.versionQuery(params),
      params.body,
      options
    );
  }

  /** `DELETE` the specified DDoS custom policy. */
  async deleteCustomPolicy(params: PolicyPathParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", this.buildPolicyPath(params), this.versionQuery(params), undefined, options);
  }

  private versionQuery(params: { apiVersion?: string }): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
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
