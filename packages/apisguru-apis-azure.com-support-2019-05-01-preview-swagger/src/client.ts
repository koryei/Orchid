/**
 * Zero-dependency TypeScript SDK for the Microsoft Azure Support API
 * (`apisguru-apis-azure.com-support-2019-05-01-preview-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Support/operations", operationId: "Operations_List" },
  { method: "GET", path: "/providers/Microsoft.Support/services", operationId: "Services_List" },
  { method: "GET", path: "/providers/Microsoft.Support/services/{serviceName}", operationId: "Services_Get" },
  {
    method: "GET",
    path: "/providers/Microsoft.Support/services/{serviceName}/problemClassifications",
    operationId: "ProblemClassifications_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Support/services/{serviceName}/problemClassifications/{problemClassificationName}",
    operationId: "ProblemClassifications_Get",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Support/checkNameAvailability",
    operationId: "SupportTickets_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets",
    operationId: "SupportTickets_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}",
    operationId: "SupportTickets_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}",
    operationId: "SupportTickets_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}",
    operationId: "SupportTickets_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}/checkNameAvailability",
    operationId: "Communications_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}/communications",
    operationId: "Communications_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}/communications/{communicationName}",
    operationId: "Communications_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}/communications/{communicationName}",
    operationId: "Communications_Create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters interpolated into an OpenAPI path template. */
export type PathParams = Readonly<Record<string, string>>;

/** Display block of an Azure operation descriptor. */
export interface OperationDisplay {
  readonly provider?: string;
  readonly resource?: string;
  readonly operation?: string;
  readonly description?: string;
}

/** A single operation advertised by the Microsoft Support resource provider. */
export interface Operation {
  readonly name?: string;
  readonly display?: OperationDisplay;
}

/** Response of `Operations_List`. */
export interface OperationsListResult {
  readonly value?: readonly Operation[];
}

/** Details about an Azure service available for support ticket creation. */
export interface ServiceProperties {
  readonly displayName?: string;
}

/** An Azure service available for support ticket creation. */
export interface Service {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: ServiceProperties;
}

/** Response of `Services_List`. */
export interface ServicesListResult {
  readonly value?: readonly Service[];
}

/** Details about a problem classification of an Azure service. */
export interface ProblemClassificationProperties {
  readonly displayName?: string;
}

/** A problem classification (issue category) of an Azure service. */
export interface ProblemClassification {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: ProblemClassificationProperties;
}

/** Response of `ProblemClassifications_List`. */
export interface ProblemClassificationsListResult {
  readonly value?: readonly ProblemClassification[];
}

/** Resource type accepted by the name-availability APIs. */
export type CheckNameAvailabilityResourceType = "Microsoft.Support/supportTickets" | "Microsoft.Support/communications";

/** Input of the name-availability APIs. */
export interface CheckNameAvailabilityInput {
  readonly name: string;
  readonly type: CheckNameAvailabilityResourceType;
}

/** Output of the name-availability APIs. */
export interface CheckNameAvailabilityOutput {
  readonly nameAvailable?: boolean;
  readonly reason?: string;
  readonly message?: string;
}

/** Contact information associated with a support ticket. */
export interface ContactProfile {
  readonly firstName?: string;
  readonly lastName?: string;
  readonly preferredContactMethod?: "email" | "phone";
  readonly primaryEmailAddress?: string;
  readonly preferredTimeZone?: string;
  readonly country?: string;
  readonly preferredSupportLanguage?: string;
  readonly phoneNumber?: string;
  readonly additionalEmailAddresses?: readonly string[];
}

/** Contact information supplied when updating a support ticket. */
export interface UpdateContactProfile {
  readonly firstName?: string;
  readonly lastName?: string;
  readonly preferredContactMethod?: "email" | "phone";
  readonly primaryEmailAddress?: string;
  readonly preferredTimeZone?: string;
  readonly country?: string;
  readonly preferredSupportLanguage?: string;
  readonly phoneNumber?: string;
  readonly additionalEmailAddresses?: readonly string[];
}

/** One quota change request of a quota support ticket. */
export interface QuotaChangeRequest {
  readonly region?: string;
  readonly payload?: string;
}

/** Quota specific details of a support ticket. */
export interface QuotaTicketDetails {
  readonly quotaChangeRequestSubType?: string;
  readonly quotaChangeRequestVersion?: string;
  readonly quotaChangeRequests?: readonly QuotaChangeRequest[];
}

/** Technical details of a support ticket. */
export interface TechnicalTicketDetails {
  readonly resourceId?: string;
}

