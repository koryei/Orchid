/**
 * Zero-dependency TypeScript SDK for the Azure API Management Policy
 * Descriptions resource provider
 * (`apisguru-apis-azure.com-apimanagement-apimpolicydescriptions-2019-12-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const DESCRIPTIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyDescriptions";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: DESCRIPTIONS_PATH, operationId: "PolicyDescription_ListByService" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Policy scope selector accepted by the list operation. */
export type PolicyScopeContract = "Tenant" | "Product" | "Api" | "Operation" | "All";

/** Resource definition shared by API Management entities. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Policy description properties. */
export interface PolicyDescriptionProperties {
  /** Policy description. */
  readonly description?: string;
  /** Binary OR value of the snippet scope. */
  readonly scope?: number;
}

/** Policy description details. */
export interface PolicyDescriptionContract extends Resource {
  readonly properties?: PolicyDescriptionProperties;
}

/** Descriptions of APIM policies. */
export interface PolicyDescriptionCollection {
  /** Total record count number. */
  readonly count?: number;
  readonly value?: readonly PolicyDescriptionContract[];
}

/** Error field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorResponseBody {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error response describing why an operation failed. */
export interface ErrorResponse {
  readonly error?: ErrorResponseBody;
}

/** Path parameters shared by the policy description operations. */
export interface ServiceScopeParams {
  /** Subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
}

/** Parameters accepted by {@link OrchidClient.policyDescriptionListByService}. */
export interface ListPolicyDescriptionsParams extends ServiceScopeParams {
  /** Policy scope filter. */
  scope?: PolicyScopeContract;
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
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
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
const DEFAULT_API_VERSION = "2019-12-01-preview";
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

interface SendOptions {
  readonly pathParams: Record<string, PathValue>;
  readonly query: Record<string, QueryValue>;
  readonly headers: Record<string, string | undefined>;
  readonly options: RequestOptions;
}

/**
 * Typed client for the Azure API Management Policy Descriptions provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const descriptions = await client.policyDescriptionListByService({
 *   subscriptionId,
 *   resourceGroupName,
 *   serviceName,
 *   scope: "Api",
 * });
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

  /** `GET .../policyDescriptions` — lists all policy descriptions. */
  async policyDescriptionListByService(
    params: ListPolicyDescriptionsParams,
    options: RequestOptions = {}
  ): Promise<PolicyDescriptionCollection> {
    const response = await this.send(
      "GET",
      DESCRIPTIONS_PATH,
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          serviceName: params.serviceName,
        },
        query: { scope: params.scope },
        headers: {},
        options,
      }
    );
    const text = await response.text();
    return parseBody(text, true, response.status) as PolicyDescriptionCollection;
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async buildHeaders(extra: Record<string, string | undefined>): Promise<Headers> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    for (const [key, value] of Object.entries(extra)) {
      if (value !== undefined && value !== "") {
        headers.set(key, sanitizeHeaderValue(value));
      }
    }
    const token = await this.resolveToken();
    if (token) {
      headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
    }
    return headers;
  }

  private async send(
    method: string,
    pathTemplate: string,
    init: SendOptions
  ): Promise<Response> {
    const url = this.buildUrl(pathTemplate, init.pathParams, {
      ...init.query,
      "api-version": init.options.apiVersion ?? this.apiVersion,
    });
    const headers = await this.buildHeaders(init.headers);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      const callerSignal = init.options.signal;
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        if (response.ok) {
          return response;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const text = await response.text();
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parseBody(text, false, response.status)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }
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
