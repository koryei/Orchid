/**
 * Zero-dependency TypeScript SDK for the Azure App Service Certificate Orders
 * Resource Provider (`apisguru-apis-azure.com-web-appservicecertificateorders-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import {
  assertSafeHeaderValue,
  isDangerousKey,
  isSafePathSegment,
  redactSecret,
  sanitizeJsonValue,
} from "./security";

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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.CertificateRegistration/certificateOrders",
    operationId: "AppServiceCertificateOrders_List",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.CertificateRegistration/validateCertificateRegistrationInformation",
    operationId: "AppServiceCertificateOrders_ValidatePurchaseInformation",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders",
    operationId: "AppServiceCertificateOrders_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}",
    operationId: "AppServiceCertificateOrders_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}",
    operationId: "AppServiceCertificateOrders_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}",
    operationId: "AppServiceCertificateOrders_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}",
    operationId: "AppServiceCertificateOrders_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/certificates",
    operationId: "AppServiceCertificateOrders_ListCertificates",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/certificates/{name}",
    operationId: "AppServiceCertificateOrders_DeleteCertificate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/certificates/{name}",
    operationId: "AppServiceCertificateOrders_GetCertificate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/certificates/{name}",
    operationId: "AppServiceCertificateOrders_UpdateCertificate",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/certificates/{name}",
    operationId: "AppServiceCertificateOrders_CreateOrUpdateCertificate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/reissue",
    operationId: "AppServiceCertificateOrders_Reissue",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/renew",
    operationId: "AppServiceCertificateOrders_Renew",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/resendEmail",
    operationId: "AppServiceCertificateOrders_ResendEmail",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/resendRequestEmails",
    operationId: "AppServiceCertificateOrders_ResendRequestEmails",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/retrieveSiteSeal",
    operationId: "AppServiceCertificateOrders_RetrieveSiteSeal",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{certificateOrderName}/verifyDomainOwnership",
    operationId: "AppServiceCertificateOrders_VerifyDomainOwnership",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{name}/retrieveCertificateActions",
    operationId: "AppServiceCertificateOrders_RetrieveCertificateActions",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration/certificateOrders/{name}/retrieveEmailHistory",
    operationId: "AppServiceCertificateOrders_RetrieveCertificateEmailHistory",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Properties shared by every Azure Resource Manager tracked resource. */
