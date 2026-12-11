/**
 * Zero-dependency TypeScript SDK for the Azure Billing Management API
 * (`apisguru-apis-azure.com-billing-2019-10-01-preview-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts", operationId: "BillingAccounts_List" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}", operationId: "BillingAccounts_Get" },
  { method: "PATCH", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}", operationId: "BillingAccounts_Update" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/agreements", operationId: "Agreements_ListByBillingAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/agreements/{agreementName}", operationId: "Agreements_Get" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingPermissions", operationId: "BillingPermissions_ListByBillingAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles", operationId: "BillingProfiles_ListByBillingAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}", operationId: "BillingProfiles_Get" },
  { method: "PATCH", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}", operationId: "BillingProfiles_Update" },
  { method: "PUT", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}", operationId: "BillingProfiles_Create" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/availableBalance/default", operationId: "AvailableBalances_GetByBillingProfile" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/billingPermissions", operationId: "BillingPermissions_ListByBillingProfile" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/billingRoleAssignments", operationId: "BillingRoleAssignments_ListByBillingProfile" },
  { method: "DELETE", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/billingRoleAssignments/{billingRoleAssignmentName}", operationId: "BillingRoleAssignments_DeleteByBillingProfile" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/billingRoleAssignments/{billingRoleAssignmentName}", operationId: "BillingRoleAssignments_GetByBillingProfile" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/billingRoleDefinitions", operationId: "BillingRoleDefinitions_ListByBillingProfile" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/billingRoleDefinitions/{billingRoleDefinitionName}", operationId: "BillingRoleDefinitions_GetByBillingProfile" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/billingSubscriptions", operationId: "BillingSubscriptions_ListByBillingProfile" },
  { method: "POST", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/createBillingRoleAssignment", operationId: "BillingRoleAssignments_AddByBillingProfile" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/customers", operationId: "Customers_ListByBillingProfile" },
  { method: "POST", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/customers/{customerName}/initiateTransfer", operationId: "PartnerTransfers_Initiate" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/customers/{customerName}/transfers", operationId: "PartnerTransfers_List" },
  { method: "DELETE", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/customers/{customerName}/transfers/{transferName}", operationId: "PartnerTransfers_Cancel" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/customers/{customerName}/transfers/{transferName}", operationId: "PartnerTransfers_Get" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/instructions", operationId: "Instructions_ListByBillingProfile" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/instructions/{instructionName}", operationId: "Instructions_Get" },
  { method: "PUT", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/instructions/{instructionName}", operationId: "Instructions_Put" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections", operationId: "InvoiceSections_ListByBillingProfile" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}", operationId: "InvoiceSections_Get" },
  { method: "PATCH", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}", operationId: "InvoiceSections_Update" },
  { method: "PUT", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}", operationId: "InvoiceSections_Create" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/billingPermissions", operationId: "BillingPermissions_ListByInvoiceSections" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/billingRoleAssignments", operationId: "BillingRoleAssignments_ListByInvoiceSection" },
  { method: "DELETE", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/billingRoleAssignments/{billingRoleAssignmentName}", operationId: "BillingRoleAssignments_DeleteByInvoiceSection" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/billingRoleAssignments/{billingRoleAssignmentName}", operationId: "BillingRoleAssignments_GetByInvoiceSection" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/billingRoleDefinitions", operationId: "BillingRoleDefinitions_ListByInvoiceSection" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/billingRoleDefinitions/{billingRoleDefinitionName}", operationId: "BillingRoleDefinitions_GetByInvoiceSection" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/billingSubscriptions", operationId: "BillingSubscriptions_ListByInvoiceSection" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/billingSubscriptions/{billingSubscriptionName}", operationId: "BillingSubscriptions_Get" },
  { method: "POST", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/billingSubscriptions/{billingSubscriptionName}/transfer", operationId: "BillingSubscriptions_Transfer" },
  { method: "POST", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/billingSubscriptions/{billingSubscriptionName}/validateTransferEligibility", operationId: "BillingSubscriptions_ValidateTransfer" },
  { method: "POST", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/createBillingRoleAssignment", operationId: "BillingRoleAssignments_AddByInvoiceSection" },
  { method: "POST", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/elevate", operationId: "InvoiceSections_ElevateToBillingProfile" },
  { method: "POST", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/initiateTransfer", operationId: "Transfers_Initiate" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/products", operationId: "Products_ListByInvoiceSection" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/products/{productName}", operationId: "Products_Get" },
  { method: "POST", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/products/{productName}/transfer", operationId: "Products_Transfer" },
  { method: "POST", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/products/{productName}/updateAutoRenew", operationId: "Products_UpdateAutoRenewByInvoiceSection" },
  { method: "POST", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/products/{productName}/validateTransferEligibility", operationId: "Products_ValidateTransfer" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/transactions", operationId: "Transactions_ListByInvoiceSection" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/transfers", operationId: "Transfers_List" },
  { method: "DELETE", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/transfers/{transferName}", operationId: "Transfers_Cancel" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections/{invoiceSectionName}/transfers/{transferName}", operationId: "Transfers_Get" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoices", operationId: "Invoices_ListByBillingProfile" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoices/{invoiceName}", operationId: "Invoices_Get" },
  { method: "POST", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoices/{invoiceName}/pricesheet/default/download", operationId: "PriceSheet_Download" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/paymentMethods", operationId: "PaymentMethods_ListByBillingProfile" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/policies/default", operationId: "Policies_GetByBillingProfile" },
  { method: "PUT", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/policies/default", operationId: "Policies_Update" },
  { method: "POST", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/pricesheet/default/download", operationId: "PriceSheet_DownloadByBillingProfile" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/transactions", operationId: "Transactions_ListByBillingProfile" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/transactions/{transactionName}", operationId: "Transactions_Get" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingRoleAssignments", operationId: "BillingRoleAssignments_ListByBillingAccount" },
  { method: "DELETE", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingRoleAssignments/{billingRoleAssignmentName}", operationId: "BillingRoleAssignments_DeleteByBillingAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingRoleAssignments/{billingRoleAssignmentName}", operationId: "BillingRoleAssignments_GetByBillingAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingRoleDefinitions", operationId: "BillingRoleDefinitions_ListByBillingAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingRoleDefinitions/{billingRoleDefinitionName}", operationId: "BillingRoleDefinitions_GetByBillingAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingSubscriptions", operationId: "BillingSubscriptions_ListByBillingAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingSubscriptions/{billingSubscriptionName}/invoices", operationId: "Invoices_ListByBillingSubscription" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingSubscriptions/{billingSubscriptionName}/invoices/{invoiceName}", operationId: "Invoices_GetById" },
  { method: "POST", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/createBillingRoleAssignment", operationId: "BillingRoleAssignments_AddByBillingAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/customers", operationId: "Customers_ListByBillingAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/customers/{customerName}", operationId: "Customers_Get" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/customers/{customerName}/billingPermissions", operationId: "BillingPermissions_ListByCustomer" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/customers/{customerName}/billingSubscriptions", operationId: "BillingSubscriptions_ListByCustomer" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/customers/{customerName}/billingSubscriptions/{billingSubscriptionName}", operationId: "BillingSubscriptions_GetByCustomer" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/customers/{customerName}/policies/default", operationId: "Policies_GetByCustomer" },
  { method: "PUT", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/customers/{customerName}/policies/default", operationId: "Policies_UpdateCustomer" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/customers/{customerName}/products", operationId: "Products_ListByCustomer" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/customers/{customerName}/products/{productName}", operationId: "Products_GetByCustomer" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/customers/{customerName}/transactions", operationId: "Transactions_ListByCustomer" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/departments", operationId: "Departments_ListByBillingAccountName" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/departments/{departmentName}", operationId: "Departments_Get" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/enrollmentAccounts", operationId: "EnrollmentAccounts_ListByBillingAccountName" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/enrollmentAccounts/{enrollmentAccountName}", operationId: "EnrollmentAccounts_GetByEnrollmentAccountId" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/invoices", operationId: "Invoices_ListByBillingAccount" },
  { method: "POST", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/listInvoiceSectionsWithCreateSubscriptionPermission", operationId: "BillingAccounts_ListInvoiceSectionsByCreateSubscriptionPermission" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/paymentMethods", operationId: "PaymentMethods_ListByBillingAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/products", operationId: "Products_ListByBillingAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountName}/transactions", operationId: "Transactions_ListByBillingAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/operations", operationId: "Operations_List" },
  { method: "GET", path: "/providers/Microsoft.Billing/transfers", operationId: "RecipientTransfers_List" },
  { method: "GET", path: "/providers/Microsoft.Billing/transfers/{transferName}", operationId: "RecipientTransfers_Get" },
  { method: "POST", path: "/providers/Microsoft.Billing/transfers/{transferName}/acceptTransfer", operationId: "RecipientTransfers_Accept" },
  { method: "POST", path: "/providers/Microsoft.Billing/transfers/{transferName}/declineTransfer", operationId: "RecipientTransfers_Decline" },
  { method: "POST", path: "/providers/Microsoft.Billing/transfers/{transferName}/validateTransfer", operationId: "RecipientTransfers_Validate" },
  { method: "POST", path: "/providers/Microsoft.Billing/validateAddress", operationId: "Address_Validate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingAccounts/default/lineOfCredit/default", operationId: "LineOfCredits_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingAccounts/default/lineOfCredit/default", operationId: "LineOfCredits_Update" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingProperty/default", operationId: "BillingProperty_Get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Any JSON value returned by the Billing API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object payload. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Resource envelope shared by most Billing resources. */
