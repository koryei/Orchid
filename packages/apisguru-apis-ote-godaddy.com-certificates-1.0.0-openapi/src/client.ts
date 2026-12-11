/**
 * Zero-dependency TypeScript SDK for the GoDaddy Certificates API
 * (`apisguru-apis-ote-godaddy.com-certificates-1.0.0-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * All caller supplied identifiers, headers and payloads are hardened against
 * SSRF, path traversal, prototype pollution, CRLF injection, ReDoS and
 * oversized payloads before they reach the network.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document (25 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1/certificates", operationId: "certificate_create" },
  { method: "POST", path: "/v1/certificates/validate", operationId: "certificate_validate" },
  { method: "GET", path: "/v1/certificates/{certificateId}", operationId: "certificate_get" },
  { method: "GET", path: "/v1/certificates/{certificateId}/actions", operationId: "certificate_action_retrieve" },
  { method: "DELETE", path: "/v1/certificates/{certificateId}/callback", operationId: "certificate_callback_delete" },
  { method: "GET", path: "/v1/certificates/{certificateId}/callback", operationId: "certificate_callback_get" },
  { method: "PUT", path: "/v1/certificates/{certificateId}/callback", operationId: "certificate_callback_replace" },
  { method: "POST", path: "/v1/certificates/{certificateId}/cancel", operationId: "certificate_cancel" },
  { method: "GET", path: "/v1/certificates/{certificateId}/download", operationId: "certificate_download" },
  { method: "GET", path: "/v1/certificates/{certificateId}/email/history", operationId: "certificate_email_history" },
  {
    method: "POST",
    path: "/v1/certificates/{certificateId}/email/resend/{emailAddress}",
    operationId: "certificate_alternate_email_address",
  },
  {
    method: "POST",
    path: "/v1/certificates/{certificateId}/email/{emailId}/resend",
    operationId: "certificate_resend_email",
  },
  {
    method: "POST",
    path: "/v1/certificates/{certificateId}/email/{emailId}/resend/{emailAddress}",
    operationId: "certificate_resend_email_address",
  },
  { method: "POST", path: "/v1/certificates/{certificateId}/reissue", operationId: "certificate_reissue" },
  { method: "POST", path: "/v1/certificates/{certificateId}/renew", operationId: "certificate_renew" },
  { method: "POST", path: "/v1/certificates/{certificateId}/revoke", operationId: "certificate_revoke" },
  { method: "GET", path: "/v1/certificates/{certificateId}/siteSeal", operationId: "certificate_siteseal_get" },
  {
    method: "POST",
    path: "/v1/certificates/{certificateId}/verifyDomainControl",
    operationId: "certificate_verifydomaincontrol",
  },
  { method: "GET", path: "/v2/certificates", operationId: "certificate_get_entitlement" },
  { method: "GET", path: "/v2/certificates/download", operationId: "certificate_download_entitlement" },
  {
    method: "GET",
    path: "/v2/customers/{customerId}/certificates",
    operationId: "getCustomerCertificatesByCustomerId",
  },
  {
    method: "GET",
    path: "/v2/customers/{customerId}/certificates/acme/externalAccountBinding",
    operationId: "getAcmeExternalAccountBinding",
  },
  {
    method: "GET",
    path: "/v2/customers/{customerId}/certificates/{certificateId}",
    operationId: "getCertificateDetailByCertIdentifier",
  },
  {
    method: "GET",
    path: "/v2/customers/{customerId}/certificates/{certificateId}/domainVerifications",
    operationId: "getDomainInformationByCertificateId",
  },
  {
    method: "GET",
    path: "/v2/customers/{customerId}/certificates/{certificateId}/domainVerifications/{domain}",
    operationId: "getDomainDetailsByDomain",
  },
];

/** Minimal fetch signature the SDK depends on (a Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  /** Caller cancellation signal, combined with the per-attempt timeout. */
  signal?: AbortSignal;
}

