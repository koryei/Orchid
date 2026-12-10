/**
 * Zero-dependency TypeScript SDK for the Amazon Nimble Studio API (2020-08-01).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation maps 1:1 to the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-nimble-2020-08-01-openapi.json`.
 *
 * Nimble Studio speaks the AWS REST-JSON protocol: resources live under REST
 * paths such as `/2020-08-01/studios/{studioId}`, JSON request bodies are sent
 * for mutating operations, and paginated queries travel as query parameters.
 */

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

/** Configuration for {@link NimbleStudioClient}. */
export interface NimbleStudioClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class NimbleStudioApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "NimbleStudioApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default AWS region used when none is configured. */
export const DEFAULT_REGION = "us-east-1";
/** Default Nimble Studio endpoint for {@link DEFAULT_REGION}. */
export const DEFAULT_BASE_URL = `https://nimble.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const JSON_CONTENT_TYPE = "application/json";

/** A resource returned by the studio APIs. */
export interface Studio extends JsonObject {
  studioId?: string;
  studioName?: string;
  displayName?: string;
  state?: string;
  statusCode?: string;
  statusMessage?: string;
  arn?: string;
  homeRegion?: string;
  ssoClientId?: string;
  studioUrl?: string;
  adminRoleArn?: string;
  userRoleArn?: string;
  studioEncryptionConfiguration?: JsonObject;
  tags?: Record<string, string>;
  createdAt?: string;
  updatedAt?: string;
}

/** A launch profile controlling artist access to studio components. */
export interface LaunchProfile extends JsonObject {
  launchProfileId?: string;
  name?: string;
  description?: string;
  state?: string;
  statusCode?: string;
  statusMessage?: string;
  arn?: string;
  ec2SubnetIds?: string[];
  launchProfileProtocolVersions?: string[];
  studioComponentIds?: string[];
  streamConfiguration?: StreamConfiguration;
  tags?: Record<string, string>;
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
}

/** A streaming image (operating system plus installed software). */
export interface StreamingImage extends JsonObject {
  streamingImageId?: string;
  name?: string;
  description?: string;
  ec2ImageId?: string;
  state?: string;
  statusCode?: string;
  statusMessage?: string;
  owner?: string;
  platform?: string;
  eulaIds?: string[];
  arn?: string;
  tags?: Record<string, string>;
}

/** A virtual workstation created from a launch profile. */
export interface StreamingSession extends JsonObject {
  sessionId?: string;
  launchProfileId?: string;
  streamingImageId?: string;
  ec2InstanceType?: string;
  state?: string;
  statusCode?: string;
  statusMessage?: string;
  arn?: string;
  ownedBy?: string;
  createdBy?: string;
  startedBy?: string;
  stoppedBy?: string;
  startedAt?: string;
  stoppedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  tags?: Record<string, string>;
}

/** An active connection to a streaming session. */
export interface StreamingSessionStream extends JsonObject {
  streamId?: string;
  state?: string;
  statusCode?: string;
  url?: string;
  expiresAt?: string;
  createdAt?: string;
  ownedBy?: string;
  createdBy?: string;
}

/** A backup of a streaming session. */
export interface StreamingSessionBackup extends JsonObject {
  backupId?: string;
  sessionId?: string;
  state?: string;
  statusCode?: string;
  statusMessage?: string;
  arn?: string;
  launchProfileId?: string;
  ownedBy?: string;
  tags?: Record<string, string>;
  createdAt?: string;
}

/** A network resource used by a studio (render farm, AD, licensing, file system). */
export interface StudioComponent extends JsonObject {
  studioComponentId?: string;
  name?: string;
  description?: string;
  type?: string;
  subtype?: string;
  state?: string;
  statusCode?: string;
  statusMessage?: string;
  arn?: string;
  configuration?: JsonObject;
  ec2SecurityGroupIds?: string[];
  initializationScripts?: JsonObject[];
  scriptParameters?: JsonObject[];
  runtimeRoleArn?: string;
  secureInitializationRoleArn?: string;
  tags?: Record<string, string>;
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
}

/** A EULA resource. */
export interface Eula extends JsonObject {
  eulaId?: string;
  name?: string;
  content?: string;
  createdAt?: string;
  updatedAt?: string;
}

/** The acceptance of a EULA by a user. */
export interface EulaAcceptance extends JsonObject {
  eulaAcceptanceId?: string;
  eulaId?: string;
  accepteeId?: string;
  acceptedAt?: string;
  acceptedBy?: string;
}

/** A member of a launch profile. */
export interface LaunchProfileMembership extends JsonObject {
  identityStoreId?: string;
  persona?: string;
  principalId?: string;
  sid?: string;
}

/** A member of a studio. */
export interface StudioMembership extends JsonObject {
  identityStoreId?: string;
  persona?: string;
  principalId?: string;
  sid?: string;
}

/** Initialization data required to connect a workstation to a launch profile. */
export interface LaunchProfileInitialization extends JsonObject {
  launchProfileId?: string;
  name?: string;
  platform?: string;
  launchPurpose?: string;
  launchProfileProtocolVersion?: string;
  ec2SecurityGroupIds?: string[];
  activeDirectory?: JsonObject;
  systemInitializationScripts?: JsonObject[];
  userInitializationScripts?: JsonObject[];
}

/** Streaming workstation configuration attached to a launch profile. */
export interface StreamConfiguration extends JsonObject {
  clipboardMode?: string;
  ec2InstanceTypes?: string[];
  streamingImageIds?: string[];
  automaticTerminationMode?: string;
  maxSessionLengthInMinutes?: number;
  maxStoppedSessionLengthInMinutes?: number;
  sessionPersistenceMode?: string;
  sessionBackup?: JsonObject;
  sessionStorage?: JsonObject;
  volumeConfiguration?: JsonObject;
}

/** A new launch profile or studio member. */
export interface NewMember extends JsonObject {
  persona?: string;
  principalId?: string;
}

/** Studio encryption configuration. */
export interface StudioEncryptionConfiguration extends JsonObject {
  keyArn?: string;
  keyType?: string;
}

/** A query string value accepted by {@link OperationParams}. */
export type QueryValue = string | number | boolean | Array<string | number> | undefined;

/** Per-call parameters shared by every SDK method. */
export interface OperationParams {
  /** Query string parameters; `undefined` values are dropped. */
  query?: Record<string, QueryValue>;
  /** JSON request body for mutating operations. */
  body?: JsonObject;
  /** Value for the `X-Amz-Client-Token` idempotency header. */
  clientToken?: string;
  /** Extra request headers. */
  headers?: Record<string, string>;
  /** Abort signal for this call. */
  signal?: AbortSignal;
}

/** A page of results plus the token used to fetch the next one. */
export interface PagedResponse extends JsonObject {
  nextToken?: string;
}

/** Response of the studio operations. */
export interface StudioResponse extends JsonObject {
  studio?: Studio;
}

/** Response of the launch profile operations. */
export interface LaunchProfileResponse extends JsonObject {
  launchProfile?: LaunchProfile;
}

/** Response of the streaming image operations. */
export interface StreamingImageResponse extends JsonObject {
  streamingImage?: StreamingImage;
}

/** Response of the streaming session operations. */
export interface StreamingSessionResponse extends JsonObject {
  session?: StreamingSession;
}

/** Response of the streaming session stream operations. */
export interface StreamingSessionStreamResponse extends JsonObject {
  stream?: StreamingSessionStream;
}

/** Response of the streaming session backup operations. */
export interface StreamingSessionBackupResponse extends JsonObject {
  streamingSessionBackup?: StreamingSessionBackup;
}

/** Response of the studio component operations. */
export interface StudioComponentResponse extends JsonObject {
  studioComponent?: StudioComponent;
}

/** Response of the EULA operations. */
export interface EulaResponse extends JsonObject {
  eula?: Eula;
}

/** Response of the launch profile membership operations. */
export interface LaunchProfileMemberResponse extends JsonObject {
  member?: LaunchProfileMembership;
}

/** Response of the studio membership operations. */
export interface StudioMemberResponse extends JsonObject {
  member?: StudioMembership;
}

/** Response of `GetLaunchProfileDetails`. */
export interface LaunchProfileDetailsResponse extends JsonObject {
  launchProfile?: LaunchProfile;
  streamingImages?: StreamingImage[];
  studioComponentSummaries?: JsonObject[];
}

/** Response of `GetLaunchProfileInitialization`. */
export interface LaunchProfileInitializationResponse extends JsonObject {
  launchProfileInitialization?: LaunchProfileInitialization;
}

/** Response of `ListEulaAcceptances`. */
export interface ListEulaAcceptancesResponse extends PagedResponse {
  eulaAcceptances?: EulaAcceptance[];
}

/** Response of `ListEulas`. */
export interface ListEulasResponse extends PagedResponse {
  eulas?: Eula[];
}

/** Response of `ListLaunchProfileMembers`. */
export interface ListLaunchProfileMembersResponse extends PagedResponse {
  members?: LaunchProfileMembership[];
}

/** Response of `ListLaunchProfiles`. */
export interface ListLaunchProfilesResponse extends PagedResponse {
  launchProfiles?: LaunchProfile[];
}

/** Response of `ListStreamingImages`. */
export interface ListStreamingImagesResponse extends PagedResponse {
  streamingImages?: StreamingImage[];
}

/** Response of `ListStreamingSessionBackups`. */
export interface ListStreamingSessionBackupsResponse extends PagedResponse {
  streamingSessionBackups?: StreamingSessionBackup[];
}

/** Response of `ListStreamingSessions`. */
export interface ListStreamingSessionsResponse extends PagedResponse {
  sessions?: StreamingSession[];
}

/** Response of `ListStudioComponents`. */
export interface ListStudioComponentsResponse extends PagedResponse {
  studioComponents?: StudioComponent[];
}

/** Response of `ListStudioMembers`. */
export interface ListStudioMembersResponse extends PagedResponse {
  members?: StudioMembership[];
}

/** Response of `ListStudios`. */
export interface ListStudiosResponse extends PagedResponse {
  studios?: Studio[];
}

/** Response of `ListTagsForResource`. */
export interface ListTagsForResourceResponse extends JsonObject {
  tags?: Record<string, string>;
}

const endpoint = (method: string, path: string, operationId: string): EndpointSpec => ({
  method,
  path,
  operationId,
});

/** Every (method, path) pair exposed by this SDK, in OpenAPI document order. */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  endpoint("POST", "/2020-08-01/studios/{studioId}/eula-acceptances", "AcceptEulas"),
  endpoint("GET", "/2020-08-01/studios/{studioId}/eula-acceptances", "ListEulaAcceptances"),
  endpoint("POST", "/2020-08-01/studios/{studioId}/launch-profiles", "CreateLaunchProfile"),
  endpoint("GET", "/2020-08-01/studios/{studioId}/launch-profiles", "ListLaunchProfiles"),
  endpoint("POST", "/2020-08-01/studios/{studioId}/streaming-images", "CreateStreamingImage"),
  endpoint("GET", "/2020-08-01/studios/{studioId}/streaming-images", "ListStreamingImages"),
  endpoint("POST", "/2020-08-01/studios/{studioId}/streaming-sessions", "CreateStreamingSession"),
  endpoint("GET", "/2020-08-01/studios/{studioId}/streaming-sessions", "ListStreamingSessions"),
  endpoint(
    "POST",
    "/2020-08-01/studios/{studioId}/streaming-sessions/{sessionId}/streams",
    "CreateStreamingSessionStream"
  ),
  endpoint("POST", "/2020-08-01/studios", "CreateStudio"),
  endpoint("GET", "/2020-08-01/studios", "ListStudios"),
  endpoint("POST", "/2020-08-01/studios/{studioId}/studio-components", "CreateStudioComponent"),
  endpoint("GET", "/2020-08-01/studios/{studioId}/studio-components", "ListStudioComponents"),
  endpoint(
    "DELETE",
    "/2020-08-01/studios/{studioId}/launch-profiles/{launchProfileId}",
    "DeleteLaunchProfile"
  ),
  endpoint(
    "GET",
    "/2020-08-01/studios/{studioId}/launch-profiles/{launchProfileId}",
    "GetLaunchProfile"
  ),
  endpoint(
    "PATCH",
    "/2020-08-01/studios/{studioId}/launch-profiles/{launchProfileId}",
    "UpdateLaunchProfile"
  ),
  endpoint(
    "DELETE",
    "/2020-08-01/studios/{studioId}/launch-profiles/{launchProfileId}/membership/{principalId}",
    "DeleteLaunchProfileMember"
  ),
  endpoint(
    "GET",
    "/2020-08-01/studios/{studioId}/launch-profiles/{launchProfileId}/membership/{principalId}",
    "GetLaunchProfileMember"
  ),
  endpoint(
    "PATCH",
    "/2020-08-01/studios/{studioId}/launch-profiles/{launchProfileId}/membership/{principalId}",
    "UpdateLaunchProfileMember"
  ),
  endpoint(
    "DELETE",
    "/2020-08-01/studios/{studioId}/streaming-images/{streamingImageId}",
    "DeleteStreamingImage"
  ),
  endpoint(
    "GET",
    "/2020-08-01/studios/{studioId}/streaming-images/{streamingImageId}",
    "GetStreamingImage"
  ),
  endpoint(
    "PATCH",
    "/2020-08-01/studios/{studioId}/streaming-images/{streamingImageId}",
    "UpdateStreamingImage"
  ),
  endpoint(
    "DELETE",
    "/2020-08-01/studios/{studioId}/streaming-sessions/{sessionId}",
    "DeleteStreamingSession"
  ),
  endpoint(
    "GET",
    "/2020-08-01/studios/{studioId}/streaming-sessions/{sessionId}",
    "GetStreamingSession"
  ),
  endpoint("DELETE", "/2020-08-01/studios/{studioId}", "DeleteStudio"),
  endpoint("GET", "/2020-08-01/studios/{studioId}", "GetStudio"),
  endpoint("PATCH", "/2020-08-01/studios/{studioId}", "UpdateStudio"),
  endpoint(
    "DELETE",
    "/2020-08-01/studios/{studioId}/studio-components/{studioComponentId}",
    "DeleteStudioComponent"
  ),
  endpoint(
    "GET",
    "/2020-08-01/studios/{studioId}/studio-components/{studioComponentId}",
    "GetStudioComponent"
  ),
  endpoint(
    "PATCH",
    "/2020-08-01/studios/{studioId}/studio-components/{studioComponentId}",
    "UpdateStudioComponent"
  ),
  endpoint("DELETE", "/2020-08-01/studios/{studioId}/membership/{principalId}", "DeleteStudioMember"),
  endpoint("GET", "/2020-08-01/studios/{studioId}/membership/{principalId}", "GetStudioMember"),
  endpoint("GET", "/2020-08-01/eulas/{eulaId}", "GetEula"),
  endpoint(
    "GET",
    "/2020-08-01/studios/{studioId}/launch-profiles/{launchProfileId}/details",
    "GetLaunchProfileDetails"
  ),
  endpoint(
    "GET",
    "/2020-08-01/studios/{studioId}/launch-profiles/{launchProfileId}/init#launchProfileProtocolVersions&launchPurpose&platform",
    "GetLaunchProfileInitialization"
  ),
  endpoint(
    "GET",
    "/2020-08-01/studios/{studioId}/streaming-session-backups/{backupId}",
    "GetStreamingSessionBackup"
  ),
  endpoint(
    "GET",
    "/2020-08-01/studios/{studioId}/streaming-sessions/{sessionId}/streams/{streamId}",
    "GetStreamingSessionStream"
  ),
  endpoint("GET", "/2020-08-01/eulas", "ListEulas"),
  endpoint(
    "GET",
    "/2020-08-01/studios/{studioId}/launch-profiles/{launchProfileId}/membership",
    "ListLaunchProfileMembers"
  ),
  endpoint(
    "POST",
    "/2020-08-01/studios/{studioId}/launch-profiles/{launchProfileId}/membership",
    "PutLaunchProfileMembers"
  ),
  endpoint(
    "GET",
    "/2020-08-01/studios/{studioId}/streaming-session-backups",
    "ListStreamingSessionBackups"
  ),
  endpoint("GET", "/2020-08-01/studios/{studioId}/membership", "ListStudioMembers"),
  endpoint("POST", "/2020-08-01/studios/{studioId}/membership", "PutStudioMembers"),
  endpoint("GET", "/2020-08-01/tags/{resourceArn}", "ListTagsForResource"),
  endpoint("POST", "/2020-08-01/tags/{resourceArn}", "TagResource"),
  endpoint(
    "POST",
    "/2020-08-01/studios/{studioId}/streaming-sessions/{sessionId}/start",
    "StartStreamingSession"
  ),
  endpoint("PUT", "/2020-08-01/studios/{studioId}/sso-configuration", "StartStudioSSOConfigurationRepair"),
  endpoint(
    "POST",
    "/2020-08-01/studios/{studioId}/streaming-sessions/{sessionId}/stop",
    "StopStreamingSession"
  ),
  endpoint("DELETE", "/2020-08-01/tags/{resourceArn}#tagKeys", "UntagResource"),
];

const BY_OPERATION_ID = new Map<string, EndpointSpec>(
  SDK_ENDPOINTS.map((spec) => [spec.operationId, spec])
);

const PATH_PARAM = /\{([a-zA-Z0-9_]+)\}/g;
const UNSAFE_PATH_VALUE = /\\|\.\.|\0/;

/** Encodes one path parameter, rejecting separators and traversal sequences. */
function encodePathValue(name: string, value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (UNSAFE_PATH_VALUE.test(raw)) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return encodeURIComponent(raw);
}

/** Rejects header values containing CR/LF (header injection guard). */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Expands `{name}` placeholders in an OpenAPI path template with
 * URL-encoded, traversal-safe path parameter values. Any trailing fragment
 * (such as `#tagKeys`) is dropped: those values travel as query parameters.
 */
