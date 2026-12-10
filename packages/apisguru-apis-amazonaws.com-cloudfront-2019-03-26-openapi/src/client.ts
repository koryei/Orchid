/**
 * Zero-dependency TypeScript SDK for the Amazon CloudFront API (2019-03-26).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is addressed by its REST path, with path
 * parameters substituted and optional query parameters appended.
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

/** Configuration for {@link CloudFrontClient}. */
export interface CloudFrontClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class CloudFrontApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CloudFrontApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://cloudfront.amazonaws.com";
export const API_VERSION = "2019-03-26";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Query parameters shared by every operation. */
export interface CommonParams {
  Marker?: string;
  MaxItems?: string;
}

/** Path parameters for operations scoped to a distribution. */
export interface DistributionParams {
  DistributionId: string;
}

/** Path parameters for operations scoped to a distribution invalidation. */
export interface InvalidationParams extends DistributionParams {
  Id: string;
}

/** Path parameters for operations scoped to an origin access identity. */
export interface OriginAccessIdentityParams {
  Id: string;
}

/** Standard `If-Match` precondition for update and delete operations. */
export interface IfMatchParams {
  "If-Match"?: string;
}

/**
 * Every (method, path) pair exposed by this SDK.
 *
 * Path templates use `{Name}` placeholders that mirror the OpenAPI document.
 */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/2019-03-26/origin-access-identity/cloudfront",
    operationId: "CreateCloudFrontOriginAccessIdentity2019_03_26",
  },
  {
    method: "GET",
    path: "/2019-03-26/origin-access-identity/cloudfront",
    operationId: "ListCloudFrontOriginAccessIdentities2019_03_26",
  },
  {
    method: "POST",
    path: "/2019-03-26/distribution",
    operationId: "CreateDistribution2019_03_26",
  },
  { method: "GET", path: "/2019-03-26/distribution", operationId: "ListDistributions2019_03_26" },
  {
    method: "POST",
    path: "/2019-03-26/distribution#WithTags",
    operationId: "CreateDistributionWithTags2019_03_26",
  },
  {
    method: "POST",
    path: "/2019-03-26/field-level-encryption",
    operationId: "CreateFieldLevelEncryptionConfig2019_03_26",
  },
  {
    method: "GET",
    path: "/2019-03-26/field-level-encryption",
    operationId: "ListFieldLevelEncryptionConfigs2019_03_26",
  },
  {
    method: "POST",
    path: "/2019-03-26/field-level-encryption-profile",
    operationId: "CreateFieldLevelEncryptionProfile2019_03_26",
  },
  {
    method: "GET",
    path: "/2019-03-26/field-level-encryption-profile",
    operationId: "ListFieldLevelEncryptionProfiles2019_03_26",
  },
  {
    method: "POST",
    path: "/2019-03-26/distribution/{DistributionId}/invalidation",
    operationId: "CreateInvalidation2019_03_26",
  },
  {
    method: "GET",
    path: "/2019-03-26/distribution/{DistributionId}/invalidation",
    operationId: "ListInvalidations2019_03_26",
  },
  { method: "POST", path: "/2019-03-26/public-key", operationId: "CreatePublicKey2019_03_26" },
  { method: "GET", path: "/2019-03-26/public-key", operationId: "ListPublicKeys2019_03_26" },
  {
    method: "POST",
    path: "/2019-03-26/streaming-distribution",
    operationId: "CreateStreamingDistribution2019_03_26",
  },
  {
    method: "GET",
    path: "/2019-03-26/streaming-distribution",
    operationId: "ListStreamingDistributions2019_03_26",
  },
  {
    method: "POST",
    path: "/2019-03-26/streaming-distribution#WithTags",
    operationId: "CreateStreamingDistributionWithTags2019_03_26",
  },
  {
    method: "DELETE",
    path: "/2019-03-26/origin-access-identity/cloudfront/{Id}",
    operationId: "DeleteCloudFrontOriginAccessIdentity2019_03_26",
  },
  {
    method: "GET",
    path: "/2019-03-26/origin-access-identity/cloudfront/{Id}",
    operationId: "GetCloudFrontOriginAccessIdentity2019_03_26",
  },
  {
    method: "DELETE",
    path: "/2019-03-26/distribution/{Id}",
    operationId: "DeleteDistribution2019_03_26",
  },
  { method: "GET", path: "/2019-03-26/distribution/{Id}", operationId: "GetDistribution2019_03_26" },
  {
    method: "DELETE",
    path: "/2019-03-26/field-level-encryption/{Id}",
    operationId: "DeleteFieldLevelEncryptionConfig2019_03_26",
  },
  {
    method: "GET",
    path: "/2019-03-26/field-level-encryption/{Id}",
    operationId: "GetFieldLevelEncryption2019_03_26",
  },
  {
    method: "DELETE",
    path: "/2019-03-26/field-level-encryption-profile/{Id}",
    operationId: "DeleteFieldLevelEncryptionProfile2019_03_26",
  },
  {
    method: "GET",
    path: "/2019-03-26/field-level-encryption-profile/{Id}",
    operationId: "GetFieldLevelEncryptionProfile2019_03_26",
  },
  {
    method: "DELETE",
    path: "/2019-03-26/public-key/{Id}",
    operationId: "DeletePublicKey2019_03_26",
  },
  { method: "GET", path: "/2019-03-26/public-key/{Id}", operationId: "GetPublicKey2019_03_26" },
  {
    method: "DELETE",
    path: "/2019-03-26/streaming-distribution/{Id}",
    operationId: "DeleteStreamingDistribution2019_03_26",
  },
  {
    method: "GET",
    path: "/2019-03-26/streaming-distribution/{Id}",
    operationId: "GetStreamingDistribution2019_03_26",
  },
  {
    method: "GET",
    path: "/2019-03-26/origin-access-identity/cloudfront/{Id}/config",
    operationId: "GetCloudFrontOriginAccessIdentityConfig2019_03_26",
  },
  {
    method: "PUT",
    path: "/2019-03-26/origin-access-identity/cloudfront/{Id}/config",
    operationId: "UpdateCloudFrontOriginAccessIdentity2019_03_26",
  },
  {
    method: "GET",
    path: "/2019-03-26/distribution/{Id}/config",
    operationId: "GetDistributionConfig2019_03_26",
  },
  {
    method: "PUT",
    path: "/2019-03-26/distribution/{Id}/config",
    operationId: "UpdateDistribution2019_03_26",
  },
  {
    method: "GET",
    path: "/2019-03-26/field-level-encryption/{Id}/config",
    operationId: "GetFieldLevelEncryptionConfig2019_03_26",
  },
  {
    method: "PUT",
    path: "/2019-03-26/field-level-encryption/{Id}/config",
    operationId: "UpdateFieldLevelEncryptionConfig2019_03_26",
  },
  {
    method: "GET",
    path: "/2019-03-26/field-level-encryption-profile/{Id}/config",
    operationId: "GetFieldLevelEncryptionProfileConfig2019_03_26",
  },
  {
    method: "PUT",
    path: "/2019-03-26/field-level-encryption-profile/{Id}/config",
    operationId: "UpdateFieldLevelEncryptionProfile2019_03_26",
  },
  {
    method: "GET",
    path: "/2019-03-26/distribution/{DistributionId}/invalidation/{Id}",
    operationId: "GetInvalidation2019_03_26",
  },
  {
    method: "GET",
    path: "/2019-03-26/public-key/{Id}/config",
    operationId: "GetPublicKeyConfig2019_03_26",
  },
  {
    method: "PUT",
    path: "/2019-03-26/public-key/{Id}/config",
    operationId: "UpdatePublicKey2019_03_26",
  },
  {
    method: "GET",
    path: "/2019-03-26/streaming-distribution/{Id}/config",
    operationId: "GetStreamingDistributionConfig2019_03_26",
  },
  {
    method: "PUT",
    path: "/2019-03-26/streaming-distribution/{Id}/config",
    operationId: "UpdateStreamingDistribution2019_03_26",
  },
  {
    method: "GET",
    path: "/2019-03-26/distributionsByWebACLId/{WebACLId}",
    operationId: "ListDistributionsByWebACLId2019_03_26",
  },
  {
    method: "GET",
    path: "/2019-03-26/tagging#Resource",
    operationId: "ListTagsForResource2019_03_26",
  },
  {
    method: "POST",
    path: "/2019-03-26/tagging#Operation=Tag&Resource",
    operationId: "TagResource2019_03_26",
  },
  {
    method: "POST",
    path: "/2019-03-26/tagging#Operation=Untag&Resource",
    operationId: "UntagResource2019_03_26",
  },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Query entries with `undefined` values are dropped. */