/** Service level agreement of a support ticket. */
export interface ServiceLevelAgreement {
  readonly startTime?: string;
  readonly expirationTime?: string;
  readonly slaMinutes?: number;
}

/** Assigned support engineer of a support ticket. */
export interface SupportEngineer {
  readonly emailAddress?: string;
}

/** Properties of a support ticket. */
export interface SupportTicketProperties {
  readonly title?: string;
  readonly description?: string;
  readonly problemClassificationId?: string;
  readonly problemClassificationDisplayName?: string;
  readonly severity?: "minimal" | "moderate" | "critical";
  readonly status?: string;
  readonly serviceId?: string;
  readonly serviceDisplayName?: string;
  readonly contactDetails?: ContactProfile;
  readonly createdDate?: string;
  readonly modifiedDate?: string;
  readonly problemStartTime?: string;
  readonly supportTicketId?: string;
  readonly supportPlanType?: string;
  readonly productionOutage?: boolean;
  readonly require24X7Response?: boolean;
  readonly quotaTicketDetails?: QuotaTicketDetails;
  readonly technicalTicketDetails?: TechnicalTicketDetails;
  readonly serviceLevelAgreement?: ServiceLevelAgreement;
  readonly supportEngineer?: SupportEngineer;
}

/** A support ticket resource. */
export interface SupportTicket {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: SupportTicketProperties;
}

/** Response of `SupportTickets_List`. */
export interface SupportTicketsListResult {
  readonly value?: readonly SupportTicket[];
  readonly nextLink?: string;
}

/** Payload of `SupportTickets_Update`. */
export interface UpdateSupportTicket {
  readonly severity?: "minimal" | "moderate" | "critical";
  readonly contactDetails?: UpdateContactProfile;
}

/** Properties of a communication resource. */
export interface CommunicationProperties {
  readonly subject?: string;
  readonly body?: string;
  readonly sender?: string;
  readonly communicationDirection?: "inbound" | "outbound";
  readonly communicationType?: "web" | "phone";
  readonly createdDate?: string;
}

/** A communication (message) of a support ticket. */
export interface Communication {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: CommunicationProperties;
}

/** Response of `Communications_List`. */
export interface CommunicationsListResult {
  readonly value?: readonly Communication[];
  readonly nextLink?: string;
}

/** One detail entry of an API error. */
export interface ServiceErrorDetail {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** The API error details. */
export interface ServiceError {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly ServiceErrorDetail[];
}

/** The API error envelope. */
export interface ExceptionResponse {
  readonly error?: ServiceError;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure API version, defaults to `2019-05-01-preview`. */
  apiVersion?: string;
  /** Default subscription id used when a method does not receive one. */
  subscriptionId?: string;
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

/** Paging parameters shared by the list operations. */
export interface ListParams {
  readonly $top?: number;
  readonly $filter?: string;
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
const DEFAULT_API_VERSION = "2019-05-01-preview";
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

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string): string => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function requireValue(value: string | undefined, name: string): string {
  if (value === undefined || value === "") {
    throw new Error(`Missing required parameter: ${name}`);
  }
  return value;
}

/**
 * Typed client for the Microsoft Azure Support API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "0000" });
 * const services = await client.listServices();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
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

  /** `GET /providers/Microsoft.Support/operations` — all available operations. */
  listOperations(options: RequestOptions = {}): Promise<OperationsListResult> {
    return this.request<OperationsListResult>("GET", "/providers/Microsoft.Support/operations", {}, undefined, options);
  }

  /** `GET /providers/Microsoft.Support/services` — services usable for support tickets. */
  listServices(options: RequestOptions = {}): Promise<ServicesListResult> {
    return this.request<ServicesListResult>("GET", "/providers/Microsoft.Support/services", {}, undefined, options);
  }

  /** `GET /providers/Microsoft.Support/services/{serviceName}` — one Azure service. */
  getService(serviceName: string, options: RequestOptions = {}): Promise<Service> {
    const path = fillPath("/providers/Microsoft.Support/services/{serviceName}", { serviceName });
    return this.request<Service>("GET", path, {}, undefined, options);
  }

  /** `GET /providers/Microsoft.Support/services/{serviceName}/problemClassifications`. */
  listProblemClassifications(
    serviceName: string,
    options: RequestOptions = {}
  ): Promise<ProblemClassificationsListResult> {
    const path = fillPath("/providers/Microsoft.Support/services/{serviceName}/problemClassifications", { serviceName });
    return this.request<ProblemClassificationsListResult>("GET", path, {}, undefined, options);
  }

