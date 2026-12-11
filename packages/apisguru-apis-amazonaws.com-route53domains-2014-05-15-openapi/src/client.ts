/**
 * Zero-dependency TypeScript SDK for Amazon Route 53 Domains (2014-05-15).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests follow the AWS JSON 1.1 protocol: every operation
 * is a POST to the service root with an `X-Amz-Target` header naming the
 * operation and a JSON body.
 */
import { appendQuery } from "./query";
import {
  collectSecrets,
  redactJson,
  redactSecrets,
  sanitizeHeaders,
  sanitizeJson,
} from "./security";
import { resolveSameOrigin } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link Route53DomainsClient}. */
export interface Route53DomainsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class Route53DomainsApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "Route53DomainsApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://route53domains.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "Route53Domains_v20140515";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Longest backoff a single retry may wait, in milliseconds. */
const MAX_BACKOFF_MS = 2000;

/** A domain name, at most 255 characters. */
export type DomainName = string;
/** Identifier returned by Route 53 for a long-running operation. */
export type OperationId = string;
/** Opaque pagination token. */
export type PageMarker = string;
/** Maximum number of items returned by a paginated call. */
export type PageMaxItems = number;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Amount of money. */
export type Price = number;
/** Three-letter ISO currency code. */
export type Currency = string;

/** Availability of a domain name. */
export type DomainAvailability =
  | "AVAILABLE"
  | "AVAILABLE_RESERVED"
  | "AVAILABLE_PREORDER"
  | "UNAVAILABLE"
  | "UNAVAILABLE_PREMIUM"
  | "UNAVAILABLE_RESTRICTED"
  | "RESERVED"
  | "DONT_KNOW";

/** Whether a domain can be transferred to Route 53. */
export type Transferable =
  | "TRANSFERABLE"
  | "UNTRANSFERABLE"
  | "DONT_KNOW"
  | "DOMAIN_IN_OWN_ACCOUNT"
  | "DOMAIN_IN_ANOTHER_ACCOUNT"
  | "PREMIUM_DOMAIN";

/** Status of a long-running operation. */
export type OperationStatus = "SUBMITTED" | "IN_PROGRESS" | "ERROR" | "SUCCESSFUL" | "FAILED";

/** Type of a long-running operation. */
export type OperationType =
  | "REGISTER_DOMAIN"
  | "DELETE_DOMAIN"
  | "TRANSFER_IN_DOMAIN"
  | "UPDATE_DOMAIN_CONTACT"
  | "UPDATE_NAMESERVER"
  | "CHANGE_PRIVACY_PROTECTION"
  | "DOMAIN_LOCK"
  | "ENABLE_AUTORENEW"
  | "DISABLE_AUTORENEW"
  | "ADD_DNSSEC"
  | "REMOVE_DNSSEC"
  | "EXPIRE_DOMAIN"
  | "TRANSFER_OUT_DOMAIN"
  | "CHANGE_DOMAIN_OWNER"
  | "RENEW_DOMAIN"
  | "PUSH_DOMAIN"
  | "INTERNAL_TRANSFER_OUT_DOMAIN"
  | "INTERNAL_TRANSFER_IN_DOMAIN";

/** Outstanding customer action attached to an operation. */
export type StatusFlag =
  | "PENDING_ACCEPTANCE"
  | "PENDING_CUSTOMER_ACTION"
  | "PENDING_AUTHORIZATION"
  | "PENDING_PAYMENT_VERIFICATION"
  | "PENDING_SUPPORT_CASE";

/** Whether the registrant contact has responded to a verification email. */
export type ReachabilityStatus = "PENDING" | "DONE" | "EXPIRED";

/** Kind of legal entity a contact represents. */
export type ContactType = "PERSON" | "COMPANY" | "ASSOCIATION" | "PUBLIC_BODY" | "RESELLER";

/** Sort direction. */
export type SortOrder = "ASC" | "DESC";