/** Per-call options for operations that accept the `X-Market-Id` header. */
export interface MarketOptions extends RequestOptions {
  /** Locale used for communications such as emails and error messages. */
  marketId?: string;
}

/** Constructor options for {@link CertificatesClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://api.ote-godaddy.com`. */
  baseUrl?: string;
  /** GoDaddy API key/secret pair, sent as `Authorization: sso-key <value>`. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Certificate product identifiers. */
export type ProductType =
  | "DV_SSL"
  | "DV_WILDCARD_SSL"
  | "EV_SSL"
  | "OV_CS"
  | "OV_DS"
  | "OV_SSL"
  | "OV_WILDCARD_SSL"
  | "UCC_DV_SSL"
  | "UCC_EV_SSL"
  | "UCC_OV_SSL";

/** Certificate product identifiers used by the v2 read models. */
export type CertificateTypeV2 =
  | "DV_SSL"
  | "DV_WILDCARD_SSL"
  | "EV_SSL"
  | "OV_CODE_SIGNING"
  | "OV_DRIVER_SIGNING"
  | "OV_SSL"
  | "OV_WILDCARD_SSL"
  | "UCC_DV_SSL"
  | "UCC_EV_SSL"
  | "UCC_OV_SSL";

/** Root chain selection. */
export type RootType = "GODADDY_SHA_1" | "GODADDY_SHA_2" | "STARFIELD_SHA_1" | "STARFIELD_SHA_2";

/** Number of subject alternative names purchased with a UCC product. */
export type SlotSize = "FIVE" | "TEN" | "FIFTEEN" | "TWENTY" | "THIRTY" | "FOURTY" | "FIFTY" | "ONE_HUNDRED";

/** Lifecycle status of a certificate order. */
export type CertificateStatus =
  | "PENDING_ISSUANCE"
  | "ISSUED"
  | "REVOKED"
  | "CANCELED"
  | "DENIED"
  | "PENDING_REVOCATION"
  | "PENDING_REKEY"
  | "UNUSED"
  | "EXPIRED";

/** Revocation reasons accepted by the certificate authority. */
export type RevokeReason =
  | "AFFILIATION_CHANGED"
  | "CESSATION_OF_OPERATION"
  | "KEY_COMPROMISE"
  | "PRIVILEGE_WITHDRAWN"
  | "SUPERSEDED";

/** Requestor contact details. */
export interface CertificateContact {
  nameFirst: string;
  nameLast: string;
  email: string;
  phone: string;
  jobTitle?: string;
  nameMiddle?: string;
  suffix?: string;
}

/** Postal address of the organization that owns the common name. */
export interface CertificateAddress {
  address1: string;
  country: string;
  address2?: string;
  city?: string;
  postalCode?: string;
  state?: string;
}

/** Organization details supplied when ordering a certificate. */
export interface CertificateOrganizationCreate {
  name: string;
  phone: string;
  address?: CertificateAddress;
  assumedName?: string;
  registrationAgent?: string;
  registrationNumber?: string;
}

/** Jurisdiction in which the organization is registered. */
export interface JurisdictionOfIncorporation {
  country: string;
  city?: string;
  county?: string;
  state?: string;
}

/** Organization details returned with an issued certificate. */
export interface CertificateOrganization {
  name: string;
  phone: string;
  address: CertificateAddress;
  assumedName?: string;
  jurisdictionOfIncorporation?: JurisdictionOfIncorporation;
  registrationAgent?: string;
  registrationNumber?: string;
}

/** Payload accepted by `POST /v1/certificates` and `/v1/certificates/validate`. */
export interface CertificateCreate {
  csr: string;
  productType: ProductType;
  period: number;
  contact: CertificateContact;
  callbackUrl?: string;
  commonName?: string;
  intelVPro?: boolean;
  organization?: CertificateOrganizationCreate;
  rootType?: RootType;
  slotSize?: SlotSize;
  subjectAlternativeNames?: string[];
}

