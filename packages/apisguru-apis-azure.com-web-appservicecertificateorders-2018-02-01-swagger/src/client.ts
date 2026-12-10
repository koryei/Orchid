/**
 * Zero-dependency TypeScript SDK for the Azure AppServiceCertificateOrders
 * resource provider (API version 2018-02-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ORDERS_SUBSCRIPTION =
  "/subscriptions/{subscriptionId}/providers/Microsoft.CertificateRegistration/certificateOrders";
const VALIDATE_PURCHASE =
  "/subscriptions/{subscriptionId}/providers/Microsoft.CertificateRegistration/validateCertificateRegistrationInformation";
const ORDERS_RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders";
const ORDER =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}";
const ORDER_CERTIFICATES = `${ORDER}/certificates`;
const ORDER_CERTIFICATE = `${ORDER_CERTIFICATES}/{name}`;
const ORDER_BY_NAME =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{name}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: ORDERS_SUBSCRIPTION, operationId: "AppServiceCertificateOrders_List" },
  {
    method: "POST",
    path: VALIDATE_PURCHASE,
    operationId: "AppServiceCertificateOrders_ValidatePurchaseInformation",
  },
  {
    method: "GET",
    path: ORDERS_RESOURCE_GROUP,
    operationId: "AppServiceCertificateOrders_ListByResourceGroup",
  },
  { method: "DELETE", path: ORDER, operationId: "AppServiceCertificateOrders_Delete" },
  { method: "GET", path: ORDER, operationId: "AppServiceCertificateOrders_Get" },
  { method: "PATCH", path: ORDER, operationId: "AppServiceCertificateOrders_Update" },
  { method: "PUT", path: ORDER, operationId: "AppServiceCertificateOrders_CreateOrUpdate" },
  { method: "GET", path: ORDER_CERTIFICATES, operationId: "AppServiceCertificateOrders_ListCertificates" },
  { method: "DELETE", path: ORDER_CERTIFICATE, operationId: "AppServiceCertificateOrders_DeleteCertificate" },
  { method: "GET", path: ORDER_CERTIFICATE, operationId: "AppServiceCertificateOrders_GetCertificate" },
  { method: "PATCH", path: ORDER_CERTIFICATE, operationId: "AppServiceCertificateOrders_UpdateCertificate" },
  {
    method: "PUT",
    path: ORDER_CERTIFICATE,
    operationId: "AppServiceCertificateOrders_CreateOrUpdateCertificate",
  },
  { method: "POST", path: `${ORDER}/reissue`, operationId: "AppServiceCertificateOrders_Reissue" },
  { method: "POST", path: `${ORDER}/renew`, operationId: "AppServiceCertificateOrders_Renew" },
  { method: "POST", path: `${ORDER}/resendEmail`, operationId: "AppServiceCertificateOrders_ResendEmail" },
  {
    method: "POST",
    path: `${ORDER}/resendRequestEmails`,
    operationId: "AppServiceCertificateOrders_ResendRequestEmails",
  },
  {
    method: "POST",
    path: `${ORDER}/retrieveSiteSeal`,
    operationId: "AppServiceCertificateOrders_RetrieveSiteSeal",
  },
  {
    method: "POST",
    path: `${ORDER}/verifyDomainOwnership`,
    operationId: "AppServiceCertificateOrders_VerifyDomainOwnership",
  },
  {
    method: "POST",
    path: `${ORDER_BY_NAME}/retrieveCertificateActions`,
    operationId: "AppServiceCertificateOrders_RetrieveCertificateActions",
  },
  {
    method: "POST",
    path: `${ORDER_BY_NAME}/retrieveEmailHistory`,
    operationId: "AppServiceCertificateOrders_RetrieveCertificateEmailHistory",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Certificate product type accepted by the order resource. */
export type CertificateProductType = "StandardDomainValidatedSsl" | "StandardDomainValidatedWildCardSsl";

/** Provisioning state of a certificate order. */
export type ProvisioningState = "Succeeded" | "Failed" | "Canceled" | "InProgress" | "Deleting";

