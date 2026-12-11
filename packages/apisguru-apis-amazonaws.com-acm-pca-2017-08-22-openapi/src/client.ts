/**
 * Zero-dependency TypeScript SDK for the AWS Certificate Manager Private
 * Certificate Authority API (2017-08-22).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests follow the AWS JSON 1.1 protocol: every operation
 * is a POST to the service root with an `X-Amz-Target` header naming the
 * operation, and a JSON body.
 */
import type { TokenSource } from "./auth";
import { appendQuery } from "./query";
import {
  MAX_BODY_CHARS,
  assertSafeHeader,
  assertSafeOperationId,
  redactSecrets,
  sanitizeJson,
} from "./safety";
import { resolveSameOrigin } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of the SDK endpoint manifest. */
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

/** Configuration for {@link AcmPcaClient}. */
export interface AcmPcaClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  /** Credential source consulted before every attempt. */
  credentials?: TokenSource;
  /** Base delay of the exponential backoff used between retries. */
  retryBaseDelayMs?: number;
  /** Upper bound of any single backoff sleep. */
  maxRetryDelayMs?: number;
}

/** Tunables that govern how a failed attempt is retried. */
export interface RetryPolicy {
  /** Attempts after the first one. */
  maxRetries: number;
  /** Exponential backoff base, in milliseconds. */
  baseDelayMs: number;
  /** Cap applied to one sleep, in milliseconds. */
  maxDelayMs: number;
}

const MAX_ERROR_BODY_CHARS = 2048;

function describeBody(body: unknown): string {
  if (body === undefined || body === null) {
    return "no body";
  }
  const text = typeof body === "string" ? body : JSON.stringify(body) ?? "";
  return redactSecrets(text).slice(0, MAX_ERROR_BODY_CHARS);
}

/** Error thrown for every non-2xx response. */
export class AcmPcaApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "AcmPcaApiError";
    this.status = status;
    this.body = body;
  }

  /** One-line diagnostic that never contains credentials from the request. */
  override toString(): string {
    return `${this.name} ${this.status}: ${this.message} (${describeBody(this.body)})`;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://acm-pca.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "ACMPrivateCA";
export const DEFAULT_RETRY_POLICY: RetryPolicy = {
  maxRetries: 2,
  baseDelayMs: 50,
  maxDelayMs: 2000,
};

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** True when a status code is worth another attempt. */
export function isRetryableStatus(status: number): boolean {
  return RETRYABLE_STATUS.has(status);
}

/** Reads an abort flag through a call so no narrowing leaks between checks. */
export function isAborted(signal?: AbortSignal): boolean {
  return signal !== undefined && signal.aborted;
}

/**
 * Delay before the next attempt: honours a numeric `Retry-After` (seconds)
 * but never sleeps longer than the policy cap, otherwise backs off
 * exponentially (base * 2^attempt) capped the same way.
 */
export function retryDelayMs(
  attempt: number,
  retryAfter: string | null,
  policy: RetryPolicy = DEFAULT_RETRY_POLICY
): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, policy.maxDelayMs);
  }
  return Math.min(policy.baseDelayMs * 2 ** attempt, policy.maxDelayMs);
}

/** Amazon Resource Name of a private CA, certificate or policy resource. */
export type Arn = string;
/** AWS account identifier. */
export type AccountId = string;
/** Alphanumeric audit report identifier. */
export type AuditReportId = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Maximum number of items returned on one page. */
export type MaxResults = number;
/** ISO-8601 timestamp. */
export type TStamp = string;
/** Base64 PEM certificate, chain or certificate signing request. */
export type CertificateBody = string;
/** Base64 PEM certificate chain. */
export type CertificateChain = string;
/** Base64 PEM certificate signing request. */
export type CsrBody = string;
/** JSON document describing a resource-based policy. */
export type AWSPolicy = string;
/** Name of an S3 bucket that stores reports or CRLs. */
export type S3BucketName = string;
/** Key that uniquely identifies an object in an S3 bucket. */
export type S3Key = string;
/** Hex-encoded certificate serial number. */
export type CertificateSerial = string;
/** Idempotency token that deduplicates repeated calls. */
export type IdempotencyToken = string;
/** Service principal that receives a permission. */
export type Principal = string;
/** Number of days a deleted CA remains restorable. */
export type PermanentDeletionTimeInDays = number;
/** A long integer interpreted according to a {@link ValidityPeriodType}. */
export type PositiveLong = number;

