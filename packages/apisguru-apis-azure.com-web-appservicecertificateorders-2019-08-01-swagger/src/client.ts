/**
 * Zero-dependency TypeScript SDK for the Azure App Service Certificate Orders
 * Resource Provider.
 *
 * Every operation lives in one compact route table (`METHOD path operationId`)
 * and is dispatched by a single generic request function, which keeps the
 * minified gzipped bundle far below 5 KB. Only Web Standards are used:
 * `fetch`, `URL`, `Headers` and `AbortController`.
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

const SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.CertificateRegistration";
const RG =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CertificateRegistration";
const ORDER = `${RG}/certificateOrders/{certificateOrderName}`;
const CERT = `${ORDER}/certificates/{name}`;
const NAMED = `${RG}/certificateOrders/{name}`;

/** Compact route table, one `METHOD path operationId` entry per OpenAPI operation. */
const ROUTES: readonly string[] = [
  `GET ${SUB}/certificateOrders AppServiceCertificateOrders_List`,
  `POST ${SUB}/validateCertificateRegistrationInformation AppServiceCertificateOrders_ValidatePurchaseInformation`,
  `GET ${RG}/certificateOrders AppServiceCertificateOrders_ListByResourceGroup`,
  `DELETE ${ORDER} AppServiceCertificateOrders_Delete`,
  `GET ${ORDER} AppServiceCertificateOrders_Get`,
  `PATCH ${ORDER} AppServiceCertificateOrders_Update`,
  `PUT ${ORDER} AppServiceCertificateOrders_CreateOrUpdate`,
  `GET ${ORDER}/certificates AppServiceCertificateOrders_ListCertificates`,
  `DELETE ${CERT} AppServiceCertificateOrders_DeleteCertificate`,
  `GET ${CERT} AppServiceCertificateOrders_GetCertificate`,
  `PATCH ${CERT} AppServiceCertificateOrders_UpdateCertificate`,
  `PUT ${CERT} AppServiceCertificateOrders_CreateOrUpdateCertificate`,
  `POST ${ORDER}/reissue AppServiceCertificateOrders_Reissue`,
  `POST ${ORDER}/renew AppServiceCertificateOrders_Renew`,
  `POST ${ORDER}/resendEmail AppServiceCertificateOrders_ResendEmail`,
  `POST ${ORDER}/resendRequestEmails AppServiceCertificateOrders_ResendRequestEmails`,
  `POST ${ORDER}/retrieveSiteSeal AppServiceCertificateOrders_RetrieveSiteSeal`,
  `POST ${ORDER}/verifyDomainOwnership AppServiceCertificateOrders_VerifyDomainOwnership`,
  `POST ${NAMED}/retrieveCertificateActions AppServiceCertificateOrders_RetrieveCertificateActions`,
  `POST ${NAMED}/retrieveEmailHistory AppServiceCertificateOrders_RetrieveCertificateEmailHistory`,
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((route) => {
  const [method = "", path = "", operationId = ""] = route.split(" ");
  return { method, path, operationId };
});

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
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Common shape of every path/query/body parameter bag. */
export interface Params {
  readonly [key: string]: unknown;
}

/** Options accepted by subscription-scoped operations. */
export interface SubscriptionParams extends Params {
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

/** Options accepted by `updateOrder` (PATCH certificate order). */
export interface UpdateCertificateOrderParams extends CertificateOrderParams {
  body: AppServiceCertificateOrderPatchResource;
}

/** Options accepted by `createOrUpdateOrder` (PUT certificate order). */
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

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2019-08-01";
const RETRYABLE = new Set([429, 502, 503, 504]);
const MAX_RETRY_AFTER = 2_000;
const PLACEHOLDER = /\{(\w+)\}/g;

/** Encode exactly one path segment, refusing empty, traversal and separator values. */
function segment(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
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
  private readonly token: string | undefined;
  private readonly headers: Record<string, string>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.token = options.accessToken;
    this.headers = OrchidClient.normalize(options.headers ?? {});
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Copy caller headers, dropping prototype-mutating keys and validating CRLF. */
  private static normalize(headers: Record<string, string>): Record<string, string> {
    const copy: Record<string, string> = {};
    for (const [key, value] of Object.entries(headers)) {
      if (!isDangerousKey(key)) {
        copy[assertSafeHeaderValue(key)] = assertSafeHeaderValue(value);
      }
    }
    return copy;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(base + (path.startsWith("/") ? path : `/${path}`));
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (!isDangerousKey(key) && value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET` all certificate orders in a subscription. */
  listOrders(p: SubscriptionParams, o: RequestOptions = {}): Promise<AppServiceCertificateOrderCollection> {
    return this.op(0, p, o);
  }

  /** `POST` validate information for a certificate order. */
  validatePurchaseInformation(p: ValidatePurchaseInformationParams, o: RequestOptions = {}): Promise<void> {
    return this.op(1, p, o);
  }

  /** `GET` certificate orders in a resource group. */
  listOrdersByResourceGroup(
    p: ResourceGroupParams,
    o: RequestOptions = {}
  ): Promise<AppServiceCertificateOrderCollection> {
    return this.op(2, p, o);
  }

  /** `DELETE` an existing certificate order. */
  deleteOrder(p: CertificateOrderParams, o: RequestOptions = {}): Promise<void> {
    return this.op(3, p, o);
  }

  /** `GET` a single certificate order. */
  getOrder(p: CertificateOrderParams, o: RequestOptions = {}): Promise<AppServiceCertificateOrder> {
    return this.op(4, p, o);
  }

  /** `PATCH` create or update a certificate order. */
  updateOrder(p: UpdateCertificateOrderParams, o: RequestOptions = {}): Promise<AppServiceCertificateOrder> {
    return this.op(5, p, o);
  }

  /** `PUT` create or update a certificate order. */
  createOrUpdateOrder(
    p: CreateOrUpdateCertificateOrderParams,
    o: RequestOptions = {}
  ): Promise<AppServiceCertificateOrder> {
    return this.op(6, p, o);
  }

  /** `GET` all certificates associated with a certificate order. */
  listCertificates(p: CertificateOrderParams, o: RequestOptions = {}): Promise<AppServiceCertificateCollection> {
    return this.op(7, p, o);
  }

  /** `DELETE` the certificate associated with a certificate order. */
  deleteCertificate(p: CertificateParams, o: RequestOptions = {}): Promise<void> {
    return this.op(8, p, o);
  }

  /** `GET` the certificate associated with a certificate order. */
  getCertificate(p: CertificateParams, o: RequestOptions = {}): Promise<AppServiceCertificateResource> {
    return this.op(9, p, o);
  }

  /** `PATCH` create or update a certificate and associate it with a key vault secret. */
  updateCertificate(p: UpdateCertificateParams, o: RequestOptions = {}): Promise<AppServiceCertificateResource> {
    return this.op(10, p, o);
  }

  /** `PUT` create or update a certificate and associate it with a key vault secret. */
  createOrUpdateCertificate(
    p: CreateOrUpdateCertificateParams,
    o: RequestOptions = {}
  ): Promise<AppServiceCertificateResource> {
    return this.op(11, p, o);
  }

  /** `POST` reissue an existing certificate order. */
  reissue(p: ReissueParams, o: RequestOptions = {}): Promise<void> {
    return this.op(12, p, o);
  }

  /** `POST` renew an existing certificate order. */
  renew(p: RenewParams, o: RequestOptions = {}): Promise<void> {
    return this.op(13, p, o);
  }

  /** `POST` resend the certificate email. */
  resendEmail(p: CertificateOrderParams, o: RequestOptions = {}): Promise<void> {
    return this.op(14, p, o);
  }

  /** `POST` resend the certificate request emails. */
  resendRequestEmails(p: ResendRequestEmailsParams, o: RequestOptions = {}): Promise<void> {
    return this.op(15, p, o);
  }

  /** `POST` retrieve the site seal for a certificate order. */
  retrieveSiteSeal(p: RetrieveSiteSealParams, o: RequestOptions = {}): Promise<SiteSeal> {
    return this.op(16, p, o);
  }

  /** `POST` verify domain ownership for a certificate order. */
  verifyDomainOwnership(p: CertificateOrderParams, o: RequestOptions = {}): Promise<void> {
    return this.op(17, p, o);
  }

  /** `POST` retrieve the list of certificate actions. */
  retrieveCertificateActions(
    p: CertificateOrderNameParams,
    o: RequestOptions = {}
  ): Promise<readonly CertificateOrderAction[]> {
    return this.op(18, p, o);
  }

  /** `POST` retrieve the email history of a certificate order. */
  retrieveEmailHistory(p: CertificateOrderNameParams, o: RequestOptions = {}): Promise<readonly CertificateEmail[]> {
    return this.op(19, p, o);
  }

  /** Resolve one route-table entry, fill its path placeholders and dispatch. */
  private async op<T>(index: number, p: Params, o: RequestOptions): Promise<T> {
    const [method = "", template = ""] = (ROUTES[index] ?? "").split(" ");
    const path = template.replace(PLACEHOLDER, (_all, key: string) => segment(p[key], key));
    const version = typeof p.apiVersion === "string" ? p.apiVersion : this.apiVersion;
    return this.send<T>(method, path, { "api-version": version }, p.body, o);
  }

  /** Strip the bearer token from any message that may reach a log or caller. */
  private clean(error: unknown): unknown {
    if (!(error instanceof Error)) {
      return error;
    }
    const message = redactSecret(error.message, this.token);
    return message === error.message ? error : new Error(message);
  }

  /** Dispatch one request, retrying 429/502/503/504 and transport failures. */
  private async send<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeJsonValue(body));
    const caller = options.signal;

    for (let attempt = 0; ; attempt += 1) {
      if (caller?.aborted) {
        throw new Error(`Request aborted before dispatch: ${method} ${path}`);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      caller?.addEventListener("abort", forward, { once: true });
      let delay = this.baseDelayMs * (attempt + 1);
      let retry = false;

      try {
        const headers = new Headers(this.headers);
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${assertSafeHeaderValue(this.token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let data: unknown;
        if (text.length > 0) {
          try {
            data = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", 200, text);
            }
            data = text;
          }
        }

        if (response.ok) {
          return data as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          retry = true;
          const after = Number(response.headers.get("Retry-After") ?? "0");
          if (Number.isFinite(after) && after > 0) {
            delay = Math.min(after * 1000, MAX_RETRY_AFTER);
          }
        } else {
          throw new ApiError(
            redactSecret(`HTTP ${response.status} for ${method} ${path}`, this.token),
            response.status,
            data
          );
        }
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries || caller?.aborted) {
          throw this.clean(error);
        }
        retry = true;
      } finally {
        clearTimeout(timer);
        caller?.removeEventListener("abort", forward);
      }

      if (retry) {
        await sleep(delay);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