/** Payload accepted by `POST /v1/certificates/{certificateId}/reissue`. */
export interface CertificateReissue {
  callbackUrl?: string;
  commonName?: string;
  csr?: string;
  delayExistingRevoke?: number;
  forceDomainRevetting?: string[];
  rootType?: RootType;
  subjectAlternativeNames?: string[];
}

/** Payload accepted by `POST /v1/certificates/{certificateId}/renew`. */
export interface CertificateRenew {
  callbackUrl?: string;
  commonName?: string;
  csr?: string;
  period?: number;
  rootType?: RootType;
  subjectAlternativeNames?: string[];
}

/** Payload accepted by `POST /v1/certificates/{certificateId}/revoke`. */
export interface CertificateRevoke {
  reason: RevokeReason;
}

/** Subject alternative name plus its vetting state. */
export interface SubjectAlternativeNameDetails {
  subjectAlternativeName: string;
  status: "PENDING" | "INVALID" | "COMPLETED" | "FRAUD";
}

/** Certificate order summary returned by the v1 read endpoints. */
export interface Certificate {
  certificateId: string;
  status: CertificateStatus;
  contact: CertificateContact;
  period: number;
  createdAt: string;
  productType: ProductType;
  commonName?: string;
  deniedReason?: string;
  organization?: CertificateOrganization;
  progress?: number;
  revokedAt?: string;
  rootType?: RootType;
  serialNumber?: string;
  serialNumberHex?: string;
  slotSize?: SlotSize;
  subjectAlternativeNames?: SubjectAlternativeNameDetails[];
  validEnd?: string;
  validStart?: string;
}

/** Stateful lifecycle action recorded for a certificate. */
export interface CertificateAction {
  type:
    | "CERTIFICATE_ISSUED"
    | "CERTIFICATE_ORDER_CANCELED"
    | "CERTIFICATE_ORDER_CREATED"
    | "CERTIFICATE_REVOKED"
    | "DOMAIN_VALIDATION_COMPLETE"
    | "FRAUD_DETECTED"
    | "ORG_NAME_CHANGE"
    | "ORG_VALIDATION_COMPLETE"
    | "SAN_DROP";
  createdAt: string;
}

/** Identifier returned when an order is accepted. */
export interface CertificateIdentifier {
  certificateId: string;
}

/** Registered webhook used for stateful action callbacks. */
export interface CertificateCallback {
  callbackUrl: string;
}

/** PEM encoded certificate chain. */
export interface PEMCertificates {
  certificate: string;
  cross?: string;
  intermediate?: string;
  root?: string;
}

/** Downloadable certificate bundle. */
export interface CertificateBundle {
  serialNumber: string;
  pems: PEMCertificates;
}

/** One entry of the certificate email history. */
export interface CertificateEmailHistory {
  id: number;
  accountId: number;
  templateType: string;
  fromType: string;
  recipients: string;
  body: string;
  dateEntered: string;
  subject: string;
}

/** Site seal markup for an issued certificate. */
export interface CertificateSiteSeal {
  html: string;
}

/** Pagination links of a paged v2 collection. */
export interface Pagination {
  first?: string;
  last?: string;
  next?: string;
  previous?: string;
  total?: number;
}

/** Certificate summary returned by the v2 customer listing. */
export interface CertificateSummaryV2 {
  certificateId: string;
  commonName: string;
  period: number;
  type: CertificateTypeV2;
  createdAt: string;
  status: CertificateStatus;
  completedAt?: string;
  renewalAvailable?: boolean;
  revokedAt?: string;
  serialNumber?: string;
  slotSize?: SlotSize;
  subjectAlternativeNames?: string[];
  validEndAt?: string;
  validStartAt?: string;
}

/** Paged certificate summaries plus pagination links. */
export interface CertificateSummariesV2 {
  certificates: CertificateSummaryV2[];
  pagination: Pagination;
}

