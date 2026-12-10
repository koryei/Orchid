/**
 * Zero-dependency TypeScript SDK for the Azure TopLevelDomains API Client
 * (`apisguru-apis-azure.com-web-topleveldomains-2018-02-01-swagger`).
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
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/topLevelDomains",
    operationId: "TopLevelDomains_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/topLevelDomains/{name}",
    operationId: "TopLevelDomains_Get",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/topLevelDomains/{name}/listAgreements",
    operationId: "TopLevelDomains_ListAgreements",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** TopLevelDomain resource specific properties. */
export interface TopLevelDomainProperties {
  /** If `true`, then the top level domain supports domain privacy. */
  readonly privacy?: boolean;
}

/** A top level domain object. */
export interface TopLevelDomain {
  /** Resource Id. */
  readonly id?: string;
  /** Kind of resource. */
  readonly kind?: string;
  /** Resource Name. */
  readonly name?: string;
  /** Resource type. */
  readonly type?: string;
  /** TopLevelDomain resource specific properties. */
  readonly properties?: TopLevelDomainProperties;
}

/** Collection of top-level domains. */
export interface TopLevelDomainCollection {
  /** Link to next page of resources. */
  readonly nextLink?: string;
  /** Collection of resources. */
  readonly value: readonly TopLevelDomain[];
}

/** Options for retrieving the list of top level domain legal agreements. */
export interface TopLevelDomainAgreementOption {
  /** If `true`, then the list of agreements will include agreements for domain transfer as well. */
  readonly forTransfer?: boolean;
  /** If `true`, then the list of agreements will include agreements for domain privacy as well. */
  readonly includePrivacy?: boolean;
}

/** Legal agreement for a top level domain. */
export interface TldLegalAgreement {
  /** Unique identifier for the agreement. */
  readonly agreementKey: string;
  /** Agreement details. */
  readonly content: string;
  /** Agreement title. */
  readonly title: string;
  /** URL where a copy of the agreement details is hosted. */
  readonly url?: string;
}

/** Collection of top-level domain legal agreements. */
export interface TldLegalAgreementCollection {
  /** Link to next page of resources. */
  readonly nextLink?: string;
  /** Collection of resources. */
  readonly value: readonly TldLegalAgreement[];
}

/** Detailed error payload returned by the App Service error response. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error model of the App Service error response. */
export interface ErrorModel {
  readonly code?: string;
  readonly details?: readonly ErrorDetails[];
  readonly innererror?: string;
  readonly message?: string;
  readonly target?: string;
}

/** App Service error response body. */
export interface AppServiceErrorResponse {
  readonly error?: ErrorModel;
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

/** Options accepted by `TopLevelDomains_List`. */
export interface TopLevelDomainsListParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `TopLevelDomains_Get`. */
export interface TopLevelDomainsGetParams {
  subscriptionId: string;
  name: string;
  apiVersion?: string;
}

/** Options accepted by `TopLevelDomains_ListAgreements`. */
export interface TopLevelDomainsListAgreementsParams {
  subscriptionId: string;
  name: string;
  agreementOption: TopLevelDomainAgreementOption;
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
const DEFAULT_API_VERSION = "2018-02-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PROVIDER_PATH = "/providers/Microsoft.DomainRegistration/topLevelDomains";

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
 * Typed client for the Azure TopLevelDomains API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const domains = await client.topLevelDomainsList({ subscriptionId: sub });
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

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/topLevelDomains`
   * — get all top-level domains supported for registration.
   */
  async topLevelDomainsList(
    params: TopLevelDomainsListParams,
    options: RequestOptions = {}
  ): Promise<TopLevelDomainCollection> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}${PROVIDER_PATH}`;
    return this.request<TopLevelDomainCollection>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../topLevelDomains/{name}` — get details of a top-level domain. */
  async topLevelDomainsGet(
    params: TopLevelDomainsGetParams,
    options: RequestOptions = {}
  ): Promise<TopLevelDomain> {
    return this.request<TopLevelDomain>(
      "GET",
      this.domainPath(params.subscriptionId, params.name),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `POST .../topLevelDomains/{name}/listAgreements` — gets all legal
   * agreements a user needs to accept before purchasing a domain.
   */
  async topLevelDomainsListAgreements(
    params: TopLevelDomainsListAgreementsParams,
    options: RequestOptions = {}
  ): Promise<TldLegalAgreementCollection> {
    return this.request<TldLegalAgreementCollection>(
      "POST",
      `${this.domainPath(params.subscriptionId, params.name)}/listAgreements`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.agreementOption,
      options
    );
  }

  private domainPath(subscriptionId: string, name: string): string {
    return (
      `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}` +
      `${PROVIDER_PATH}/${encodeSegment(name, "name")}`
    );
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
