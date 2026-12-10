/**
 * Zero-dependency TypeScript SDK for the AWS Elemental MediaPackage VOD API
 * (`apisguru-apis-amazonaws.com-mediapackage-vod-2018-11-07-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document (17 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/assets", operationId: "CreateAsset" },
  { method: "GET", path: "/assets", operationId: "ListAssets" },
  { method: "DELETE", path: "/assets/{id}", operationId: "DeleteAsset" },
  { method: "GET", path: "/assets/{id}", operationId: "DescribeAsset" },
  { method: "POST", path: "/packaging_configurations", operationId: "CreatePackagingConfiguration" },
  { method: "GET", path: "/packaging_configurations", operationId: "ListPackagingConfigurations" },
  {
    method: "DELETE",
    path: "/packaging_configurations/{id}",
    operationId: "DeletePackagingConfiguration",
  },
  {
    method: "GET",
    path: "/packaging_configurations/{id}",
    operationId: "DescribePackagingConfiguration",
  },
  { method: "POST", path: "/packaging_groups", operationId: "CreatePackagingGroup" },
  { method: "GET", path: "/packaging_groups", operationId: "ListPackagingGroups" },
  { method: "DELETE", path: "/packaging_groups/{id}", operationId: "DeletePackagingGroup" },
  { method: "GET", path: "/packaging_groups/{id}", operationId: "DescribePackagingGroup" },
  { method: "PUT", path: "/packaging_groups/{id}", operationId: "UpdatePackagingGroup" },
  { method: "PUT", path: "/packaging_groups/{id}/configure_logs", operationId: "ConfigureLogs" },
  { method: "GET", path: "/tags/{resource-arn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resource-arn}", operationId: "TagResource" },
  { method: "DELETE", path: "/tags/{resource-arn}#tagKeys", operationId: "UntagResource" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Map of tag keys to tag values. */
export interface Tags {
  readonly [key: string]: string;
}

/** Egress access logging configuration. */
export interface EgressAccessLogs {
  readonly LogGroupName?: string;
}

/** CDN authorization credentials. */
export interface Authorization {
  readonly CdnIdentifierSecret: string;
  readonly SecretsRoleArn: string;
}

/** Audio encryption presets for a SPEKE 2.0 contract. */
export type PresetSpeke20Audio =
  | "PRESET-AUDIO-1"
  | "PRESET-AUDIO-2"
  | "PRESET-AUDIO-3"
  | "SHARED"
  | "UNENCRYPTED";

/** Video encryption presets for a SPEKE 2.0 contract. */
export type PresetSpeke20Video =
  | "PRESET-VIDEO-1"
  | "PRESET-VIDEO-2"
  | "PRESET-VIDEO-3"
  | "PRESET-VIDEO-4"
  | "PRESET-VIDEO-5"
  | "PRESET-VIDEO-6"
  | "PRESET-VIDEO-7"
  | "PRESET-VIDEO-8"
  | "SHARED"
  | "UNENCRYPTED";

/** Content encryption key contract used by SPEKE 2.0. */
export interface EncryptionContractConfiguration {
  readonly PresetSpeke20Audio: PresetSpeke20Audio;
  readonly PresetSpeke20Video: PresetSpeke20Video;
}

/** External SPEKE key provider configuration. */
export interface SpekeKeyProvider {
  readonly RoleArn: string;
  readonly SystemIds: readonly string[];
  readonly Url: string;
  readonly EncryptionContractConfiguration?: EncryptionContractConfiguration;
}

/** CMAF encryption configuration. */
export interface CmafEncryption {
  readonly SpekeKeyProvider: SpekeKeyProvider;
  readonly ConstantInitializationVector?: string;
}

/** DASH encryption configuration. */
export interface DashEncryption {
  readonly SpekeKeyProvider: SpekeKeyProvider;
}

/** HLS encryption configuration. */
export interface HlsEncryption {
  readonly SpekeKeyProvider: SpekeKeyProvider;
  readonly ConstantInitializationVector?: string;
  readonly EncryptionMethod?: "AES_128" | "SAMPLE_AES";
}

/** MSS encryption configuration. */
export interface MssEncryption {
  readonly SpekeKeyProvider: SpekeKeyProvider;
}

/** Stream selection for a manifest. */
export interface StreamSelection {
  readonly MaxVideoBitsPerSecond?: number;
  readonly MinVideoBitsPerSecond?: number;
  readonly StreamOrder?: "ORIGINAL" | "VIDEO_BITRATE_ASCENDING" | "VIDEO_BITRATE_DESCENDING";
}

