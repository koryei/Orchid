/**
 * Zero-dependency TypeScript SDK for the Azure API Management Global Policy API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2018-06-21`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies";
const POLICY_PATH = `${SERVICE_ROOT}/{policyId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVICE_ROOT, operationId: "Policy_ListByService" },
  { method: "HEAD", path: POLICY_PATH, operationId: "Policy_GetEntityTag" },
  { method: "GET", path: POLICY_PATH, operationId: "Policy_Get" },
  { method: "PUT", path: POLICY_PATH, operationId: "Policy_CreateOrUpdate" },
  { method: "DELETE", path: POLICY_PATH, operationId: "Policy_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Policy document body accepted by create/update operations. */
export interface PolicyContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties: {
    readonly value: string;
    readonly format?: string;
  };
}

/** Collection envelope returned by the list operation. */
export interface PolicyCollection {
  readonly value: readonly PolicyContract[];
  readonly nextLink?: string;
}

/** Resource coordinates shared by every operation. */
export interface ResourcePath {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Coordinates for operations bound to a single policy. */
export interface PolicyPath extends ResourcePath {
  readonly policyId: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure API version query value (default `2018-06-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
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

/** Options for conditional writes and deletes. */
export interface ConditionalOptions extends RequestOptions {
  /** `If-Match` entity tag; `*` forces the operation. */
  ifMatch?: string;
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

function requiredString(value: string, name: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return value;
}

/**
 * Typed client for the Azure API Management Global Policy API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const policies = await client.listPolicies({ subscriptionId, resourceGroupName, serviceName });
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

  /** `GET .../policies` — list every global policy of the service. */
  async listPolicies(
    path: ResourcePath,
    options: RequestOptions = {}
  ): Promise<PolicyCollection> {
    const url = this.policyUrl(SERVICE_ROOT, path);
    const result = await this.request("GET", url, undefined, {}, options);
    return (result ?? { value: [] }) as PolicyCollection;
  }

  /** `HEAD .../policies/{policyId}` — entity tag of the global policy. */
  async getPolicyEntityTag(path: PolicyPath, options: RequestOptions = {}): Promise<string | null> {
    const url = this.policyUrl(POLICY_PATH, path);
    const response = await this.send("HEAD", url, undefined, {}, options);
    return response.headers.get("ETag");
  }

  /** `GET .../policies/{policyId}` — read the global policy definition. */
  async getPolicy(path: PolicyPath, options: RequestOptions = {}): Promise<PolicyContract> {
    const url = this.policyUrl(POLICY_PATH, path);
    const result = await this.request("GET", url, undefined, {}, options);
    return result as PolicyContract;
  }

  /** `PUT .../policies/{policyId}` — create or update the global policy. */
  async createOrUpdatePolicy(
    path: PolicyPath,
    body: PolicyContract,
    options: ConditionalOptions = {}
  ): Promise<PolicyContract> {
    const url = this.policyUrl(POLICY_PATH, path);
    const headers: Record<string, QueryValue> = {};
    if (options.ifMatch !== undefined) {
      headers["If-Match"] = options.ifMatch;
    }
    const result = await this.request("PUT", url, body, headers, options);
    return result as PolicyContract;
  }

  /** `DELETE .../policies/{policyId}` — delete the global policy. */
  async deletePolicy(path: PolicyPath, options: ConditionalOptions = {}): Promise<void> {
    const url = this.policyUrl(POLICY_PATH, path);
    const headers: Record<string, QueryValue> = {};
    if (options.ifMatch !== undefined) {
      headers["If-Match"] = options.ifMatch;
    }
    await this.request("DELETE", url, undefined, headers, options);
  }

  private policyUrl(template: string, path: PolicyPath | ResourcePath): URL {
    const resolved = template
      .replace("{subscriptionId}", encodeURIComponent(requiredString(path.subscriptionId, "subscriptionId")))
      .replace(
        "{resourceGroupName}",
        encodeURIComponent(requiredString(path.resourceGroupName, "resourceGroupName"))
      )
      .replace("{serviceName}", encodeURIComponent(requiredString(path.serviceName, "serviceName")))
      .replace(
        "{policyId}",
        "policyId" in path ? encodeURIComponent(requiredString(path.policyId, "policyId")) : ""
      );
    return this.buildUrl(resolved, { "api-version": this.apiVersion });
  }

  private async request<T>(
    method: string,
    url: URL,
    body: unknown,
    headers: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T | undefined> {
    const response = await this.send(method, url, body, headers, options);
    const text = await response.text();
    return parseBody(text, response.ok) as T | undefined;
  }

  private async send(
    method: string,
    url: URL,
    body: unknown,
    headers: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<Response> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const requestHeaders = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          requestHeaders.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(headers)) {
          if (value !== undefined && value !== null && value !== "") {
            requestHeaders.set(key, sanitizeHeaderValue(String(value)));
          }
        }
        if (this.accessToken !== undefined) {
          requestHeaders.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        requestHeaders.set("Accept", "application/json");
        if (body !== undefined) {
          requestHeaders.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers: requestHeaders,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });

        if (response.ok) {
          return response;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const text = await response.text();
          await sleep(this.retryDelay(response, attempt));
          lastError = new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, text);
          continue;
        }
        const text = await response.text();
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
          response.status,
          parseBody(text, false)
        );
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
    throw new Error(`Request failed: ${method} ${url.pathname}`);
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