/** Extra parameter names required by some top-level domains. */
export type ExtraParamName =
  | "DUNS_NUMBER"
  | "BRAND_NUMBER"
  | "BIRTH_DEPARTMENT"
  | "BIRTH_DATE_IN_YYYY_MM_DD"
  | "BIRTH_COUNTRY"
  | "BIRTH_CITY"
  | "DOCUMENT_NUMBER"
  | "AU_ID_NUMBER"
  | "AU_ID_TYPE"
  | "CA_LEGAL_TYPE"
  | "CA_BUSINESS_ENTITY_TYPE"
  | "CA_LEGAL_REPRESENTATIVE"
  | "CA_LEGAL_REPRESENTATIVE_CAPACITY"
  | "ES_IDENTIFICATION"
  | "ES_IDENTIFICATION_TYPE"
  | "ES_LEGAL_FORM"
  | "FI_BUSINESS_NUMBER"
  | "FI_ID_NUMBER"
  | "FI_NATIONALITY"
  | "FI_ORGANIZATION_TYPE"
  | "IT_NATIONALITY"
  | "IT_PIN"
  | "IT_REGISTRANT_ENTITY_TYPE"
  | "RU_PASSPORT_DATA"
  | "SE_ID_NUMBER"
  | "SG_ID_NUMBER"
  | "VAT_NUMBER"
  | "UK_CONTACT_TYPE"
  | "UK_COMPANY_NUMBER"
  | "EU_COUNTRY_OF_CITIZENSHIP"
  | "AU_PRIORITY_TOKEN";

/** A name-value pair required by a top-level domain. */
export interface ExtraParam {
  Name: ExtraParamName;
  Value: string;
}

/** Contact details for a domain registrant, admin or technical contact. */
export interface ContactDetail {
  FirstName?: string;
  LastName?: string;
  ContactType?: ContactType;
  OrganizationName?: string;
  AddressLine1?: string;
  AddressLine2?: string;
  City?: string;
  State?: string;
  CountryCode?: string;
  ZipCode?: string;
  PhoneNumber?: string;
  Email?: string;
  Fax?: string;
  ExtraParams?: ExtraParam[];
}

/** A name server with optional glue IP addresses. */
export interface Nameserver {
  Name: string;
  GlueIps?: string[];
}

/** A key-value tag. */
export interface Tag {
  Key?: string;
  Value?: string;
}

/** DNSSEC signing attributes supplied by the registry. */
export interface DnssecSigningAttributes {
  Algorithm?: number;
  Flags?: number;
  PublicKey?: string;
}

/** A DNSSEC key as stored by the registry. */
export interface DnssecKey {
  Algorithm?: number;
  Flags?: number;
  PublicKey?: string;
  DigestType?: number;
  Digest?: string;
  KeyTag?: number;
  Id?: string;
}

/** Price of a domain product in one currency. */
export interface PriceWithCurrency {
  Price: Price;
  Currency: Currency;
}

/** Prices for one top-level domain. */
export interface DomainPrice {
  Name?: string;
  RegistrationPrice?: PriceWithCurrency;
  TransferPrice?: PriceWithCurrency;
  RenewalPrice?: PriceWithCurrency;
  ChangeOwnershipPrice?: PriceWithCurrency;
  RestorationPrice?: PriceWithCurrency;
}

/** One billing record for a domain operation. */
export interface BillingRecord {
  DomainName?: DomainName;
  Operation?: OperationType;
  InvoiceId?: string;
  BillDate?: Timestamp;
  Price?: Price;
}

/** Summary of one domain. */
export interface DomainSummary {
  DomainName?: DomainName;
  AutoRenew?: boolean;
  TransferLock?: boolean;
  Expiry?: Timestamp;
}

