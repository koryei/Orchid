/**
 * Zero-dependency TypeScript SDK for AWS Signer (2017-08-25).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. The service speaks the AWS REST-JSON protocol: every
 * operation is a real HTTP verb + path template, with path parameters,
 * query-string parameters and an optional JSON body.
 */
import { fillPath } from "./path";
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

/** Configuration for {@link SignerClient}. */
export interface SignerClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class SignerApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "SignerApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://signer.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Status of a signing profile. */
export type SigningProfileStatus = "Active" | "Canceled" | "Revoked";
/** Status of a signing job. */
export type SigningStatus = "InProgress" | "Failed" | "Succeeded";
/** Image format produced by a signing operation. */
export type ImageFormat = "JSON" | "JSONEmbedded" | "JSONDetached";
/** Encryption algorithm used by a signing operation. */
export type EncryptionAlgorithm = "RSA" | "ECDSA";
/** Hash algorithm used by a signing operation. */
export type HashAlgorithm = "SHA1" | "SHA256";
/** Time unit of a signature validity period. */
export type ValidityType = "DAYS" | "MONTHS" | "YEARS";
/** Map of signing parameter names to values. */
export type SigningParameters = Record<string, string>;
/** Map of tag keys to tag values. */
export type TagMap = Record<string, string>;

/** The ACM certificate used to sign code. */
export interface SigningMaterial {
  certificateArn?: string;
}

/** Default validity period of a generated signature. */
export interface SignatureValidityPeriod {
  value?: number;
  type?: ValidityType;
}

/** Overrides applied to the default encryption or hash algorithm. */
export interface SigningConfigurationOverrides {
  encryptionAlgorithm?: EncryptionAlgorithm;
  hashAlgorithm?: HashAlgorithm;
}

/** Overrides applied to the configuration of a signing platform. */
export interface SigningPlatformOverrides {
  signingConfiguration?: SigningConfigurationOverrides;
  signingImageFormat?: ImageFormat;
}

/** Location of unsigned code in a version-enabled S3 bucket. */
export interface S3Source {
  bucketName: string;
  key: string;
  version: string;
}

/** Location where signed code is written. */
export interface S3Destination {
  bucketName?: string;
  prefix?: string;
}

/** Unsigned code input of a signing job. */
export interface Source {
  s3?: S3Source;
}

/** Signed code output of a signing job. */
export interface Destination {
  s3?: S3Destination;
}

export interface AddProfilePermissionInput {
  profileName: string;
  action: string;
  principal: string;
  statementId: string;
  profileVersion?: string;
  revisionId?: string;
}

export interface ListProfilePermissionsInput {
  profileName: string;
  nextToken?: string;
}

export interface CancelSigningProfileInput {
  profileName: string;
}

export interface GetSigningProfileInput {
  profileName: string;
  profileOwner?: string;
}

export interface PutSigningProfileInput {
  profileName: string;
  platformId: string;
  signingMaterial?: SigningMaterial;
  signatureValidityPeriod?: SignatureValidityPeriod;
  overrides?: SigningPlatformOverrides;
  signingParameters?: SigningParameters;
  tags?: TagMap;
}

export interface DescribeSigningJobInput {
  jobId: string;
}

export interface GetRevocationStatusInput {
  signatureTimestamp: string;
  platformId: string;
  profileVersionArn: string;
  jobArn: string;
  certificateHashes: readonly string[];
}

export interface GetSigningPlatformInput {
  platformId: string;
}

export interface ListSigningJobsInput {
  status?: SigningStatus;
  platformId?: string;
  requestedBy?: string;
  maxResults?: number;
  nextToken?: string;
  isRevoked?: boolean;
  signatureExpiresBefore?: string;
  signatureExpiresAfter?: string;
  jobInvoker?: string;
}

export interface StartSigningJobInput {
  source: Source;
  destination: Destination;
  profileName: string;
  clientRequestToken: string;
  profileOwner?: string;
}