/** Current status of a certificate order. */
export type CertificateOrderStatus =
  | "Pendingissuance"
  | "Issued"
  | "Revoked"
  | "Canceled"
  | "Denied"
  | "Pendingrevocation"
  | "PendingRekey"
  | "Unused"
  | "Expired"
  | "NotSubmitted";

/** Status of the Key Vault secret backing a certificate. */
export type KeyVaultSecretStatus =
  | "Initialized"
  | "WaitingOnCertificateOrder"
  | "Succeeded"
  | "CertificateOrderFailed"
  | "OperationNotPermittedOnKeyVault"
  | "AzureServiceUnauthorizedToAccessKeyVault"
  | "KeyVaultDoesNotExist"
  | "KeyVaultSecretDoesNotExist"
  | "UnknownError"
  | "ExternalPrivateKey"
  | "Unknown";

/** Reason a certificate order cannot be renewed. */
export type NotRenewableReason =
  | "RegistrationStatusNotSupportedForRenewal"
  | "ExpirationNotInRenewalTimeRange"
  | "SubscriptionNotActive";

/** Action recorded against a certificate order. */
export type CertificateOrderActionType =
  | "CertificateIssued"
  | "CertificateOrderCanceled"
  | "CertificateOrderCreated"
  | "CertificateRevoked"
  | "DomainValidationComplete"
  | "FraudDetected"
  | "OrgNameChange"
  | "OrgValidationComplete"
  | "SanDrop"
  | "FraudCleared"
  | "CertificateExpired"
  | "CertificateExpirationWarning"
  | "FraudDocumentationRequired"
  | "Unknown";

/** Key Vault container for a certificate purchased through Azure. */
export interface AppServiceCertificate {
  keyVaultId?: string;
  keyVaultSecretName?: string;
  readonly provisioningState?: KeyVaultSecretStatus;
}

/** SSL certificate details. */
export interface CertificateDetails {
  readonly issuer?: string;
  readonly notAfter?: string;
  readonly notBefore?: string;
  readonly rawData?: string;
  readonly serialNumber?: string;
  readonly signatureAlgorithm?: string;
  readonly subject?: string;
  readonly thumbprint?: string;
  readonly version?: number;
}

/** Properties of an SSL certificate purchase order. */
export interface AppServiceCertificateOrderProperties {
  readonly appServiceCertificateNotRenewableReasons?: readonly NotRenewableReason[];
  autoRenew?: boolean;
  certificates?: Record<string, AppServiceCertificate>;
  csr?: string;
  distinguishedName?: string;
  readonly domainVerificationToken?: string;
  readonly expirationTime?: string;
  intermediate?: CertificateDetails;
  readonly isPrivateKeyExternal?: boolean;
  keySize?: number;
  readonly lastCertificateIssuanceTime?: string;
  readonly nextAutoRenewalTimeStamp?: string;
  productType: CertificateProductType;
  readonly provisioningState?: ProvisioningState;
  root?: CertificateDetails;
  readonly serialNumber?: string;
  signedCertificate?: CertificateDetails;
  readonly status?: CertificateOrderStatus;
  validityInYears?: number;
}

/** SSL certificate purchase order (ARM tracked resource). */
export interface AppServiceCertificateOrder {
  readonly id?: string;
  kind?: string;
  location: string;
  readonly name?: string;
  tags?: Record<string, string>;
  readonly type?: string;
  properties?: AppServiceCertificateOrderProperties;
}

/** ARM patch resource for a certificate order. */
export interface AppServiceCertificateOrderPatchResource {
  readonly id?: string;
  kind?: string;
  readonly name?: string;
  readonly type?: string;
  properties?: AppServiceCertificateOrderProperties;
}

/** Key Vault container ARM resource for a purchased certificate. */
export interface AppServiceCertificateResource {
  readonly id?: string;
  kind?: string;
  location: string;
  readonly name?: string;
  tags?: Record<string, string>;
  readonly type?: string;
  properties?: AppServiceCertificate;
}

/** ARM patch resource for a purchased certificate. */
export interface AppServiceCertificatePatchResource {
  readonly id?: string;
  kind?: string;
  readonly name?: string;
  readonly type?: string;
  properties?: AppServiceCertificate;
}

/** Collection of certificate orders. */
export interface AppServiceCertificateOrderCollection {
  readonly nextLink?: string;
  value: AppServiceCertificateOrder[];
}