/** Summary of one operation. */
export interface OperationSummary {
  OperationId?: OperationId;
  Status?: OperationStatus;
  Type?: OperationType;
  SubmittedDate?: Timestamp;
  DomainName?: DomainName;
  Message?: string;
  StatusFlag?: StatusFlag;
  LastUpdatedDate?: Timestamp;
}

/** One suggested domain name. */
export interface DomainSuggestion {
  DomainName?: DomainName;
  Availability?: string;
}

/** Filter applied to ListDomains. */
export interface FilterCondition {
  Name: "DomainName" | "Expiry";
  Operator: "LE" | "GE" | "BEGINS_WITH";
  Values: string[];
}

/** Sort applied to ListDomains. */
export interface SortCondition {
  Name: "DomainName" | "Expiry";
  SortOrder: SortOrder;
}

/** Customer consent for an owner change. */
export interface Consent {
  MaxPrice: Price;
  Currency: Currency;
}

export interface AcceptDomainTransferFromAnotherAwsAccountRequest extends JsonObject {
  DomainName: DomainName;
  Password: string;
}

export interface OperationIdResponse extends JsonObject {
  OperationId?: OperationId;
}

export interface AssociateDelegationSignerToDomainRequest extends JsonObject {
  DomainName: DomainName;
  SigningAttributes: DnssecSigningAttributes;
}

export interface CancelDomainTransferToAnotherAwsAccountRequest extends JsonObject {
  DomainName: DomainName;
}

export interface CheckDomainAvailabilityRequest extends JsonObject {
  DomainName: DomainName;
  IdnLangCode?: string;
}

export interface CheckDomainAvailabilityResponse extends JsonObject {
  Availability?: DomainAvailability;
}

export interface CheckDomainTransferabilityRequest extends JsonObject {
  DomainName: DomainName;
  AuthCode?: string;
}

export interface DomainTransferability {
  Transferable?: Transferable;
}

export interface CheckDomainTransferabilityResponse extends JsonObject {
  Transferability?: DomainTransferability;
}

export interface DomainNameRequest extends JsonObject {
  DomainName: DomainName;
}

export interface TagsToDeleteRequest extends JsonObject {
  DomainName: DomainName;
  TagsToDelete: string[];
}

export interface TagsToUpdateRequest extends JsonObject {
  DomainName: DomainName;
  TagsToUpdate?: Tag[];
}

export interface DisassociateDelegationSignerFromDomainRequest extends JsonObject {
  DomainName: DomainName;
  Id: string;
}

export interface GetContactReachabilityStatusRequest extends JsonObject {
  domainName?: DomainName;
}

export interface GetContactReachabilityStatusResponse extends JsonObject {
  domainName?: DomainName;
  status?: ReachabilityStatus;
}

export interface GetDomainDetailResponse extends JsonObject {
  DomainName?: DomainName;
  Nameservers?: Nameserver[];
  AutoRenew?: boolean;
  AdminContact?: ContactDetail;
  RegistrantContact?: ContactDetail;
  TechContact?: ContactDetail;
  AdminPrivacy?: boolean;
  RegistrantPrivacy?: boolean;
  TechPrivacy?: boolean;
  RegistrarName?: string;
  WhoIsServer?: string;
  RegistrarUrl?: string;
  AbuseContactEmail?: string;
  AbuseContactPhone?: string;
  RegistryDomainId?: string;
  CreationDate?: Timestamp;
  UpdatedDate?: Timestamp;
  ExpirationDate?: Timestamp;
  Reseller?: string;
  DnsSec?: string;
  StatusList?: string[];
  DnssecKeys?: DnssecKey[];
}

export interface GetDomainSuggestionsRequest extends JsonObject {
  DomainName: DomainName;
  SuggestionCount: number;
  OnlyAvailable: boolean;
}

export interface GetDomainSuggestionsResponse extends JsonObject {
  SuggestionsList?: DomainSuggestion[];
}

export interface GetOperationDetailRequest extends JsonObject {
  OperationId: OperationId;
}

