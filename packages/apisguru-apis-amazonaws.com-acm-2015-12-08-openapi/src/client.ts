/**
 * Zero-dependency TypeScript SDK for AWS Certificate Manager (2015-12-08).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests follow the AWS JSON 1.1 protocol: every operation
 * is a POST to the service root with an `X-Amz-Target` header naming the
 * operation and a JSON body.
 */
import { appendQuery } from "./query";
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

/** Configuration for {@link AcmClient}. */
export interface AcmClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class AcmApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "AcmApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://acm.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "CertificateManager";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Amazon Resource Name of an ACM resource. */
export type Arn = string;
/** Fully qualified domain name, optionally a wildcard. */
export type DomainNameString = string;
/** PEM-encoded certificate body. */
export type CertificateBody = string;
/** PEM-encoded certificate chain. */
export type CertificateChain = string;
/** PEM-encoded private key. */
export type PrivateKey = string;
/** ISO-8601 timestamp. */
export type TStamp = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Maximum number of results returned by a paginated call. */
export type MaxItems = number;
/** Idempotency token that distinguishes between repeated calls. */
export type IdempotencyToken = string;
/** AWS region name. */
export type Region = string;

/** Lifecycle status of a certificate. */
export type CertificateStatus =
  | "PENDING_VALIDATION"
  | "ISSUED"
  | "INACTIVE"
  | "EXPIRED"
  | "VALIDATION_TIMED_OUT"
  | "REVOKED"
  | "FAILED";

/** Reason a certificate was revoked. */
export type RevocationReason =
  | "UNSPECIFIED"
  | "KEY_COMPROMISE"
  | "CA_COMPROMISE"
  | "AFFILIATION_CHANGED"
  | "SUPERCEDED"
  | "CESSATION_OF_OPERATION"
  | "CERTIFICATE_HOLD"
  | "REMOVE_FROM_CRL"
  | "PRIVILEGE_WITHDRAWN"
  | "A_A_COMPROMISE";

/** Key algorithm of a certificate key pair. */
export type KeyAlgorithm =
  | "RSA_1024"
  | "RSA_2048"
  | "RSA_3072"
  | "RSA_4096"
  | "EC_prime256v1"
  | "EC_secp384r1"
  | "EC_secp521r1";

/** Source of a certificate. */
export type CertificateType = "IMPORTED" | "AMAZON_ISSUED" | "PRIVATE";

/** Reason a certificate request or renewal failed. */
export type FailureReason =
  | "NO_AVAILABLE_CONTACTS"
  | "ADDITIONAL_VERIFICATION_REQUIRED"
  | "DOMAIN_NOT_ALLOWED"
  | "INVALID_PUBLIC_DOMAIN"
  | "DOMAIN_VALIDATION_DENIED"
  | "CAA_ERROR"
  | "PCA_LIMIT_EXCEEDED"
  | "PCA_INVALID_ARN"
  | "PCA_INVALID_STATE"
  | "PCA_REQUEST_FAILED"
  | "PCA_NAME_CONSTRAINTS_VALIDATION"
  | "PCA_RESOURCE_NOT_FOUND"
  | "PCA_INVALID_ARGS"
  | "PCA_INVALID_DURATION"
  | "PCA_ACCESS_DENIED"
  | "SLR_NOT_FOUND"
  | "OTHER";

/** Whether a certificate can be renewed by ACM. */
export type RenewalEligibility = "ELIGIBLE" | "INELIGIBLE";

/** Status of ACM managed renewal. */
export type RenewalStatus = "PENDING_AUTO_RENEWAL" | "PENDING_VALIDATION" | "SUCCESS" | "FAILED";

/** Certificate transparency logging preference. */
export type CertificateTransparencyLoggingPreference = "ENABLED" | "DISABLED";

/** Domain validation method. */
export type ValidationMethod = "EMAIL" | "DNS";

/** Domain validation status. */
export type DomainStatus = "PENDING_VALIDATION" | "SUCCESS" | "FAILED";

/** DNS record type used for validation. */
export type RecordType = "CNAME";

/** Field certificates can be sorted by. */
export type SortBy = "CREATED_AT";

/** Order of sorted results. */
export type SortOrder = "ASCENDING" | "DESCENDING";

