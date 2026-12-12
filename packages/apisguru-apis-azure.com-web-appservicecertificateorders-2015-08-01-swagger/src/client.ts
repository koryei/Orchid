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

const P = "/subscriptions/{subscriptionId}";
const O = "/providers/Microsoft.CertificateRegistration/certificateOrders";
const G = `${P}/resourceGroups/{resourceGroupName}`;
const GO = `${G}${O}`;
const ORDER = `${GO}/{certificateOrderName}`;
const CERT = `${ORDER}/certificates/{name}`;
const NAMED = `${GO}/{name}`;

/** Path prefixes shared by the operations of the document. */
const BASES: readonly string[] = [P, `${P}${O}`, GO, ORDER, CERT, NAMED];

/**
 * `[name, HTTP method, base index, suffix, placeholder order, has body]`.
 *
 * The placeholder order is a string of argument indexes: for `"201"` the first
 * `{placeholder}` of the path is the third argument, the second is the first
 * and the third is the second.
 */
type Route = readonly [
  name: string,
  method: string,
  base: number,
  suffix: string,
  order: string,
  body: boolean,
];

const ROUTES: readonly Route[] = [
  ["list", "GET", 1, "", "0", false],
  [
    "validatePurchaseInformation",
    "POST",
    0,
    O.replace("certificateOrders", "validateCertificateRegistrationInformation"),
    "0",
    true,
  ],
  ["listByResourceGroup", "GET", 2, "", "10", false],
  ["delete", "DELETE", 3, "", "201", false],
  ["get", "GET", 3, "", "201", false],
  ["update", "PATCH", 3, "", "201", true],
  ["createOrUpdate", "PUT", 3, "", "201", true],
  ["listCertificates", "GET", 3, "/certificates", "201", false],
  ["deleteCertificate", "DELETE", 4, "", "3012", false],
  ["getCertificate", "GET", 4, "", "3012", false],
  ["updateCertificate", "PATCH", 4, "", "3012", true],
  ["createOrUpdateCertificate", "PUT", 4, "", "3012", true],
  ["reissue", "POST", 3, "/reissue", "201", true],
  ["renew", "POST", 3, "/renew", "201", true],
  ["resendEmail", "POST", 3, "/resendEmail", "201", false],
  ["resendRequestEmails", "POST", 3, "/resendRequestEmails", "201", true],
  ["retrieveSiteSeal", "POST", 3, "/retrieveSiteSeal", "201", true],
  ["verifyDomainOwnership", "POST", 3, "/verifyDomainOwnership", "201", false],
  ["retrieveCertificateActions", "POST", 5, "/retrieveCertificateActions", "201", false],
  ["retrieveCertificateEmailHistory", "POST", 5, "/retrieveEmailHistory", "201", false],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([, method, base, suffix]) => {
  const path = `${BASES[base] ?? ""}${suffix}`;
  return { method, path, operationId: `${method} ${path}` };
});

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
const RETRYABLE_STATUS = [429, 502, 503, 504];

/** Maximum accepted header value length. */
const MAX_HEADER_LENGTH = 8_192;

/** Rejects anything that could escape a single URL path segment. */
function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (
    value.includes("..") ||
    value.includes("\\") ||
    /%2e|%2f|%5c|%00/.test(value.toLowerCase()) ||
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

/** Arguments without a body: path parameters, then options. */
type NoBody = [string, string, string, RequestOptions?];

/** Arguments with a body: path parameters, body, options. */
type WithBody<B> = [string, string, string, B, RequestOptions?];

/** Four-segment certificate operations without a body. */
type CertNoBody = [string, string, string, string, RequestOptions?];

/** Four-segment certificate operations with a body. */
type CertWithBody<B> = [string, string, string, string, B, RequestOptions?];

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

  /**
   * Dispatches one route of the table. Arguments are the path parameters in
   * placeholder order, then the body (only for body routes), then options.
   */
  async call<T>(index: number, a: readonly unknown[]): Promise<T> {
    const route = ROUTES[index];
    if (route === undefined) {
      throw new Error(`Unknown operation index: ${index}`);
    }
    const order = route[4];
    let i = 0;
    const path = `${BASES[route[2]] ?? ""}${route[3]}`.replace(/\{(\w+)\}/g, (_match, key: string) => {
      const value = a[Number(order[i] ?? "0")];
      i += 1;
      return encodeSegment(typeof value === "string" ? value : "", key);
    });
    const body = route[5] ? a[order.length] : undefined;
    const options = a[order.length + (route[5] ? 1 : 0)] as RequestOptions | undefined;
    const response = await this.send(route[1], path, body, options ?? {});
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
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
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

/** Typed surface of every operation, bound to the compact route table. */
export interface OrchidClient {
  list(...a: [string, RequestOptions?]): Promise<AppServiceCertificateOrderCollection>;
  validatePurchaseInformation(
    ...a: [string, AppServiceCertificateOrder, RequestOptions?]
  ): Promise<void>;
  listByResourceGroup(
    ...a: [string, string, RequestOptions?]
  ): Promise<AppServiceCertificateOrderCollection>;
  get(...a: NoBody): Promise<AppServiceCertificateOrder>;
  createOrUpdate(...a: WithBody<AppServiceCertificateOrder>): Promise<AppServiceCertificateOrder>;
  update(
    ...a: WithBody<AppServiceCertificateOrderPatchResource>
  ): Promise<AppServiceCertificateOrder>;
  delete(...a: NoBody): Promise<void>;
  listCertificates(...a: NoBody): Promise<AppServiceCertificateCollection>;
  getCertificate(...a: CertNoBody): Promise<AppServiceCertificateResource>;
  createOrUpdateCertificate(
    ...a: CertWithBody<AppServiceCertificateResource>
  ): Promise<AppServiceCertificateResource>;
  updateCertificate(
    ...a: CertWithBody<AppServiceCertificatePatchResource>
  ): Promise<AppServiceCertificateResource>;
  deleteCertificate(...a: CertNoBody): Promise<void>;
  reissue(...a: WithBody<ReissueCertificateOrderRequest>): Promise<void>;
  renew(...a: WithBody<RenewCertificateOrderRequest>): Promise<void>;
  resendEmail(...a: NoBody): Promise<void>;
  resendRequestEmails(...a: WithBody<EmailAddress>): Promise<void>;
  retrieveSiteSeal(...a: WithBody<SiteSealRequest>): Promise<SiteSeal>;
  verifyDomainOwnership(...a: NoBody): Promise<void>;
  retrieveCertificateActions(...a: NoBody): Promise<CertificateOrderAction[]>;
  retrieveCertificateEmailHistory(...a: NoBody): Promise<CertificateEmail[]>;
}

for (const [index, [name]] of ROUTES.entries()) {
  (OrchidClient.prototype as unknown as Record<string, unknown>)[name] = function (
    this: OrchidClient,
    ...a: unknown[]
  ): Promise<unknown> {
    return this.call(index, a);
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
