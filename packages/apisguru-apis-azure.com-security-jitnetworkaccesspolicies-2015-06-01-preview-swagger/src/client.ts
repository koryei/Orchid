/**
 * Zero-dependency TypeScript SDK for the Azure Security Center
 * Just-in-Time network access policies API
 * (`apisguru-apis-azure.com-security-jitnetworkaccesspolicies-2015-06-01-preview-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the JIT network access policies OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/jitNetworkAccessPolicies",
    operationId: "JitNetworkAccessPolicies_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies",
    operationId: "JitNetworkAccessPolicies_ListByRegion",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/jitNetworkAccessPolicies",
    operationId: "JitNetworkAccessPolicies_ListByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies",
    operationId: "JitNetworkAccessPolicies_ListByResourceGroupAndRegion",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}",
    operationId: "JitNetworkAccessPolicies_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}",
    operationId: "JitNetworkAccessPolicies_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}",
    operationId: "JitNetworkAccessPolicies_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}/{jitNetworkAccessPolicyInitiateType}",
    operationId: "JitNetworkAccessPolicies_Initiate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Generic Azure resource envelope carrying a `kind`. */
export interface KindedResource extends Resource {
  readonly kind?: string;
}

/** Generic Azure resource envelope carrying a `location`. */
export interface LocatedResource extends KindedResource {
  readonly location?: string;
}

/** TCP/UDP port number of a Just-in-Time rule. */
export type PortNumber = number;

/** Port configuration of a Just-in-Time policy. */
export interface JitNetworkAccessPortRule {
  readonly allowedSourceAddressPrefix?: string;
  readonly allowedSourceAddressPrefixes?: readonly string[];
  readonly maxRequestAccessDuration: string;
  readonly number: PortNumber;
  readonly protocol: "TCP" | "UDP" | "*";
}

/** Virtual machine configuration of a Just-in-Time policy. */
export interface JitNetworkAccessPolicyVirtualMachine {
  readonly id: string;
  readonly ports: readonly JitNetworkAccessPortRule[];
  readonly publicIpAddress?: string;
}

/** Port opened by a Just-in-Time request. */
export interface JitNetworkAccessRequestPort {
  readonly allowedSourceAddressPrefix?: string;
  readonly allowedSourceAddressPrefixes?: readonly string[];
  readonly endTimeUtc: string;
  readonly mappedPort?: number;
  readonly number: PortNumber;
  readonly status: "Revoked" | "Initiated";
  readonly statusReason: "Expired" | "UserRequested" | "NewerRequestInitiated";
}

/** Virtual machine targeted by a Just-in-Time request. */
export interface JitNetworkAccessRequestVirtualMachine {
  readonly id: string;
  readonly ports: readonly JitNetworkAccessRequestPort[];
}

/** A Just-in-Time access request recorded on a policy. */
export interface JitNetworkAccessRequest {
  readonly justification?: string;
  readonly requestor: string;
  readonly startTimeUtc: string;
  readonly virtualMachines: readonly JitNetworkAccessRequestVirtualMachine[];
}

/** Properties of a Just-in-Time policy. */
export interface JitNetworkAccessPolicyProperties {
  readonly provisioningState?: string;
  readonly requests?: readonly JitNetworkAccessRequest[];
  readonly virtualMachines: readonly JitNetworkAccessPolicyVirtualMachine[];
}

/** A Just-in-Time network access policy. */
export interface JitNetworkAccessPolicy extends LocatedResource {
  readonly properties: JitNetworkAccessPolicyProperties;
}

/** Paged list of Just-in-Time policies. */
export interface JitNetworkAccessPoliciesList {
  readonly nextLink?: string;
  readonly value?: readonly JitNetworkAccessPolicy[];
}

/** Port to open during an initiate request. */
export interface JitNetworkAccessPolicyInitiatePort {
  readonly allowedSourceAddressPrefix?: string;
  readonly endTimeUtc: string;
  readonly number: PortNumber;
}

/** Virtual machine and ports to open during an initiate request. */
export interface JitNetworkAccessPolicyInitiateVirtualMachine {
  readonly id: string;
  readonly ports: readonly JitNetworkAccessPolicyInitiatePort[];
}