/** Extended key usage extension name. */
export type ExtendedKeyUsageName =
  | "TLS_WEB_SERVER_AUTHENTICATION"
  | "TLS_WEB_CLIENT_AUTHENTICATION"
  | "CODE_SIGNING"
  | "EMAIL_PROTECTION"
  | "TIME_STAMPING"
  | "OCSP_SIGNING"
  | "IPSEC_END_SYSTEM"
  | "IPSEC_TUNNEL"
  | "IPSEC_USER"
  | "ANY"
  | "NONE"
  | "CUSTOM";

/** Key usage extension name. */
export type KeyUsageName =
  | "DIGITAL_SIGNATURE"
  | "NON_REPUDIATION"
  | "KEY_ENCIPHERMENT"
  | "DATA_ENCIPHERMENT"
  | "KEY_AGREEMENT"
  | "CERTIFICATE_SIGNING"
  | "CRL_SIGNING"
  | "ENCIPHER_ONLY"
  | "DECIPHER_ONLY"
  | "ANY"
  | "CUSTOM";

/** A key-value pair that identifies metadata about an ACM resource. */
export interface Tag {
  Key: string;
  Value?: string;
}

/** One or more tags applied to a resource. */
export type TagList = Tag[];

/** Options for a certificate. */
export interface CertificateOptions {
  CertificateTransparencyLoggingPreference?: CertificateTransparencyLoggingPreference;
}

/** Expiration events configuration of an account. */
export interface ExpiryEventsConfiguration {
  DaysBeforeExpiry?: number;
}

/** A DNS record used to validate domain ownership. */
export interface ResourceRecord {
  Name: string;
  Type: RecordType;
  Value: string;
}

/** Validation information for one domain name in a certificate. */
export interface DomainValidation {
  DomainName: DomainNameString;
  ValidationEmails?: string[];
  ValidationDomain?: DomainNameString;
  ValidationStatus?: DomainStatus;
  ResourceRecord?: ResourceRecord;
  ValidationMethod?: ValidationMethod;
}

/** Domain name and the validation domain used to send validation email. */
export interface DomainValidationOption {
  DomainName: DomainNameString;
  ValidationDomain: DomainNameString;
}

/** Renewal summary of a certificate. */
export interface RenewalSummary {
  RenewalStatus: RenewalStatus;
  DomainValidationOptions: DomainValidation[];
  RenewalStatusReason?: FailureReason;
  UpdatedAt: TStamp;
}

/** Key usage extension of a certificate. */
export interface KeyUsage {
  Name?: KeyUsageName;
}

/** Extended key usage extension of a certificate. */
export interface ExtendedKeyUsage {
  Name?: ExtendedKeyUsageName;
  OID?: string;
}

/** Detailed metadata about a certificate. */
export interface CertificateDetail {
  CertificateArn?: Arn;
  DomainName?: DomainNameString;
  SubjectAlternativeNames?: DomainNameString[];
  DomainValidationOptions?: DomainValidation[];
  Serial?: string;
  Subject?: string;
  Issuer?: string;
  CreatedAt?: TStamp;
  IssuedAt?: TStamp;
  ImportedAt?: TStamp;
  Status?: CertificateStatus;
  RevokedAt?: TStamp;
  RevocationReason?: RevocationReason;
  NotBefore?: TStamp;
  NotAfter?: TStamp;
  KeyAlgorithm?: KeyAlgorithm;
  SignatureAlgorithm?: string;
  InUseBy?: string[];
  FailureReason?: FailureReason;
  Type?: CertificateType;
  RenewalSummary?: RenewalSummary;
  KeyUsages?: KeyUsage[];
  ExtendedKeyUsages?: ExtendedKeyUsage[];
  CertificateAuthorityArn?: Arn;
  RenewalEligibility?: RenewalEligibility;
  Options?: CertificateOptions;
}

/** Summary of one certificate returned by ListCertificates. */
export interface CertificateSummary {
  CertificateArn?: Arn;
  DomainName?: DomainNameString;
  SubjectAlternativeNameSummaries?: DomainNameString[];
  HasAdditionalSubjectAlternativeNames?: boolean;
  Status?: CertificateStatus;
  Type?: CertificateType;
  KeyAlgorithm?: KeyAlgorithm;
  KeyUsages?: KeyUsageName[];
  ExtendedKeyUsages?: ExtendedKeyUsageName[];
  InUse?: boolean;
  Exported?: boolean;
  RenewalEligibility?: RenewalEligibility;
  NotBefore?: TStamp;
  NotAfter?: TStamp;
  CreatedAt?: TStamp;
  IssuedAt?: TStamp;
  ImportedAt?: TStamp;
  RevokedAt?: TStamp;
}