/** Type of private CA. */
export type CertificateAuthorityType = "ROOT" | "SUBORDINATE";

/** Lifecycle status of a private CA. */
export type CertificateAuthorityStatus =
  | "CREATING"
  | "PENDING_CERTIFICATE"
  | "ACTIVE"
  | "DELETED"
  | "DISABLED"
  | "EXPIRED"
  | "FAILED";

/** Reason a CA creation request failed. */
export type FailureReason = "REQUEST_TIMED_OUT" | "UNSUPPORTED_ALGORITHM" | "OTHER";

/** Usage mode of a private CA. */
export type CertificateAuthorityUsageMode = "GENERAL_PURPOSE" | "SHORT_LIVED_CERTIFICATE";

/** Key algorithm and size used to create the CA key pair. */
export type KeyAlgorithm = "RSA_2048" | "RSA_4096" | "EC_prime256v1" | "EC_secp384r1";

/** Signing algorithm used by the CA. */
export type SigningAlgorithm =
  | "SHA256WITHECDSA"
  | "SHA384WITHECDSA"
  | "SHA512WITHECDSA"
  | "SHA256WITHRSA"
  | "SHA384WITHRSA"
  | "SHA512WITHRSA";

/** Cryptographic key management compliance standard. */
export type KeyStorageSecurityStandard =
  | "FIPS_140_2_LEVEL_2_OR_HIGHER"
  | "FIPS_140_2_LEVEL_3_OR_HIGHER";

/** Format of an audit report. */
export type AuditReportResponseFormat = "JSON" | "CSV";

/** Status of an audit report. */
export type AuditReportStatus = "CREATING" | "SUCCESS" | "FAILED";

/** How a validity value is interpreted. */
export type ValidityPeriodType = "END_DATE" | "ABSOLUTE" | "DAYS" | "MONTHS" | "YEARS";

/** Reason a certificate was revoked. */
export type RevocationReason =
  | "UNSPECIFIED"
  | "KEY_COMPROMISE"
  | "CERTIFICATE_AUTHORITY_COMPROMISE"
  | "AFFILIATION_CHANGED"
  | "SUPERSEDED"
  | "CESSATION_OF_OPERATION"
  | "PRIVILEGE_WITHDRAWN"
  | "A_A_COMPROMISE";

/** Action a service principal may perform on a CA. */
export type ActionType = "IssueCertificate" | "GetCertificate" | "ListPermissions";

/** Owner filter for listing CAs. */
export type ResourceOwner = "SELF" | "OTHER_ACCOUNTS";

/** Public-read setting applied to CRL objects. */
export type S3ObjectAcl = "PUBLIC_READ" | "BUCKET_OWNER_FULL_CONTROL";

/** A key-value label attached to a private CA. */
export interface Tag {
  Key: string;
  Value?: string;
}

/** One or more tags. */
export type TagList = Tag[];

/** Validity window of a certificate. */
export interface Validity {
  Value: PositiveLong;
  Type: ValidityPeriodType;
}

/** X.500 distinguished name of a certificate subject. */
export interface Asn1Subject {
  Country?: string;
  Organization?: string;
  OrganizationalUnit?: string;
  DistinguishedNameQualifier?: string;
  State?: string;
  CommonName?: string;
  SerialNumber?: string;
  Locality?: string;
  Title?: string;
  Surname?: string;
  GivenName?: string;
  Initials?: string;
  Pseudonym?: string;
  GenerationQualifier?: string;
  CustomAttributes?: Array<{ ObjectIdentifier: string; Value: string }>;
}

/** Key usage flags of a certificate. */
export interface KeyUsage {
  DigitalSignature?: boolean;
  NonRepudiation?: boolean;
  KeyEncipherment?: boolean;
  DataEncipherment?: boolean;
  KeyAgreement?: boolean;
  KeyCertSign?: boolean;
  CRLSign?: boolean;
  EncipherOnly?: boolean;
  DecipherOnly?: boolean;
}

/** Access description used by authority/subject information access extensions. */
export interface AccessDescription {
  AccessMethod: { CustomObjectIdentifier?: string; AccessMethodType?: string };
  AccessLocation: JsonObject;
}

/** Extensions added to a certificate signing request. */
export interface CsrExtensions {
  KeyUsage?: KeyUsage;
  SubjectInformationAccess?: AccessDescription[];
}