  /** `GET /providers/Microsoft.Support/services/{serviceName}/problemClassifications/{problemClassificationName}`. */
  getProblemClassification(
    serviceName: string,
    problemClassificationName: string,
    options: RequestOptions = {}
  ): Promise<ProblemClassification> {
    const path = fillPath(
      "/providers/Microsoft.Support/services/{serviceName}/problemClassifications/{problemClassificationName}",
      { serviceName, problemClassificationName }
    );
    return this.request<ProblemClassification>("GET", path, {}, undefined, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Support/checkNameAvailability`. */
  async checkSupportTicketNameAvailability(
    input: CheckNameAvailabilityInput,
    subscriptionId: string | undefined = this.subscriptionId,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityOutput> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Support/checkNameAvailability", {
      subscriptionId: requireValue(subscriptionId, "subscriptionId"),
    });
    return this.request<CheckNameAvailabilityOutput>("POST", path, {}, input, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets`. */
  async listSupportTickets(
    params: ListParams = {},
    subscriptionId: string | undefined = this.subscriptionId,
    options: RequestOptions = {}
  ): Promise<SupportTicketsListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets", {
      subscriptionId: requireValue(subscriptionId, "subscriptionId"),
    });
    return this.request<SupportTicketsListResult>(
      "GET",
      path,
      { $top: params.$top, $filter: params.$filter },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}`. */
  async getSupportTicket(
    supportTicketName: string,
    subscriptionId: string | undefined = this.subscriptionId,
    options: RequestOptions = {}
  ): Promise<SupportTicket> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}", {
      subscriptionId: requireValue(subscriptionId, "subscriptionId"),
      supportTicketName,
    });
    return this.request<SupportTicket>("GET", path, {}, undefined, options);
  }

  /** `PATCH /subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}`. */
  async updateSupportTicket(
    supportTicketName: string,
    body: UpdateSupportTicket,
    subscriptionId: string | undefined = this.subscriptionId,
    options: RequestOptions = {}
  ): Promise<SupportTicket> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}", {
      subscriptionId: requireValue(subscriptionId, "subscriptionId"),
      supportTicketName,
    });
    return this.request<SupportTicket>("PATCH", path, {}, body, options);
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}`. */
  async createSupportTicket(
    supportTicketName: string,
    body: SupportTicket,
    subscriptionId: string | undefined = this.subscriptionId,
    options: RequestOptions = {}
  ): Promise<SupportTicket | undefined> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}", {
      subscriptionId: requireValue(subscriptionId, "subscriptionId"),
      supportTicketName,
    });
    return this.request<SupportTicket | undefined>("PUT", path, {}, body, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}/checkNameAvailability`. */
  async checkCommunicationNameAvailability(
    supportTicketName: string,
    input: CheckNameAvailabilityInput,
    subscriptionId: string | undefined = this.subscriptionId,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityOutput> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}/checkNameAvailability",
      { subscriptionId: requireValue(subscriptionId, "subscriptionId"), supportTicketName }
    );
    return this.request<CheckNameAvailabilityOutput>("POST", path, {}, input, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}/communications`. */
  async listCommunications(
    supportTicketName: string,
    params: ListParams = {},
    subscriptionId: string | undefined = this.subscriptionId,
    options: RequestOptions = {}
  ): Promise<CommunicationsListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}/communications",
      { subscriptionId: requireValue(subscriptionId, "subscriptionId"), supportTicketName }
    );
    return this.request<CommunicationsListResult>(
      "GET",
      path,
      { $top: params.$top, $filter: params.$filter },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}/communications/{communicationName}`. */
  async getCommunication(
    supportTicketName: string,
    communicationName: string,
    subscriptionId: string | undefined = this.subscriptionId,
    options: RequestOptions = {}
  ): Promise<Communication> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}/communications/{communicationName}",
      { subscriptionId: requireValue(subscriptionId, "subscriptionId"), supportTicketName, communicationName }
    );
    return this.request<Communication>("GET", path, {}, undefined, options);
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}/communications/{communicationName}`. */
  async createCommunication(
    supportTicketName: string,
    communicationName: string,
    body: Communication,
    subscriptionId: string | undefined = this.subscriptionId,
    options: RequestOptions = {}
  ): Promise<Communication | undefined> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}/communications/{communicationName}",
      { subscriptionId: requireValue(subscriptionId, "subscriptionId"), supportTicketName, communicationName }
    );
    return this.request<Communication | undefined>("PUT", path, {}, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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
