/**
 * Zero-dependency TypeScript SDK for the AWS IAM Roles Anywhere API
 * (2018-05-10).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that resolves the OpenAPI path template, query parameters and
 * optional JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-rolesanywhere-2018-05-10-openapi.json`.
 */
import { appendQuery, fillPath, resolveSameOrigin, splitTemplate, type QueryParams } from "./url";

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

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link RolesAnywhereClient}. */
export interface RolesAnywhereClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class RolesAnywhereApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "RolesAnywhereApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://rolesanywhere.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** UUID identifier of a profile, trust anchor, CRL or subject. */
export type Uuid = string;
/** Amazon resource name of an arbitrary resource. */
export type AmazonResourceName = string;
/** Amazon resource name of a profile. */
export type ProfileArn = string;
/** Amazon resource name of a trust anchor. */
export type TrustAnchorArn = string;
/** Amazon resource name of an IAM role that can be assumed. */
export type RoleArn = string;
/** Opaque pagination token. */
export type NextToken = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;

/** Type of trust anchor backing the certificate chain. */
export type TrustAnchorType = "AWS_ACM_PCA" | "CERTIFICATE_BUNDLE" | "SELF_SIGNED_REPOSITORY";
/** Event that can raise a notification. */
export type NotificationEvent = "CA_CERTIFICATE_EXPIRY" | "END_ENTITY_CERTIFICATE_EXPIRY";
/** Channel used to deliver a notification. */
export type NotificationChannel = "ALL";

/** A label that consists of a key and value you define. */
export interface Tag {
  key: string;
  value: string;
}

/** Customizable notification settings applied to notification events. */
export interface NotificationSetting {
  enabled: boolean;
  event: NotificationEvent;
  channel?: NotificationChannel;
  threshold?: number;
}

/** The state of a notification setting, including who configured it. */
export interface NotificationSettingDetail {
  enabled: boolean;
  event: NotificationEvent;
  channel?: NotificationChannel;
  configuredBy?: string;
  threshold?: number;
}

/** A notification setting key to reset: event plus optional channel. */
export interface NotificationSettingKey {
  event: NotificationEvent;
  channel?: NotificationChannel;
}

/** The trust anchor type and its related certificate data. */
export interface Source {
  sourceData?: SourceData;
  sourceType?: TrustAnchorType;
}

/** The data field of the trust anchor depending on its type. */
export interface SourceData {
  acmPcaArn?: string;
  x509CertificateData?: string;
}

/** The state of a profile after a read or write operation. */
export interface ProfileDetail {
  createdAt?: Timestamp;
  createdBy?: string;
  durationSeconds?: number;
  enabled?: boolean;
  managedPolicyArns?: string[];
  name?: string;
  profileArn?: ProfileArn;
  profileId?: Uuid;
  requireInstanceProperties?: boolean;
  roleArns?: RoleArn[];
  sessionPolicy?: string;
  updatedAt?: Timestamp;
}

/** The state of a trust anchor after a read or write operation. */
export interface TrustAnchorDetail {
  createdAt?: Timestamp;
  enabled?: boolean;
  name?: string;
  notificationSettings?: NotificationSettingDetail[];
  source?: Source;
  trustAnchorArn?: string;
  trustAnchorId?: Uuid;
  updatedAt?: Timestamp;
}

/** The state of a certificate revocation list after a read or write operation. */
export interface CrlDetail {
  createdAt?: Timestamp;
  crlArn?: string;
  crlData?: string;
  crlId?: Uuid;
  enabled?: boolean;
  name?: string;
  trustAnchorArn?: string;
  updatedAt?: Timestamp;
}

/** A record of a presented X509 credential from a temporary credential request. */
export interface CredentialSummary {
  enabled?: boolean;
  failed?: boolean;
  issuer?: string;
  seenAt?: Timestamp;
  serialNumber?: string;
  x509CertificateData?: string;
}

/** A key-value pair that identifies a property of the authenticating instance. */
export interface InstanceProperty {
  failed?: boolean;
  properties?: unknown;
  seenAt?: Timestamp;
}

/** The state of a subject after a read or write operation. */
export interface SubjectDetail {
  createdAt?: Timestamp;
  credentials?: CredentialSummary[];
  enabled?: boolean;
  instanceProperties?: InstanceProperty[];
  lastSeenAt?: Timestamp;
  subjectArn?: string;
  subjectId?: Uuid;
  updatedAt?: Timestamp;
  x509Subject?: string;
}