/** Detailed certificate view returned by the v2 read endpoints. */
export interface CertificateDetailV2 {
  certificateId: string;
  commonName: string;
  period: number;
  type: CertificateTypeV2;
  status: CertificateStatus;
  createdAt: string;
  contact: CertificateContact;
  completedAt?: string;
  csr?: string;
  deniedReason?: string;
  organization?: CertificateOrganization;
  progress?: number;
  renewalAvailable?: boolean;
  revokedAt?: string;
  rootType?: RootType;
  serialNumber?: string;
  serialNumberHex?: string;
  slotSize?: SlotSize;
  subjectAlternativeNames?: string[];
  validEndAt?: string;
  validStartAt?: string;
}

/** Domain verification state of a certificate request. */
export interface DomainVerificationSummary {
  domain: string;
  domainEntityId: number;
  status:
    | "COMPLETED"
    | "FAILED_VERIFICATION"
    | "VERIFIED_POSSIBLE_FRAUD"
    | "DROPPED"
    | "DROPPED_CERTIFICATE_AUTHORITY_AUTHORIZATION"
    | "DROPPED_GOOGLE_SAFE_BROWSING"
    | "INVALID"
    | "AWAITING"
    | "PENDING_POSSIBLE_FRAUD"
    | "REVOKED_CERTIFICATE";
  createdAt: string;
  modifiedAt: string;
  type:
    | "DOMAIN_CONTROL_EMAIL"
    | "AUTO_GENERATED_DOMAIN_ACCESS_EMAIL_ADMIN"
    | "AUTO_GENERATED_DOMAIN_ACCESS_EMAIL_ADMINSTRATOR"
    | "AUTO_GENERATED_DOMAIN_ACCESS_EMAIL_HOST_MASTER"
    | "AUTO_GENERATED_DOMAIN_ACCESS_EMAIL_POST_MASTER"
    | "AUTO_GENERATED_DOMAIN_ACCESS_EMAIL_WEB_MASTER"
    | "DOMAIN_ACCESS_EMAIL"
    | "DOMAIN_ACCESS_LETTER"
    | "DOMAIN_ZONE_CONTROL"
    | "MANUAL_DOMAIN_ACCESS_EMAIL"
    | "PREVIOUS_DOMAIN_ACCESS_EMAIL"
    | "REGISTRATION_AUTHORITY_DOMAIN_ACCESS_LETTER"
    | "REGISTRATION_AUTHORITY_DOMAIN_ZONE_CONTROL"
    | "REGISTRATION_AUTHORITY_OVERRIDE"
    | "REGISTRATION_AUTHORITY_WEBSITE_CONTROL"
    | "CUSTOMER_OWNED"
    | "WEBSITE_CONTROL";
  usage: "COMMON_NAME" | "SUBJECT_ALTERNATIVE_NAME";
  dceToken?: string;
}

/** Certificate Authority Authorization lookup result for one domain. */
export interface CertificateAuthorityAuthorization {
  completedAt?: string;
  queryPaths?: string[];
  recommendations?: (
    | "ADD_CA_TO_CAA"
    | "CREATE_TARGET_DOMAIN_CAA"
    | "DISABLE_DNSSEC"
    | "FIX_CRITICAL_TAG"
    | "VALIDATE_SOA"
  )[];
  status?:
    | "PENDING"
    | "REMOVED_DNS_ERROR"
    | "REMOVED_DNSSEC_ENABLED"
    | "REMOVED_NOT_FOUND_CA"
    | "REMOVED_UNKNOWN_CRITICAL_TAG"
    | "SUCCESS_CAA"
    | "SUCCESS_DNSSEC";
}

/** Domain verification detail, including CAA information. */
export interface DomainVerificationDetail extends DomainVerificationSummary {
  certificateAuthorityAuthorization?: CertificateAuthorityAuthorization;
}

/** ACME external account binding credentials. */
export interface ExternalAccountBinding {
  directoryUrl: string;
  keyId: string;
  hmacKey: string;
}