export interface BillingResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: JsonObject;
}

/** Error description returned by the Billing API. */
export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly target?: string;
    readonly details?: readonly ErrorResponse[];
  };
}

/** A page of results with an optional continuation link. */
export interface Page<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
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

/** Options accepted by {@link OrchidClient.invoke}. */
export interface InvokeOptions extends RequestOptions {
  /** Values interpolated into `{placeholder}` path segments. */
  pathParams?: Record<string, PathValue>;
  /** Query-string parameters merged with the default `api-version`. */
  query?: Record<string, QueryValue>;
  /** JSON request body for operations that accept one. */
  body?: unknown;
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
const DEFAULT_API_VERSION = "2019-10-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const BODY_METHODS = new Set<string>(["POST", "PUT", "PATCH"]);

const ENDPOINT_INDEX: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: PathValue, label: string): string {
  const text = String(value);
  if (text.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (text === "." || text === "..") {
    throw new Error(`Invalid path parameter (traversal blocked): ${label}`);
  }
  return encodeURIComponent(text);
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
 * Typed client for the Azure Billing Management API.
 *
 * Every operation of the OpenAPI document is reachable through
 * {@link OrchidClient.invoke} using its `operationId`, and raw requests can be
 * issued through {@link OrchidClient.request}.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const accounts = await client.invoke("BillingAccounts_List", { query: { $expand: "address" } });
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

  /** Replace every `{placeholder}` of a path template with an encoded value. */
  interpolate(template: string, params: Record<string, PathValue> = {}): string {
    return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      if (!Object.hasOwn(params, name)) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return encodeSegment(value, name);
    });
  }

  /** Look up an operation descriptor by `operationId`. */
  endpoint(operationId: string): EndpointSpec {
    const found = ENDPOINT_INDEX.get(operationId);
    if (!found) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return found;
  }

  /**
   * Execute any operation of the OpenAPI document by `operationId`.
   *
   * Path placeholders are filled from `pathParams`, `api-version` defaults to
   * the client version and a JSON body is sent for POST/PUT/PATCH operations.
   */
  async invoke<T = unknown>(operationId: string, options: InvokeOptions = {}): Promise<T> {
    const endpoint = this.endpoint(operationId);
    const path = this.interpolate(endpoint.path, options.pathParams);
    const query: Record<string, QueryValue> = {
      "api-version": this.apiVersion,
      ...(options.query ?? {}),
    };
    const hasBody = options.body !== undefined || BODY_METHODS.has(endpoint.method);
    return this.request<T>(endpoint.method, path, query, hasBody ? options.body : undefined, options);
  }

  /** Follow `nextLink` continuation pages of a list operation. */
  async invokeAll<T>(operationId: string, options: InvokeOptions = {}): Promise<readonly T[]> {
    const first = await this.invoke<Page<T>>(operationId, options);
    const items: T[] = [...(first.value ?? [])];
    let nextLink = first.nextLink;
    let guard = 0;
    while (nextLink !== undefined && guard < 100) {
      guard += 1;
      const next = await this.request<Page<T>>("GET", nextLink, {}, undefined, options);
      items.push(...(next.value ?? []));
      nextLink = next.nextLink;
    }
    return items;
  }

  /** Issue an arbitrary request against the Billing API. */
  async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = path.startsWith("http://") || path.startsWith("https://") ? new URL(path) : this.buildUrl(path, query);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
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