/** A summary representation of a subject. */
export interface SubjectSummary {
  createdAt?: Timestamp;
  enabled?: boolean;
  lastSeenAt?: Timestamp;
  subjectArn?: string;
  subjectId?: Uuid;
  updatedAt?: Timestamp;
  x509Subject?: string;
}

/** Response of CreateProfile, GetProfile, UpdateProfile, DeleteProfile, Disable/EnableProfile. */
export interface ProfileDetailResponse {
  profile?: ProfileDetail;
}

/** Response of CreateTrustAnchor, GetTrustAnchor, UpdateTrustAnchor, Delete/Disable/EnableTrustAnchor. */
export interface TrustAnchorDetailResponse {
  trustAnchor: TrustAnchorDetail;
}

/** Response of GetCrl, UpdateCrl, DeleteCrl, ImportCrl, Disable/EnableCrl. */
export interface CrlDetailResponse {
  crl: CrlDetail;
}

/** Response of GetSubject. */
export interface SubjectDetailResponse {
  subject?: SubjectDetail;
}

/** Response of ListProfiles. */
export interface ListProfilesResponse {
  nextToken?: NextToken;
  profiles?: ProfileDetail[];
}

/** Response of ListTrustAnchors. */
export interface ListTrustAnchorsResponse {
  nextToken?: NextToken;
  trustAnchors?: TrustAnchorDetail[];
}

/** Response of ListCrls. */
export interface ListCrlsResponse {
  crls?: CrlDetail[];
  nextToken?: NextToken;
}

/** Response of ListSubjects. */
export interface ListSubjectsResponse {
  nextToken?: NextToken;
  subjects?: SubjectSummary[];
}

/** Response of ListTagsForResource. */
export interface ListTagsForResourceResponse {
  tags?: Tag[];
}

/** Response of PutNotificationSettings and ResetNotificationSettings. */
export interface NotificationSettingsResponse {
  trustAnchor: TrustAnchorDetail;
}

/** Body of CreateProfile. */
export interface CreateProfileRequest {
  name: string;
  roleArns: RoleArn[];
  durationSeconds?: number;
  enabled?: boolean;
  managedPolicyArns?: string[];
  requireInstanceProperties?: boolean;
  sessionPolicy?: string;
  tags?: Tag[];
}

/** Body of CreateTrustAnchor. */
export interface CreateTrustAnchorRequest {
  name: string;
  source: Source;
  enabled?: boolean;
  notificationSettings?: NotificationSetting[];
  tags?: Tag[];
}

/** Body of UpdateCrl. */
export interface UpdateCrlRequest {
  crlData?: string;
  name?: string;
}

/** Body of UpdateProfile. */
export interface UpdateProfileRequest {
  durationSeconds?: number;
  managedPolicyArns?: string[];
  name?: string;
  roleArns?: RoleArn[];
  sessionPolicy?: string;
}

/** Body of UpdateTrustAnchor. */
export interface UpdateTrustAnchorRequest {
  name?: string;
  source?: Source;
}

/** Body of ImportCrl. */
export interface ImportCrlRequest {
  crlData: string;
  name: string;
  trustAnchorArn: TrustAnchorArn;
  enabled?: boolean;
  tags?: Tag[];
}

/** Body of PutNotificationSettings. */
export interface PutNotificationSettingsRequest {
  notificationSettings: NotificationSetting[];
  trustAnchorId: Uuid;
}

/** Body of ResetNotificationSettings. */
export interface ResetNotificationSettingsRequest {
  notificationSettingKeys: NotificationSettingKey[];
  trustAnchorId: Uuid;
}

/** Body of TagResource. */
export interface TagResourceRequest {
  resourceArn: AmazonResourceName;
  tags: Tag[];
}

/** Body of UntagResource. */
export interface UntagResourceRequest {
  resourceArn: AmazonResourceName;
  tagKeys: string[];
}