/** Query filters for the paged v2 customer certificate listing. */
export interface PaginationParams {
  /** Maximum number of items to return. */
  limit?: number;
  /** Number of results to skip. */
  offset?: number;
}

/** Site seal options. */
export interface SiteSealParams {
  /** Visual theme of the seal (default `LIGHT`). */
  theme?: "DARK" | "LIGHT";
  /** Locale used for the seal text and verification page (default `en`). */
  locale?: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

/** Options forwarded to the low level request pipeline. */
interface SendOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string | undefined>;
  signal?: AbortSignal;
}

const DEFAULT_BASE_URL = "https://api.ote-godaddy.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_BODY_BYTES = 1_048_576;
const MAX_DEPTH = 12;
const MAX_PATH_PARAM_LENGTH = 512;
const MAX_QUERY_VALUE_LENGTH = 8_192;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const UNSAFE_SEGMENT = /(\.\.|%2e|%2f|%5c|\\|[\0\r\n])/i;
const CONTROL_CHARS = /[\0\r\n]/;
const REDACTED = "[REDACTED]";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Reject CRLF/NUL sequences so header values cannot inject extra headers. */
function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Validate a header name and its value before it reaches `Headers`. */
function sanitizeHeader(name: string, value: string): [string, string] {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  return [name, sanitizeHeaderValue(value)];
}

/** Remove credentials from any text that may be surfaced to a caller or log. */
function redact(text: string, secret?: string): string {
  let out = text
    .replace(/sso-key\s+\S+/gi, `sso-key ${REDACTED}`)
    .replace(/\b(bearer|basic)\s+\S+/gi, `$1 ${REDACTED}`);
  if (secret !== undefined && secret.length >= 4) {
    out = out.split(secret).join(REDACTED);
  }
  return out;
}

/** Deep-redact every string of a response body before it is stored on an error. */
function redactDeep(value: unknown, secret?: string, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    return REDACTED;
  }
  if (typeof value === "string") {
    return redact(value, secret);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactDeep(item, secret, depth + 1));
  }
  if (isRecord(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (DANGEROUS_KEYS.has(key)) {
        continue;
      }
      out[key] = redactDeep(item, secret, depth + 1);
    }
    return out;
  }
  return value;
}

/** Strip prototype-polluting keys and bound nesting depth of an outgoing payload. */
function sanitizePayload(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Request body exceeds maximum nesting depth");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizePayload(item, depth + 1));
  }
  if (isRecord(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (DANGEROUS_KEYS.has(key)) {
        continue;
      }
      out[key] = sanitizePayload(item, depth + 1);
    }
    return out;
  }
  return value;
}

/** Serialize a request body after sanitizing it and enforcing the size ceiling. */
function serializeBody(body: unknown): string {
  const text = JSON.stringify(sanitizePayload(body));
  if (text === undefined) {
    throw new Error("Request body is not serializable");
  }
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
    throw new Error("Request body exceeds the 1 MiB limit");
  }
  return text;
}

/** Validate and encode one path parameter, blocking traversal and separator tricks. */
function sanitizePathParam(name: string, value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (UNSAFE_SEGMENT.test(raw)) {
    throw new Error(`Path traversal blocked in path parameter: ${name}`);
  }
  return encodeURIComponent(raw);
}