export function expandPath(template: string, params: Record<string, string | number>): string {
  const pathname = template.split("#")[0] ?? template;
  return pathname.replace(PATH_PARAM, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodePathValue(name, value);
  });
}

/** Serializes query values, comma-joining arrays the way AWS REST APIs do. */
export function buildQueryString(query: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === "") {
      continue;
    }
    search.set(key, Array.isArray(value) ? value.map(String).join(",") : String(value));
  }
  return search.toString();
}

/**
 * Builds a request URL from a base URL, an OpenAPI path template and its
 * parameters. The resolved origin is always the configured base origin.
 */
export function buildRequestUrl(
  baseUrl: string,
  template: string,
  pathParams: Record<string, string | number> = {},
  query: Record<string, QueryValue> = {}
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const relative = expandPath(template, pathParams);
  const url = new URL(`${base.origin}${relative.startsWith("/") ? relative : `/${relative}`}`);
  if (url.origin !== base.origin) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const qs = buildQueryString(query);
  if (qs.length > 0) {
    url.search = qs;
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return {};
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

/**
 * Client for the Amazon Nimble Studio API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class NimbleStudioClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: NimbleStudioClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://nimble.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: JSON_CONTENT_TYPE, ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves an OpenAPI path template against the configured base URL. */
  buildUrl(
    template: string,
    pathParams: Record<string, string | number> = {},
    query: Record<string, QueryValue> = {}
  ): string {
    return buildRequestUrl(this.baseUrl, template, pathParams, query);
  }

  /** Executes one OpenAPI operation by its `operationId`. */
  async call<T>(
    operationId: string,
    pathParams: Record<string, string | number> = {},
    params: OperationParams = {}
  ): Promise<T> {
    const spec = BY_OPERATION_ID.get(operationId);
    if (spec === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const url = this.buildUrl(spec.path, pathParams, params.query ?? {});
    const payload = params.body === undefined ? undefined : JSON.stringify(params.body);
    const external = params.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.defaultHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", JSON_CONTENT_TYPE);
        }
        if (params.clientToken !== undefined) {
          headers.set("X-Amz-Client-Token", sanitizeHeaderValue(params.clientToken));
        }
        for (const [key, value] of Object.entries(params.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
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
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new NimbleStudioApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof NimbleStudioApiError) {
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
}

/** Creates a client with the given configuration. */
export function createClient(config: NimbleStudioClientConfig = {}): NimbleStudioClient {
  return new NimbleStudioClient(config);
}