export interface GetOperationDetailResponse extends JsonObject {
  OperationId?: OperationId;
  Status?: OperationStatus;
  Message?: string;
  DomainName?: DomainName;
  Type?: OperationType;
  SubmittedDate?: Timestamp;
  LastUpdatedDate?: Timestamp;
  StatusFlag?: StatusFlag;
}

export interface ListDomainsRequest extends JsonObject {
  FilterConditions?: FilterCondition[];
  SortCondition?: SortCondition;
  Marker?: PageMarker;
  MaxItems?: PageMaxItems;
}

export interface ListDomainsResponse extends JsonObject {
  Domains?: DomainSummary[];
  NextPageMarker?: PageMarker;
}

export interface ListOperationsRequest extends JsonObject {
  SubmittedSince?: Timestamp;
  Marker?: PageMarker;
  MaxItems?: PageMaxItems;
  Status?: OperationStatus[];
  Type?: OperationType[];
  SortBy?: "SubmittedDate";
  SortOrder?: SortOrder;
}

export interface ListOperationsResponse extends JsonObject {
  Operations?: OperationSummary[];
  NextPageMarker?: PageMarker;
}

export interface ListPricesRequest extends JsonObject {
  Tld?: string;
  Marker?: PageMarker;
  MaxItems?: number;
}

export interface ListPricesResponse extends JsonObject {
  Prices?: DomainPrice[];
  NextPageMarker?: PageMarker;
}

export interface ListTagsForDomainResponse extends JsonObject {
  TagList?: Tag[];
}

export interface PushDomainRequest extends JsonObject {
  DomainName: DomainName;
  Target: string;
}

export interface RegisterDomainRequest extends JsonObject {
  DomainName: DomainName;
  IdnLangCode?: string;
  DurationInYears: number;
  AutoRenew?: boolean;
  AdminContact: ContactDetail;
  RegistrantContact: ContactDetail;
  TechContact: ContactDetail;
  PrivacyProtectAdminContact?: boolean;
  PrivacyProtectRegistrantContact?: boolean;
  PrivacyProtectTechContact?: boolean;
}

export interface RenewDomainRequest extends JsonObject {
  DomainName: DomainName;
  DurationInYears?: number;
  CurrentExpiryYear: number;
}

export interface ResendContactReachabilityEmailRequest extends JsonObject {
  domainName?: DomainName;
}

export interface ResendContactReachabilityEmailResponse extends JsonObject {
  domainName?: DomainName;
  emailAddress?: string;
  isAlreadyVerified?: boolean;
}

export interface ResendOperationAuthorizationRequest extends JsonObject {
  OperationId: OperationId;
}

export interface RetrieveDomainAuthCodeResponse extends JsonObject {
  AuthCode?: string;
}

export interface TransferDomainRequest extends JsonObject {
  DomainName: DomainName;
  IdnLangCode?: string;
  DurationInYears: number;
  Nameservers?: Nameserver[];
  AuthCode?: string;
  AutoRenew?: boolean;
  AdminContact: ContactDetail;
  RegistrantContact: ContactDetail;
  TechContact: ContactDetail;
  PrivacyProtectAdminContact?: boolean;
  PrivacyProtectRegistrantContact?: boolean;
  PrivacyProtectTechContact?: boolean;
}

export interface TransferDomainToAnotherAwsAccountRequest extends JsonObject {
  DomainName: DomainName;
  AccountId: string;
}

export interface TransferDomainToAnotherAwsAccountResponse extends JsonObject {
  OperationId?: OperationId;
  Password?: string;
}

export interface UpdateDomainContactRequest extends JsonObject {
  DomainName: DomainName;
  AdminContact?: ContactDetail;
  RegistrantContact?: ContactDetail;
  TechContact?: ContactDetail;
  Consent?: Consent;
}

export interface UpdateDomainContactPrivacyRequest extends JsonObject {
  DomainName: DomainName;
  AdminPrivacy?: boolean;
  RegistrantPrivacy?: boolean;
  TechPrivacy?: boolean;
}

