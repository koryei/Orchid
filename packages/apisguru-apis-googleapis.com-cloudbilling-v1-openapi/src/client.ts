/**
 * Zero-dependency TypeScript SDK for the Google Cloud Billing API
 * (`apisguru-apis-googleapis.com-cloudbilling-v1-openapi`).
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
  { method: "GET", path: "/v1/billingAccounts", operationId: "cloudbilling.billingAccounts.list" },
  { method: "POST", path: "/v1/billingAccounts", operationId: "cloudbilling.billingAccounts.create" },
  { method: "GET", path: "/v1/services", operationId: "cloudbilling.services.list" },
  { method: "GET", path: "/v1/{destinationParent}/{name}:move", operationId: "cloudbilling.organizations.billingAccounts.move" },
  { method: "GET", path: "/v1/{name}", operationId: "cloudbilling.billingAccounts.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "cloudbilling.billingAccounts.patch" },
  { method: "GET", path: "/v1/{name}/billingInfo", operationId: "cloudbilling.projects.getBillingInfo" },
  { method: "PUT", path: "/v1/{name}/billingInfo", operationId: "cloudbilling.projects.updateBillingInfo" },
  { method: "GET", path: "/v1/{name}/projects", operationId: "cloudbilling.billingAccounts.projects.list" },
  { method: "POST", path: "/v1/{name}:move", operationId: "cloudbilling.billingAccounts.move" },
  { method: "GET", path: "/v1/{parent}/billingAccounts", operationId: "cloudbilling.organizations.billingAccounts.list" },
  { method: "POST", path: "/v1/{parent}/billingAccounts", operationId: "cloudbilling.organizations.billingAccounts.create" },
  { method: "GET", path: "/v1/{parent}/skus", operationId: "cloudbilling.services.skus.list" },
  { method: "GET", path: "/v1/{parent}/subAccounts", operationId: "cloudbilling.billingAccounts.subAccounts.list" },
  { method: "POST", path: "/v1/{parent}/subAccounts", operationId: "cloudbilling.billingAccounts.subAccounts.create" },
  { method: "GET", path: "/v1/{resource}:getIamPolicy", operationId: "cloudbilling.billingAccounts.getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "cloudbilling.billingAccounts.setIamPolicy" },
  { method: "POST", path: "/v1/{resource}:testIamPermissions", operationId: "cloudbilling.billingAccounts.testIamPermissions" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A billing account in the Google Cloud Console. */
export interface BillingAccount {
  displayName?: string;
  masterBillingAccount?: string;
  name?: string;
  open?: boolean;
  parent?: string;
}

/** Encapsulation of billing information for a Google Cloud project. */
export interface ProjectBillingInfo {
  billingAccountName?: string;
  billingEnabled?: boolean;
  name?: string;
  projectId?: string;
}

/** Represents a textual expression in Common Expression Language. */
export interface Expr {
  description?: string;
  expression?: string;
  location?: string;
  title?: string;
}

/** Associates principals with a role. */
export interface Binding {
  condition?: Expr;
  members?: string[];
  role?: string;
}

/** Configuration for a type of permissions logging. */
export interface AuditLogConfig {
  exemptedMembers?: string[];
  logType?: string;
}

/** Audit logging configuration for a service. */
export interface AuditConfig {
  auditLogConfigs?: AuditLogConfig[];
  service?: string;
}

/** An Identity and Access Management policy. */
export interface Policy {
  auditConfigs?: AuditConfig[];
  bindings?: Binding[];
  etag?: string;
  version?: number;
}

/** Request message for `SetIamPolicy`. */
export interface SetIamPolicyRequest {
  policy?: Policy;
  updateMask?: string;
}

/** Request message for `TestIamPermissions`. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** Response message for `TestIamPermissions`. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}

/** Request message for the `MoveBillingAccount` call. */
export interface MoveBillingAccountRequest {
  destinationParent?: string;
}

/** Encapsulates a single service in Google Cloud Platform. */
export interface Service {
  businessEntityName?: string;
  displayName?: string;
  name?: string;
  serviceId?: string;
}

/** Represents an amount of money with its currency type. */
export interface Money {
  currencyCode?: string;
  nanos?: number;
  units?: string;
}

/** Aggregation level and interval for pricing of a single SKU. */
export interface AggregationInfo {
  aggregationCount?: number;
  aggregationInterval?: string;
  aggregationLevel?: string;
}

/** Starting usage and corresponding price. */
export interface TierRate {
  startUsageAmount?: number;
  unitPrice?: Money;
}

