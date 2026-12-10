/**
 * Zero-dependency TypeScript SDK for the Azure Network DDoS Custom Policy API
 * (`apisguru-apis-azure.com-network-ddoscustompolicy-2019-07-01-swagger`).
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

/** Common Azure resource fields returned by the DDoS custom policy endpoints. */
export interface DdosCustomPolicy {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: DdosCustomPolicyProperties;
}

/** Protocol-specific DDoS policy customization parameters. */
export interface ProtocolCustomSettings {
  readonly protocol?: "Tcp" | "Udp" | "Syn" | string;
  readonly sourceRateOverride?: string;
  readonly triggerRateOverride?: string;
  readonly triggerSensitivityOverride?: "Relaxed" | "Low" | "Default" | "High" | string;
}

/** DDoS custom policy properties. */
export interface DdosCustomPolicyProperties {
  readonly protocolCustomSettings?: readonly ProtocolCustomSettings[];
  readonly provisioningState?: string;
  readonly publicIPAddresses?: readonly { readonly id?: string }[];
  readonly resourceGuid?: string;
}

/** Tags-only patch body accepted by `DdosCustomPolicies_UpdateTags`. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Resource identifiers shared by all four operations. */
export interface PolicyNameParams {
  subscriptionId: string;
  resourceGroupName: string;
  ddosCustomPolicyName: string;
  /** Client API version, defaults to `2019-07-01`. */
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization` on every request. */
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
const DEFAULT_API_VERSION = "2019-07-01";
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

function segment(value: string, name: string): string {
  if (value.length === 0 || /[/\\?#]/.test(value) || value === "." || value === "..") {
    throw new Error(`Invalid path parameter ${name}: ${value}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure Network DDoS Custom Policy API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const policy = await client.get({ subscriptionId: "subid", resourceGroupName: "rg1", ddosCustomPolicyName: "policy" });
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

  /** Resolve the resource path plus `api-version` query for one policy. */
  private policyPath(params: PolicyNameParams): { path: string; query: Record<string, QueryValue> } {
    const path = POLICY_PATH.replace(
      "{subscriptionId}",
      segment(params.subscriptionId, "subscriptionId")
    )
      .replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"))
      .replace("{ddosCustomPolicyName}", segment(params.ddosCustomPolicyName, "ddosCustomPolicyName"));
    return { path, query: { "api-version": params.apiVersion ?? DEFAULT_API_VERSION } };
  }

  /** `DELETE` — deletes the specified DDoS custom policy. */
  async delete(params: PolicyNameParams, options: RequestOptions = {}): Promise<void> {
    const target = this.policyPath(params);
    await this.request<unknown>("DELETE", target.path, target.query, undefined, options);
  }

  /** `GET` — gets information about the specified DDoS custom policy. */
  async get(params: PolicyNameParams, options: RequestOptions = {}): Promise<DdosCustomPolicy> {
    const target = this.policyPath(params);
    return this.request<DdosCustomPolicy>("GET", target.path, target.query, undefined, options);
  }

  /** `PATCH` — updates the tags of a DDoS custom policy. */
  async updateTags(
    params: PolicyNameParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<DdosCustomPolicy> {
    const target = this.policyPath(params);
    return this.request<DdosCustomPolicy>("PATCH", target.path, target.query, body, options);
  }

  /** `PUT` — creates or updates a DDoS custom policy. */
  async createOrUpdate(
    params: PolicyNameParams,
    body: DdosCustomPolicy,
    options: RequestOptions = {}
  ): Promise<DdosCustomPolicy> {
    const target = this.policyPath(params);
    return this.request<DdosCustomPolicy>("PUT", target.path, target.query, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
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