/** Algorithm, signing algorithm and subject of a private CA. */
export interface CertificateAuthorityConfiguration {
  KeyAlgorithm: KeyAlgorithm;
  SigningAlgorithm: SigningAlgorithm;
  Subject: Asn1Subject;
  CsrExtensions?: CsrExtensions;
}

/** Certificate revocation list configuration. */
export interface CrlConfiguration {
  Enabled: boolean;
  ExpirationInDays?: number;
  CustomCname?: string;
  S3BucketName?: string;
  S3ObjectAcl?: S3ObjectAcl;
}

/** Online certificate status protocol configuration. */
export interface OcspConfiguration {
  Enabled: boolean;
  OcspCustomCname?: string;
}

/** Revocation settings of a private CA. */
export interface RevocationConfiguration {
  CrlConfiguration?: CrlConfiguration;
  OcspConfiguration?: OcspConfiguration;
}

/** Summary of a private CA. */
export interface CertificateAuthority {
  Arn?: Arn;
  OwnerAccount?: AccountId;
  CreatedAt?: TStamp;
  LastStateChangeAt?: TStamp;
  Type?: CertificateAuthorityType;
  Serial?: string;
  Status?: CertificateAuthorityStatus;
  NotBefore?: TStamp;
  NotAfter?: TStamp;
  FailureReason?: FailureReason;
  CertificateAuthorityConfiguration?: CertificateAuthorityConfiguration;
  RevocationConfiguration?: RevocationConfiguration;
  RestorableUntil?: TStamp;
  KeyStorageSecurityStandard?: KeyStorageSecurityStandard;
  UsageMode?: CertificateAuthorityUsageMode;
}

/** X.509 extension passthrough information for an issued certificate. */
export interface ApiPassthrough {
  Extensions?: JsonObject;
  Subject?: Asn1Subject;
}

/** A permission granted on a private CA. */
export interface Permission {
  CertificateAuthorityArn?: Arn;
  CreatedAt?: TStamp;
  Principal?: Principal;
  SourceAccount?: AccountId;
  Actions?: ActionType[];
  Policy?: AWSPolicy;
}

export interface CreateCertificateAuthorityRequest extends JsonObject {
  CertificateAuthorityConfiguration: CertificateAuthorityConfiguration;
  CertificateAuthorityType: CertificateAuthorityType;
  RevocationConfiguration?: RevocationConfiguration;
  IdempotencyToken?: IdempotencyToken;
  KeyStorageSecurityStandard?: KeyStorageSecurityStandard;
  Tags?: TagList;
  UsageMode?: CertificateAuthorityUsageMode;
}

export interface CreateCertificateAuthorityResponse extends JsonObject {
  CertificateAuthorityArn?: Arn;
}

export interface CreateCertificateAuthorityAuditReportRequest extends JsonObject {
  CertificateAuthorityArn: Arn;
  S3BucketName: S3BucketName;
  AuditReportResponseFormat: AuditReportResponseFormat;
}

export interface CreateCertificateAuthorityAuditReportResponse extends JsonObject {
  AuditReportId?: AuditReportId;
  S3Key?: S3Key;
}

export interface CreatePermissionRequest extends JsonObject {
  CertificateAuthorityArn: Arn;
  Principal: Principal;
  SourceAccount?: AccountId;
  Actions: ActionType[];
}

export interface DeleteCertificateAuthorityRequest extends JsonObject {
  CertificateAuthorityArn: Arn;
  PermanentDeletionTimeInDays?: PermanentDeletionTimeInDays;
}

export interface DeletePermissionRequest extends JsonObject {
  CertificateAuthorityArn: Arn;
  Principal: Principal;
  SourceAccount?: AccountId;
}

export interface DeletePolicyRequest extends JsonObject {
  ResourceArn: Arn;
}

export interface DescribeCertificateAuthorityRequest extends JsonObject {
  CertificateAuthorityArn: Arn;
}

export interface DescribeCertificateAuthorityResponse extends JsonObject {
  CertificateAuthority?: CertificateAuthority;
}

export interface DescribeCertificateAuthorityAuditReportRequest extends JsonObject {
  CertificateAuthorityArn: Arn;
  AuditReportId: AuditReportId;
}

export interface DescribeCertificateAuthorityAuditReportResponse extends JsonObject {
  AuditReportId?: AuditReportId;
  AuditReportStatus?: AuditReportStatus;
  S3BucketName?: S3BucketName;
  S3Key?: S3Key;
  CreatedAt?: TStamp;
}