/** Collection of certificate order certificates. */
export interface AppServiceCertificateCollection {
  readonly nextLink?: string;
  value: AppServiceCertificateResource[];
}

/** Reissue request payload. */
export interface ReissueCertificateOrderRequest {
  readonly id?: string;
  kind?: string;
  readonly name?: string;
  readonly type?: string;
  properties?: {
    csr?: string;
    delayExistingRevokeInHours?: number;
    isPrivateKeyExternal?: boolean;
    keySize?: number;
  };
}

/** Renew request payload. */
export interface RenewCertificateOrderRequest {
  readonly id?: string;
  kind?: string;
  readonly name?: string;
  readonly type?: string;
  properties?: {
    csr?: string;
    isPrivateKeyExternal?: boolean;
    keySize?: number;
  };
}

/** Site seal request payload. */
export interface SiteSealRequest {
  lightTheme?: boolean;
  locale?: string;
}

/** Site seal HTML snippet returned by the service. */
export interface SiteSeal {
  html: string;
}

/** Action recorded against a certificate order. */
export interface CertificateOrderAction {
  readonly id?: string;
  kind?: string;
  readonly name?: string;
  readonly type?: string;
  properties?: {
    readonly actionType?: CertificateOrderActionType;
    readonly createdAt?: string;
  };
}

/** Email recorded against a certificate order. */
export interface CertificateEmail {
  readonly id?: string;
  kind?: string;
  readonly name?: string;
  readonly type?: string;
  properties?: {
    emailId?: string;
    timeStamp?: string;
  };
}

/** Identifies an object by name (used by the email resend operation). */
export interface NameIdentifier {
  name?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to `2018-02-01`). */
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

/** Path parameters shared by every operation of a subscription scope. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Path parameters for resource-group scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Path parameters for a single certificate order. */
export interface CertificateOrderParams extends ResourceGroupParams {
  certificateOrderName: string;
}

/** Path parameters for a single certificate of a certificate order. */
export interface CertificateParams extends CertificateOrderParams {
  name: string;
}

/** Path parameters for the operations keyed by `{name}`. */
export interface OrderNameParams extends ResourceGroupParams {
  name: string;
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
 * Typed client for the Azure AppServiceCertificateOrders resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const orders = await client.appServiceCertificateOrdersList({ subscriptionId: sub });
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