/** HLS manifest configuration. */
export interface HlsManifest {
  readonly AdMarkers?: "NONE" | "SCTE35_ENHANCED" | "PASSTHROUGH";
  readonly IncludeIframeOnlyStream?: boolean;
  readonly ManifestName?: string;
  readonly ProgramDateTimeIntervalSeconds?: number;
  readonly RepeatExtXKey?: boolean;
  readonly StreamSelection?: StreamSelection;
}

/** DASH manifest configuration. */
export interface DashManifest {
  readonly ManifestLayout?: "FULL" | "COMPACT";
  readonly ManifestName?: string;
  readonly MinBufferTimeSeconds?: number;
  readonly Profile?: "NONE" | "HBBTV_1_5";
  readonly ScteMarkersSource?: "SEGMENTS" | "MANIFEST";
  readonly StreamSelection?: StreamSelection;
}

/** MSS manifest configuration. */
export interface MssManifest {
  readonly ManifestName?: string;
  readonly StreamSelection?: StreamSelection;
}

/** HLS packaging configuration. */
export interface HlsPackage {
  readonly HlsManifests: readonly HlsManifest[];
  readonly Encryption?: HlsEncryption;
  readonly IncludeDvbSubtitles?: boolean;
  readonly SegmentDurationSeconds?: number;
  readonly UseAudioRenditionGroup?: boolean;
}

/** DASH packaging configuration. */
export interface DashPackage {
  readonly DashManifests: readonly DashManifest[];
  readonly Encryption?: DashEncryption;
  readonly IncludeEncoderConfigurationInSegments?: boolean;
  readonly IncludeIframeOnlyStream?: boolean;
  readonly PeriodTriggers?: readonly "ADS"[];
  readonly SegmentDurationSeconds?: number;
  readonly SegmentTemplateFormat?:
    | "NUMBER_WITH_TIMELINE"
    | "TIME_WITH_TIMELINE"
    | "NUMBER_WITH_DURATION";
}

/** CMAF packaging configuration. */
export interface CmafPackage {
  readonly HlsManifests: readonly HlsManifest[];
  readonly Encryption?: CmafEncryption;
  readonly IncludeEncoderConfigurationInSegments?: boolean;
  readonly SegmentDurationSeconds?: number;
}

/** MSS packaging configuration. */
export interface MssPackage {
  readonly MssManifests: readonly MssManifest[];
  readonly Encryption?: MssEncryption;
  readonly SegmentDurationSeconds?: number;
}

/** One egress endpoint of an Asset. */
export interface EgressEndpoint {
  readonly PackagingConfigurationId?: string;
  readonly Status?: string;
  readonly Url?: string;
}

/** Shallow view of an Asset. */
export interface AssetShallow {
  readonly Arn?: string;
  readonly CreatedAt?: string;
  readonly Id?: string;
  readonly PackagingGroupId?: string;
  readonly ResourceId?: string;
  readonly SourceArn?: string;
  readonly SourceRoleArn?: string;
  readonly Tags?: Tags;
}

/** Full Asset resource. */
export interface Asset {
  readonly Arn?: string;
  readonly CreatedAt?: string;
  readonly EgressEndpoints?: readonly EgressEndpoint[];
  readonly Id?: string;
  readonly PackagingGroupId?: string;
  readonly ResourceId?: string;
  readonly SourceArn?: string;
  readonly SourceRoleArn?: string;
  readonly Tags?: Tags;
}

/** A PackagingConfiguration resource. */
export interface PackagingConfiguration {
  readonly Arn?: string;
  readonly CmafPackage?: CmafPackage;
  readonly CreatedAt?: string;
  readonly DashPackage?: DashPackage;
  readonly HlsPackage?: HlsPackage;
  readonly Id?: string;
  readonly MssPackage?: MssPackage;
  readonly PackagingGroupId?: string;
  readonly Tags?: Tags;
}

/** A PackagingGroup resource. */
export interface PackagingGroup {
  readonly ApproximateAssetCount?: number;
  readonly Arn?: string;
  readonly Authorization?: Authorization;
  readonly CreatedAt?: string;
  readonly DomainName?: string;
  readonly EgressAccessLogs?: EgressAccessLogs;
  readonly Id?: string;
  readonly Tags?: Tags;
}

/** `CreateAsset` request body. */
export interface CreateAssetRequest {
  readonly id: string;
  readonly packagingGroupId: string;
  readonly sourceArn: string;
  readonly sourceRoleArn: string;
  readonly resourceId?: string;
  readonly tags?: Tags;
}

/** `CreateAsset` response. */
export type CreateAssetResponse = Asset;