export interface GetCertificateRequest extends JsonObject {
  CertificateAuthorityArn: Arn;
  CertificateArn: Arn;
}

export interface GetCertificateResponse extends JsonObject {
  Certificate?: CertificateBody;
  CertificateChain?: CertificateChain;
}

export interface GetCertificateAuthorityCertificateRequest extends JsonObject {
  CertificateAuthorityArn: Arn;
}

export interface GetCertificateAuthorityCertificateResponse extends JsonObject {
  Certificate?: CertificateBody;
  CertificateChain?: CertificateChain;
}

export interface GetCertificateAuthorityCsrRequest extends JsonObject {
  CertificateAuthorityArn: Arn;
}

export interface GetCertificateAuthorityCsrResponse extends JsonObject {
  Csr?: CsrBody;
}

export interface GetPolicyRequest extends JsonObject {
  ResourceArn: Arn;
}

export interface GetPolicyResponse extends JsonObject {
  Policy?: AWSPolicy;
}

export interface ImportCertificateAuthorityCertificateRequest extends JsonObject {
  CertificateAuthorityArn: Arn;
  Certificate: CertificateBody;
  CertificateChain?: CertificateChain;
}

export interface IssueCertificateRequest extends JsonObject {
  ApiPassthrough?: ApiPassthrough;
  CertificateAuthorityArn: Arn;
  Csr: string;
  SigningAlgorithm: SigningAlgorithm;
  TemplateArn?: Arn;
  Validity: Validity;
  ValidityNotBefore?: Validity;
  IdempotencyToken?: IdempotencyToken;
}

export interface IssueCertificateResponse extends JsonObject {
  CertificateArn?: Arn;
}

export interface ListCertificateAuthoritiesRequest extends JsonObject {
  NextToken?: NextToken;
  MaxResults?: MaxResults;
  ResourceOwner?: ResourceOwner;
}

export interface ListCertificateAuthoritiesResponse extends JsonObject {
  CertificateAuthorities?: CertificateAuthority[];
  NextToken?: NextToken;
}

export interface ListPermissionsRequest extends JsonObject {
  CertificateAuthorityArn: Arn;
  NextToken?: NextToken;
  MaxResults?: MaxResults;
}

export interface ListPermissionsResponse extends JsonObject {
  Permissions?: Permission[];
  NextToken?: NextToken;
}

export interface ListTagsRequest extends JsonObject {
  CertificateAuthorityArn: Arn;
  NextToken?: NextToken;
  MaxResults?: MaxResults;
}

export interface ListTagsResponse extends JsonObject {
  Tags?: TagList;
  NextToken?: NextToken;
}

export interface PutPolicyRequest extends JsonObject {
  ResourceArn: Arn;
  Policy: AWSPolicy;
}

export interface RestoreCertificateAuthorityRequest extends JsonObject {
  CertificateAuthorityArn: Arn;
}

export interface RevokeCertificateRequest extends JsonObject {
  CertificateAuthorityArn: Arn;
  CertificateSerial: CertificateSerial;
  RevocationReason: RevocationReason;
}

export interface TagCertificateAuthorityRequest extends JsonObject {
  CertificateAuthorityArn: Arn;
  Tags: TagList;
}

export interface UntagCertificateAuthorityRequest extends JsonObject {
  CertificateAuthorityArn: Arn;
  Tags: TagList;
}

