/**
 * Zero-dependency TypeScript SDK for the Azure Reservation / Quota REST API
 * (2019-07-19-preview). Uses only Web Standards: fetch, URL, Headers,
 * AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type AqiState = "enabled" | "disabled";

export type ContactMethod = "Email" | "Phone";

export type SeverityTypes = "Critical" | "Moderate" | "Minimal";

export type ResourceTypesName = "standard" | "dedicated" | "shared" | "serviceSpecific";

export type QuotaRequestState = "Accepted" | "Invalid" | "Succeeded" | "Failed" | "InProgress";

export interface EmailAction {
  emailAddress?: string;
}

export interface EmailActions {
  value?: EmailAction[];
}

export interface PhoneAction {
  phoneNumber?: string;
  preferredChannel?: ContactMethod;
}

export interface Actions {
  emailActions?: EmailActions;
  phoneActions?: {
    value?: PhoneAction[];
  };
}

export interface SupportRequestAction {
  alternateEmailAddresses?: string[];
  autoQuotaIncreaseState?: AqiState;
  country?: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  preferredContactMethod?: ContactMethod;
  primaryEmailAddress?: string;
  severity?: SeverityTypes;
  supportLanguage?: string;
}

export interface AqiSettings {
  autoQuotaIncreaseState?: AqiState;
}

export interface AutoQuotaIncreaseSettings {
  onFailure?: Actions;
  onSuccess?: Actions;
  settings?: AqiSettings;
  supportTicketAction?: SupportRequestAction;
}

export interface AutoQuotaIncreaseDetail {
  id?: string;
  name?: string;
  properties?: AutoQuotaIncreaseSettings;
  type?: string;
}

export interface QuotaName {
  localizedValue?: string;
  value?: string;
}

export interface CurrentQuotaLimitBase {
  currentValue?: number;
  limit?: number;
  name?: QuotaName;
  properties?: Record<string, unknown>;
  quotaPeriod?: string;
  resourceType?: ResourceTypesName;
  unit?: string;
}

export interface QuotaLimits {
  nextLink?: string;
  value?: CurrentQuotaLimitBase[];
}

export interface QuotaRequestStatusDetails {
  message?: string;
  provisioningState?: QuotaRequestState;
}

export interface CurrentQuotaLimit {
  properties?: QuotaRequestStatusDetails;
  quotaInformation?: CurrentQuotaLimitBase;
}

export interface QuotaLimitsResponse {
  nextLink?: string;
  value?: CurrentQuotaLimit[];
}

export interface SubRequest {
  limit?: number;
  message?: string;
  name?: QuotaName;
  provisioningState?: QuotaRequestState;
  resourceType?: string;
  subRequestId?: string;
  unit?: string;
}

export interface QuotaRequestProperties {
  message?: string;
  provisioningState?: QuotaRequestState;
  requestSubmitTime?: string;
  value?: SubRequest[];
}

export interface QuotaRequestDetails {
  id?: string;
  name?: string;
  properties?: QuotaRequestProperties;
  type?: string;
}

export interface QuotaRequestDetailsList {
  nextLink?: string;
  value?: QuotaRequestDetails[];
}

export interface QuotaRequestOneResourceProperties {
  message?: string;
  properties?: CurrentQuotaLimitBase;
  provisioningState?: QuotaRequestState;
  requestSubmitTime?: string;
}

export interface QuotaRequestOneResourceSubmitResponse {
  id?: string;
  name?: string;
  properties?: QuotaRequestOneResourceProperties;
  type?: string;
}

export interface QuotaRequestSubmitResponse201 {
  id?: string;
  name?: string;
  properties?: QuotaRequestStatusDetails;
  type?: string;
}

export type SubmissionResult =
  | QuotaRequestOneResourceSubmitResponse
  | QuotaRequestSubmitResponse201
  | undefined;

export interface ServiceErrorDetail {
  code?: string;
  message?: string;
}

export interface ServiceError {
  code?: string;
  details?: ServiceErrorDetail[];
  message?: string;
}

export interface ExceptionResponse {
  error?: ServiceError;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface LocationScope extends SubscriptionScope {
  providerId: string;
  location: string;
}

export interface ServiceLimitScope extends LocationScope {
  resourceName: string;
}

export interface SetAutoQuotaIncreaseParams extends SubscriptionScope {
  body: AutoQuotaIncreaseDetail;
}

export interface SubmitServiceLimitParams extends ServiceLimitScope {
  body: CurrentQuotaLimitBase;
  ifMatch: string;
}

export interface ListQuotaRequestsParams extends LocationScope {
  filter?: string;
  top?: number;
  skipToken?: string;
}

export interface GetQuotaRequestParams extends LocationScope {
  id: string;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/autoQuotaIncrease",
    operationId: "AutoQuotaIncrease_GetProperties",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/autoQuotaIncrease",
    operationId: "AutoQuotaIncrease_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimits",
    operationId: "Quotas_listStatus",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimits/{resourceName}",
    operationId: "Quota_listStatus",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimits/{resourceName}",
    operationId: "QuotaRequest_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimits/{resourceName}",
    operationId: "QuotaRequest_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimitsRequests",
    operationId: "QuotaRequests_ListStatus",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimitsRequests/{id}",
    operationId: "QuotaRequests_GetStatus",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-07-19-preview";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class QuotaClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries({ ...this.headers, ...extraHeaders })) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Gets the Auto Quota Increase enrollment details for a subscription. */
  async getAutoQuotaIncrease(params: SubscriptionScope): Promise<AutoQuotaIncreaseDetail | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<AutoQuotaIncreaseDetail | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/autoQuotaIncrease", {
        subscriptionId,
      }),
      {}
    );
  }

  /** Sets the Auto Quota Increase enrollment properties for a subscription. */
  async setAutoQuotaIncrease(
    params: SetAutoQuotaIncreaseParams
  ): Promise<AutoQuotaIncreaseDetail | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<AutoQuotaIncreaseDetail | undefined>(
      "PUT",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/autoQuotaIncrease", {
        subscriptionId,
      }),
      {},
      params.body
    );
  }

  /** Gets the current quota limits and usages for every resource of a provider at a location. */
  async listServiceLimits(params: LocationScope): Promise<QuotaLimits | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const providerId = requireValue("providerId", params.providerId);
    const location = requireValue("location", params.location);
    return this.request<QuotaLimits | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimits",
        { subscriptionId, providerId, location }
      ),
      {}
    );
  }

  /** Gets the current quota limit and usages for a single resource of a provider. */
  async getServiceLimit(params: ServiceLimitScope): Promise<CurrentQuotaLimitBase | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const providerId = requireValue("providerId", params.providerId);
    const location = requireValue("location", params.location);
    const resourceName = requireValue("resourceName", params.resourceName);
    return this.request<CurrentQuotaLimitBase | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimits/{resourceName}",
        { subscriptionId, providerId, location, resourceName }
      ),
      {}
    );
  }

  /** Submits a quota change request for a single resource (PATCH, long running). */
  async updateServiceLimit(params: SubmitServiceLimitParams): Promise<SubmissionResult> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const providerId = requireValue("providerId", params.providerId);
    const location = requireValue("location", params.location);
    const resourceName = requireValue("resourceName", params.resourceName);
    const ifMatch = requireValue("ifMatch", params.ifMatch);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<SubmissionResult>(
      "PATCH",
      buildPath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimits/{resourceName}",
        { subscriptionId, providerId, location, resourceName }
      ),
      {},
      params.body,
      { "If-Match": ifMatch }
    );
  }

  /** Creates or replaces a quota request for a single resource (PUT, long running). */
  async createServiceLimit(params: SubmitServiceLimitParams): Promise<SubmissionResult> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const providerId = requireValue("providerId", params.providerId);
    const location = requireValue("location", params.location);
    const resourceName = requireValue("resourceName", params.resourceName);
    const ifMatch = requireValue("ifMatch", params.ifMatch);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<SubmissionResult>(
      "PUT",
      buildPath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimits/{resourceName}",
        { subscriptionId, providerId, location, resourceName }
      ),
      {},
      params.body,
      { "If-Match": ifMatch }
    );
  }

  /** Lists the quota requests submitted for a provider at a location. */
  async listQuotaRequests(params: ListQuotaRequestsParams): Promise<QuotaRequestDetailsList | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const providerId = requireValue("providerId", params.providerId);
    const location = requireValue("location", params.location);
    return this.request<QuotaRequestDetailsList | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimitsRequests",
        { subscriptionId, providerId, location }
      ),
      { $filter: params.filter, $top: params.top, $skiptoken: params.skipToken }
    );
  }

  /** Gets the status of a single quota request by its request id. */
  async getQuotaRequest(params: GetQuotaRequestParams): Promise<QuotaRequestDetails | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const providerId = requireValue("providerId", params.providerId);
    const location = requireValue("location", params.location);
    const id = requireValue("id", params.id);
    return this.request<QuotaRequestDetails | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimitsRequests/{id}",
        { subscriptionId, providerId, location, id }
      ),
      {}
    );
  }
}

export function createClient(options: ClientOptions = {}): QuotaClient {
  return new QuotaClient(options);
}