/** `ListAssets` query arguments. */
export interface ListAssetsRequest {
  readonly maxResults?: number;
  readonly nextToken?: string;
  readonly packagingGroupId?: string;
  readonly MaxResults?: string;
  readonly NextToken?: string;
}

/** `ListAssets` response. */
export interface ListAssetsResponse {
  readonly Assets?: readonly AssetShallow[];
  readonly NextToken?: string;
}

/** `DeleteAsset` response. */
export interface DeleteAssetResponse {
  readonly [key: string]: never;
}

/** `DescribeAsset` response. */
export type DescribeAssetResponse = Asset;

/** `CreatePackagingConfiguration` request body. */
export interface CreatePackagingConfigurationRequest {
  readonly id: string;
  readonly packagingGroupId: string;
  readonly cmafPackage?: CmafPackage;
  readonly dashPackage?: DashPackage;
  readonly hlsPackage?: HlsPackage;
  readonly mssPackage?: MssPackage;
  readonly tags?: Tags;
}

/** `CreatePackagingConfiguration` response. */
export type CreatePackagingConfigurationResponse = PackagingConfiguration;

/** `ListPackagingConfigurations` query arguments. */
export interface ListPackagingConfigurationsRequest {
  readonly maxResults?: number;
  readonly nextToken?: string;
  readonly packagingGroupId?: string;
  readonly MaxResults?: string;
  readonly NextToken?: string;
}

/** `ListPackagingConfigurations` response. */
export interface ListPackagingConfigurationsResponse {
  readonly NextToken?: string;
  readonly PackagingConfigurations?: readonly PackagingConfiguration[];
}

/** `DeletePackagingConfiguration` response. */
export interface DeletePackagingConfigurationResponse {
  readonly [key: string]: never;
}

/** `DescribePackagingConfiguration` response. */
export type DescribePackagingConfigurationResponse = PackagingConfiguration;

/** `CreatePackagingGroup` request body. */
export interface CreatePackagingGroupRequest {
  readonly id: string;
  readonly authorization?: Authorization;
  readonly egressAccessLogs?: EgressAccessLogs;
  readonly tags?: Tags;
}

/** `CreatePackagingGroup` response. */
export type CreatePackagingGroupResponse = PackagingGroup;

/** `ListPackagingGroups` query arguments. */
export interface ListPackagingGroupsRequest {
  readonly maxResults?: number;
  readonly nextToken?: string;
  readonly MaxResults?: string;
  readonly NextToken?: string;
}

/** `ListPackagingGroups` response. */
export interface ListPackagingGroupsResponse {
  readonly NextToken?: string;
  readonly PackagingGroups?: readonly PackagingGroup[];
}

/** `DeletePackagingGroup` response. */
export interface DeletePackagingGroupResponse {
  readonly [key: string]: never;
}

/** `DescribePackagingGroup` response. */
export type DescribePackagingGroupResponse = PackagingGroup;

/** `UpdatePackagingGroup` request body. */
export interface UpdatePackagingGroupRequest {
  readonly id: string;
  readonly authorization?: Authorization;
}

/** `UpdatePackagingGroup` response. */
export type UpdatePackagingGroupResponse = PackagingGroup;

/** `ConfigureLogs` request body. */
export interface ConfigureLogsRequest {
  readonly id: string;
  readonly egressAccessLogs?: EgressAccessLogs;
}

/** `ConfigureLogs` response. */
export type ConfigureLogsResponse = PackagingGroup;

/** `ListTagsForResource` response. */
export interface ListTagsForResourceResponse {
  readonly Tags?: Tags;
}

/** `TagResource` request arguments. */
export interface TagResourceRequest {
  readonly "resource-arn": string;
  readonly tags: Tags;
}

/** `UntagResource` request arguments. */
export interface UntagResourceRequest {
  readonly "resource-arn": string;
  readonly tagKeys: readonly string[];
}

