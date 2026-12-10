/**
 * Zero-dependency TypeScript SDK for the Azure Addons Resource Provider
 * (`apisguru-apis-azure.com-addons-addons-swagger-2018-03-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Addons/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Addons/supportProviders/canonical/listSupportPlanInfo",
    operationId: "SupportPlanTypes_ListInfo",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Addons/supportProviders/{providerName}/supportPlanTypes/{planTypeName}",
    operationId: "SupportPlanTypes_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Addons/supportProviders/{providerName}/supportPlanTypes/{planTypeName}",
    operationId: "SupportPlanTypes_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Addons/supportProviders/{providerName}/supportPlanTypes/{planTypeName}",
    operationId: "SupportPlanTypes_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated subscription routes. */
export type PathValue = string | number | boolean;

/** Canonical support plan type accepted by the plan routes. */
export type PlanTypeName = "Essential" | "Standard" | "Advanced";

/** The one time charge status for a subscription. */
export type OneTimeCharge = "no" | "onEnabled" | "onReenabled";

/** Support plan type. */
export type SupportPlanType = "essential" | "standard" | "advanced";

/** Provisioning state of a Canonical support plan resource. */
export type ProvisioningState =
  | "Succeeded"
  | "Failed"
  | "Cancelled"
  | "Purchasing"
  | "Downgrading"
  | "Cancelling"
  | "Upgrading";

/** Display object with properties of the operation. */
export interface OperationsDisplayDefinition {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Definition object with the name and properties of an operation. */
export interface OperationsDefinition {
  readonly display?: OperationsDisplayDefinition;
  readonly name?: string;
}

/** List of supported operations. */
export type OperationList = readonly OperationsDefinition[];

/** Definition object with the properties of a canonical plan. */
export interface CanonicalSupportPlanInfoDefinition {
  readonly enabled?: boolean;
  readonly oneTimeCharge?: OneTimeCharge;
  readonly supportPlanType?: SupportPlanType;
}

/** The status of all Canonical support plans for a subscription. */
export type CanonicalSupportPlanInfo = readonly CanonicalSupportPlanInfoDefinition[];

/** The properties of the Canonical support plan. */
export interface CanonicalSupportPlanProperties {
  readonly provisioningState?: ProvisioningState;
}

/** The status of the Canonical support plan. */
export interface CanonicalSupportPlanResponseEnvelope {
  readonly id?: string;
  readonly name?: string;
  readonly properties: CanonicalSupportPlanProperties;
  readonly type?: string;
}

/** Error description and code explaining why an operation failed. */
export interface ErrorDefinition {
  readonly code: number;
  readonly message: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  apiVersion?: string;
}

/** Parameters for the subscription-scoped plan routes. */
export interface PlanParams {
  subscriptionId: string;
  providerName: string;
  planTypeName: PlanTypeName;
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
const DEFAULT_API_VERSION = "2018-03-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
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
 * Typed client for the Azure Addons Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const operations = await client.operationsList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Addons/operations` — list available Addons RP operations. */
  async operationsList(options: RequestOptions = {}): Promise<OperationList> {
    return this.request<OperationList>("GET", "/providers/Microsoft.Addons/operations", {}, {}, options);
  }

  /** `POST .../canonical/listSupportPlanInfo` — canonical support plan info for the subscription. */
  async supportPlanTypesListInfo(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<CanonicalSupportPlanInfo> {
    return this.request<CanonicalSupportPlanInfo>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Addons/supportProviders/canonical/listSupportPlanInfo",
      { subscriptionId },
      {},
      options
    );
  }

  /** `DELETE .../supportProviders/{providerName}/supportPlanTypes/{planTypeName}`. */
  async supportPlanTypesDelete(
    params: PlanParams,
    options: RequestOptions = {}
  ): Promise<CanonicalSupportPlanResponseEnvelope | undefined> {
    return this.request<CanonicalSupportPlanResponseEnvelope | undefined>(
      "DELETE",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Addons/supportProviders/{providerName}/supportPlanTypes/{planTypeName}",
      { subscriptionId: params.subscriptionId, providerName: params.providerName, planTypeName: params.planTypeName },
      {},
      options
    );
  }

  /** `GET .../supportProviders/{providerName}/supportPlanTypes/{planTypeName}`. */
  async supportPlanTypesGet(
    params: PlanParams,
    options: RequestOptions = {}
  ): Promise<CanonicalSupportPlanResponseEnvelope> {
    return this.request<CanonicalSupportPlanResponseEnvelope>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Addons/supportProviders/{providerName}/supportPlanTypes/{planTypeName}",
      { subscriptionId: params.subscriptionId, providerName: params.providerName, planTypeName: params.planTypeName },
      {},
      options
    );
  }

  /** `PUT .../supportProviders/{providerName}/supportPlanTypes/{planTypeName}`. */
  async supportPlanTypesCreateOrUpdate(
    params: PlanParams,
    options: RequestOptions = {}
  ): Promise<CanonicalSupportPlanResponseEnvelope> {
    return this.request<CanonicalSupportPlanResponseEnvelope>(
      "PUT",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Addons/supportProviders/{providerName}/supportPlanTypes/{planTypeName}",
      { subscriptionId: params.subscriptionId, providerName: params.providerName, planTypeName: params.planTypeName },
      {},
      options
    );
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
