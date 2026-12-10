/**
 * Zero-dependency TypeScript SDK for the Azure Policy Metadata API
 * (`apisguru-apis-azure.com-policyinsights-policymetadata-2019-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.PolicyInsights/policyMetadata", operationId: "PolicyMetadata_List" },
  {
    method: "GET",
    path: "/providers/Microsoft.PolicyInsights/policyMetadata/{resourceName}",
    operationId: "PolicyMetadata_GetResource",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Additional metadata attached to a policy metadata resource. */
export type PolicyMetadataBag = Record<string, unknown>;

/** Properties shared by slim and full policy metadata resources. */
export interface PolicyMetadataSlimProperties {
  readonly additionalContentUrl?: string;
  readonly category?: string;
  readonly metadata?: PolicyMetadataBag;
  readonly metadataId?: string;
  readonly owner?: string;
  readonly title?: string;
}

/** Full policy metadata properties, including the large string fields. */
export interface PolicyMetadataProperties extends PolicyMetadataSlimProperties {
  readonly description?: string;
  readonly requirements?: string;
}

/** Slim policy metadata resource, excluding properties with large strings. */
export interface SlimPolicyMetadata {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: PolicyMetadataSlimProperties;
  readonly type?: string;
}

/** Policy metadata resource definition. */
export interface PolicyMetadata {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: PolicyMetadataProperties;
  readonly type?: string;
}

/** Collection of policy metadata resources. */
export interface PolicyMetadataCollection {
  readonly nextLink?: string;
  readonly value?: readonly SlimPolicyMetadata[];
}

/** Scenario specific error details. */
export interface TypedErrorInfo {
  readonly info?: unknown;
  readonly type?: string;
}

/** Error definition returned by the service. */
export interface ErrorDefinition {
  readonly additionalInfo?: readonly TypedErrorInfo[];
  readonly code?: string;
  readonly details?: readonly ErrorDefinition[];
  readonly message?: string;
  readonly target?: string;
}

/** Error response envelope. */
export interface ErrorResponse {
  readonly error?: ErrorDefinition;
}

/** Parameters accepted by {@link OrchidClient.listPolicyMetadata}. */
export interface ListPolicyMetadataParams {
  /** Client API version, defaults to `2019-10-01`. */
  apiVersion?: string;
  /** Maximum number of records to return (`$top`). */
  top?: number;
}

/** Parameters accepted by {@link OrchidClient.getPolicyMetadataResource}. */
export interface GetPolicyMetadataResourceParams {
  /** The name of the policy metadata resource. */
  resourceName: string;
  /** Client API version, defaults to `2019-10-01`. */
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default API version query parameter. */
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
const DEFAULT_API_VERSION = "2019-10-01";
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

/** Encode a resource name path segment, blocking traversal sequences. */
function encodeResourceName(resourceName: string): string {
  const trimmed = resourceName.trim().replace(/^\/+|\/+$/g, "");
  if (trimmed.length === 0) {
    throw new Error("resourceName must not be empty");
  }
  if (trimmed.includes("..")) {
    throw new Error("resourceName must not contain path traversal sequences");
  }
  return trimmed.split("/").map(encodeURIComponent).join("/");
}

/**
 * Typed client for the Azure Policy Metadata API.
 *
 * @example
 * const client = new OrchidClient();
 * const page = await client.listPolicyMetadata({ top: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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

  /**
   * `GET /providers/Microsoft.PolicyInsights/policyMetadata` — list the policy
   * metadata resources, optionally limiting the page size with `$top`.
   */
  async listPolicyMetadata(
    params: ListPolicyMetadataParams = {},
    options: RequestOptions = {}
  ): Promise<PolicyMetadataCollection> {
    return this.request<PolicyMetadataCollection>(
      "GET",
      "/providers/Microsoft.PolicyInsights/policyMetadata",
      { "api-version": params.apiVersion ?? this.apiVersion, $top: params.top },
      options
    );
  }

  /**
   * `GET /providers/Microsoft.PolicyInsights/policyMetadata/{resourceName}` —
   * fetch a single policy metadata resource by name.
   */
  async getPolicyMetadataResource(
    params: GetPolicyMetadataResourceParams,
    options: RequestOptions = {}
  ): Promise<PolicyMetadata> {
    const resourceName = encodeResourceName(params.resourceName);
    return this.request<PolicyMetadata>(
      "GET",
      `/providers/Microsoft.PolicyInsights/policyMetadata/${resourceName}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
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

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