/** Filters accepted by ListCertificates. */
export interface Filters {
  extendedKeyUsage?: ExtendedKeyUsageName[];
  keyUsage?: KeyUsageName[];
  keyTypes?: KeyAlgorithm[];
}

export interface AddTagsToCertificateRequest extends JsonObject {
  CertificateArn: Arn;
  Tags: TagList;
}

export interface DeleteCertificateRequest extends JsonObject {
  CertificateArn: Arn;
}

export interface DescribeCertificateRequest extends JsonObject {
  CertificateArn: Arn;
}

export interface DescribeCertificateResponse extends JsonObject {
  Certificate?: CertificateDetail;
}

export interface ExportCertificateRequest extends JsonObject {
  CertificateArn: Arn;
  Passphrase: string;
}

export interface ExportCertificateResponse extends JsonObject {
  Certificate?: CertificateBody;
  CertificateChain?: CertificateChain;
  PrivateKey?: PrivateKey;
}

export interface GetCertificateRequest extends JsonObject {
  CertificateArn: Arn;
}

export interface GetCertificateResponse extends JsonObject {
  Certificate?: CertificateBody;
  CertificateChain?: CertificateChain;
}

export interface GetAccountConfigurationResponse extends JsonObject {
  ExpiryEvents?: ExpiryEventsConfiguration;
}

export interface ImportCertificateRequest extends JsonObject {
  CertificateArn?: Arn;
  Certificate: CertificateBody;
  PrivateKey: PrivateKey;
  CertificateChain?: CertificateChain;
  Tags?: TagList;
}

export interface ImportCertificateResponse extends JsonObject {
  CertificateArn?: Arn;
}

export interface ListCertificatesRequest extends JsonObject {
  CertificateStatuses?: CertificateStatus[];
  Includes?: Filters;
  NextToken?: NextToken;
  MaxItems?: MaxItems;
  SortBy?: SortBy;
  SortOrder?: SortOrder;
}

export interface ListCertificatesResponse extends JsonObject {
  NextToken?: NextToken;
  CertificateSummaryList?: CertificateSummary[];
}

export interface ListTagsForCertificateRequest extends JsonObject {
  CertificateArn: Arn;
}

export interface ListTagsForCertificateResponse extends JsonObject {
  Tags?: TagList;
}

export interface PutAccountConfigurationRequest extends JsonObject {
  ExpiryEvents?: ExpiryEventsConfiguration;
  IdempotencyToken: IdempotencyToken;
}

export interface RemoveTagsFromCertificateRequest extends JsonObject {
  CertificateArn: Arn;
  Tags: TagList;
}

export interface RenewCertificateRequest extends JsonObject {
  CertificateArn: Arn;
}

export interface RequestCertificateRequest extends JsonObject {
  DomainName: DomainNameString;
  ValidationMethod?: ValidationMethod;
  SubjectAlternativeNames?: DomainNameString[];
  IdempotencyToken?: IdempotencyToken;
  DomainValidationOptions?: DomainValidationOption[];
  Options?: CertificateOptions;
  CertificateAuthorityArn?: Arn;
  Tags?: TagList;
  KeyAlgorithm?: KeyAlgorithm;
}

export interface RequestCertificateResponse extends JsonObject {
  CertificateArn?: Arn;
}

export interface ResendValidationEmailRequest extends JsonObject {
  CertificateArn: Arn;
  Domain: DomainNameString;
  ValidationDomain: DomainNameString;
}