export interface UpdateDomainNameserversRequest extends JsonObject {
  DomainName: DomainName;
  FIAuthKey?: string;
  Nameservers: Nameserver[];
}

export interface ViewBillingRequest extends JsonObject {
  Start?: Timestamp;
  End?: Timestamp;
  Marker?: PageMarker;
  MaxItems?: PageMaxItems;
}

export interface ViewBillingResponse extends JsonObject {
  NextPageMarker?: PageMarker;
  BillingRecords?: BillingRecord[];
}

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "AcceptDomainTransferFromAnotherAwsAccount",
  "AssociateDelegationSignerToDomain",
  "CancelDomainTransferToAnotherAwsAccount",
  "CheckDomainAvailability",
  "CheckDomainTransferability",
  "DeleteDomain",
  "DeleteTagsForDomain",
  "DisableDomainAutoRenew",
  "DisableDomainTransferLock",
  "DisassociateDelegationSignerFromDomain",
  "EnableDomainAutoRenew",
  "EnableDomainTransferLock",
  "GetContactReachabilityStatus",
  "GetDomainDetail",
  "GetDomainSuggestions",
  "GetOperationDetail",
  "ListDomains",
  "ListOperations",
  "ListPrices",
  "ListTagsForDomain",
  "PushDomain",
  "RegisterDomain",
  "RejectDomainTransferFromAnotherAwsAccount",
  "RenewDomain",
  "ResendContactReachabilityEmail",
  "ResendOperationAuthorization",
  "RetrieveDomainAuthCode",
  "TransferDomain",
  "TransferDomainToAnotherAwsAccount",
  "UpdateDomainContact",
  "UpdateDomainContactPrivacy",
  "UpdateDomainNameservers",
  "UpdateTagsForDomain",
  "ViewBilling",
] as const;