export interface UpdateCertificateAuthorityRequest extends JsonObject {
  CertificateAuthorityArn: Arn;
  RevocationConfiguration?: RevocationConfiguration;
  Status?: CertificateAuthorityStatus;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  {
    method: "POST",
    path: "/#X-Amz-Target=ACMPrivateCA.CreateCertificateAuthority",
    operationId: "CreateCertificateAuthority",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ACMPrivateCA.CreateCertificateAuthorityAuditReport",
    operationId: "CreateCertificateAuthorityAuditReport",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ACMPrivateCA.CreatePermission",
    operationId: "CreatePermission",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ACMPrivateCA.DeleteCertificateAuthority",
    operationId: "DeleteCertificateAuthority",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ACMPrivateCA.DeletePermission",
    operationId: "DeletePermission",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ACMPrivateCA.DeletePolicy",
    operationId: "DeletePolicy",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ACMPrivateCA.DescribeCertificateAuthority",
    operationId: "DescribeCertificateAuthority",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ACMPrivateCA.DescribeCertificateAuthorityAuditReport",
    operationId: "DescribeCertificateAuthorityAuditReport",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ACMPrivateCA.GetCertificate",
    operationId: "GetCertificate",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ACMPrivateCA.GetCertificateAuthorityCertificate",
    operationId: "GetCertificateAuthorityCertificate",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ACMPrivateCA.GetCertificateAuthorityCsr",
    operationId: "GetCertificateAuthorityCsr",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ACMPrivateCA.GetPolicy",
    operationId: "GetPolicy",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ACMPrivateCA.ImportCertificateAuthorityCertificate",
    operationId: "ImportCertificateAuthorityCertificate",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ACMPrivateCA.IssueCertificate",
    operationId: "IssueCertificate",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ACMPrivateCA.ListCertificateAuthorities",
    operationId: "ListCertificateAuthorities",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ACMPrivateCA.ListPermissions",
    operationId: "ListPermissions",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ACMPrivateCA.ListTags",
    operationId: "ListTags",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ACMPrivateCA.PutPolicy",
    operationId: "PutPolicy",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ACMPrivateCA.RestoreCertificateAuthority",
    operationId: "RestoreCertificateAuthority",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ACMPrivateCA.RevokeCertificate",
    operationId: "RevokeCertificate",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ACMPrivateCA.TagCertificateAuthority",
    operationId: "TagCertificateAuthority",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ACMPrivateCA.UntagCertificateAuthority",
    operationId: "UntagCertificateAuthority",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ACMPrivateCA.UpdateCertificateAuthority",
    operationId: "UpdateCertificateAuthority",
  },
];

export type SdkEndpoint = EndpointSpec;

function parseBody(text: string): unknown {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    return redactSecrets(trimmed).slice(0, MAX_ERROR_BODY_CHARS);
  }
}

/** Sleeps for `ms`, rejecting as soon as `signal` aborts. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (isAborted(signal)) {
      reject(new Error("Request aborted"));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error("Request aborted"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Serializes a payload after stripping prototype keys and bounding its size. */
function serializeBody(body: JsonObject): string {
  const payload = JSON.stringify(sanitizeJson(body)) ?? "{}";
  if (payload.length > MAX_BODY_CHARS) {
    throw new Error("Request payload exceeds the maximum body size");
  }
  return payload;
}

/**
 * Client for the AWS Certificate Manager Private CA API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff, credential
 * refresh) live in one place so each endpoint method stays a thin wrapper.
 */