export interface ListSigningPlatformsInput {
  category?: string;
  partner?: string;
  target?: string;
  maxResults?: number;
  nextToken?: string;
}

export interface ListSigningProfilesInput {
  includeCanceled?: boolean;
  maxResults?: number;
  nextToken?: string;
  platformId?: string;
  statuses?: readonly SigningProfileStatus[];
}

export interface ListTagsForResourceInput {
  resourceArn: string;
}

export interface TagResourceInput {
  resourceArn: string;
  tags: TagMap;
}

export interface RemoveProfilePermissionInput {
  profileName: string;
  statementId: string;
  revisionId: string;
}

export interface RevokeSignatureInput {
  jobId: string;
  reason: string;
  jobOwner?: string;
}

export interface RevokeSigningProfileInput {
  profileName: string;
  profileVersion: string;
  reason: string;
  effectiveTime: string;
}

export interface SignPayloadInput {
  profileName: string;
  payload: string;
  payloadFormat: string;
  profileOwner?: string;
}

export interface UntagResourceInput {
  resourceArn: string;
  tagKeys: readonly string[];
}

interface CallSpec {
  method: string;
  path: string;
  pathParams?: Record<string, string | number | undefined>;
  query?: Record<string, string | number | boolean | readonly (string | number)[] | undefined>;
  body?: JsonObject;
}