export function appendQuery(
  path: string,
  query: Record<string, string | number | boolean | undefined>
): string {
  const hashIndex = path.indexOf("#");
  const base = hashIndex === -1 ? path : path.slice(0, hashIndex);
  const hash = hashIndex === -1 ? "" : path.slice(hashIndex);
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    params.append(key, String(value));
  }
  const qs = params.toString();
  if (qs.length === 0) return path;
  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}${qs}${hash}`;
}

/** Substitutes `{Name}` placeholders, rejecting empty or unsafe values. */
export function expandPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/** Resolves a relative path against the base URL without escaping its origin. */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const normalized = path.replace(/\\/g, "/");
  if (normalized.startsWith("//") || normalized.startsWith("/\\")) {
    throw new Error(`refusing to resolve a foreign origin path: ${path}`);
  }
  const resolved = new URL(normalized, base);
  if (resolved.origin !== base.origin) {
    throw new Error(`refusing to resolve a foreign origin path: ${path}`);
  }
  return resolved.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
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

/** Per-call transport details shared by every generated method. */
interface CallOptions extends RequestOptions {
  body?: unknown;
}

/**
 * Client for the Amazon CloudFront API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class CloudFrontClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CloudFrontClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    options: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path);
    const external = options.signal ?? this.signal;
    const payload =
      options.body === undefined
        ? undefined
        : typeof options.body === "string"
          ? options.body
          : JSON.stringify(options.body);
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) headers.set("Content-Type", "application/json");
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new CloudFrontApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof CloudFrontApiError) throw error;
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

  /** Creates a new origin access identity. */
  createCloudFrontOriginAccessIdentity(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "CreateCloudFrontOriginAccessIdentity2019_03_26",
      "POST",
      "/2019-03-26/origin-access-identity/cloudfront",
      { ...options, body }
    );
  }

  /** Lists origin access identities. */
  listCloudFrontOriginAccessIdentities(params: CommonParams = {}): Promise<JsonObject> {
    const path = appendQuery("/2019-03-26/origin-access-identity/cloudfront", {
      Marker: params.Marker,
      MaxItems: params.MaxItems,
    });
    return this.request<JsonObject>(
      "ListCloudFrontOriginAccessIdentities2019_03_26",
      "GET",
      path
    );
  }

  /** Creates a new web distribution. */
  createDistribution(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("CreateDistribution2019_03_26", "POST", "/2019-03-26/distribution", {
      ...options,
      body,
    });
  }

  /** Lists CloudFront distributions. */
  listDistributions(params: CommonParams = {}): Promise<JsonObject> {
    const path = appendQuery("/2019-03-26/distribution", {
      Marker: params.Marker,
      MaxItems: params.MaxItems,
    });
    return this.request<JsonObject>("ListDistributions2019_03_26", "GET", path);
  }

  /** Creates a new distribution with tags. */
  createDistributionWithTags(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    const path = appendQuery("/2019-03-26/distribution#WithTags", { WithTags: true });
    return this.request<JsonObject>("CreateDistributionWithTags2019_03_26", "POST", path, {
      ...options,
      body,
    });
  }

  /** Creates a new field-level encryption configuration. */
  createFieldLevelEncryptionConfig(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "CreateFieldLevelEncryptionConfig2019_03_26",
      "POST",
      "/2019-03-26/field-level-encryption",
      { ...options, body }
    );
  }

  /** Lists field-level encryption configurations. */
  listFieldLevelEncryptionConfigs(params: CommonParams = {}): Promise<JsonObject> {
    const path = appendQuery("/2019-03-26/field-level-encryption", {
      Marker: params.Marker,
      MaxItems: params.MaxItems,
    });
    return this.request<JsonObject>("ListFieldLevelEncryptionConfigs2019_03_26", "GET", path);
  }

  /** Creates a field-level encryption profile. */
  createFieldLevelEncryptionProfile(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "CreateFieldLevelEncryptionProfile2019_03_26",
      "POST",
      "/2019-03-26/field-level-encryption-profile",
      { ...options, body }
    );
  }

  /** Lists field-level encryption profiles. */
  listFieldLevelEncryptionProfiles(params: CommonParams = {}): Promise<JsonObject> {
    const path = appendQuery("/2019-03-26/field-level-encryption-profile", {
      Marker: params.Marker,
      MaxItems: params.MaxItems,
    });
    return this.request<JsonObject>("ListFieldLevelEncryptionProfiles2019_03_26", "GET", path);
  }

  /** Creates a new invalidation batch. */
  createInvalidation(
    params: DistributionParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = expandPath("/2019-03-26/distribution/{DistributionId}/invalidation", {
      DistributionId: params.DistributionId,
    });
    return this.request<JsonObject>("CreateInvalidation2019_03_26", "POST", path, {
      ...options,
      body,
    });
  }

  /** Lists invalidation batches. */
  listInvalidations(
    params: DistributionParams & CommonParams
  ): Promise<JsonObject> {
    const path = appendQuery(
      expandPath("/2019-03-26/distribution/{DistributionId}/invalidation", {
        DistributionId: params.DistributionId,
      }),
      { Marker: params.Marker, MaxItems: params.MaxItems }
    );
    return this.request<JsonObject>("ListInvalidations2019_03_26", "GET", path);
  }

  /** Adds a new public key. */
  createPublicKey(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("CreatePublicKey2019_03_26", "POST", "/2019-03-26/public-key", {
      ...options,
      body,
    });
  }

  /** Lists public keys. */
  listPublicKeys(params: CommonParams = {}): Promise<JsonObject> {
    const path = appendQuery("/2019-03-26/public-key", {
      Marker: params.Marker,
      MaxItems: params.MaxItems,
    });
    return this.request<JsonObject>("ListPublicKeys2019_03_26", "GET", path);
  }

  /** Creates a new RTMP streaming distribution. */
  createStreamingDistribution(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "CreateStreamingDistribution2019_03_26",
      "POST",
      "/2019-03-26/streaming-distribution",
      { ...options, body }
    );
  }

  /** Lists streaming distributions. */
  listStreamingDistributions(params: CommonParams = {}): Promise<JsonObject> {
    const path = appendQuery("/2019-03-26/streaming-distribution", {
      Marker: params.Marker,
      MaxItems: params.MaxItems,
    });
    return this.request<JsonObject>("ListStreamingDistributions2019_03_26", "GET", path);
  }

  /** Creates a new streaming distribution with tags. */
  createStreamingDistributionWithTags(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = appendQuery("/2019-03-26/streaming-distribution#WithTags", { WithTags: true });
    return this.request<JsonObject>(
      "CreateStreamingDistributionWithTags2019_03_26",
      "POST",
      path,
      { ...options, body }
    );
  }

  /** Deletes an origin access identity. */
  deleteCloudFrontOriginAccessIdentity(
    params: OriginAccessIdentityParams & IfMatchParams
  ): Promise<undefined> {
    const path = expandPath("/2019-03-26/origin-access-identity/cloudfront/{Id}", {
      Id: params.Id,
    });
    return this.request<undefined>(
      "DeleteCloudFrontOriginAccessIdentity2019_03_26",
      "DELETE",
      path,
      { headers: ifMatchHeader(params) }
    );
  }

  /** Gets information about an origin access identity. */
  getCloudFrontOriginAccessIdentity(
    params: OriginAccessIdentityParams
  ): Promise<JsonObject> {
    const path = expandPath("/2019-03-26/origin-access-identity/cloudfront/{Id}", {
      Id: params.Id,
    });
    return this.request<JsonObject>("GetCloudFrontOriginAccessIdentity2019_03_26", "GET", path);
  }

  /** Deletes a distribution. */
  deleteDistribution(params: { Id: string } & IfMatchParams): Promise<undefined> {
    const path = expandPath("/2019-03-26/distribution/{Id}", { Id: params.Id });
    return this.request<undefined>("DeleteDistribution2019_03_26", "DELETE", path, {
      headers: ifMatchHeader(params),
    });
  }

  /** Gets information about a distribution. */
  getDistribution(params: { Id: string }): Promise<JsonObject> {
    const path = expandPath("/2019-03-26/distribution/{Id}", { Id: params.Id });
    return this.request<JsonObject>("GetDistribution2019_03_26", "GET", path);
  }

  /** Deletes a field-level encryption configuration. */
  deleteFieldLevelEncryptionConfig(params: { Id: string } & IfMatchParams): Promise<undefined> {
    const path = expandPath("/2019-03-26/field-level-encryption/{Id}", { Id: params.Id });
    return this.request<undefined>(
      "DeleteFieldLevelEncryptionConfig2019_03_26",
      "DELETE",
      path,
      { headers: ifMatchHeader(params) }
    );
  }

  /** Gets a field-level encryption configuration. */
  getFieldLevelEncryption(params: { Id: string }): Promise<JsonObject> {
    const path = expandPath("/2019-03-26/field-level-encryption/{Id}", { Id: params.Id });
    return this.request<JsonObject>("GetFieldLevelEncryption2019_03_26", "GET", path);
  }

  /** Deletes a field-level encryption profile. */
  deleteFieldLevelEncryptionProfile(params: { Id: string } & IfMatchParams): Promise<undefined> {
    const path = expandPath("/2019-03-26/field-level-encryption-profile/{Id}", { Id: params.Id });
    return this.request<undefined>(
      "DeleteFieldLevelEncryptionProfile2019_03_26",
      "DELETE",
      path,
      { headers: ifMatchHeader(params) }
    );
  }

  /** Gets a field-level encryption profile. */
  getFieldLevelEncryptionProfile(params: { Id: string }): Promise<JsonObject> {
    const path = expandPath("/2019-03-26/field-level-encryption-profile/{Id}", { Id: params.Id });
    return this.request<JsonObject>("GetFieldLevelEncryptionProfile2019_03_26", "GET", path);
  }

  /** Deletes a public key. */
  deletePublicKey(params: { Id: string } & IfMatchParams): Promise<undefined> {
    const path = expandPath("/2019-03-26/public-key/{Id}", { Id: params.Id });
    return this.request<undefined>("DeletePublicKey2019_03_26", "DELETE", path, {
      headers: ifMatchHeader(params),
    });
  }

  /** Gets a public key. */
  getPublicKey(params: { Id: string }): Promise<JsonObject> {
    const path = expandPath("/2019-03-26/public-key/{Id}", { Id: params.Id });
    return this.request<JsonObject>("GetPublicKey2019_03_26", "GET", path);
  }

  /** Deletes a streaming distribution. */
  deleteStreamingDistribution(params: { Id: string } & IfMatchParams): Promise<undefined> {
    const path = expandPath("/2019-03-26/streaming-distribution/{Id}", { Id: params.Id });
    return this.request<undefined>("DeleteStreamingDistribution2019_03_26", "DELETE", path, {
      headers: ifMatchHeader(params),
    });
  }

  /** Gets an RTMP streaming distribution. */
  getStreamingDistribution(params: { Id: string }): Promise<JsonObject> {
    const path = expandPath("/2019-03-26/streaming-distribution/{Id}", { Id: params.Id });
    return this.request<JsonObject>("GetStreamingDistribution2019_03_26", "GET", path);
  }

  /** Gets an origin access identity configuration. */
  getCloudFrontOriginAccessIdentityConfig(
    params: OriginAccessIdentityParams
  ): Promise<JsonObject> {
    const path = expandPath("/2019-03-26/origin-access-identity/cloudfront/{Id}/config", {
      Id: params.Id,
    });
    return this.request<JsonObject>(
      "GetCloudFrontOriginAccessIdentityConfig2019_03_26",
      "GET",
      path
    );
  }

  /** Updates an origin access identity. */
  updateCloudFrontOriginAccessIdentity(
    params: OriginAccessIdentityParams & IfMatchParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = expandPath("/2019-03-26/origin-access-identity/cloudfront/{Id}/config", {
      Id: params.Id,
    });
    return this.request<JsonObject>(
      "UpdateCloudFrontOriginAccessIdentity2019_03_26",
      "PUT",
      path,
      { ...options, headers: { ...ifMatchHeader(params), ...options?.headers }, body }
    );
  }

  /** Gets a distribution configuration. */
  getDistributionConfig(params: { Id: string }): Promise<JsonObject> {
    const path = expandPath("/2019-03-26/distribution/{Id}/config", { Id: params.Id });
    return this.request<JsonObject>("GetDistributionConfig2019_03_26", "GET", path);
  }

  /** Updates a distribution configuration. */
  updateDistribution(
    params: { Id: string } & IfMatchParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = expandPath("/2019-03-26/distribution/{Id}/config", { Id: params.Id });
    return this.request<JsonObject>("UpdateDistribution2019_03_26", "PUT", path, {
      ...options,
      headers: { ...ifMatchHeader(params), ...options?.headers },
      body,
    });
  }

  /** Gets a field-level encryption configuration. */
  getFieldLevelEncryptionConfig(params: { Id: string }): Promise<JsonObject> {
    const path = expandPath("/2019-03-26/field-level-encryption/{Id}/config", { Id: params.Id });
    return this.request<JsonObject>("GetFieldLevelEncryptionConfig2019_03_26", "GET", path);
  }

  /** Updates a field-level encryption configuration. */
  updateFieldLevelEncryptionConfig(
    params: { Id: string } & IfMatchParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = expandPath("/2019-03-26/field-level-encryption/{Id}/config", { Id: params.Id });
    return this.request<JsonObject>(
      "UpdateFieldLevelEncryptionConfig2019_03_26",
      "PUT",
      path,
      { ...options, headers: { ...ifMatchHeader(params), ...options?.headers }, body }
    );
  }

  /** Gets a field-level encryption profile configuration. */
  getFieldLevelEncryptionProfileConfig(params: { Id: string }): Promise<JsonObject> {
    const path = expandPath("/2019-03-26/field-level-encryption-profile/{Id}/config", {
      Id: params.Id,
    });
    return this.request<JsonObject>(
      "GetFieldLevelEncryptionProfileConfig2019_03_26",
      "GET",
      path
    );
  }

  /** Updates a field-level encryption profile. */
  updateFieldLevelEncryptionProfile(
    params: { Id: string } & IfMatchParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = expandPath("/2019-03-26/field-level-encryption-profile/{Id}/config", {
      Id: params.Id,
    });
    return this.request<JsonObject>(
      "UpdateFieldLevelEncryptionProfile2019_03_26",
      "PUT",
      path,
      { ...options, headers: { ...ifMatchHeader(params), ...options?.headers }, body }
    );
  }

  /** Gets information about an invalidation. */
  getInvalidation(params: InvalidationParams): Promise<JsonObject> {
    const path = expandPath("/2019-03-26/distribution/{DistributionId}/invalidation/{Id}", {
      DistributionId: params.DistributionId,
      Id: params.Id,
    });
    return this.request<JsonObject>("GetInvalidation2019_03_26", "GET", path);
  }

  /** Gets a public key configuration. */
  getPublicKeyConfig(params: { Id: string }): Promise<JsonObject> {
    const path = expandPath("/2019-03-26/public-key/{Id}/config", { Id: params.Id });
    return this.request<JsonObject>("GetPublicKeyConfig2019_03_26", "GET", path);
  }

  /** Updates public key information. */
  updatePublicKey(
    params: { Id: string } & IfMatchParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = expandPath("/2019-03-26/public-key/{Id}/config", { Id: params.Id });
    return this.request<JsonObject>("UpdatePublicKey2019_03_26", "PUT", path, {
      ...options,
      headers: { ...ifMatchHeader(params), ...options?.headers },
      body,
    });
  }

  /** Gets a streaming distribution configuration. */
  getStreamingDistributionConfig(params: { Id: string }): Promise<JsonObject> {
    const path = expandPath("/2019-03-26/streaming-distribution/{Id}/config", { Id: params.Id });
    return this.request<JsonObject>("GetStreamingDistributionConfig2019_03_26", "GET", path);
  }

  /** Updates a streaming distribution. */
  updateStreamingDistribution(
    params: { Id: string } & IfMatchParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = expandPath("/2019-03-26/streaming-distribution/{Id}/config", { Id: params.Id });
    return this.request<JsonObject>("UpdateStreamingDistribution2019_03_26", "PUT", path, {
      ...options,
      headers: { ...ifMatchHeader(params), ...options?.headers },
      body,
    });
  }

  /** Lists distributions associated with a WAF web ACL. */
  listDistributionsByWebACLId(
    params: { WebACLId: string } & CommonParams
  ): Promise<JsonObject> {
    const path = appendQuery(
      expandPath("/2019-03-26/distributionsByWebACLId/{WebACLId}", { WebACLId: params.WebACLId }),
      { Marker: params.Marker, MaxItems: params.MaxItems }
    );
    return this.request<JsonObject>("ListDistributionsByWebACLId2019_03_26", "GET", path);
  }

  /** Lists the tags for a resource. */
  listTagsForResource(params: { Resource: string }): Promise<JsonObject> {
    const path = appendQuery("/2019-03-26/tagging#Resource", { Resource: params.Resource });
    return this.request<JsonObject>("ListTagsForResource2019_03_26", "GET", path);
  }

  /** Adds tags to a resource. */
  tagResource(
    params: { Resource: string },
    body: JsonObject,
    options?: RequestOptions
  ): Promise<undefined> {
    const path = appendQuery("/2019-03-26/tagging#Operation=Tag&Resource", {
      Resource: params.Resource,
      Operation: "Tag",
    });
    return this.request<undefined>("TagResource2019_03_26", "POST", path, { ...options, body });
  }

  /** Removes tags from a resource. */
  untagResource(
    params: { Resource: string },
    body: JsonObject,
    options?: RequestOptions
  ): Promise<undefined> {
    const path = appendQuery("/2019-03-26/tagging#Operation=Untag&Resource", {
      Resource: params.Resource,
      Operation: "Untag",
    });
    return this.request<undefined>("UntagResource2019_03_26", "POST", path, { ...options, body });
  }
}

function ifMatchHeader(params: IfMatchParams): Record<string, string> {
  const etag = params["If-Match"];
  return etag === undefined ? {} : { "If-Match": etag };
}

/** Creates a client with the given configuration. */
export function createClient(config: CloudFrontClientConfig = {}): CloudFrontClient {
  return new CloudFrontClient(config);
}