/** Optional pagination parameters shared by every list operation. */
export interface PaginationParams {
  nextToken?: NextToken;
  pageSize?: number;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/profiles", operationId: "CreateProfile" },
  { method: "GET", path: "/profiles", operationId: "ListProfiles" },
  { method: "POST", path: "/trustanchors", operationId: "CreateTrustAnchor" },
  { method: "GET", path: "/trustanchors", operationId: "ListTrustAnchors" },
  { method: "DELETE", path: "/crl/{crlId}", operationId: "DeleteCrl" },
  { method: "GET", path: "/crl/{crlId}", operationId: "GetCrl" },
  { method: "PATCH", path: "/crl/{crlId}", operationId: "UpdateCrl" },
  { method: "DELETE", path: "/profile/{profileId}", operationId: "DeleteProfile" },
  { method: "GET", path: "/profile/{profileId}", operationId: "GetProfile" },
  { method: "PATCH", path: "/profile/{profileId}", operationId: "UpdateProfile" },
  { method: "DELETE", path: "/trustanchor/{trustAnchorId}", operationId: "DeleteTrustAnchor" },
  { method: "GET", path: "/trustanchor/{trustAnchorId}", operationId: "GetTrustAnchor" },
  { method: "PATCH", path: "/trustanchor/{trustAnchorId}", operationId: "UpdateTrustAnchor" },
  { method: "POST", path: "/crl/{crlId}/disable", operationId: "DisableCrl" },
  { method: "POST", path: "/profile/{profileId}/disable", operationId: "DisableProfile" },
  { method: "POST", path: "/trustanchor/{trustAnchorId}/disable", operationId: "DisableTrustAnchor" },
  { method: "POST", path: "/crl/{crlId}/enable", operationId: "EnableCrl" },
  { method: "POST", path: "/profile/{profileId}/enable", operationId: "EnableProfile" },
  { method: "POST", path: "/trustanchor/{trustAnchorId}/enable", operationId: "EnableTrustAnchor" },
  { method: "GET", path: "/subject/{subjectId}", operationId: "GetSubject" },
  { method: "POST", path: "/crls", operationId: "ImportCrl" },
  { method: "GET", path: "/crls", operationId: "ListCrls" },
  { method: "GET", path: "/subjects", operationId: "ListSubjects" },
  { method: "GET", path: "/ListTagsForResource#resourceArn", operationId: "ListTagsForResource" },
  { method: "PATCH", path: "/put-notifications-settings", operationId: "PutNotificationSettings" },
  {
    method: "PATCH",
    path: "/reset-notifications-settings",
    operationId: "ResetNotificationSettings",
  },
  { method: "POST", path: "/TagResource", operationId: "TagResource" },
  { method: "POST", path: "/UntagResource", operationId: "UntagResource" },
];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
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

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: JsonObject;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/**
 * Client for the AWS IAM Roles Anywhere API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class RolesAnywhereClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: RolesAnywhereClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://rolesanywhere.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const parts = splitTemplate(template);
    const query: QueryParams = { ...options.query };
    for (const key of parts.fragmentKeys) {
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(parts.path, options.pathParams ?? {}), query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new RolesAnywhereApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof RolesAnywhereApiError) {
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

  /** Creates a profile: a list of roles that Roles Anywhere may assume. */
  createProfile(
    input: CreateProfileRequest,
    options?: RequestOptions
  ): Promise<ProfileDetailResponse> {
    return this.request("POST", "CreateProfile", "/profiles", { body: toBody(input), ...options });
  }

  /** Lists all profiles in the authenticated account and region. */
  listProfiles(
    input: PaginationParams = {},
    options?: RequestOptions
  ): Promise<ListProfilesResponse> {
    return this.request("GET", "ListProfiles", "/profiles", { query: toQuery(input), ...options });
  }

  /** Creates a trust anchor that ties Roles Anywhere to a certificate authority. */
  createTrustAnchor(
    input: CreateTrustAnchorRequest,
    options?: RequestOptions
  ): Promise<TrustAnchorDetailResponse> {
    return this.request("POST", "CreateTrustAnchor", "/trustanchors", {
      body: toBody(input),
      ...options,
    });
  }

  /** Lists the trust anchors in the authenticated account and region. */
  listTrustAnchors(
    input: PaginationParams = {},
    options?: RequestOptions
  ): Promise<ListTrustAnchorsResponse> {
    return this.request("GET", "ListTrustAnchors", "/trustanchors", {
      query: toQuery(input),
      ...options,
    });
  }

  /** Deletes a certificate revocation list. */
  deleteCrl(input: { crlId: Uuid }, options?: RequestOptions): Promise<CrlDetailResponse> {
    return this.request("DELETE", "DeleteCrl", "/crl/{crlId}", {
      pathParams: { crlId: input.crlId },
      ...options,
    });
  }

  /** Gets a certificate revocation list. */
  getCrl(input: { crlId: Uuid }, options?: RequestOptions): Promise<CrlDetailResponse> {
    return this.request("GET", "GetCrl", "/crl/{crlId}", {
      pathParams: { crlId: input.crlId },
      ...options,
    });
  }

  /** Updates a certificate revocation list. */
  updateCrl(
    input: { crlId: Uuid } & UpdateCrlRequest,
    options?: RequestOptions
  ): Promise<CrlDetailResponse> {
    const { crlId, ...body } = input;
    return this.request("PATCH", "UpdateCrl", "/crl/{crlId}", {
      pathParams: { crlId },
      body: toBody(body),
      ...options,
    });
  }

  /** Deletes a profile. */
  deleteProfile(input: { profileId: Uuid }, options?: RequestOptions): Promise<ProfileDetailResponse> {
    return this.request("DELETE", "DeleteProfile", "/profile/{profileId}", {
      pathParams: { profileId: input.profileId },
      ...options,
    });
  }

  /** Gets a profile. */
  getProfile(input: { profileId: Uuid }, options?: RequestOptions): Promise<ProfileDetailResponse> {
    return this.request("GET", "GetProfile", "/profile/{profileId}", {
      pathParams: { profileId: input.profileId },
      ...options,
    });
  }

  /** Updates a profile. */
  updateProfile(
    input: { profileId: Uuid } & UpdateProfileRequest,
    options?: RequestOptions
  ): Promise<ProfileDetailResponse> {
    const { profileId, ...body } = input;
    return this.request("PATCH", "UpdateProfile", "/profile/{profileId}", {
      pathParams: { profileId },
      body: toBody(body),
      ...options,
    });
  }

  /** Deletes a trust anchor. */
  deleteTrustAnchor(
    input: { trustAnchorId: Uuid },
    options?: RequestOptions
  ): Promise<TrustAnchorDetailResponse> {
    return this.request("DELETE", "DeleteTrustAnchor", "/trustanchor/{trustAnchorId}", {
      pathParams: { trustAnchorId: input.trustAnchorId },
      ...options,
    });
  }

  /** Gets a trust anchor. */
  getTrustAnchor(
    input: { trustAnchorId: Uuid },
    options?: RequestOptions
  ): Promise<TrustAnchorDetailResponse> {
    return this.request("GET", "GetTrustAnchor", "/trustanchor/{trustAnchorId}", {
      pathParams: { trustAnchorId: input.trustAnchorId },
      ...options,
    });
  }

  /** Updates a trust anchor. */
  updateTrustAnchor(
    input: { trustAnchorId: Uuid } & UpdateTrustAnchorRequest,
    options?: RequestOptions
  ): Promise<TrustAnchorDetailResponse> {
    const { trustAnchorId, ...body } = input;
    return this.request("PATCH", "UpdateTrustAnchor", "/trustanchor/{trustAnchorId}", {
      pathParams: { trustAnchorId },
      body: toBody(body),
      ...options,
    });
  }

  /** Disables a certificate revocation list. */
  disableCrl(input: { crlId: Uuid }, options?: RequestOptions): Promise<CrlDetailResponse> {
    return this.request("POST", "DisableCrl", "/crl/{crlId}/disable", {
      pathParams: { crlId: input.crlId },
      ...options,
    });
  }

  /** Disables a profile so temporary credential requests with it fail. */
  disableProfile(
    input: { profileId: Uuid },
    options?: RequestOptions
  ): Promise<ProfileDetailResponse> {
    return this.request("POST", "DisableProfile", "/profile/{profileId}/disable", {
      pathParams: { profileId: input.profileId },
      ...options,
    });
  }

  /** Disables a trust anchor so requests specifying it are unauthorized. */
  disableTrustAnchor(
    input: { trustAnchorId: Uuid },
    options?: RequestOptions
  ): Promise<TrustAnchorDetailResponse> {
    return this.request("POST", "DisableTrustAnchor", "/trustanchor/{trustAnchorId}/disable", {
      pathParams: { trustAnchorId: input.trustAnchorId },
      ...options,
    });
  }

  /** Enables a certificate revocation list. */
  enableCrl(input: { crlId: Uuid }, options?: RequestOptions): Promise<CrlDetailResponse> {
    return this.request("POST", "EnableCrl", "/crl/{crlId}/enable", {
      pathParams: { crlId: input.crlId },
      ...options,
    });
  }

  /** Enables temporary credential requests for a profile. */
  enableProfile(input: { profileId: Uuid }, options?: RequestOptions): Promise<ProfileDetailResponse> {
    return this.request("POST", "EnableProfile", "/profile/{profileId}/enable", {
      pathParams: { profileId: input.profileId },
      ...options,
    });
  }

  /** Enables a trust anchor so certificates in its chain are trusted. */
  enableTrustAnchor(
    input: { trustAnchorId: Uuid },
    options?: RequestOptions
  ): Promise<TrustAnchorDetailResponse> {
    return this.request("POST", "EnableTrustAnchor", "/trustanchor/{trustAnchorId}/enable", {
      pathParams: { trustAnchorId: input.trustAnchorId },
      ...options,
    });
  }

  /** Gets a subject: a certificate identity with its authentication history. */
  getSubject(input: { subjectId: Uuid }, options?: RequestOptions): Promise<SubjectDetailResponse> {
    return this.request("GET", "GetSubject", "/subject/{subjectId}", {
      pathParams: { subjectId: input.subjectId },
      ...options,
    });
  }

  /** Imports a certificate revocation list. */
  importCrl(input: ImportCrlRequest, options?: RequestOptions): Promise<CrlDetailResponse> {
    return this.request("POST", "ImportCrl", "/crls", { body: toBody(input), ...options });
  }

  /** Lists all certificate revocation lists in the authenticated account and region. */
  listCrls(input: PaginationParams = {}, options?: RequestOptions): Promise<ListCrlsResponse> {
    return this.request("GET", "ListCrls", "/crls", { query: toQuery(input), ...options });
  }

  /** Lists the subjects in the authenticated account and region. */
  listSubjects(
    input: PaginationParams = {},
    options?: RequestOptions
  ): Promise<ListSubjectsResponse> {
    return this.request("GET", "ListSubjects", "/subjects", {
      query: toQuery(input),
      ...options,
    });
  }

  /** Lists the tags attached to a resource. */
  listTagsForResource(
    input: { resourceArn: AmazonResourceName },
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request("GET", "ListTagsForResource", "/ListTagsForResource#resourceArn", {
      query: { resourceArn: input.resourceArn },
      ...options,
    });
  }

  /** Attaches notification settings to a trust anchor. */
  putNotificationSettings(
    input: PutNotificationSettingsRequest,
    options?: RequestOptions
  ): Promise<NotificationSettingsResponse> {
    return this.request("PATCH", "PutNotificationSettings", "/put-notifications-settings", {
      body: toBody(input),
      ...options,
    });
  }

  /** Resets custom notification settings to the Roles Anywhere defaults. */
  resetNotificationSettings(
    input: ResetNotificationSettingsRequest,
    options?: RequestOptions
  ): Promise<NotificationSettingsResponse> {
    return this.request("PATCH", "ResetNotificationSettings", "/reset-notifications-settings", {
      body: toBody(input),
      ...options,
    });
  }

  /** Attaches tags to a resource. */
  tagResource(input: TagResourceRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "TagResource", "/TagResource", {
      body: toBody(input),
      ...options,
    });
  }

  /** Removes tags from a resource. */
  untagResource(input: UntagResourceRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "UntagResource", "/UntagResource", {
      body: toBody(input),
      ...options,
    });
  }
}

/** Narrows a typed request body to the transport's JSON object shape. */
function toBody(value: object): JsonObject {
  return value as JsonObject;
}

/** Drops undefined entries so empty pagination params produce no query string. */
function toQuery(value: PaginationParams): QueryParams {
  return { nextToken: value.nextToken, pageSize: value.pageSize };
}

/** Creates a client with the given configuration. */
export function createClient(config: RolesAnywhereClientConfig = {}): RolesAnywhereClient {
  return new RolesAnywhereClient(config);
}