export interface AzureResource {
  readonly id?: string;
  readonly kind?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Azure proxy-only resource (not tracked by ARM). */
export interface AzureProxyResource {
  readonly id?: string;
  readonly kind?: string;
  readonly name?: string;
  readonly type?: string;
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

/** Key Vault container for a certificate purchased through Azure. */
export interface AppServiceCertificate {
  readonly keyVaultId?: string;
  readonly keyVaultSecretName?: string;
  readonly provisioningState?: KeyVaultSecretStatus;
}

/** Certificate product type. */
export type CertificateProductType = "StandardDomainValidatedSsl" | "StandardDomainValidatedWildCardSsl";

/** Provisioning state of a certificate order. */
export type ProvisioningState = "Succeeded" | "Failed" | "Canceled" | "InProgress" | "Deleting";

/** Current certificate order status. */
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

/** Reason a certificate is not renewable right now. */
export type NotRenewableReason =
  | "RegistrationStatusNotSupportedForRenewal"
  | "ExpirationNotInRenewalTimeRange"
  | "SubscriptionNotActive";

/** Editable/observable properties of an SSL certificate order. */
export interface AppServiceCertificateOrderProperties {
  readonly appServiceCertificateNotRenewableReasons?: readonly NotRenewableReason[];
  readonly autoRenew?: boolean;
  readonly certificates?: Record<string, AppServiceCertificate>;
  readonly csr?: string;
  readonly distinguishedName?: string;
  readonly domainVerificationToken?: string;
  readonly expirationTime?: string;
  readonly intermediate?: CertificateDetails;
  readonly isPrivateKeyExternal?: boolean;
  readonly keySize?: number;
  readonly lastCertificateIssuanceTime?: string;
  readonly nextAutoRenewalTimeStamp?: string;
  readonly productType?: CertificateProductType;
  readonly provisioningState?: ProvisioningState;
  readonly root?: CertificateDetails;
  readonly serialNumber?: string;
  readonly signedCertificate?: CertificateDetails;
  readonly status?: CertificateOrderStatus;
  readonly validityInYears?: number;
}

/** SSL certificate purchase order. */
export interface AppServiceCertificateOrder extends AzureResource {
  readonly properties?: AppServiceCertificateOrderProperties;
}

/** ARM resource for a certificate order that is purchased through Azure. */
export interface AppServiceCertificateOrderPatchResource extends AzureProxyResource {
  readonly properties?: AppServiceCertificateOrderProperties;
}

/** Key Vault container ARM resource for a certificate purchased through Azure. */
export interface AppServiceCertificateResource extends AzureResource {
  readonly properties?: AppServiceCertificate;
}

/** Key Vault container ARM resource for patching a certificate. */
export interface AppServiceCertificatePatchResource extends AzureProxyResource {
  readonly properties?: AppServiceCertificate;
}

/** Collection of certificate order certificates. */
export interface AppServiceCertificateCollection {
  readonly value: readonly AppServiceCertificateResource[];
  readonly nextLink?: string;
}

/** Collection of certificate orders. */
export interface AppServiceCertificateOrderCollection {
  readonly value: readonly AppServiceCertificateOrder[];
  readonly nextLink?: string;
}

/** Class representing certificate reissue request. */
export interface ReissueCertificateOrderRequest extends AzureProxyResource {
  readonly properties?: {
    readonly csr?: string;
    readonly delayExistingRevokeInHours?: number;
    readonly isPrivateKeyExternal?: boolean;
    readonly keySize?: number;
  };
}

/** Class representing certificate renew request. */
export interface RenewCertificateOrderRequest extends AzureProxyResource {
  readonly properties?: {
    readonly csr?: string;
    readonly isPrivateKeyExternal?: boolean;
    readonly keySize?: number;
  };
}

/** Site seal HTML snippet. */
export interface SiteSeal {
  readonly html: string;
}

/** Site seal generation request. */
export interface SiteSealRequest {
  readonly lightTheme?: boolean;
  readonly locale?: string;
}

/** SSL certificate email record. */
export interface CertificateEmail extends AzureProxyResource {
  readonly properties?: {
    readonly emailId?: string;
    readonly timeStamp?: string;
  };
}

/** Certificate order action type. */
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

/** Certificate order action record. */
export interface CertificateOrderAction extends AzureProxyResource {
  readonly properties?: {
    readonly actionType?: CertificateOrderActionType;
    readonly createdAt?: string;
  };
}

/** Error body returned by the App Service error response model. */
export interface ErrorDefinition {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly innererror?: string;
  readonly details?: readonly ErrorDefinition[];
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

/** Options accepted by subscription-scoped operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by resource-group-scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options accepted by certificate-order-scoped operations. */
export interface CertificateOrderParams extends ResourceGroupParams {
  certificateOrderName: string;
}

/** Options accepted by certificate-scoped operations. */
export interface CertificateParams extends CertificateOrderParams {
  name: string;
}

/** Options accepted by operations addressed by `{name}` instead of `{certificateOrderName}`. */
export interface CertificateOrderNameParams extends ResourceGroupParams {
  name: string;
}

/** Options accepted by `validateCertificateRegistrationInformation`. */
export interface ValidatePurchaseInformationParams extends SubscriptionParams {
  body: AppServiceCertificateOrder;
}

/** Options accepted by `reissue`. */
export interface ReissueParams extends CertificateOrderParams {
  body: ReissueCertificateOrderRequest;
}

/** Options accepted by `renew`. */
export interface RenewParams extends CertificateOrderParams {
  body: RenewCertificateOrderRequest;
}

/** Options accepted by `resendRequestEmails`. */
export interface ResendRequestEmailsParams extends CertificateOrderParams {
  body: { readonly name?: string };
}

/** Options accepted by `retrieveSiteSeal`. */
export interface RetrieveSiteSealParams extends CertificateOrderParams {
  body: SiteSealRequest;
}

/** Options accepted by `update` (PATCH certificate order). */
export interface UpdateCertificateOrderParams extends CertificateOrderParams {
  body: AppServiceCertificateOrderPatchResource;
}

/** Options accepted by `createOrUpdate` (PUT certificate order). */
export interface CreateOrUpdateCertificateOrderParams extends CertificateOrderParams {
  body: AppServiceCertificateOrder;
}

/** Options accepted by `updateCertificate` (PATCH certificate). */
export interface UpdateCertificateParams extends CertificateParams {
  body: AppServiceCertificatePatchResource;
}

/** Options accepted by `createOrUpdateCertificate` (PUT certificate). */
export interface CreateOrUpdateCertificateParams extends CertificateParams {
  body: AppServiceCertificateResource;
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
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 2_000;

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (!isSafePathSegment(value)) {
    throw new Error(`Unsafe path parameter: ${label}`);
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

/** True once a caller signal has fired (retries and dispatch must stop). */
function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/**
 * Typed client for the Azure App Service Certificate Orders resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const orders = await client.listOrders({ subscriptionId: "sub" });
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
    this.headers = OrchidClient.normalizeHeaders(options.headers ?? {});
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Copy caller headers, dropping prototype-mutating keys and validating CRLF. */
  private static normalizeHeaders(headers: Record<string, string>): Record<string, string> {
    const copy: Record<string, string> = {};
    for (const [key, value] of Object.entries(headers)) {
      if (isDangerousKey(key)) {
        continue;
      }
      copy[assertSafeHeaderValue(key)] = assertSafeHeaderValue(value);
    }
    return copy;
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
      if (isDangerousKey(key)) {
        continue;
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET` all certificate orders in a subscription. */
  async listOrders(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateOrderCollection> {
    return this.request<AppServiceCertificateOrderCollection>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.CertificateRegistration/certificateOrders",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST` validate information for a certificate order. */
  async validatePurchaseInformation(
    params: ValidatePurchaseInformationParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "POST",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.CertificateRegistration/validateCertificateRegistrationInformation",
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET` certificate orders in a resource group. */
  async listOrdersByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateOrderCollection> {
    return this.request<AppServiceCertificateOrderCollection>(
      "GET",
      `${this.rgPath(params)}/certificateOrders`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET` a single certificate order. */
  async getOrder(
    params: CertificateOrderParams,
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateOrder> {
    return this.request<AppServiceCertificateOrder>(
      "GET",
      this.orderPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT` create or update a certificate order. */
  async createOrUpdateOrder(
    params: CreateOrUpdateCertificateOrderParams,
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateOrder> {
    return this.request<AppServiceCertificateOrder>(
      "PUT",
      this.orderPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH` create or update a certificate order. */
  async updateOrder(
    params: UpdateCertificateOrderParams,
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateOrder> {
    return this.request<AppServiceCertificateOrder>(
      "PATCH",
      this.orderPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE` an existing certificate order. */
  async deleteOrder(params: CertificateOrderParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.orderPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET` all certificates associated with a certificate order. */
  async listCertificates(
    params: CertificateOrderParams,
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateCollection> {
    return this.request<AppServiceCertificateCollection>(
      "GET",
      `${this.orderPath(params)}/certificates`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET` the certificate associated with a certificate order. */
  async getCertificate(
    params: CertificateParams,
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateResource> {
    return this.request<AppServiceCertificateResource>(
      "GET",
      this.certificatePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT` create or update a certificate and associate it with a key vault secret. */
  async createOrUpdateCertificate(
    params: CreateOrUpdateCertificateParams,
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateResource> {
    return this.request<AppServiceCertificateResource>(
      "PUT",
      this.certificatePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH` create or update a certificate and associate it with a key vault secret. */
  async updateCertificate(
    params: UpdateCertificateParams,
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateResource> {
    return this.request<AppServiceCertificateResource>(
      "PATCH",
      this.certificatePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE` the certificate associated with a certificate order. */
  async deleteCertificate(params: CertificateParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.certificatePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST` reissue an existing certificate order. */
  async reissue(params: ReissueParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.orderPath(params)}/reissue`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST` renew an existing certificate order. */
  async renew(params: RenewParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.orderPath(params)}/renew`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST` resend the certificate email. */
  async resendEmail(params: CertificateOrderParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.orderPath(params)}/resendEmail`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST` resend the certificate request emails. */
  async resendRequestEmails(params: ResendRequestEmailsParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.orderPath(params)}/resendRequestEmails`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST` retrieve the site seal for a certificate order. */
  async retrieveSiteSeal(params: RetrieveSiteSealParams, options: RequestOptions = {}): Promise<SiteSeal> {
    return this.request<SiteSeal>(
      "POST",
      `${this.orderPath(params)}/retrieveSiteSeal`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST` verify domain ownership for a certificate order. */
  async verifyDomainOwnership(params: CertificateOrderParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.orderPath(params)}/verifyDomainOwnership`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST` retrieve the list of certificate actions. */
  async retrieveCertificateActions(
    params: CertificateOrderNameParams,
    options: RequestOptions = {}
  ): Promise<readonly CertificateOrderAction[]> {
    return this.request<readonly CertificateOrderAction[]>(
      "POST",
      `${this.namePath(params)}/retrieveCertificateActions`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST` retrieve the email history of a certificate order. */
  async retrieveEmailHistory(
    params: CertificateOrderNameParams,
    options: RequestOptions = {}
  ): Promise<readonly CertificateEmail[]> {
    return this.request<readonly CertificateEmail[]>(
      "POST",
      `${this.namePath(params)}/retrieveEmailHistory`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private rgPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.CertificateRegistration"
    );
  }

  private orderPath(params: CertificateOrderParams): string {
    return `${this.rgPath(params)}/certificateOrders/${encodeSegment(params.certificateOrderName, "certificateOrderName")}`;
  }

  private namePath(params: CertificateOrderNameParams): string {
    return `${this.rgPath(params)}/certificateOrders/${encodeSegment(params.name, "name")}`;
  }

  private certificatePath(params: CertificateParams): string {
    return `${this.orderPath(params)}/certificates/${encodeSegment(params.name, "name")}`;
  }

  /** Strip the bearer token from any message that may reach a log or caller. */
  private redactError(error: Error): Error {
    const message = redactSecret(error.message, this.accessToken);
    return message === error.message ? error : new Error(message);
  }

  /** Attempt one request; a retryable failure returns null so the loop can back off. */
  private async attempt<T>(
    method: string,
    path: string,
    url: URL,
    payload: string | undefined,
    attemptIndex: number,
    options: RequestOptions
  ): Promise<{ done: true; value: T } | { done: false; delayMs: number }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    if (isAborted(options.signal)) {
      controller.abort();
    }
    options.signal?.addEventListener("abort", forwardAbort, { once: true });
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, assertSafeHeaderValue(value));
      }
      headers.set("Accept", "application/json");
      if (this.accessToken !== undefined) {
        headers.set("Authorization", `Bearer ${assertSafeHeaderValue(this.accessToken)}`);
      }
      const init: RequestInit = { method, headers, signal: controller.signal };
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
        init.body = payload;
      }

      const response = await this.fetchFn(url, init);
      const text = await response.text();
      const parsed = parseBody(text, response.ok);

      if (response.ok) {
        return { done: true, value: parsed as T };
      }
      if (RETRYABLE_STATUS.has(response.status) && attemptIndex < this.maxRetries && !isAborted(options.signal)) {
        return { done: false, delayMs: this.retryDelay(response, attemptIndex) };
      }
      throw new ApiError(
        redactSecret(`HTTP ${response.status} for ${method} ${path}`, this.accessToken),
        response.status,
        parsed
      );
    } catch (error) {
      if (error instanceof ApiError) {
        throw this.redactError(error);
      }
      const canRetry = attemptIndex < this.maxRetries && !isAborted(options.signal);
      if (canRetry) {
        return { done: false, delayMs: this.baseDelayMs * (attemptIndex + 1) };
      }
      throw error instanceof Error ? this.redactError(error) : error;
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", forwardAbort);
    }
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeJsonValue(body));

    for (let attemptIndex = 0; attemptIndex <= this.maxRetries; attemptIndex += 1) {
      if (isAborted(options.signal)) {
        throw new Error(`Request aborted before dispatch: ${method} ${path}`);
      }
      const outcome = await this.attempt<T>(method, path, url, payload, attemptIndex, options);
      if (outcome.done) {
        return outcome.value;
      }
      await sleep(outcome.delayMs);
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
