/**
 * Zero-dependency TypeScript SDK for the Azure App Service Certificate Orders
 * management plane
 * (`apisguru-apis-azure.com-web-appservicecertificateorders-2015-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { redactSecret, sanitizeJsonValue } from "./guards";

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

/** Per-call options shared by every operation. */
export interface RequestOptions {
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
  /** Overrides the client `api-version` for a single call. */
  apiVersion?: string;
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

/** Error payload returned by the Azure resource manager. */
export interface ErrorResponse {
  code?: string;
  message?: string;
  target?: string;
  details?: ErrorResponse[];
}

/** SSL certificate details. */
export interface CertificateDetails {
  issuer?: string;
  notAfter?: string;
  notBefore?: string;
  rawData?: string;
  serialNumber?: string;
  signatureAlgorithm?: string;
  subject?: string;
  thumbprint?: string;
  version?: number;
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
  keyVaultId?: string;
  keyVaultSecretName?: string;
  provisioningState?: KeyVaultSecretStatus;
}

/** Certificate product type. */
export type CertificateProductType =
  | "StandardDomainValidatedSsl"
  | "StandardDomainValidatedWildCardSsl";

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

/** Reason a certificate is not renewable at the current moment. */
export type NotRenewableReason =
  | "RegistrationStatusNotSupportedForRenewal"
  | "ExpirationNotInRenewalTimeRange"
  | "SubscriptionNotActive";

/** Action performed on a certificate order. */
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

/** Resource-specific properties of a certificate order. */
export interface AppServiceCertificateOrderProperties {
  appServiceCertificateNotRenewableReasons?: NotRenewableReason[];
  autoRenew?: boolean;
  certificates?: Record<string, AppServiceCertificate>;
  csr?: string;
  distinguishedName?: string;
  domainVerificationToken?: string;
  expirationTime?: string;
  intermediate?: CertificateDetails;
  isPrivateKeyExternal?: boolean;
  keySize?: number;
  lastCertificateIssuanceTime?: string;
  nextAutoRenewalTimeStamp?: string;
  productType?: CertificateProductType;
  provisioningState?: ProvisioningState;
  root?: CertificateDetails;
  serialNumber?: string;
  signedCertificate?: CertificateDetails;
  status?: CertificateOrderStatus;
  validityInYears?: number;
}

/** SSL certificate purchase order. */
export interface AppServiceCertificateOrder {
  id?: string;
  kind?: string;
  location: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
  properties?: AppServiceCertificateOrderProperties;
}

/** ARM resource for a certificate order (PATCH body). */
export interface AppServiceCertificateOrderPatchResource {
  id?: string;
  kind?: string;
  name?: string;
  type?: string;
  properties?: AppServiceCertificateOrderProperties;
}

/** Collection of certificate orders. */
export interface AppServiceCertificateOrderCollection {
  value: AppServiceCertificateOrder[];
  nextLink?: string;
}

/** Key Vault container ARM resource for a certificate (GET/PUT body). */
export interface AppServiceCertificateResource {
  id?: string;
  kind?: string;
  location: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
  properties?: AppServiceCertificate;
}

/** Key Vault container ARM resource for a certificate (PATCH body). */
export interface AppServiceCertificatePatchResource {
  id?: string;
  kind?: string;
  name?: string;
  type?: string;
  properties?: AppServiceCertificate;
}

/** Collection of certificate order certificates. */
export interface AppServiceCertificateCollection {
  value: AppServiceCertificateResource[];
  nextLink?: string;
}

/** Class representing a certificate reissue request. */
export interface ReissueCertificateOrderRequest {
  id?: string;
  kind?: string;
  name?: string;
  type?: string;
  properties?: {
    csr?: string;
    delayExistingRevokeInHours?: number;
    isPrivateKeyExternal?: boolean;
    keySize?: number;
  };
}

/** Class representing a certificate renew request. */
export interface RenewCertificateOrderRequest {
  id?: string;
  kind?: string;
  name?: string;
  type?: string;
  properties?: {
    csr?: string;
    isPrivateKeyExternal?: boolean;
    keySize?: number;
  };
}

/** Identifies an object, used as the resend-request-emails body. */
export interface EmailAddress {
  name?: string;
}

/** Site seal request. */
export interface SiteSealRequest {
  lightTheme?: boolean;
  locale?: string;
}

/** Site seal HTML snippet. */
export interface SiteSeal {
  html: string;
}

/** Certificate email history entry. */
export interface CertificateEmail {
  id?: string;
  kind?: string;
  name?: string;
  type?: string;
  properties?: {
    emailId?: string;
    timeStamp?: string;
  };
}

/** Certificate order action entry. */
export interface CertificateOrderAction {
  id?: string;
  kind?: string;
  name?: string;
  type?: string;
  properties?: {
    createdAt?: string;
    type?: CertificateOrderActionType;
  };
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
const DEFAULT_API_VERSION = "2015-08-01";
const PROVIDER = "/providers/Microsoft.CertificateRegistration";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Maximum accepted header value length. */
const MAX_HEADER_LENGTH = 8_192;

/** Rejects anything that could escape a single URL path segment. */
function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  const lowered = value.toLowerCase();
  if (
    value.includes("..") ||
    value.includes("\\") ||
    /%2e|%2f|%5c|%00/.test(lowered) ||
    /[\u0000-\u001f\u007f]/.test(value)
  ) {
    throw new Error(`Invalid path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Blocks CRLF/header splitting and control characters in a header value. */
function sanitizeHeaderValue(value: string, label = "header"): string {
  if (value.length > MAX_HEADER_LENGTH) {
    throw new Error("Header value too long");
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (!/^[\t\u0020-\u007e\u0080-\u00ff]*$/.test(value)) {
    throw new Error(`Invalid characters in ${label}`);
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
  return sanitizeJsonValue(parsed) as T;
}

function subscriptionPath(subscriptionId: string): string {
  return `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}`;
}

function orderPath(
  resourceGroupName: string,
  certificateOrderName: string,
  subscriptionId: string
): string {
  const group = encodeSegment(resourceGroupName, "resourceGroupName");
  const order = encodeSegment(certificateOrderName, "certificateOrderName");
  return `${subscriptionPath(subscriptionId)}/resourceGroups/${group}${PROVIDER}/certificateOrders/${order}`;
}

function certificatePath(
  resourceGroupName: string,
  certificateOrderName: string,
  name: string,
  subscriptionId: string
): string {
  const certificate = encodeSegment(name, "name");
  return `${orderPath(resourceGroupName, certificateOrderName, subscriptionId)}/certificates/${certificate}`;
}

/**
 * Typed client for the Azure App Service Certificate Orders API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const orders = await client.list("00000000-0000-0000-0000-000000000000");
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
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.includes("..") || relative.includes("\\") || /[\u0000-\u001f]/.test(relative)) {
      throw new Error("Invalid request path");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET` all certificate orders in a subscription. */
  async list(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateOrderCollection> {
    const path = `${subscriptionPath(subscriptionId)}${PROVIDER}/certificateOrders`;
    return this.json<AppServiceCertificateOrderCollection>("GET", path, undefined, options);
  }

  /** `POST` validate information for a certificate order. */
  async validatePurchaseInformation(
    subscriptionId: string,
    body: AppServiceCertificateOrder,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = `${subscriptionPath(subscriptionId)}${PROVIDER}/validateCertificateRegistrationInformation`;
    await this.send("POST", path, body, options);
  }

  /** `GET` certificate orders in a resource group. */
  async listByResourceGroup(
    resourceGroupName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateOrderCollection> {
    const group = encodeSegment(resourceGroupName, "resourceGroupName");
    const path = `${subscriptionPath(subscriptionId)}/resourceGroups/${group}${PROVIDER}/certificateOrders`;
    return this.json<AppServiceCertificateOrderCollection>("GET", path, undefined, options);
  }

  /** `GET` a certificate order. */
  async get(
    resourceGroupName: string,
    certificateOrderName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateOrder> {
    const path = orderPath(resourceGroupName, certificateOrderName, subscriptionId);
    return this.json<AppServiceCertificateOrder>("GET", path, undefined, options);
  }

  /** `PUT` create or update a certificate purchase order. */
  async createOrUpdate(
    resourceGroupName: string,
    certificateOrderName: string,
    subscriptionId: string,
    body: AppServiceCertificateOrder,
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateOrder> {
    const path = orderPath(resourceGroupName, certificateOrderName, subscriptionId);
    return this.json<AppServiceCertificateOrder>("PUT", path, body, options);
  }

  /** `PATCH` create or update a certificate purchase order. */
  async update(
    resourceGroupName: string,
    certificateOrderName: string,
    subscriptionId: string,
    body: AppServiceCertificateOrderPatchResource,
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateOrder> {
    const path = orderPath(resourceGroupName, certificateOrderName, subscriptionId);
    return this.json<AppServiceCertificateOrder>("PATCH", path, body, options);
  }

  /** `DELETE` an existing certificate order. */
  async delete(
    resourceGroupName: string,
    certificateOrderName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = orderPath(resourceGroupName, certificateOrderName, subscriptionId);
    await this.send("DELETE", path, undefined, options);
  }

  /** `GET` all certificates associated with a certificate order. */
  async listCertificates(
    resourceGroupName: string,
    certificateOrderName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateCollection> {
    const path = `${orderPath(resourceGroupName, certificateOrderName, subscriptionId)}/certificates`;
    return this.json<AppServiceCertificateCollection>("GET", path, undefined, options);
  }

  /** `GET` the certificate associated with a certificate order. */
  async getCertificate(
    resourceGroupName: string,
    certificateOrderName: string,
    name: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateResource> {
    const path = certificatePath(resourceGroupName, certificateOrderName, name, subscriptionId);
    return this.json<AppServiceCertificateResource>("GET", path, undefined, options);
  }

  /** `PUT` create or update a certificate associated with a key vault secret. */
  async createOrUpdateCertificate(
    resourceGroupName: string,
    certificateOrderName: string,
    name: string,
    subscriptionId: string,
    body: AppServiceCertificateResource,
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateResource> {
    const path = certificatePath(resourceGroupName, certificateOrderName, name, subscriptionId);
    return this.json<AppServiceCertificateResource>("PUT", path, body, options);
  }

  /** `PATCH` update a certificate associated with a key vault secret. */
  async updateCertificate(
    resourceGroupName: string,
    certificateOrderName: string,
    name: string,
    subscriptionId: string,
    body: AppServiceCertificatePatchResource,
    options: RequestOptions = {}
  ): Promise<AppServiceCertificateResource> {
    const path = certificatePath(resourceGroupName, certificateOrderName, name, subscriptionId);
    return this.json<AppServiceCertificateResource>("PATCH", path, body, options);
  }

  /** `DELETE` the certificate associated with a certificate order. */
  async deleteCertificate(
    resourceGroupName: string,
    certificateOrderName: string,
    name: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = certificatePath(resourceGroupName, certificateOrderName, name, subscriptionId);
    await this.send("DELETE", path, undefined, options);
  }

  /** `POST` reissue an existing certificate order. */
  async reissue(
    resourceGroupName: string,
    certificateOrderName: string,
    subscriptionId: string,
    body: ReissueCertificateOrderRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = `${orderPath(resourceGroupName, certificateOrderName, subscriptionId)}/reissue`;
    await this.send("POST", path, body, options);
  }

  /** `POST` renew an existing certificate order. */
  async renew(
    resourceGroupName: string,
    certificateOrderName: string,
    subscriptionId: string,
    body: RenewCertificateOrderRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = `${orderPath(resourceGroupName, certificateOrderName, subscriptionId)}/renew`;
    await this.send("POST", path, body, options);
  }

  /** `POST` resend the certificate email. */
  async resendEmail(
    resourceGroupName: string,
    certificateOrderName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = `${orderPath(resourceGroupName, certificateOrderName, subscriptionId)}/resendEmail`;
    await this.send("POST", path, undefined, options);
  }

  /** `POST` resend the certificate request emails. */
  async resendRequestEmails(
    resourceGroupName: string,
    certificateOrderName: string,
    subscriptionId: string,
    body: EmailAddress,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = `${orderPath(resourceGroupName, certificateOrderName, subscriptionId)}/resendRequestEmails`;
    await this.send("POST", path, body, options);
  }

  /** `POST` retrieve the site seal for a certificate order. */
  async retrieveSiteSeal(
    resourceGroupName: string,
    certificateOrderName: string,
    subscriptionId: string,
    body: SiteSealRequest,
    options: RequestOptions = {}
  ): Promise<SiteSeal> {
    const path = `${orderPath(resourceGroupName, certificateOrderName, subscriptionId)}/retrieveSiteSeal`;
    return this.json<SiteSeal>("POST", path, body, options);
  }

  /** `POST` verify the domain ownership for a certificate order. */
  async verifyDomainOwnership(
    resourceGroupName: string,
    certificateOrderName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = `${orderPath(resourceGroupName, certificateOrderName, subscriptionId)}/verifyDomainOwnership`;
    await this.send("POST", path, undefined, options);
  }

  /** `POST` retrieve the list of certificate actions. */
  async retrieveCertificateActions(
    resourceGroupName: string,
    name: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<CertificateOrderAction[]> {
    const order = encodeSegment(name, "name");
    const path = `${orderPath(resourceGroupName, order, subscriptionId)}/retrieveCertificateActions`;
    return this.json<CertificateOrderAction[]>("POST", path, undefined, options);
  }

  /** `POST` retrieve the certificate email history. */
  async retrieveCertificateEmailHistory(
    resourceGroupName: string,
    name: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<CertificateEmail[]> {
    const order = encodeSegment(name, "name");
    const path = `${orderPath(resourceGroupName, order, subscriptionId)}/retrieveEmailHistory`;
    return this.json<CertificateEmail[]>("POST", path, undefined, options);
  }

  private async json<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, path, body, options);
    return decode<T>(await response.text());
  }

  private async send(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<Response> {
    const url = this.buildUrl(path, {
      "api-version": sanitizeHeaderValue(options.apiVersion ?? this.apiVersion, "api-version"),
    });
    const serializedBody = body === undefined ? undefined : JSON.stringify(sanitizeJsonValue(body));

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => {
        controller.abort();
      };
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(
            sanitizeHeaderValue(key, "header name"),
            sanitizeHeaderValue(value, "header value")
          );
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set(
            "Authorization",
            `Bearer ${sanitizeHeaderValue(this.accessToken, "access token")}`
          );
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (serializedBody !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = serializedBody;
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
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
        const message = error instanceof Error ? error.message : "Request failed";
        throw new Error(redactSecret(message, this.accessToken));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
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