/** Constructor options for {@link MediaPackageVodClient}. */
export interface ClientOptions {
  /** API root, defaults to the regional MediaPackage VOD endpoint. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
}

/** Error thrown for non-2xx responses. */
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

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function defaultBaseUrl(region: string): string {
  return `https://mediapackage-vod.${region}.amazonaws.com`;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Narrow a decoded response body to the shape declared for an operation. */
function asResponse<T>(raw: unknown): T {
  const value: unknown = raw === undefined || raw === null ? {} : raw;
  return value as T;
}

/** Arguments for the internal request helper. */
interface CallArgs {
  readonly pathParams?: Readonly<Record<string, string>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

/**
 * Typed client for the AWS Elemental MediaPackage VOD API.
 *
 * @example
 * const client = new MediaPackageVodClient({ region: "eu-west-1" });
 * const asset = await client.createAsset({
 *   id: "asset-1",
 *   packagingGroupId: "group-1",
 *   sourceArn: "arn:aws:s3:::bucket/key.mp4",
 *   sourceRoleArn: "arn:aws:iam::123456789012:role/MediaPackage",
 * });
 */
export class MediaPackageVodClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? defaultBaseUrl(this.region);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * OpenAPI paths may carry a `#parameter` URI-template marker; it is dropped
   * from the request target because the parameter travels in the query string.
   */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const rawPath = path.split("#")[0] ?? path;
    const relative = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
    const url = new URL(`${base}${relative}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Render a path template such as `/assets/{id}`. */
  static buildPath(template: string, params: Readonly<Record<string, string>>): string {
    return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = params[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `POST /assets` - create a new Asset. */
  async createAsset(
    input: CreateAssetRequest,
    options: RequestOptions = {}
  ): Promise<CreateAssetResponse> {
    const raw = await this.call("POST", "/assets", { body: input, ...options });
    return asResponse<CreateAssetResponse>(raw);
  }

  /** `GET /assets` - list Assets. */
  async listAssets(
    input: ListAssetsRequest = {},
    options: RequestOptions = {}
  ): Promise<ListAssetsResponse> {
    const raw = await this.call("GET", "/assets", {
      query: {
        maxResults: input.maxResults,
        nextToken: input.nextToken,
        packagingGroupId: input.packagingGroupId,
        MaxResults: input.MaxResults,
        NextToken: input.NextToken,
      },
      ...options,
    });
    return asResponse<ListAssetsResponse>(raw);
  }

  /** `DELETE /assets/{id}` - delete an Asset. */
  async deleteAsset(
    input: { readonly id: string },
    options: RequestOptions = {}
  ): Promise<DeleteAssetResponse> {
    const raw = await this.call("DELETE", "/assets/{id}", {
      pathParams: { id: input.id },
      ...options,
    });
    return asResponse<DeleteAssetResponse>(raw);
  }

  /** `GET /assets/{id}` - describe an Asset. */
  async describeAsset(
    input: { readonly id: string },
    options: RequestOptions = {}
  ): Promise<DescribeAssetResponse> {
    const raw = await this.call("GET", "/assets/{id}", {
      pathParams: { id: input.id },
      ...options,
    });
    return asResponse<DescribeAssetResponse>(raw);
  }

  /** `POST /packaging_configurations` - create a PackagingConfiguration. */
  async createPackagingConfiguration(
    input: CreatePackagingConfigurationRequest,
    options: RequestOptions = {}
  ): Promise<CreatePackagingConfigurationResponse> {
    const raw = await this.call("POST", "/packaging_configurations", { body: input, ...options });
    return asResponse<CreatePackagingConfigurationResponse>(raw);
  }

  /** `GET /packaging_configurations` - list PackagingConfigurations. */
  async listPackagingConfigurations(
    input: ListPackagingConfigurationsRequest = {},
    options: RequestOptions = {}
  ): Promise<ListPackagingConfigurationsResponse> {
    const raw = await this.call("GET", "/packaging_configurations", {
      query: {
        maxResults: input.maxResults,
        nextToken: input.nextToken,
        packagingGroupId: input.packagingGroupId,
        MaxResults: input.MaxResults,
        NextToken: input.NextToken,
      },
      ...options,
    });
    return asResponse<ListPackagingConfigurationsResponse>(raw);
  }

  /** `DELETE /packaging_configurations/{id}` - delete a PackagingConfiguration. */
  async deletePackagingConfiguration(
    input: { readonly id: string },
    options: RequestOptions = {}
  ): Promise<DeletePackagingConfigurationResponse> {
    const raw = await this.call("DELETE", "/packaging_configurations/{id}", {
      pathParams: { id: input.id },
      ...options,
    });
    return asResponse<DeletePackagingConfigurationResponse>(raw);
  }

  /** `GET /packaging_configurations/{id}` - describe a PackagingConfiguration. */
  async describePackagingConfiguration(
    input: { readonly id: string },
    options: RequestOptions = {}
  ): Promise<DescribePackagingConfigurationResponse> {
    const raw = await this.call("GET", "/packaging_configurations/{id}", {
      pathParams: { id: input.id },
      ...options,
    });
    return asResponse<DescribePackagingConfigurationResponse>(raw);
  }

  /** `POST /packaging_groups` - create a PackagingGroup. */
  async createPackagingGroup(
    input: CreatePackagingGroupRequest,
    options: RequestOptions = {}
  ): Promise<CreatePackagingGroupResponse> {
    const raw = await this.call("POST", "/packaging_groups", { body: input, ...options });
    return asResponse<CreatePackagingGroupResponse>(raw);
  }

  /** `GET /packaging_groups` - list PackagingGroups. */
  async listPackagingGroups(
    input: ListPackagingGroupsRequest = {},
    options: RequestOptions = {}
  ): Promise<ListPackagingGroupsResponse> {
    const raw = await this.call("GET", "/packaging_groups", {
      query: {
        maxResults: input.maxResults,
        nextToken: input.nextToken,
        MaxResults: input.MaxResults,
        NextToken: input.NextToken,
      },
      ...options,
    });
    return asResponse<ListPackagingGroupsResponse>(raw);
  }

  /** `DELETE /packaging_groups/{id}` - delete a PackagingGroup. */
  async deletePackagingGroup(
    input: { readonly id: string },
    options: RequestOptions = {}
  ): Promise<DeletePackagingGroupResponse> {
    const raw = await this.call("DELETE", "/packaging_groups/{id}", {
      pathParams: { id: input.id },
      ...options,
    });
    return asResponse<DeletePackagingGroupResponse>(raw);
  }

  /** `GET /packaging_groups/{id}` - describe a PackagingGroup. */
  async describePackagingGroup(
    input: { readonly id: string },
    options: RequestOptions = {}
  ): Promise<DescribePackagingGroupResponse> {
    const raw = await this.call("GET", "/packaging_groups/{id}", {
      pathParams: { id: input.id },
      ...options,
    });
    return asResponse<DescribePackagingGroupResponse>(raw);
  }

  /** `PUT /packaging_groups/{id}` - update a PackagingGroup. */
  async updatePackagingGroup(
    input: UpdatePackagingGroupRequest,
    options: RequestOptions = {}
  ): Promise<UpdatePackagingGroupResponse> {
    const raw = await this.call("PUT", "/packaging_groups/{id}", {
      pathParams: { id: input.id },
      body: { authorization: input.authorization },
      ...options,
    });
    return asResponse<UpdatePackagingGroupResponse>(raw);
  }

  /** `PUT /packaging_groups/{id}/configure_logs` - configure log subscription. */
  async configureLogs(
    input: ConfigureLogsRequest,
    options: RequestOptions = {}
  ): Promise<ConfigureLogsResponse> {
    const raw = await this.call("PUT", "/packaging_groups/{id}/configure_logs", {
      pathParams: { id: input.id },
      body: { egressAccessLogs: input.egressAccessLogs },
      ...options,
    });
    return asResponse<ConfigureLogsResponse>(raw);
  }

  /** `GET /tags/{resource-arn}` - list the tags of a resource. */
  async listTagsForResource(
    input: { readonly "resource-arn": string },
    options: RequestOptions = {}
  ): Promise<ListTagsForResourceResponse> {
    const raw = await this.call("GET", "/tags/{resource-arn}", {
      pathParams: { "resource-arn": input["resource-arn"] },
      ...options,
    });
    return asResponse<ListTagsForResourceResponse>(raw);
  }

  /** `POST /tags/{resource-arn}` - add tags to a resource. */
  async tagResource(input: TagResourceRequest, options: RequestOptions = {}): Promise<void> {
    await this.call("POST", "/tags/{resource-arn}", {
      pathParams: { "resource-arn": input["resource-arn"] },
      body: { tags: input.tags },
      ...options,
    });
  }

  /** `DELETE /tags/{resource-arn}#tagKeys` - remove tags from a resource. */
  async untagResource(input: UntagResourceRequest, options: RequestOptions = {}): Promise<void> {
    await this.call("DELETE", "/tags/{resource-arn}#tagKeys", {
      pathParams: { "resource-arn": input["resource-arn"] },
      query: { tagKeys: input.tagKeys.join(",") },
      ...options,
    });
  }

  private async call(method: string, template: string, args: CallArgs = {}): Promise<unknown> {
    const path = MediaPackageVodClient.buildPath(template, args.pathParams ?? {});
    const url = this.buildUrl(path, args.query);
    const payload = args.body === undefined ? undefined : JSON.stringify(args.body);
    const extraHeaders = args.headers ?? {};
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      args.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...extraHeaders })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        args.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new MediaPackageVodClient(options)`. */
export function createClient(options: ClientOptions = {}): MediaPackageVodClient {
  return new MediaPackageVodClient(options);
}