/** Identifier of one operation. */
export type OperationName = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`,
  operationId,
}));

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && "__type" in body) {
    const raw = (body as Record<string, unknown>)["__type"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return at < 0 ? raw : raw.slice(at + 1);
    }
  }
  return undefined;
}

/** Sleeps for `ms`, rejecting immediately when `signal` aborts. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted === true) {
      reject(new Error("The operation was aborted"));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error("The operation was aborted"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Converts a `Retry-After` header to milliseconds.
 *
 * Accepts both documented forms: delay-seconds (`"1"`) and an HTTP-date
 * (`"Wed, 21 Oct 2015 07:28:00 GMT"`). Anything unparsable or negative yields
 * `null`, and everything is clamped to {@link MAX_BACKOFF_MS} so a hostile
 * header cannot stall a caller.
 */
export function parseRetryAfter(raw: string | null, nowMs: number = Date.now()): number | null {
  if (raw === null) {
    return null;
  }
  const text = raw.trim();
  if (text.length === 0) {
    return null;
  }
  const seconds = Number(text);
  if (Number.isFinite(seconds)) {
    if (seconds < 0) {
      return null;
    }
    return Math.min(seconds * 1000, MAX_BACKOFF_MS);
  }
  const at = Date.parse(text);
  if (Number.isNaN(at)) {
    return null;
  }
  return Math.min(Math.max(at - nowMs, 0), MAX_BACKOFF_MS);
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const hinted = parseRetryAfter(retryAfter);
  if (hinted !== null) {
    return hinted;
  }
  return Math.min(baseDelayMs * (attempt + 1), MAX_BACKOFF_MS);
}

/**
 * Bounds-checks a request payload and drops prototype-polluting keys.
 *
 * @throws Error when the payload is too deep, too large or not JSON.
 */
export function preparePayload(body: JsonObject): JsonObject {
  return sanitizeJson(body) as JsonObject;
}

/**
 * Normalises caller headers: forbidden hop-by-hop names and prototype keys are
 * dropped, and CRLF-injected names or values are refused.
 *
 * @throws Error when a header name or value carries a control character.
 */
export function prepareHeaders(headers?: Record<string, string>): Record<string, string> {
  return sanitizeHeaders(headers);
}

/** Builds an error message and body that never contain a credential. */
export function safeErrorDetails(
  status: number,
  operationId: string,
  body: unknown,
  headers: Record<string, string>
): { message: string; body: unknown } {
  const secrets = collectSecrets(headers);
  return {
    message: redactSecrets(`HTTP ${status} for ${operationId}`, secrets),
    body: redactJson(body, secrets),
  };
}

/**
 * Client for Amazon Route 53 Domains.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class Route53DomainsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: Route53DomainsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://route53domains.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...prepareHeaders(config.headers),
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = Math.max(0, Math.trunc(config.maxRetries ?? 2));
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: OperationName): string {
    return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
  }

  private async invoke<T>(
    operationId: OperationName,
    body: JsonObject | undefined,
    options?: RequestOptions,
    query?: Record<string, string | number | undefined>
  ): Promise<T> {
    const path = appendQuery(this.operationPath(operationId), query ?? {});
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(preparePayload(body));
    const extraHeaders = prepareHeaders(options?.headers);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")), controller.signal);
          continue;
        }
        const details = safeErrorDetails(
          response.status,
          operationId,
          parsed,
          this.mergedHeaders(extraHeaders)
        );
        throw new Route53DomainsApiError(
          details.message,
          response.status,
          details.body,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof Route53DomainsApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null), external);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  private mergedHeaders(extra: Record<string, string>): Record<string, string> {
    return { ...this.defaultHeaders, ...extra };
  }

  /** Accepts the transfer of a domain from another AWS account. */
  acceptDomainTransferFromAnotherAwsAccount(
    body: AcceptDomainTransferFromAnotherAwsAccountRequest,
    options?: RequestOptions
  ): Promise<OperationIdResponse> {
    return this.invoke<OperationIdResponse>("AcceptDomainTransferFromAnotherAwsAccount", body, options);
  }

  /** Creates a delegation signer record in the registry zone. */
  associateDelegationSignerToDomain(
    body: AssociateDelegationSignerToDomainRequest,
    options?: RequestOptions
  ): Promise<OperationIdResponse> {
    return this.invoke<OperationIdResponse>("AssociateDelegationSignerToDomain", body, options);
  }

  /** Cancels the transfer of a domain to another AWS account. */
  cancelDomainTransferToAnotherAwsAccount(
    body: CancelDomainTransferToAnotherAwsAccountRequest,
    options?: RequestOptions
  ): Promise<OperationIdResponse> {
    return this.invoke<OperationIdResponse>("CancelDomainTransferToAnotherAwsAccount", body, options);
  }

  /** Checks whether a domain name is available for registration. */
  checkDomainAvailability(
    body: CheckDomainAvailabilityRequest,
    options?: RequestOptions
  ): Promise<CheckDomainAvailabilityResponse> {
    return this.invoke<CheckDomainAvailabilityResponse>("CheckDomainAvailability", body, options);
  }

  /** Checks whether a domain name can be transferred to Route 53. */
  checkDomainTransferability(
    body: CheckDomainTransferabilityRequest,
    options?: RequestOptions
  ): Promise<CheckDomainTransferabilityResponse> {
    return this.invoke<CheckDomainTransferabilityResponse>("CheckDomainTransferability", body, options);
  }

  /** Deletes the specified domain registration. */
  deleteDomain(body: DomainNameRequest, options?: RequestOptions): Promise<OperationIdResponse> {
    return this.invoke<OperationIdResponse>("DeleteDomain", body, options);
  }

  /** Deletes the specified tags for a domain. */
  deleteTagsForDomain(body: TagsToDeleteRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteTagsForDomain", body, options);
  }

  /** Disables automatic renewal for the specified domain. */
  disableDomainAutoRenew(body: DomainNameRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DisableDomainAutoRenew", body, options);
  }

  /** Removes the transfer lock from the specified domain. */
  disableDomainTransferLock(
    body: DomainNameRequest,
    options?: RequestOptions
  ): Promise<OperationIdResponse> {
    return this.invoke<OperationIdResponse>("DisableDomainTransferLock", body, options);
  }

  /** Deletes a delegation signer record in the registry zone. */
  disassociateDelegationSignerFromDomain(
    body: DisassociateDelegationSignerFromDomainRequest,
    options?: RequestOptions
  ): Promise<OperationIdResponse> {
    return this.invoke<OperationIdResponse>("DisassociateDelegationSignerFromDomain", body, options);
  }

  /** Enables automatic renewal for the specified domain. */
  enableDomainAutoRenew(body: DomainNameRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("EnableDomainAutoRenew", body, options);
  }

  /** Sets the transfer lock on the specified domain. */
  enableDomainTransferLock(
    body: DomainNameRequest,
    options?: RequestOptions
  ): Promise<OperationIdResponse> {
    return this.invoke<OperationIdResponse>("EnableDomainTransferLock", body, options);
  }

  /** Returns whether the registrant contact responded to the verification email. */
  getContactReachabilityStatus(
    body: GetContactReachabilityStatusRequest = {},
    options?: RequestOptions
  ): Promise<GetContactReachabilityStatusResponse> {
    return this.invoke<GetContactReachabilityStatusResponse>("GetContactReachabilityStatus", body, options);
  }

  /** Returns detailed information about the specified domain. */
  getDomainDetail(body: DomainNameRequest, options?: RequestOptions): Promise<GetDomainDetailResponse> {
    return this.invoke<GetDomainDetailResponse>("GetDomainDetail", body, options);
  }

  /** Returns a list of suggested domain names. */
  getDomainSuggestions(
    body: GetDomainSuggestionsRequest,
    options?: RequestOptions
  ): Promise<GetDomainSuggestionsResponse> {
    return this.invoke<GetDomainSuggestionsResponse>("GetDomainSuggestions", body, options);
  }

  /** Returns the current status of an operation. */
  getOperationDetail(
    body: GetOperationDetailRequest,
    options?: RequestOptions
  ): Promise<GetOperationDetailResponse> {
    return this.invoke<GetOperationDetailResponse>("GetOperationDetail", body, options);
  }

  /** Returns the domain names registered for the current account. */
  listDomains(
    body: ListDomainsRequest = {},
    options?: RequestOptions
  ): Promise<ListDomainsResponse> {
    return this.invoke<ListDomainsResponse>("ListDomains", body, options, {
      MaxItems: body.MaxItems,
      Marker: body.Marker,
    });
  }

  /** Returns information about operations performed on the account's domains. */
  listOperations(
    body: ListOperationsRequest = {},
    options?: RequestOptions
  ): Promise<ListOperationsResponse> {
    return this.invoke<ListOperationsResponse>("ListOperations", body, options, {
      MaxItems: body.MaxItems,
      Marker: body.Marker,
    });
  }

  /** Lists the prices for all TLDs, or for the specified TLD. */
  listPrices(body: ListPricesRequest = {}, options?: RequestOptions): Promise<ListPricesResponse> {
    return this.invoke<ListPricesResponse>("ListPrices", body, options, {
      MaxItems: body.MaxItems,
      Marker: body.Marker,
    });
  }

  /** Returns all tags associated with the specified domain. */
  listTagsForDomain(body: DomainNameRequest, options?: RequestOptions): Promise<ListTagsForDomainResponse> {
    return this.invoke<ListTagsForDomainResponse>("ListTagsForDomain", body, options);
  }

  /** Moves a domain from Route 53 to another registrar. */
  pushDomain(body: PushDomainRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("PushDomain", body, options);
  }

  /** Registers a domain. */
  registerDomain(body: RegisterDomainRequest, options?: RequestOptions): Promise<OperationIdResponse> {
    return this.invoke<OperationIdResponse>("RegisterDomain", body, options);
  }

  /** Rejects the transfer of a domain from another AWS account. */
  rejectDomainTransferFromAnotherAwsAccount(
    body: DomainNameRequest,
    options?: RequestOptions
  ): Promise<OperationIdResponse> {
    return this.invoke<OperationIdResponse>("RejectDomainTransferFromAnotherAwsAccount", body, options);
  }

  /** Renews a domain for the specified number of years. */
  renewDomain(body: RenewDomainRequest, options?: RequestOptions): Promise<OperationIdResponse> {
    return this.invoke<OperationIdResponse>("RenewDomain", body, options);
  }

  /** Resends the registrant contact verification email. */
  resendContactReachabilityEmail(
    body: ResendContactReachabilityEmailRequest = {},
    options?: RequestOptions
  ): Promise<ResendContactReachabilityEmailResponse> {
    return this.invoke<ResendContactReachabilityEmailResponse>(
      "ResendContactReachabilityEmail",
      body,
      options
    );
  }

  /** Resends the form of authorization email for an operation. */
  resendOperationAuthorization(
    body: ResendOperationAuthorizationRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("ResendOperationAuthorization", body, options);
  }

  /** Returns the authorization code for the domain. */
  retrieveDomainAuthCode(
    body: DomainNameRequest,
    options?: RequestOptions
  ): Promise<RetrieveDomainAuthCodeResponse> {
    return this.invoke<RetrieveDomainAuthCodeResponse>("RetrieveDomainAuthCode", body, options);
  }

  /** Transfers a domain from another registrar to Route 53. */
  transferDomain(body: TransferDomainRequest, options?: RequestOptions): Promise<OperationIdResponse> {
    return this.invoke<OperationIdResponse>("TransferDomain", body, options);
  }

  /** Transfers a domain from the current account to another AWS account. */
  transferDomainToAnotherAwsAccount(
    body: TransferDomainToAnotherAwsAccountRequest,
    options?: RequestOptions
  ): Promise<TransferDomainToAnotherAwsAccountResponse> {
    return this.invoke<TransferDomainToAnotherAwsAccountResponse>(
      "TransferDomainToAnotherAwsAccount",
      body,
      options
    );
  }

  /** Updates the contact information for the specified domain. */
  updateDomainContact(
    body: UpdateDomainContactRequest,
    options?: RequestOptions
  ): Promise<OperationIdResponse> {
    return this.invoke<OperationIdResponse>("UpdateDomainContact", body, options);
  }

  /** Updates the privacy setting of the specified domain contacts. */
  updateDomainContactPrivacy(
    body: UpdateDomainContactPrivacyRequest,
    options?: RequestOptions
  ): Promise<OperationIdResponse> {
    return this.invoke<OperationIdResponse>("UpdateDomainContactPrivacy", body, options);
  }

  /** Replaces the name servers for the specified domain. */
  updateDomainNameservers(
    body: UpdateDomainNameserversRequest,
    options?: RequestOptions
  ): Promise<OperationIdResponse> {
    return this.invoke<OperationIdResponse>("UpdateDomainNameservers", body, options);
  }

  /** Adds or updates tags for the specified domain. */
  updateTagsForDomain(body: TagsToUpdateRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("UpdateTagsForDomain", body, options);
  }

  /** Returns domain-related billing records for the specified period. */
  viewBilling(body: ViewBillingRequest = {}, options?: RequestOptions): Promise<ViewBillingResponse> {
    return this.invoke<ViewBillingResponse>("ViewBilling", body, options, {
      MaxItems: body.MaxItems,
      Marker: body.Marker,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: Route53DomainsClientConfig = {}): Route53DomainsClient {
  return new Route53DomainsClient(config);
}