/** A mathematical pricing formula. */
export interface PricingExpression {
  baseUnit?: string;
  baseUnitConversionFactor?: number;
  baseUnitDescription?: string;
  displayQuantity?: number;
  tieredRates?: TierRate[];
  usageUnit?: string;
  usageUnitDescription?: string;
}

/** Pricing information for a SKU at a single point in time. */
export interface PricingInfo {
  aggregationInfo?: AggregationInfo;
  currencyConversionRate?: number;
  effectiveTime?: string;
  pricingExpression?: PricingExpression;
  summary?: string;
}

/** Category hierarchy of a SKU. */
export interface Category {
  resourceFamily?: string;
  resourceGroup?: string;
  serviceDisplayName?: string;
  usageType?: string;
}

/** Geographic taxonomy data for a SKU. */
export interface GeoTaxonomy {
  regions?: string[];
  type?: string;
}

/** Encapsulates a single SKU in Google Cloud Platform. */
export interface Sku {
  category?: Category;
  description?: string;
  geoTaxonomy?: GeoTaxonomy;
  name?: string;
  pricingInfo?: PricingInfo[];
  serviceProviderName?: string;
  serviceRegions?: string[];
  skuId?: string;
}

/** Response message for `ListBillingAccounts`. */
export interface ListBillingAccountsResponse {
  billingAccounts?: BillingAccount[];
  nextPageToken?: string;
}

/** Response message for `ListProjectBillingInfo`. */
export interface ListProjectBillingInfoResponse {
  nextPageToken?: string;
  projectBillingInfo?: ProjectBillingInfo[];
}

/** Response message for `ListServices`. */
export interface ListServicesResponse {
  nextPageToken?: string;
  services?: Service[];
}

/** Response message for `ListSkus`. */
export interface ListSkusResponse {
  nextPageToken?: string;
  skus?: Sku[];
}

/** Constructor options for {@link CloudBillingClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Static query parameters merged into every request (e.g. `key`, `quotaUser`). */
  defaultQuery?: Record<string, QueryValue>;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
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

/** Query parameters shared by every Google API operation. */
export interface CommonQuery {
  "$.xgafv"?: string;
  access_token?: string;
  alt?: string;
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** Parameters of `GET /v1/billingAccounts`. */
export interface BillingAccountsListParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
  parent?: string;
}

/** Parameters of `POST /v1/billingAccounts`. */
export interface BillingAccountsCreateParams {
  parent?: string;
  body?: BillingAccount;
}

/** Parameters of `GET /v1/services`. */
export interface ServicesListParams {
  pageSize?: number;
  pageToken?: string;
}

/** Parameters of `GET /v1/{destinationParent}/{name}:move`. */
export interface OrganizationsBillingAccountsMoveParams {
  destinationParent: string;
  name: string;
}

/** Parameters of `GET /v1/{name}`. */
export interface BillingAccountsGetParams {
  name: string;
}

/** Parameters of `PATCH /v1/{name}`. */
export interface BillingAccountsPatchParams {
  name: string;
  updateMask?: string;
  body?: BillingAccount;
}

/** Parameters of `GET /v1/{name}/billingInfo`. */
export interface ProjectsGetBillingInfoParams {
  name: string;
}

/** Parameters of `PUT /v1/{name}/billingInfo`. */
export interface ProjectsUpdateBillingInfoParams {
  name: string;
  body?: ProjectBillingInfo;
}