export class AcmPcaClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly policy: RetryPolicy;
  private readonly signal: AbortSignal | undefined;
  private readonly credentials: TokenSource | undefined;

  constructor(config: AcmPcaClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://acm-pca.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...config.headers,
    };
    for (const [name, value] of Object.entries(this.defaultHeaders)) {
      assertSafeHeader(name, value);
    }
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.policy = {
      maxRetries: config.maxRetries ?? DEFAULT_RETRY_POLICY.maxRetries,
      baseDelayMs: config.retryBaseDelayMs ?? DEFAULT_RETRY_POLICY.baseDelayMs,
      maxDelayMs: config.maxRetryDelayMs ?? DEFAULT_RETRY_POLICY.maxDelayMs,
    };
    this.signal = config.signal;
    this.credentials = config.credentials;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Headers for one attempt, including the refreshed credential if any. */
  private async attemptHeaders(
    operationId: string,
    extra: Record<string, string> | undefined
  ): Promise<Headers> {
    const headers = new Headers(this.defaultHeaders);
    headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
    if (this.credentials !== undefined) {
      headers.set("Authorization", `Bearer ${await this.credentials.getToken()}`);
    }
    for (const [key, value] of Object.entries(extra ?? {})) {
      assertSafeHeader(key, value);
      headers.set(key, value);
    }
    return headers;
  }

  private async request<T>(
    operationId: string,
    path: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    assertSafeOperationId(operationId);
    const url = this.buildUrl(path);
    const payload = serializeBody(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.policy.maxRetries; attempt += 1) {
      if (isAborted(external)) {
        throw new Error(`Request aborted before attempt ${attempt + 1} for ${operationId}`);
      }
      const controller = new AbortController();
      const timedOut = { value: false };
      const timer = setTimeout(() => {
        timedOut.value = true;
        controller.abort();
      }, this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = await this.attemptHeaders(operationId, options?.headers);
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (isRetryableStatus(response.status) && attempt < this.policy.maxRetries) {
          await sleep(
            retryDelayMs(attempt, response.headers.get("Retry-After"), this.policy),
            external
          );
          continue;
        }
        throw new AcmPcaApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof AcmPcaApiError) {
          throw error;
        }
        if (isAborted(external)) {
          throw error;
        }
        if (timedOut.value) {
          lastError = new Error(`Request timed out after ${this.timeoutMs}ms for ${operationId}`);
        }
        if (attempt < this.policy.maxRetries) {
          await sleep(retryDelayMs(attempt, null, this.policy), external);
          continue;
        }
        throw lastError;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Creates a root or subordinate private CA. */
  createCertificateAuthority(
    body: CreateCertificateAuthorityRequest,
    options?: RequestOptions
  ): Promise<CreateCertificateAuthorityResponse> {
    return this.request<CreateCertificateAuthorityResponse>(
      "CreateCertificateAuthority",
      "/#X-Amz-Target=ACMPrivateCA.CreateCertificateAuthority",
      body,
      options
    );
  }

  /** Creates an audit report of every use of the CA private key. */
  createCertificateAuthorityAuditReport(
    body: CreateCertificateAuthorityAuditReportRequest,
    options?: RequestOptions
  ): Promise<CreateCertificateAuthorityAuditReportResponse> {
    return this.request<CreateCertificateAuthorityAuditReportResponse>(
      "CreateCertificateAuthorityAuditReport",
      "/#X-Amz-Target=ACMPrivateCA.CreateCertificateAuthorityAuditReport",
      body,
      options
    );
  }

  /** Grants one or more permissions on a private CA. */
  createPermission(body: CreatePermissionRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "CreatePermission",
      "/#X-Amz-Target=ACMPrivateCA.CreatePermission",
      body,
      options
    );
  }

  /** Deletes a private CA. */
  deleteCertificateAuthority(
    body: DeleteCertificateAuthorityRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DeleteCertificateAuthority",
      "/#X-Amz-Target=ACMPrivateCA.DeleteCertificateAuthority",
      body,
      options
    );
  }

  /** Revokes permissions previously granted on a private CA. */
  deletePermission(body: DeletePermissionRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DeletePermission",
      "/#X-Amz-Target=ACMPrivateCA.DeletePermission",
      body,
      options
    );
  }

  /** Deletes the resource-based policy attached to a private CA. */
  deletePolicy(body: DeletePolicyRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DeletePolicy",
      "/#X-Amz-Target=ACMPrivateCA.DeletePolicy",
      body,
      options
    );
  }

  /** Describes one private CA. */
  describeCertificateAuthority(
    body: DescribeCertificateAuthorityRequest,
    options?: RequestOptions
  ): Promise<DescribeCertificateAuthorityResponse> {
    return this.request<DescribeCertificateAuthorityResponse>(
      "DescribeCertificateAuthority",
      "/#X-Amz-Target=ACMPrivateCA.DescribeCertificateAuthority",
      body,
      options
    );
  }

  /** Describes a specific audit report. */
  describeCertificateAuthorityAuditReport(
    body: DescribeCertificateAuthorityAuditReportRequest,
    options?: RequestOptions
  ): Promise<DescribeCertificateAuthorityAuditReportResponse> {
    return this.request<DescribeCertificateAuthorityAuditReportResponse>(
      "DescribeCertificateAuthorityAuditReport",
      "/#X-Amz-Target=ACMPrivateCA.DescribeCertificateAuthorityAuditReport",
      body,
      options
    );
  }

  /** Retrieves an issued certificate and its chain. */
  getCertificate(
    body: GetCertificateRequest,
    options?: RequestOptions
  ): Promise<GetCertificateResponse> {
    return this.request<GetCertificateResponse>(
      "GetCertificate",
      "/#X-Amz-Target=ACMPrivateCA.GetCertificate",
      body,
      options
    );
  }

  /** Retrieves the CA certificate and chain. */
  getCertificateAuthorityCertificate(
    body: GetCertificateAuthorityCertificateRequest,
    options?: RequestOptions
  ): Promise<GetCertificateAuthorityCertificateResponse> {
    return this.request<GetCertificateAuthorityCertificateResponse>(
      "GetCertificateAuthorityCertificate",
      "/#X-Amz-Target=ACMPrivateCA.GetCertificateAuthorityCertificate",
      body,
      options
    );
  }

  /** Retrieves the certificate signing request of a private CA. */
  getCertificateAuthorityCsr(
    body: GetCertificateAuthorityCsrRequest,
    options?: RequestOptions
  ): Promise<GetCertificateAuthorityCsrResponse> {
    return this.request<GetCertificateAuthorityCsrResponse>(
      "GetCertificateAuthorityCsr",
      "/#X-Amz-Target=ACMPrivateCA.GetCertificateAuthorityCsr",
      body,
      options
    );
  }

  /** Retrieves the resource-based policy attached to a private CA. */
  getPolicy(body: GetPolicyRequest, options?: RequestOptions): Promise<GetPolicyResponse> {
    return this.request<GetPolicyResponse>(
      "GetPolicy",
      "/#X-Amz-Target=ACMPrivateCA.GetPolicy",
      body,
      options
    );
  }

  /** Imports a signed private CA certificate into ACM Private CA. */
  importCertificateAuthorityCertificate(
    body: ImportCertificateAuthorityCertificateRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "ImportCertificateAuthorityCertificate",
      "/#X-Amz-Target=ACMPrivateCA.ImportCertificateAuthorityCertificate",
      body,
      options
    );
  }

  /** Issues a certificate signed by your private CA. */
  issueCertificate(
    body: IssueCertificateRequest,
    options?: RequestOptions
  ): Promise<IssueCertificateResponse> {
    return this.request<IssueCertificateResponse>(
      "IssueCertificate",
      "/#X-Amz-Target=ACMPrivateCA.IssueCertificate",
      body,
      options
    );
  }

  /** Lists the private CAs you created. */
  listCertificateAuthorities(
    body: ListCertificateAuthoritiesRequest = {},
    options?: RequestOptions
  ): Promise<ListCertificateAuthoritiesResponse> {
    const path = appendQuery("/#X-Amz-Target=ACMPrivateCA.ListCertificateAuthorities", {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListCertificateAuthoritiesResponse>(
      "ListCertificateAuthorities",
      path,
      body,
      options
    );
  }

  /** Lists the permissions granted on a private CA. */
  listPermissions(
    body: ListPermissionsRequest,
    options?: RequestOptions
  ): Promise<ListPermissionsResponse> {
    const path = appendQuery("/#X-Amz-Target=ACMPrivateCA.ListPermissions", {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListPermissionsResponse>("ListPermissions", path, body, options);
  }

  /** Lists the tags associated with a private CA. */
  listTags(body: ListTagsRequest, options?: RequestOptions): Promise<ListTagsResponse> {
    const path = appendQuery("/#X-Amz-Target=ACMPrivateCA.ListTags", {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListTagsResponse>("ListTags", path, body, options);
  }

  /** Attaches a resource-based policy to a private CA. */
  putPolicy(body: PutPolicyRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PutPolicy",
      "/#X-Amz-Target=ACMPrivateCA.PutPolicy",
      body,
      options
    );
  }

  /** Restores a private CA that is in the DELETED state. */
  restoreCertificateAuthority(
    body: RestoreCertificateAuthorityRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "RestoreCertificateAuthority",
      "/#X-Amz-Target=ACMPrivateCA.RestoreCertificateAuthority",
      body,
      options
    );
  }

  /** Revokes an issued certificate. */
  revokeCertificate(
    body: RevokeCertificateRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "RevokeCertificate",
      "/#X-Amz-Target=ACMPrivateCA.RevokeCertificate",
      body,
      options
    );
  }

  /** Adds one or more tags to a private CA. */
  tagCertificateAuthority(
    body: TagCertificateAuthorityRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "TagCertificateAuthority",
      "/#X-Amz-Target=ACMPrivateCA.TagCertificateAuthority",
      body,
      options
    );
  }

  /** Removes one or more tags from a private CA. */
  untagCertificateAuthority(
    body: UntagCertificateAuthorityRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "UntagCertificateAuthority",
      "/#X-Amz-Target=ACMPrivateCA.UntagCertificateAuthority",
      body,
      options
    );
  }

  /** Updates the status or revocation configuration of a private CA. */
  updateCertificateAuthority(
    body: UpdateCertificateAuthorityRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "UpdateCertificateAuthority",
      "/#X-Amz-Target=ACMPrivateCA.UpdateCertificateAuthority",
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: AcmPcaClientConfig = {}): AcmPcaClient {
  return new AcmPcaClient(config);
}
