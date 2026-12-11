/**
 * Public TypeScript surface of the GoDaddy Certificates SDK.
 *
 * Every declaration here is type-only, so it is erased at build time and costs
 * nothing in the shipped bundle. Runtime code lives in `client.ts`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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

/** Constructor options for the certificates client. */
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