/** Apply validated query parameters, rejecting polluted keys and header injection. */
function applyQuery(url: URL, query?: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    if (DANGEROUS_KEYS.has(key)) {
      throw new Error(`Prototype pollution blocked in query parameter: ${key}`);
    }
    if (!HEADER_NAME.test(key)) {
      throw new Error(`Invalid query parameter name: ${key}`);
    }
    if (value === undefined || value === null || value === "") {
      continue;
    }
    const text = String(value);
    if (CONTROL_CHARS.test(text)) {
      throw new Error(`Invalid CRLF sequence in query parameter: ${key}`);
    }
    if (text.length > MAX_QUERY_VALUE_LENGTH) {
      throw new Error(`Query parameter too long: ${key}`);
    }
    url.searchParams.set(key, text);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return sanitizePathParam(key, value);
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

function toApiError(status: number, method: string, path: string, body: unknown, secret?: string): ApiError {
  const code = isRecord(body) && typeof body.code === "string" ? body.code : undefined;
  const message =
    isRecord(body) && typeof body.message === "string" ? body.message : `HTTP ${status} for ${method} ${path}`;
  return new ApiError(redact(message, secret), status, redactDeep(body, secret), code);
}

/**
 * Typed client for the GoDaddy Certificates API.
 *
 * @example
 * const client = new CertificatesClient({ apiKey: process.env.GODADDY_SSO_KEY });
 */
export class CertificatesClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (/(^|\/)\.\.?(\/|$)/.test(relative) || relative.includes("\\")) {
      throw new Error("Path traversal blocked in request path");
    }
    const baseUrl = new URL(base);
    if (baseUrl.username.length > 0 || baseUrl.password.length > 0) {
      throw new Error("Credentials in base URL are not allowed");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    applyQuery(url, query);
    return url;
  }

  /** `POST /v1/certificates` - create a pending order for certificate. */
  certificateCreate(body: CertificateCreate, options: MarketOptions = {}): Promise<CertificateIdentifier> {
    return this.send<CertificateIdentifier>("POST", "/v1/certificates", {
      body,
      headers: { "X-Market-Id": options.marketId },
      signal: options.signal,
    });
  }

  /** `POST /v1/certificates/validate` - validate a pending order for certificate. */
  certificateValidate(body: CertificateCreate, options: MarketOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v1/certificates/validate", {
      body,
      headers: { "X-Market-Id": options.marketId },
      signal: options.signal,
    });
  }

  /** `GET /v1/certificates/{certificateId}` - retrieve certificate details. */
  certificateGet(certificateId: string, options: RequestOptions = {}): Promise<Certificate> {
    return this.send<Certificate>("GET", "/v1/certificates/{certificateId}", {
      pathParams: { certificateId },
      signal: options.signal,
    });
  }

  /** `GET /v1/certificates/{certificateId}/actions` - retrieve all certificate actions. */
  certificateActionRetrieve(certificateId: string, options: RequestOptions = {}): Promise<CertificateAction[]> {
    return this.send<CertificateAction[]>("GET", "/v1/certificates/{certificateId}/actions", {
      pathParams: { certificateId },
      signal: options.signal,
    });
  }

  /** `DELETE /v1/certificates/{certificateId}/callback` - unregister system callback. */
  certificateCallbackDelete(certificateId: string, options: RequestOptions = {}): Promise<void> {
    return this.send<void>("DELETE", "/v1/certificates/{certificateId}/callback", {
      pathParams: { certificateId },
      signal: options.signal,
    });
  }

  /** `GET /v1/certificates/{certificateId}/callback` - retrieve the callback url. */
  certificateCallbackGet(certificateId: string, options: RequestOptions = {}): Promise<CertificateCallback> {
    return this.send<CertificateCallback>("GET", "/v1/certificates/{certificateId}/callback", {
      pathParams: { certificateId },
      signal: options.signal,
    });
  }

  /** `PUT /v1/certificates/{certificateId}/callback` - register or replace the callback url. */
  certificateCallbackReplace(
    certificateId: string,
    callbackUrl: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>("PUT", "/v1/certificates/{certificateId}/callback", {
      pathParams: { certificateId },
      query: { callbackUrl },
      signal: options.signal,
    });
  }

  /** `POST /v1/certificates/{certificateId}/cancel` - cancel a pending certificate. */
  certificateCancel(certificateId: string, options: RequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v1/certificates/{certificateId}/cancel", {
      pathParams: { certificateId },
      signal: options.signal,
    });
  }

  /** `GET /v1/certificates/{certificateId}/download` - download certificate. */
  certificateDownload(certificateId: string, options: RequestOptions = {}): Promise<CertificateBundle> {
    return this.send<CertificateBundle>("GET", "/v1/certificates/{certificateId}/download", {
      pathParams: { certificateId },
      signal: options.signal,
    });
  }

  /** `GET /v1/certificates/{certificateId}/email/history` - retrieve email history. */
  certificateEmailHistory(certificateId: string, options: RequestOptions = {}): Promise<CertificateEmailHistory> {
    return this.send<CertificateEmailHistory>("GET", "/v1/certificates/{certificateId}/email/history", {
      pathParams: { certificateId },
      signal: options.signal,
    });
  }

  /** `POST /v1/certificates/{certificateId}/email/resend/{emailAddress}` - add alternate email address. */
  certificateAlternateEmailAddress(
    certificateId: string,
    emailAddress: string,
    options: RequestOptions = {}
  ): Promise<CertificateEmailHistory> {
    return this.send<CertificateEmailHistory>(
      "POST",
      "/v1/certificates/{certificateId}/email/resend/{emailAddress}",
      { pathParams: { certificateId, emailAddress }, signal: options.signal }
    );
  }

  /** `POST /v1/certificates/{certificateId}/email/{emailId}/resend` - resend an email. */
  certificateResendEmail(certificateId: string, emailId: string, options: RequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v1/certificates/{certificateId}/email/{emailId}/resend", {
      pathParams: { certificateId, emailId },
      signal: options.signal,
    });
  }

  /** `POST /v1/certificates/{certificateId}/email/{emailId}/resend/{emailAddress}` - resend to an address. */
  certificateResendEmailAddress(
    certificateId: string,
    emailId: string,
    emailAddress: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>("POST", "/v1/certificates/{certificateId}/email/{emailId}/resend/{emailAddress}", {
      pathParams: { certificateId, emailId, emailAddress },
      signal: options.signal,
    });
  }

  /** `POST /v1/certificates/{certificateId}/reissue` - reissue active certificate. */
  certificateReissue(
    certificateId: string,
    body: CertificateReissue,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>("POST", "/v1/certificates/{certificateId}/reissue", {
      pathParams: { certificateId },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1/certificates/{certificateId}/renew` - renew active certificate. */
  certificateRenew(certificateId: string, body: CertificateRenew, options: RequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v1/certificates/{certificateId}/renew", {
      pathParams: { certificateId },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1/certificates/{certificateId}/revoke` - revoke active certificate. */
  certificateRevoke(certificateId: string, body: CertificateRevoke, options: RequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v1/certificates/{certificateId}/revoke", {
      pathParams: { certificateId },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v1/certificates/{certificateId}/siteSeal` - get site seal. */
  certificateSitesealGet(
    certificateId: string,
    params: SiteSealParams = {},
    options: RequestOptions = {}
  ): Promise<CertificateSiteSeal> {
    return this.send<CertificateSiteSeal>("GET", "/v1/certificates/{certificateId}/siteSeal", {
      pathParams: { certificateId },
      query: { theme: params.theme, locale: params.locale },
      signal: options.signal,
    });
  }

  /** `POST /v1/certificates/{certificateId}/verifyDomainControl` - check domain control. */
  certificateVerifydomaincontrol(certificateId: string, options: RequestOptions = {}): Promise<void> {
    return this.send<void>("POST", "/v1/certificates/{certificateId}/verifyDomainControl", {
      pathParams: { certificateId },
      signal: options.signal,
    });
  }

  /** `GET /v2/certificates` - search for certificate details by entitlement. */
  certificateGetEntitlement(
    entitlementId: string,
    latest?: boolean,
    options: RequestOptions = {}
  ): Promise<Certificate[]> {
    return this.send<Certificate[]>("GET", "/v2/certificates", {
      query: { entitlementId, latest },
      signal: options.signal,
    });
  }

  /** `GET /v2/certificates/download` - download certificate by entitlement. */
  certificateDownloadEntitlement(entitlementId: string, options: RequestOptions = {}): Promise<CertificateBundle> {
    return this.send<CertificateBundle>("GET", "/v2/certificates/download", {
      query: { entitlementId },
      signal: options.signal,
    });
  }

  /** `GET /v2/customers/{customerId}/certificates` - retrieve customer's certificates. */
  getCustomerCertificatesByCustomerId(
    customerId: string,
    params: PaginationParams = {},
    options: RequestOptions = {}
  ): Promise<CertificateSummariesV2> {
    return this.send<CertificateSummariesV2>("GET", "/v2/customers/{customerId}/certificates", {
      pathParams: { customerId },
      query: { offset: params.offset, limit: params.limit },
      signal: options.signal,
    });
  }

  /** `GET /v2/customers/{customerId}/certificates/acme/externalAccountBinding` - ACME EAB credentials. */
  getAcmeExternalAccountBinding(
    customerId: string,
    options: RequestOptions = {}
  ): Promise<ExternalAccountBinding> {
    return this.send<ExternalAccountBinding>(
      "GET",
      "/v2/customers/{customerId}/certificates/acme/externalAccountBinding",
      { pathParams: { customerId }, signal: options.signal }
    );
  }

  /** `GET /v2/customers/{customerId}/certificates/{certificateId}` - individual certificate details. */
  getCertificateDetailByCertIdentifier(
    customerId: string,
    certificateId: string,
    options: RequestOptions = {}
  ): Promise<CertificateDetailV2> {
    return this.send<CertificateDetailV2>("GET", "/v2/customers/{customerId}/certificates/{certificateId}", {
      pathParams: { customerId, certificateId },
      signal: options.signal,
    });
  }

  /** `GET /v2/customers/{customerId}/certificates/{certificateId}/domainVerifications` - verification status. */
  getDomainInformationByCertificateId(
    customerId: string,
    certificateId: string,
    options: RequestOptions = {}
  ): Promise<DomainVerificationSummary[]> {
    return this.send<DomainVerificationSummary[]>(
      "GET",
      "/v2/customers/{customerId}/certificates/{certificateId}/domainVerifications",
      { pathParams: { customerId, certificateId }, signal: options.signal }
    );
  }

  /** `GET /v2/customers/{customerId}/certificates/{certificateId}/domainVerifications/{domain}` - domain detail. */
  getDomainDetailsByDomain(
    customerId: string,
    certificateId: string,
    domain: string,
    options: RequestOptions = {}
  ): Promise<DomainVerificationDetail> {
    return this.send<DomainVerificationDetail>(
      "GET",
      "/v2/customers/{customerId}/certificates/{certificateId}/domainVerifications/{domain}",
      { pathParams: { customerId, certificateId, domain }, signal: options.signal }
    );
  }

  private async send<T>(method: string, template: string, options: SendOptions = {}): Promise<T> {
    const path = fillPath(template, options.pathParams ?? {});
    const url = this.buildUrl(path, options.query);
    const bodyText = options.body === undefined ? undefined : serializeBody(options.body);
    const signal = options.signal;
    const callerAborted = (): boolean => signal !== undefined && signal.aborted;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (callerAborted()) {
        throw new Error(`Request aborted: ${method} ${path}`);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(...sanitizeHeader(key, value));
        }
        if (this.apiKey !== undefined && this.apiKey.length > 0) {
          headers.set(...sanitizeHeader("Authorization", `sso-key ${this.apiKey}`));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          if (value !== undefined && value.length > 0) {
            headers.set(...sanitizeHeader(key, value));
          }
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = bodyText;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (text.length > MAX_BODY_BYTES) {
          throw new ApiError("Response body exceeds the 1 MiB limit", response.status, undefined);
        }
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw toApiError(response.status, method, path, parsed, this.apiKey);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (callerAborted()) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          error.message = redact(error.message, this.apiKey);
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new CertificatesClient(options)`. */
export function createClient(options: ClientOptions = {}): CertificatesClient {
  return new CertificatesClient(options);
}