export interface UpdateCertificateOptionsRequest extends JsonObject {
  CertificateArn: Arn;
  Options: CertificateOptions;
}

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "AddTagsToCertificate",
  "DeleteCertificate",
  "DescribeCertificate",
  "ExportCertificate",
  "GetAccountConfiguration",
  "GetCertificate",
  "ImportCertificate",
  "ListCertificates",
  "ListTagsForCertificate",
  "PutAccountConfiguration",
  "RemoveTagsFromCertificate",
  "RenewCertificate",
  "RequestCertificate",
  "ResendValidationEmail",
  "UpdateCertificateOptions",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for AWS Certificate Manager.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class AcmClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AcmClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://acm.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: OperationId): string {
    return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
  }

  private async invoke<T>(
    operationId: OperationId,
    body: JsonObject | undefined,
    options?: RequestOptions,
    query?: Record<string, string | number | undefined>
  ): Promise<T> {
    const path = appendQuery(this.operationPath(operationId), query ?? {});
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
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
        if (external?.aborted !== true && RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new AcmApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof AcmApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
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

  /** Adds one or more tags to an ACM certificate. */
  addTagsToCertificate(
    body: AddTagsToCertificateRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("AddTagsToCertificate", body, options);
  }

  /** Deletes a certificate and its associated private key. */
  deleteCertificate(
    body: DeleteCertificateRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("DeleteCertificate", body, options);
  }

  /** Returns detailed metadata about the specified certificate. */
  describeCertificate(
    body: DescribeCertificateRequest,
    options?: RequestOptions
  ): Promise<DescribeCertificateResponse> {
    return this.invoke<DescribeCertificateResponse>("DescribeCertificate", body, options);
  }

  /** Exports a private certificate issued by a private CA. */
  exportCertificate(
    body: ExportCertificateRequest,
    options?: RequestOptions
  ): Promise<ExportCertificateResponse> {
    return this.invoke<ExportCertificateResponse>("ExportCertificate", body, options);
  }

  /** Returns the account configuration options. */
  getAccountConfiguration(options?: RequestOptions): Promise<GetAccountConfigurationResponse> {
    return this.invoke<GetAccountConfigurationResponse>("GetAccountConfiguration", undefined, options);
  }

  /** Retrieves an ACM-issued certificate and its certificate chain. */
  getCertificate(
    body: GetCertificateRequest,
    options?: RequestOptions
  ): Promise<GetCertificateResponse> {
    return this.invoke<GetCertificateResponse>("GetCertificate", body, options);
  }

  /** Imports a certificate into ACM. */
  importCertificate(
    body: ImportCertificateRequest,
    options?: RequestOptions
  ): Promise<ImportCertificateResponse> {
    return this.invoke<ImportCertificateResponse>("ImportCertificate", body, options);
  }

  /** Retrieves a list of certificate ARNs and domain names. */
  listCertificates(
    body: ListCertificatesRequest = {},
    options?: RequestOptions
  ): Promise<ListCertificatesResponse> {
    return this.invoke<ListCertificatesResponse>("ListCertificates", body, options, {
      MaxItems: body.MaxItems,
      NextToken: body.NextToken,
    });
  }

  /** Lists the tags applied to a certificate. */
  listTagsForCertificate(
    body: ListTagsForCertificateRequest,
    options?: RequestOptions
  ): Promise<ListTagsForCertificateResponse> {
    return this.invoke<ListTagsForCertificateResponse>("ListTagsForCertificate", body, options);
  }

  /** Adds or modifies account-level configuration. */
  putAccountConfiguration(
    body: PutAccountConfigurationRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("PutAccountConfiguration", body, options);
  }

  /** Removes one or more tags from a certificate. */
  removeTagsFromCertificate(
    body: RemoveTagsFromCertificateRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("RemoveTagsFromCertificate", body, options);
  }

  /** Renews an eligible certificate. */
  renewCertificate(body: RenewCertificateRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("RenewCertificate", body, options);
  }

  /** Requests an ACM certificate for a fully qualified domain name. */
  requestCertificate(
    body: RequestCertificateRequest,
    options?: RequestOptions
  ): Promise<RequestCertificateResponse> {
    return this.invoke<RequestCertificateResponse>("RequestCertificate", body, options);
  }

  /** Resends the domain validation email. */
  resendValidationEmail(
    body: ResendValidationEmailRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("ResendValidationEmail", body, options);
  }

  /** Updates the options of a certificate. */
  updateCertificateOptions(
    body: UpdateCertificateOptionsRequest,
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("UpdateCertificateOptions", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: AcmClientConfig = {}): AcmClient {
  return new AcmClient(config);
}