/** Body of an initiate request. */
export interface JitNetworkAccessPolicyInitiateRequest {
  readonly justification?: string;
  readonly virtualMachines: readonly JitNetworkAccessPolicyInitiateVirtualMachine[];
}

/** Error payload returned by the service. */
export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

/** Constructor options for {@link JitNetworkAccessPoliciesClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-06-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
const DEFAULT_API_VERSION = "2015-06-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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
 * Typed client for the Azure Security Center Just-in-Time network access
 * policies API.
 *
 * @example
 * const client = new JitNetworkAccessPoliciesClient({ token: process.env.AZURE_TOKEN });
 * const policies = await client.list(subscriptionId);
 */
export class JitNetworkAccessPoliciesClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/jitNetworkAccessPolicies`. */
  async list(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<JitNetworkAccessPoliciesList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/jitNetworkAccessPolicies", {
      subscriptionId,
    });
    return this.send<JitNetworkAccessPoliciesList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies`. */
  async listByRegion(
    subscriptionId: string,
    ascLocation: string,
    options: RequestOptions = {}
  ): Promise<JitNetworkAccessPoliciesList> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies",
      { subscriptionId, ascLocation }
    );
    return this.send<JitNetworkAccessPoliciesList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/jitNetworkAccessPolicies`. */
  async listByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<JitNetworkAccessPoliciesList> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/jitNetworkAccessPolicies",
      { subscriptionId, resourceGroupName }
    );
    return this.send<JitNetworkAccessPoliciesList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies`. */
  async listByResourceGroupAndRegion(
    subscriptionId: string,
    resourceGroupName: string,
    ascLocation: string,
    options: RequestOptions = {}
  ): Promise<JitNetworkAccessPoliciesList> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies",
      { subscriptionId, resourceGroupName, ascLocation }
    );
    return this.send<JitNetworkAccessPoliciesList>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}`. */
  async remove(
    subscriptionId: string,
    resourceGroupName: string,
    ascLocation: string,
    jitNetworkAccessPolicyName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.policyPath(subscriptionId, resourceGroupName, ascLocation, jitNetworkAccessPolicyName);
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}`. */
  async get(
    subscriptionId: string,
    resourceGroupName: string,
    ascLocation: string,
    jitNetworkAccessPolicyName: string,
    options: RequestOptions = {}
  ): Promise<JitNetworkAccessPolicy> {
    const path = this.policyPath(subscriptionId, resourceGroupName, ascLocation, jitNetworkAccessPolicyName);
    return this.send<JitNetworkAccessPolicy>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}`. */
  async createOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    ascLocation: string,
    jitNetworkAccessPolicyName: string,
    body: JitNetworkAccessPolicy,
    options: RequestOptions = {}
  ): Promise<JitNetworkAccessPolicy> {
    const path = this.policyPath(subscriptionId, resourceGroupName, ascLocation, jitNetworkAccessPolicyName);
    return this.send<JitNetworkAccessPolicy>("PUT", path, { body, signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}/{jitNetworkAccessPolicyInitiateType}`. */
  async initiate(
    subscriptionId: string,
    resourceGroupName: string,
    ascLocation: string,
    jitNetworkAccessPolicyName: string,
    jitNetworkAccessPolicyInitiateType: string,
    body: JitNetworkAccessPolicyInitiateRequest,
    options: RequestOptions = {}
  ): Promise<JitNetworkAccessRequest> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}/{jitNetworkAccessPolicyInitiateType}",
      {
        subscriptionId,
        resourceGroupName,
        ascLocation,
        jitNetworkAccessPolicyName,
        jitNetworkAccessPolicyInitiateType,
      }
    );
    return this.send<JitNetworkAccessRequest>("POST", path, { body, signal: options.signal });
  }

  private policyPath(
    subscriptionId: string,
    resourceGroupName: string,
    ascLocation: string,
    jitNetworkAccessPolicyName: string
  ): string {
    return fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}",
      { subscriptionId, resourceGroupName, ascLocation, jitNetworkAccessPolicyName }
    );
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new JitNetworkAccessPoliciesClient(options)`. */
export function createClient(options: ClientOptions = {}): JitNetworkAccessPoliciesClient {
  return new JitNetworkAccessPoliciesClient(options);
}