  /** `GET` all certificate orders in a subscription. */
  async appServiceCertificateOrdersList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateOrderCollection> {
    return this.request<AppServiceCertificateOrderCollection>(
      "GET",
      this.subscriptionPath(params.subscriptionId),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST` validation of certificate order purchase information. */
  async appServiceCertificateOrdersValidatePurchaseInformation(
    params: SubscriptionParams & { body: AppServiceCertificateOrder },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.CertificateRegistration/validateCertificateRegistrationInformation",
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `GET` certificate orders in a resource group. */
  async appServiceCertificateOrdersListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateOrderCollection> {
    return this.request<AppServiceCertificateOrderCollection>(
      "GET",
      this.ordersPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE` an existing certificate order. */
  async appServiceCertificateOrdersDelete(
    params: CertificateOrderParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.orderPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET` a certificate order. */
  async appServiceCertificateOrdersGet(
    params: CertificateOrderParams,
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateOrder> {
    return this.request<AppServiceCertificateOrder>(
      "GET",
      this.orderPath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PATCH` an existing certificate order. */
  async appServiceCertificateOrdersUpdate(
    params: CertificateOrderParams & { body: AppServiceCertificateOrderPatchResource },
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateOrder> {
    return this.request<AppServiceCertificateOrder>(
      "PATCH",
      this.orderPath(params),
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `PUT` (create or update) a certificate order. */
  async appServiceCertificateOrdersCreateOrUpdate(
    params: CertificateOrderParams & { body: AppServiceCertificateOrder },
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateOrder> {
    return this.request<AppServiceCertificateOrder>(
      "PUT",
      this.orderPath(params),
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `GET` all certificates associated with a certificate order. */
  async appServiceCertificateOrdersListCertificates(
    params: CertificateOrderParams,
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateCollection> {
    return this.request<AppServiceCertificateCollection>(
      "GET",
      `${this.orderPath(params)}/certificates`,
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE` a certificate associated with a certificate order. */
  async appServiceCertificateOrdersDeleteCertificate(
    params: CertificateParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.certificatePath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET` a certificate associated with a certificate order. */
  async appServiceCertificateOrdersGetCertificate(
    params: CertificateParams,
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateResource> {
    return this.request<AppServiceCertificateResource>(
      "GET",
      this.certificatePath(params),
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PATCH` a certificate and associate it with a Key Vault secret. */
  async appServiceCertificateOrdersUpdateCertificate(
    params: CertificateParams & { body: AppServiceCertificatePatchResource },
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateResource> {
    return this.request<AppServiceCertificateResource>(
      "PATCH",
      this.certificatePath(params),
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `PUT` (create or update) a certificate and associate it with a Key Vault secret. */
  async appServiceCertificateOrdersCreateOrUpdateCertificate(
    params: CertificateParams & { body: AppServiceCertificateResource },
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateResource> {
    return this.request<AppServiceCertificateResource>(
      "PUT",
      this.certificatePath(params),
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `POST` reissue of an existing certificate order. */
  async appServiceCertificateOrdersReissue(
    params: CertificateOrderParams & { body: ReissueCertificateOrderRequest },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.orderPath(params)}/reissue`,
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `POST` renewal of an existing certificate order. */
  async appServiceCertificateOrdersRenew(
    params: CertificateOrderParams & { body: RenewCertificateOrderRequest },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.orderPath(params)}/renew`,
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `POST` resend of the certificate email. */
  async appServiceCertificateOrdersResendEmail(
    params: CertificateOrderParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.orderPath(params)}/resendEmail`,
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST` of the domain-ownership request emails. */
  async appServiceCertificateOrdersResendRequestEmails(
    params: CertificateOrderParams & { body: NameIdentifier },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.orderPath(params)}/resendRequestEmails`,
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `POST` retrieval of the site seal for a certificate order. */
  async appServiceCertificateOrdersRetrieveSiteSeal(
    params: CertificateOrderParams & { body: SiteSealRequest },
    options: RequestOptions = {}
  ): Promise<SiteSeal> {
    return this.request<SiteSeal>(
      "POST",
      `${this.orderPath(params)}/retrieveSiteSeal`,
      this.query(params.apiVersion),
      params.body,
      options
    );
  }

  /** `POST` verification of domain ownership for a certificate order. */
  async appServiceCertificateOrdersVerifyDomainOwnership(
    params: CertificateOrderParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.orderPath(params)}/verifyDomainOwnership`,
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST` retrieval of the certificate order actions. */
  async appServiceCertificateOrdersRetrieveCertificateActions(
    params: OrderNameParams,
    options: RequestOptions = {}
  ): Promise<CertificateOrderAction[]> {
    return this.request<CertificateOrderAction[]>(
      "POST",
      `${this.namePath(params)}/retrieveCertificateActions`,
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST` retrieval of the certificate email history. */
  async appServiceCertificateOrdersRetrieveCertificateEmailHistory(
    params: OrderNameParams,
    options: RequestOptions = {}
  ): Promise<CertificateEmail[]> {
    return this.request<CertificateEmail[]>(
      "POST",
      `${this.namePath(params)}/retrieveEmailHistory`,
      this.query(params.apiVersion),
      undefined,
      options
    );
  }

  private query(apiVersion?: string): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion };
  }

  private subscriptionPath(subscriptionId: string): string {
    return (
      `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.CertificateRegistration/certificateOrders"
    );
  }

  private ordersPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.CertificateRegistration/certificateOrders"
    );
  }

  private orderPath(params: CertificateOrderParams): string {
    return `${this.ordersPath(params)}/${encodeSegment(params.certificateOrderName, "certificateOrderName")}`;
  }

  private certificatePath(params: CertificateParams): string {
    return `${this.orderPath(params)}/certificates/${encodeSegment(params.name, "name")}`;
  }

  private namePath(params: OrderNameParams): string {
    return `${this.ordersPath(params)}/${encodeSegment(params.name, "name")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
