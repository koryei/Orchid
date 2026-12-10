/**
 * Zero-dependency TypeScript SDK for the Azure MarketplaceOrdering Agreements
 * Resource Provider
 * (`apisguru-apis-azure.com-marketplaceordering-agreements-2015-06-01-swagger`).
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
    path: "/providers/Microsoft.MarketplaceOrdering/operations",
    operationId: "Operations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.MarketplaceOrdering/agreements",
    operationId: "MarketplaceAgreements_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.MarketplaceOrdering/agreements/{publisherId}/offers/{offerId}/plans/{planId}",
    operationId: "MarketplaceAgreements_GetAgreement",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.MarketplaceOrdering/agreements/{publisherId}/offers/{offerId}/plans/{planId}/cancel",
    operationId: "MarketplaceAgreements_Cancel",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.MarketplaceOrdering/agreements/{publisherId}/offers/{offerId}/plans/{planId}/sign",
    operationId: "MarketplaceAgreements_Sign",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.MarketplaceOrdering/offerTypes/{offerType}/publishers/{publisherId}/offers/{offerId}/plans/{planId}/agreements/current",
    operationId: "MarketplaceAgreements_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.MarketplaceOrdering/offerTypes/{offerType}/publishers/{publisherId}/offers/{offerId}/plans/{planId}/agreements/current",
    operationId: "MarketplaceAgreements_Create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Offer type accepted by the offer-type path segment. */
export type OfferType = "virtualmachine";

/** Agreement terms properties. */
export interface AgreementProperties {
  /** If any version of the terms have been accepted, otherwise false. */
  readonly accepted?: boolean;
  /** Link to HTML with Microsoft and Publisher terms. */
  readonly licenseTextLink?: string;
  /** Plan identifier string of image being deployed. */
  readonly plan?: string;
  /** Link to the privacy policy of the publisher. */
  readonly privacyPolicyLink?: string;
  /** Offer identifier string of image being deployed. */
  readonly product?: string;
  /** Publisher identifier string of image being deployed. */
  readonly publisher?: string;
  /** Date and time in UTC of when the terms were accepted. */
  readonly retrieveDatetime?: string;
  /** Terms signature. */
  readonly signature?: string;
}

/** ARM resource shape shared by every MarketplaceOrdering resource. */
export interface Resource {
  /** Resource ID. */
  readonly id?: string;
  /** Resource name. */
  readonly name?: string;
  /** Resource type. */
  readonly type?: string;
}

/** Terms properties for the provided Publisher/Offer/Plan tuple. */
export interface AgreementTerms extends Resource {
  readonly properties?: AgreementProperties;
}

/** Detail of an error returned by the service. */
export interface ErrorDetail {
  /** Error code. */
  readonly code?: string;
  /** Error message indicating why the operation failed. */
  readonly message?: string;
}

/** Error response of the MarketplaceOrdering service. */
export interface ErrorResponse {
  readonly error?: ErrorDetail;
}

/** Display metadata of one MarketplaceOrdering operation. */
export interface OperationDisplay {
  /** Operation type: Get Agreement, Sign Agreement, Cancel Agreement etc. */
  readonly operation?: string;
  /** Service provider: Microsoft.MarketplaceOrdering. */
  readonly provider?: string;
  /** Resource on which the operation is performed. */
  readonly resource?: string;
}

/** One Microsoft.MarketplaceOrdering REST API operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  /** Operation name: {provider}/{resource}/{operation}. */
  readonly name?: string;
}

/** Result of a request to list MarketplaceOrdering operations. */
export interface OperationListResult {
  /** URL to get the next set of operation list results if there are any. */
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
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

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Options accepted by `MarketplaceAgreements_List`. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the publisher/offer/plan operations. */
export interface AgreementTupleParams {
  subscriptionId: string;
  publisherId: string;
  offerId: string;
  planId: string;
  apiVersion?: string;
}

/** Options accepted by the offer-type scoped operations. */
export interface OfferTypeAgreementParams extends AgreementTupleParams {
  offerType: OfferType;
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
const DEFAULT_API_VERSION = "2015-06-01";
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
 * Typed client for the Azure MarketplaceOrdering Agreements Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const terms = await client.marketplaceAgreementsList({ subscriptionId });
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

  /** `GET /providers/Microsoft.MarketplaceOrdering/operations` — list available operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.MarketplaceOrdering/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.MarketplaceOrdering/agreements` — list agreements. */
  async marketplaceAgreementsList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<readonly AgreementTerms[]> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.MarketplaceOrdering/agreements";
    return this.request<readonly AgreementTerms[]>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../agreements/{publisherId}/offers/{offerId}/plans/{planId}` — get marketplace agreement. */
  async marketplaceAgreementsGetAgreement(
    params: AgreementTupleParams,
    options: RequestOptions = {}
  ): Promise<AgreementTerms> {
    return this.request<AgreementTerms>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.MarketplaceOrdering/agreements" +
        `/${encodeSegment(params.publisherId, "publisherId")}` +
        `/offers/${encodeSegment(params.offerId, "offerId")}` +
        `/plans/${encodeSegment(params.planId, "planId")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../agreements/{publisherId}/offers/{offerId}/plans/{planId}/cancel` — cancel marketplace terms. */
  async marketplaceAgreementsCancel(
    params: AgreementTupleParams,
    options: RequestOptions = {}
  ): Promise<AgreementTerms> {
    return this.request<AgreementTerms>(
      "POST",
      this.agreementPath(params) + "/cancel",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../agreements/{publisherId}/offers/{offerId}/plans/{planId}/sign` — sign marketplace terms. */
  async marketplaceAgreementsSign(
    params: AgreementTupleParams,
    options: RequestOptions = {}
  ): Promise<AgreementTerms> {
    return this.request<AgreementTerms>(
      "POST",
      this.agreementPath(params) + "/sign",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../offerTypes/{offerType}/publishers/{publisherId}/.../agreements/current` — get marketplace terms. */
  async marketplaceAgreementsGet(
    params: OfferTypeAgreementParams,
    options: RequestOptions = {}
  ): Promise<AgreementTerms> {
    return this.request<AgreementTerms>(
      "GET",
      this.offerTypePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../offerTypes/{offerType}/publishers/{publisherId}/.../agreements/current` — save marketplace terms. */
  async marketplaceAgreementsCreate(
    params: OfferTypeAgreementParams,
    body: AgreementTerms,
    options: RequestOptions = {}
  ): Promise<AgreementTerms> {
    return this.request<AgreementTerms>(
      "PUT",
      this.offerTypePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  private agreementPath(params: AgreementTupleParams): string {
    return `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.MarketplaceOrdering/agreements" +
      `/${encodeSegment(params.publisherId, "publisherId")}` +
      `/offers/${encodeSegment(params.offerId, "offerId")}` +
      `/plans/${encodeSegment(params.planId, "planId")}`;
  }

  private offerTypePath(params: OfferTypeAgreementParams): string {
    return `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/providers/Microsoft.MarketplaceOrdering/offerTypes/${encodeSegment(params.offerType, "offerType")}` +
      `/publishers/${encodeSegment(params.publisherId, "publisherId")}` +
      `/offers/${encodeSegment(params.offerId, "offerId")}` +
      `/plans/${encodeSegment(params.planId, "planId")}/agreements/current`;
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