const ENDPOINT_SPECS = [
  ["POST", "/signing-profiles/{profileName}/permissions", "AddProfilePermission"],
  ["GET", "/signing-profiles/{profileName}/permissions", "ListProfilePermissions"],
  ["DELETE", "/signing-profiles/{profileName}", "CancelSigningProfile"],
  ["GET", "/signing-profiles/{profileName}", "GetSigningProfile"],
  ["PUT", "/signing-profiles/{profileName}", "PutSigningProfile"],
  ["GET", "/signing-jobs/{jobId}", "DescribeSigningJob"],
  [
    "GET",
    "/revocations#signatureTimestamp&platformId&profileVersionArn&jobArn&certificateHashes",
    "GetRevocationStatus",
  ],
  ["GET", "/signing-platforms/{platformId}", "GetSigningPlatform"],
  ["GET", "/signing-jobs", "ListSigningJobs"],
  ["POST", "/signing-jobs", "StartSigningJob"],
  ["GET", "/signing-platforms", "ListSigningPlatforms"],
  ["GET", "/signing-profiles", "ListSigningProfiles"],
  ["GET", "/tags/{resourceArn}", "ListTagsForResource"],
  ["POST", "/tags/{resourceArn}", "TagResource"],
  [
    "DELETE",
    "/signing-profiles/{profileName}/permissions/{statementId}#revisionId",
    "RemoveProfilePermission",
  ],
  ["PUT", "/signing-jobs/{jobId}/revoke", "RevokeSignature"],
  ["PUT", "/signing-profiles/{profileName}/revoke", "RevokeSigningProfile"],
  ["POST", "/signing-jobs/with-payload", "SignPayload"],
  ["DELETE", "/tags/{resourceArn}#tagKeys", "UntagResource"],
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof ENDPOINT_SPECS)[number][2];

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS: readonly OperationId[] = ENDPOINT_SPECS.map((entry) => entry[2]);

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = ENDPOINT_SPECS.map(([method, path, operationId]) => ({
  method,
  path,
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

function errorCode(body: unknown, header: string | null): string | undefined {
  if (header !== null && header.length > 0) {
    const colon = header.indexOf(":");
    return colon < 0 ? header : header.slice(0, colon);
  }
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
  return baseDelayMs * attempt;
}

/**
 * Client for AWS Signer.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class SignerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SignerClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://signer.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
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

  private async send<T>(spec: CallSpec, options?: RequestOptions): Promise<T> {
    const path = appendQuery(fillPath(spec.path, spec.pathParams ?? {}), spec.query ?? {});
    const url = this.buildUrl(path);
    const payload = spec.body === undefined ? undefined : JSON.stringify(spec.body);
    const external = options?.signal ?? this.signal;
    let attempt = 0;
    let lastError: unknown;

    while (attempt <= this.maxRetries) {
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: spec.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        const canRetry =
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries;
        if (canRetry) {
          attempt += 1;
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new SignerApiError(
          `HTTP ${response.status} for ${spec.method} ${spec.path}`,
          response.status,
          parsed,
          errorCode(parsed, response.headers.get("x-amzn-errortype"))
        );
      } catch (error) {
        lastError = error;
        if (error instanceof SignerApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          attempt += 1;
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

  /** Adds cross-account permissions to a signing profile. */
  addProfilePermission(
    input: AddProfilePermissionInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      {
        method: "POST",
        path: "/signing-profiles/{profileName}/permissions",
        pathParams: { profileName: input.profileName },
        body: {
          profileVersion: input.profileVersion,
          action: input.action,
          principal: input.principal,
          revisionId: input.revisionId,
          statementId: input.statementId,
        },
      },
      options
    );
  }

  /** Lists the cross-account permissions of a signing profile. */
  listProfilePermissions(
    input: ListProfilePermissionsInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      {
        method: "GET",
        path: "/signing-profiles/{profileName}/permissions",
        pathParams: { profileName: input.profileName },
        query: { nextToken: input.nextToken },
      },
      options
    );
  }

  /** Cancels an ACTIVE signing profile. */
  cancelSigningProfile(
    input: CancelSigningProfileInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      {
        method: "DELETE",
        path: "/signing-profiles/{profileName}",
        pathParams: { profileName: input.profileName },
      },
      options
    );
  }

  /** Returns information about a signing profile. */
  getSigningProfile(input: GetSigningProfileInput, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>(
      {
        method: "GET",
        path: "/signing-profiles/{profileName}",
        pathParams: { profileName: input.profileName },
        query: { profileOwner: input.profileOwner },
      },
      options
    );
  }

  /** Creates or replaces a signing profile. */
  putSigningProfile(input: PutSigningProfileInput, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>(
      {
        method: "PUT",
        path: "/signing-profiles/{profileName}",
        pathParams: { profileName: input.profileName },
        body: {
          signingMaterial: input.signingMaterial,
          signatureValidityPeriod: input.signatureValidityPeriod,
          platformId: input.platformId,
          overrides: input.overrides,
          signingParameters: input.signingParameters,
          tags: input.tags,
        },
      },
      options
    );
  }

  /** Returns information about a specific signing job. */
  describeSigningJob(
    input: DescribeSigningJobInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      {
        method: "GET",
        path: "/signing-jobs/{jobId}",
        pathParams: { jobId: input.jobId },
      },
      options
    );
  }

  /** Retrieves the revocation status of a profile, job or certificate. */
  getRevocationStatus(
    input: GetRevocationStatusInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      {
        method: "GET",
        path: "/revocations#signatureTimestamp&platformId&profileVersionArn&jobArn&certificateHashes",
        query: {
          signatureTimestamp: input.signatureTimestamp,
          platformId: input.platformId,
          profileVersionArn: input.profileVersionArn,
          jobArn: input.jobArn,
          certificateHashes: input.certificateHashes,
        },
      },
      options
    );
  }

  /** Returns information about a signing platform. */
  getSigningPlatform(input: GetSigningPlatformInput, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>(
      {
        method: "GET",
        path: "/signing-platforms/{platformId}",
        pathParams: { platformId: input.platformId },
      },
      options
    );
  }

  /** Lists signing jobs, optionally filtered. */
  listSigningJobs(input: ListSigningJobsInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>(
      {
        method: "GET",
        path: "/signing-jobs",
        query: {
          status: input.status,
          platformId: input.platformId,
          requestedBy: input.requestedBy,
          maxResults: input.maxResults,
          nextToken: input.nextToken,
          isRevoked: input.isRevoked,
          signatureExpiresBefore: input.signatureExpiresBefore,
          signatureExpiresAfter: input.signatureExpiresAfter,
          jobInvoker: input.jobInvoker,
        },
      },
      options
    );
  }

  /** Initiates a signing job for code stored in S3. */
  startSigningJob(input: StartSigningJobInput, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>(
      {
        method: "POST",
        path: "/signing-jobs",
        body: {
          source: input.source,
          destination: input.destination,
          profileName: input.profileName,
          clientRequestToken: input.clientRequestToken,
          profileOwner: input.profileOwner,
        },
      },
      options
    );
  }

  /** Lists the signing platforms matching the request parameters. */
  listSigningPlatforms(
    input: ListSigningPlatformsInput = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      {
        method: "GET",
        path: "/signing-platforms",
        query: {
          category: input.category,
          partner: input.partner,
          target: input.target,
          maxResults: input.maxResults,
          nextToken: input.nextToken,
        },
      },
      options
    );
  }

  /** Lists the signing profiles in the account. */
  listSigningProfiles(
    input: ListSigningProfilesInput = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      {
        method: "GET",
        path: "/signing-profiles",
        query: {
          includeCanceled: input.includeCanceled,
          maxResults: input.maxResults,
          nextToken: input.nextToken,
          platformId: input.platformId,
          statuses: input.statuses,
        },
      },
      options
    );
  }

  /** Lists the tags of a signing profile resource. */
  listTagsForResource(
    input: ListTagsForResourceInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      {
        method: "GET",
        path: "/tags/{resourceArn}",
        pathParams: { resourceArn: input.resourceArn },
      },
      options
    );
  }

  /** Adds one or more tags to a signing profile. */
  tagResource(input: TagResourceInput, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>(
      {
        method: "POST",
        path: "/tags/{resourceArn}",
        pathParams: { resourceArn: input.resourceArn },
        body: { tags: input.tags },
      },
      options
    );
  }

  /** Removes cross-account permissions from a signing profile. */
  removeProfilePermission(
    input: RemoveProfilePermissionInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      {
        method: "DELETE",
        path: "/signing-profiles/{profileName}/permissions/{statementId}#revisionId",
        pathParams: { profileName: input.profileName, statementId: input.statementId },
        query: { revisionId: input.revisionId },
      },
      options
    );
  }

  /** Marks the signature of a signing job as revoked. */
  revokeSignature(input: RevokeSignatureInput, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>(
      {
        method: "PUT",
        path: "/signing-jobs/{jobId}/revoke",
        pathParams: { jobId: input.jobId },
        body: { jobOwner: input.jobOwner, reason: input.reason },
      },
      options
    );
  }

  /** Marks a signing profile as revoked from an effective time onwards. */
  revokeSigningProfile(
    input: RevokeSigningProfileInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      {
        method: "PUT",
        path: "/signing-profiles/{profileName}/revoke",
        pathParams: { profileName: input.profileName },
        body: {
          profileVersion: input.profileVersion,
          reason: input.reason,
          effectiveTime: input.effectiveTime,
        },
      },
      options
    );
  }

  /** Signs a binary payload and returns a signature envelope. */
  signPayload(input: SignPayloadInput, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>(
      {
        method: "POST",
        path: "/signing-jobs/with-payload",
        body: {
          profileName: input.profileName,
          profileOwner: input.profileOwner,
          payload: input.payload,
          payloadFormat: input.payloadFormat,
        },
      },
      options
    );
  }

  /** Removes one or more tags from a signing profile. */
  untagResource(input: UntagResourceInput, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>(
      {
        method: "DELETE",
        path: "/tags/{resourceArn}#tagKeys",
        pathParams: { resourceArn: input.resourceArn },
        query: { tagKeys: input.tagKeys },
      },
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SignerClientConfig = {}): SignerClient {
  return new SignerClient(config);
}
