/**
 * Zero-dependency TypeScript SDK for the Qualtrics API
 * (`apisguru-apis-qualtrics.com-0.2-openapi`).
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
    method: "POST",
    path: "/directories/{DirectoryId}/mailinglists/{MailingListId}/contacts",
    operationId: "CreateContactInMailinglist",
  },
  { method: "GET", path: "/distributions", operationId: "GetDistributions" },
  { method: "POST", path: "/distributions", operationId: "GenerateDistributionLinks" },
  {
    method: "GET",
    path: "/distributions/{DistributionId}/links",
    operationId: "Retrievedistributionlinks",
  },
  { method: "DELETE", path: "/eventsubscriptions/", operationId: "WebhookDelete" },
  { method: "POST", path: "/eventsubscriptions/", operationId: "WhenAResponseIsReceived" },
  {
    method: "GET",
    path: "/eventsubscriptions/{SubscriptionId}",
    operationId: "GetEventSubscriptions",
  },
  { method: "GET", path: "/survey-definitions/{SurveyId}", operationId: "GetSurvey" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Meta block returned by Qualtrics response envelopes. */
export interface ResponseMeta {
  readonly httpStatus?: string;
  readonly requestId?: string;
}

/** Contact payload accepted when creating a mailing-list contact. */
export interface CreateContactInMailingList {
  readonly email?: string;
  readonly firstName?: string;
  readonly lastName?: string;
  readonly unsubscribed?: boolean;
}

/** Payload accepted when generating distribution links. */
export interface CreateDistributionLinks {
  readonly action?: string;
  readonly description?: string;
  readonly expirationDate?: string;
  readonly linkType?: string;
  readonly mailingListId?: string;
  readonly surveyId?: string;
}

/** Payload accepted when subscribing to a response event. */
export interface SubscribeToEventBody {
  readonly encrypt?: boolean;
  readonly publicationUrl?: string;
  readonly topics?: string;
}

/** Statistics for a single distribution. */
export interface DistributionStats {
  readonly blocked?: number;
  readonly bounced?: number;
  readonly complaints?: number;
  readonly failed?: number;
  readonly finished?: number;
  readonly opened?: number;
  readonly sent?: number;
  readonly skipped?: number;
  readonly started?: number;
}

/** One distribution element. */
export interface Distribution {
  readonly id?: string;
  readonly parentDistributionId?: unknown;
  readonly ownerId?: string;
  readonly organizationId?: string;
  readonly requestStatus?: string;
  readonly requestType?: string;
  readonly sendDate?: string;
  readonly createdDate?: string;
  readonly modifiedDate?: string;
  readonly stats?: DistributionStats;
}

/** Response envelope for `GET /distributions`. */
export interface DistributionsResponse {
  readonly meta?: ResponseMeta;
  readonly result?: {
    readonly elements?: readonly Distribution[];
    readonly nextPage?: unknown;
  };
}

/** One individual distribution link. */
export interface DistributionLink {
  readonly contactId?: string;
  readonly email?: string;
  readonly exceededContactFrequency?: boolean;
  readonly firstName?: string;
  readonly lastName?: string;
  readonly link?: string;
  readonly linkExpiration?: string;
  readonly status?: string;
  readonly unsubscribed?: boolean;
}

/** Response envelope for `GET /distributions/{DistributionId}/links`. */
export interface RetrieveDistributionLinksResponse {
  readonly meta?: ResponseMeta;
  readonly result?: {
    readonly elements?: readonly DistributionLink[];
    readonly nextPage?: unknown;
  };
}

/** Response envelope for the event subscription operations. */
export interface EventSubscriptionsResponse {
  readonly meta?: ResponseMeta;
  readonly result?: {
    readonly meta?: { readonly httpStatus?: string };
    readonly result?: { readonly id?: string };
  };
}

/** Survey definition envelope; Qualtrics returns arbitrary survey JSON. */
export type SurveyResponse = Record<string, unknown>;

/** Shared parameters accepted by every operation. */
export interface CommonParams {
  /** Optional abort signal forwarded to the request. */
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API token sent as `X-API-TOKEN`. */
  apiToken?: string;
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

const DEFAULT_BASE_URL = "https://fra1.qualtrics.com/API/v3";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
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
 * Typed client for the Qualtrics API.
 *
 * @example
 * const client = new OrchidClient({ apiToken: process.env.X_API_TOKEN });
 * const distributions = await client.getDistributions({ surveyId: "SV_123" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.apiToken !== undefined) {
      headers["X-API-TOKEN"] = options.apiToken;
    }
    this.headers = headers;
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

  /** `POST /directories/{DirectoryId}/mailinglists/{MailingListId}/contacts` */
  async createContactInMailinglist(
    directoryId: string,
    mailingListId: string,
    body: CreateContactInMailingList,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const path = `/directories/${encodeSegment(directoryId)}/mailinglists/${encodeSegment(
      mailingListId
    )}/contacts`;
    return this.request("POST", path, {}, body, options);
  }

  /** `GET /distributions` */
  async getDistributions(
    params: { surveyId: string },
    options: RequestOptions = {}
  ): Promise<DistributionsResponse> {
    return this.request<DistributionsResponse>(
      "GET",
      "/distributions",
      { surveyId: params.surveyId },
      undefined,
      options
    );
  }

  /** `POST /distributions` */
  async generateDistributionLinks(
    body: CreateDistributionLinks,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("POST", "/distributions", {}, body, options);
  }

  /** `GET /distributions/{DistributionId}/links` */
  async retrieveDistributionLinks(
    distributionId: string,
    params: { surveyId: string },
    options: RequestOptions = {}
  ): Promise<RetrieveDistributionLinksResponse> {
    return this.request<RetrieveDistributionLinksResponse>(
      "GET",
      `/distributions/${encodeSegment(distributionId)}/links`,
      { surveyId: params.surveyId },
      undefined,
      options
    );
  }

  /** `DELETE /eventsubscriptions/` */
  async webhookDelete(
    body: SubscribeToEventBody,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsResponse> {
    return this.request<EventSubscriptionsResponse>(
      "DELETE",
      "/eventsubscriptions/",
      {},
      body,
      options
    );
  }

  /** `POST /eventsubscriptions/` */
  async whenAResponseIsReceived(
    body: SubscribeToEventBody,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsResponse> {
    return this.request<EventSubscriptionsResponse>(
      "POST",
      "/eventsubscriptions/",
      {},
      body,
      options
    );
  }

  /** `GET /eventsubscriptions/{SubscriptionId}` */
  async getEventSubscriptions(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<EventSubscriptionsResponse> {
    return this.request<EventSubscriptionsResponse>(
      "GET",
      `/eventsubscriptions/${encodeSegment(subscriptionId)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /survey-definitions/{SurveyId}` */
  async getSurvey(surveyId: string, options: RequestOptions = {}): Promise<SurveyResponse> {
    return this.request<SurveyResponse>(
      "GET",
      `/survey-definitions/${encodeSegment(surveyId)}`,
      {},
      undefined,
      options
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