/** Parameters of `GET /v1/{name}/projects`. */
export interface BillingAccountsProjectsListParams {
  name: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters of `POST /v1/{name}:move`. */
export interface BillingAccountsMoveParams {
  name: string;
  body?: MoveBillingAccountRequest;
}

/** Parameters of `GET /v1/{parent}/billingAccounts`. */
export interface OrganizationsBillingAccountsListParams {
  parent: string;
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters of `POST /v1/{parent}/billingAccounts`. */
export interface OrganizationsBillingAccountsCreateParams {
  parent: string;
  body?: BillingAccount;
}

/** Parameters of `GET /v1/{parent}/skus`. */
export interface ServicesSkusListParams {
  parent: string;
  currencyCode?: string;
  endTime?: string;
  pageSize?: number;
  pageToken?: string;
  startTime?: string;
}

/** Parameters of `GET /v1/{parent}/subAccounts`. */
export interface BillingAccountsSubAccountsListParams {
  parent: string;
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters of `POST /v1/{parent}/subAccounts`. */
export interface BillingAccountsSubAccountsCreateParams {
  parent: string;
  body?: BillingAccount;
}

/** Parameters of `GET /v1/{resource}:getIamPolicy`. */
export interface BillingAccountsGetIamPolicyParams {
  resource: string;
  optionsRequestedPolicyVersion?: number;
}

/** Parameters of `POST /v1/{resource}:setIamPolicy`. */
export interface BillingAccountsSetIamPolicyParams {
  resource: string;
  body?: SetIamPolicyRequest;
}

/** Parameters of `POST /v1/{resource}:testIamPermissions`. */
export interface BillingAccountsTestIamPermissionsParams {
  resource: string;
  body?: TestIamPermissionsRequest;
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

const DEFAULT_BASE_URL = "https://cloudbilling.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function headerValue(value: string): string {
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

/** Encode a resource name while preserving its `/` hierarchy separators. */
function encodeResourceName(value: string): string {
  if (value.includes("\0") || value.includes("\\")) {
    throw new Error("Invalid character in resource name");
  }
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal blocked in resource name");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeResourceName(value);
  });
}

/**
 * Typed client for the Google Cloud Billing API.
 *
 * @example
 * const client = new CloudBillingClient({ accessToken: process.env.TOKEN });
 * const accounts = await client.billingAccountsList({ pageSize: 10 });
 */
export class CloudBillingClient {
  readonly baseUrl: string;
  private readonly defaultQuery: Record<string, QueryValue>;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly accessToken: string | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.defaultQuery = options.defaultQuery ?? {};
    this.headers = options.headers ?? {};
    this.accessToken = options.accessToken;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new Error("Protocol-relative paths are not allowed");
    }
    const origin = new URL(base).origin;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin || url.host !== new URL(base).host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const merged: Record<string, QueryValue> = { ...this.defaultQuery, ...(query ?? {}) };
    for (const [key, value] of Object.entries(merged)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1/billingAccounts` — list billing accounts visible to the caller. */
  billingAccountsList(params: BillingAccountsListParams = {}, options: RequestOptions = {}): Promise<ListBillingAccountsResponse> {
    return this.send("GET", "/v1/billingAccounts", { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken, parent: params.parent }, undefined, options);
  }

  /** `POST /v1/billingAccounts` — create a billing subaccount. */
  billingAccountsCreate(params: BillingAccountsCreateParams = {}, options: RequestOptions = {}): Promise<BillingAccount> {
    return this.send("POST", "/v1/billingAccounts", { parent: params.parent }, params.body, options);
  }

  /** `GET /v1/services` — list all public cloud services. */
  servicesList(params: ServicesListParams = {}, options: RequestOptions = {}): Promise<ListServicesResponse> {
    return this.send("GET", "/v1/services", { pageSize: params.pageSize, pageToken: params.pageToken }, undefined, options);
  }

  /** `GET /v1/{destinationParent}/{name}:move` — move a billing account under an organization. */
  organizationsBillingAccountsMove(params: OrganizationsBillingAccountsMoveParams, options: RequestOptions = {}): Promise<BillingAccount> {
    const path = fillPath("/v1/{destinationParent}/{name}:move", { destinationParent: params.destinationParent, name: params.name });
    return this.send("GET", path, {}, undefined, options);
  }

  /** `GET /v1/{name}` — get one billing account. */
  billingAccountsGet(params: BillingAccountsGetParams, options: RequestOptions = {}): Promise<BillingAccount> {
    return this.send("GET", fillPath("/v1/{name}", { name: params.name }), {}, undefined, options);
  }

  /** `PATCH /v1/{name}` — update billing account fields. */
  billingAccountsPatch(params: BillingAccountsPatchParams, options: RequestOptions = {}): Promise<BillingAccount> {
    return this.send("PATCH", fillPath("/v1/{name}", { name: params.name }), { updateMask: params.updateMask }, params.body, options);
  }

  /** `GET /v1/{name}/billingInfo` — get billing information for a project. */
  projectsGetBillingInfo(params: ProjectsGetBillingInfoParams, options: RequestOptions = {}): Promise<ProjectBillingInfo> {
    return this.send("GET", fillPath("/v1/{name}/billingInfo", { name: params.name }), {}, undefined, options);
  }

  /** `PUT /v1/{name}/billingInfo` — set or clear the billing account of a project. */
  projectsUpdateBillingInfo(params: ProjectsUpdateBillingInfoParams, options: RequestOptions = {}): Promise<ProjectBillingInfo> {
    return this.send("PUT", fillPath("/v1/{name}/billingInfo", { name: params.name }), {}, params.body, options);
  }

  /** `GET /v1/{name}/projects` — list projects associated with a billing account. */
  billingAccountsProjectsList(params: BillingAccountsProjectsListParams, options: RequestOptions = {}): Promise<ListProjectBillingInfoResponse> {
    return this.send("GET", fillPath("/v1/{name}/projects", { name: params.name }), { pageSize: params.pageSize, pageToken: params.pageToken }, undefined, options);
  }

  /** `POST /v1/{name}:move` — change the parent organization of a billing account. */
  billingAccountsMove(params: BillingAccountsMoveParams, options: RequestOptions = {}): Promise<BillingAccount> {
    return this.send("POST", fillPath("/v1/{name}:move", { name: params.name }), {}, params.body, options);
  }

  /** `GET /v1/{parent}/billingAccounts` — list billing accounts under an organization. */
  organizationsBillingAccountsList(params: OrganizationsBillingAccountsListParams, options: RequestOptions = {}): Promise<ListBillingAccountsResponse> {
    return this.send("GET", fillPath("/v1/{parent}/billingAccounts", { parent: params.parent }), { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken }, undefined, options);
  }

  /** `POST /v1/{parent}/billingAccounts` — create a billing subaccount under a parent. */
  organizationsBillingAccountsCreate(params: OrganizationsBillingAccountsCreateParams, options: RequestOptions = {}): Promise<BillingAccount> {
    return this.send("POST", fillPath("/v1/{parent}/billingAccounts", { parent: params.parent }), {}, params.body, options);
  }

  /** `GET /v1/{parent}/skus` — list public SKUs of a service. */
  servicesSkusList(params: ServicesSkusListParams, options: RequestOptions = {}): Promise<ListSkusResponse> {
    return this.send(
      "GET",
      fillPath("/v1/{parent}/skus", { parent: params.parent }),
      { currencyCode: params.currencyCode, endTime: params.endTime, pageSize: params.pageSize, pageToken: params.pageToken, startTime: params.startTime },
      undefined,
      options
    );
  }

  /** `GET /v1/{parent}/subAccounts` — list subaccounts of a billing account. */
  billingAccountsSubAccountsList(params: BillingAccountsSubAccountsListParams, options: RequestOptions = {}): Promise<ListBillingAccountsResponse> {
    return this.send("GET", fillPath("/v1/{parent}/subAccounts", { parent: params.parent }), { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken }, undefined, options);
  }

  /** `POST /v1/{parent}/subAccounts` — create a billing subaccount. */
  billingAccountsSubAccountsCreate(params: BillingAccountsSubAccountsCreateParams, options: RequestOptions = {}): Promise<BillingAccount> {
    return this.send("POST", fillPath("/v1/{parent}/subAccounts", { parent: params.parent }), {}, params.body, options);
  }

  /** `GET /v1/{resource}:getIamPolicy` — read the IAM policy of a billing account. */
  billingAccountsGetIamPolicy(params: BillingAccountsGetIamPolicyParams, options: RequestOptions = {}): Promise<Policy> {
    return this.send(
      "GET",
      fillPath("/v1/{resource}:getIamPolicy", { resource: params.resource }),
      { "options.requestedPolicyVersion": params.optionsRequestedPolicyVersion },
      undefined,
      options
    );
  }

  /** `POST /v1/{resource}:setIamPolicy` — replace the IAM policy of a billing account. */
  billingAccountsSetIamPolicy(params: BillingAccountsSetIamPolicyParams, options: RequestOptions = {}): Promise<Policy> {
    return this.send("POST", fillPath("/v1/{resource}:setIamPolicy", { resource: params.resource }), {}, params.body, options);
  }

  /** `POST /v1/{resource}:testIamPermissions` — check IAM permissions on a billing account. */
  billingAccountsTestIamPermissions(params: BillingAccountsTestIamPermissionsParams, options: RequestOptions = {}): Promise<TestIamPermissionsResponse> {
    return this.send("POST", fillPath("/v1/{resource}:testIamPermissions", { resource: params.resource }), {}, params.body, options);
  }

  private async send<T>(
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
          headers.set(key, headerValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken) {
          headers.set("Authorization", headerValue(`Bearer ${this.accessToken}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          payload = JSON.stringify(body);
          headers.set("Content-Type", "application/json");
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

/** Convenience factory mirroring `new CloudBillingClient(options)`. */
export function createClient(options: ClientOptions = {}): CloudBillingClient {
  return new CloudBillingClient(options);
}
