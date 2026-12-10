/**
 * Zero-dependency TypeScript SDK for the Amazon CloudFront API (2018-11-05).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests are signed with AWS Signature V4 by the caller and
 * passed in through the `Authorization` header.
 */

/** Loose object shape used for the XML request payloads. */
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

/** Query values accepted by the SDK helpers. */
export type QueryValue = string | number | boolean | readonly string[] | undefined;

/** Query string of one request. */
export type QueryParams = Record<string, QueryValue>;

/** The `Marker`/`MaxItems` pagination pair used by every list operation. */
export type ListQuery = { Marker?: string; MaxItems?: string };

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

/** Default service endpoint. */
export const DEFAULT_BASE_URL = "https://cloudfront.amazonaws.com";

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/2018-11-05/origin-access-identity/cloudfront",
    operationId: "CreateCloudFrontOriginAccessIdentity2018_11_05",
  },
  {
    method: "GET",
    path: "/2018-11-05/origin-access-identity/cloudfront",
    operationId: "ListCloudFrontOriginAccessIdentities2018_11_05",
  },
  { method: "POST", path: "/2018-11-05/distribution", operationId: "CreateDistribution2018_11_05" },
  { method: "GET", path: "/2018-11-05/distribution", operationId: "ListDistributions2018_11_05" },
  {
    method: "POST",
    path: "/2018-11-05/distribution#WithTags",
    operationId: "CreateDistributionWithTags2018_11_05",
  },
  {
    method: "POST",
    path: "/2018-11-05/field-level-encryption",
    operationId: "CreateFieldLevelEncryptionConfig2018_11_05",
  },
  {
    method: "GET",
    path: "/2018-11-05/field-level-encryption",
    operationId: "ListFieldLevelEncryptionConfigs2018_11_05",
  },
  {
    method: "POST",
    path: "/2018-11-05/field-level-encryption-profile",
    operationId: "CreateFieldLevelEncryptionProfile2018_11_05",
  },
  {
    method: "GET",
    path: "/2018-11-05/field-level-encryption-profile",
    operationId: "ListFieldLevelEncryptionProfiles2018_11_05",
  },
  {
    method: "POST",
    path: "/2018-11-05/distribution/{DistributionId}/invalidation",
    operationId: "CreateInvalidation2018_11_05",
  },
  {
    method: "GET",
    path: "/2018-11-05/distribution/{DistributionId}/invalidation",
    operationId: "ListInvalidations2018_11_05",
  },
  { method: "POST", path: "/2018-11-05/public-key", operationId: "CreatePublicKey2018_11_05" },
  { method: "GET", path: "/2018-11-05/public-key", operationId: "ListPublicKeys2018_11_05" },
  {
    method: "POST",
    path: "/2018-11-05/streaming-distribution",
    operationId: "CreateStreamingDistribution2018_11_05",
  },
  {
    method: "GET",
    path: "/2018-11-05/streaming-distribution",
    operationId: "ListStreamingDistributions2018_11_05",
  },
  {
    method: "POST",
    path: "/2018-11-05/streaming-distribution#WithTags",
    operationId: "CreateStreamingDistributionWithTags2018_11_05",
  },
  {
    method: "DELETE",
    path: "/2018-11-05/origin-access-identity/cloudfront/{Id}",
    operationId: "DeleteCloudFrontOriginAccessIdentity2018_11_05",
  },
  {
    method: "GET",
    path: "/2018-11-05/origin-access-identity/cloudfront/{Id}",
    operationId: "GetCloudFrontOriginAccessIdentity2018_11_05",
  },
  {
    method: "DELETE",
    path: "/2018-11-05/distribution/{Id}",
    operationId: "DeleteDistribution2018_11_05",
  },
  { method: "GET", path: "/2018-11-05/distribution/{Id}", operationId: "GetDistribution2018_11_05" },
  {
    method: "DELETE",
    path: "/2018-11-05/field-level-encryption/{Id}",
    operationId: "DeleteFieldLevelEncryptionConfig2018_11_05",
  },
  {
    method: "GET",
    path: "/2018-11-05/field-level-encryption/{Id}",
    operationId: "GetFieldLevelEncryption2018_11_05",
  },
  {
    method: "DELETE",
    path: "/2018-11-05/field-level-encryption-profile/{Id}",
    operationId: "DeleteFieldLevelEncryptionProfile2018_11_05",
  },
  {
    method: "GET",
    path: "/2018-11-05/field-level-encryption-profile/{Id}",
    operationId: "GetFieldLevelEncryptionProfile2018_11_05",
  },
  {
    method: "DELETE",
    path: "/2018-11-05/public-key/{Id}",
    operationId: "DeletePublicKey2018_11_05",
  },
  { method: "GET", path: "/2018-11-05/public-key/{Id}", operationId: "GetPublicKey2018_11_05" },
  {
    method: "DELETE",
    path: "/2018-11-05/streaming-distribution/{Id}",
    operationId: "DeleteStreamingDistribution2018_11_05",
  },
  {
    method: "GET",
    path: "/2018-11-05/streaming-distribution/{Id}",
    operationId: "GetStreamingDistribution2018_11_05",
  },
  {
    method: "GET",
    path: "/2018-11-05/origin-access-identity/cloudfront/{Id}/config",
    operationId: "GetCloudFrontOriginAccessIdentityConfig2018_11_05",
  },
  {
    method: "PUT",
    path: "/2018-11-05/origin-access-identity/cloudfront/{Id}/config",
    operationId: "UpdateCloudFrontOriginAccessIdentity2018_11_05",
  },
  {
    method: "GET",
    path: "/2018-11-05/distribution/{Id}/config",
    operationId: "GetDistributionConfig2018_11_05",
  },
  {
    method: "PUT",
    path: "/2018-11-05/distribution/{Id}/config",
    operationId: "UpdateDistribution2018_11_05",
  },
  {
    method: "GET",
    path: "/2018-11-05/field-level-encryption/{Id}/config",
    operationId: "GetFieldLevelEncryptionConfig2018_11_05",
  },
  {
    method: "PUT",
    path: "/2018-11-05/field-level-encryption/{Id}/config",
    operationId: "UpdateFieldLevelEncryptionConfig2018_11_05",
  },
  {
    method: "GET",
    path: "/2018-11-05/field-level-encryption-profile/{Id}/config",
    operationId: "GetFieldLevelEncryptionProfileConfig2018_11_05",
  },
  {
    method: "PUT",
    path: "/2018-11-05/field-level-encryption-profile/{Id}/config",
    operationId: "UpdateFieldLevelEncryptionProfile2018_11_05",
  },
  {
    method: "GET",
    path: "/2018-11-05/distribution/{DistributionId}/invalidation/{Id}",
    operationId: "GetInvalidation2018_11_05",
  },
  {
    method: "GET",
    path: "/2018-11-05/public-key/{Id}/config",
    operationId: "GetPublicKeyConfig2018_11_05",
  },
  {
    method: "PUT",
    path: "/2018-11-05/public-key/{Id}/config",
    operationId: "UpdatePublicKey2018_11_05",
  },
  {
    method: "GET",
    path: "/2018-11-05/streaming-distribution/{Id}/config",
    operationId: "GetStreamingDistributionConfig2018_11_05",
  },
  {
    method: "PUT",
    path: "/2018-11-05/streaming-distribution/{Id}/config",
    operationId: "UpdateStreamingDistribution2018_11_05",
  },
  {
    method: "GET",
    path: "/2018-11-05/distributionsByWebACLId/{WebACLId}",
    operationId: "ListDistributionsByWebACLId2018_11_05",
  },
  {
    method: "GET",
    path: "/2018-11-05/tagging#Resource",
    operationId: "ListTagsForResource2018_11_05",
  },
  {
    method: "POST",
    path: "/2018-11-05/tagging#Operation=Tag&Resource",
    operationId: "TagResource2018_11_05",
  },
  {
    method: "POST",
    path: "/2018-11-05/tagging#Operation=Untag&Resource",
    operationId: "UntagResource2018_11_05",
  },
] as const satisfies readonly EndpointSpec[];

/** One declared endpoint. */
export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

const TEMPLATE_PARAM = /\{([A-Za-z0-9_]+)\}/g;

/**
 * Substitutes `{name}` placeholders in a path template with URL-encoded values.
 *
 * @throws Error when a placeholder has no matching value.
 */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(TEMPLATE_PARAM, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Appends query parameters before the `#fragment` of `path`. `undefined` and
 * empty values are dropped so callers can pass optional fields directly.
 */
export function appendQuery(path: string, params: QueryParams): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        entries.push([key, item]);
      }
      continue;
    }
    entries.push([key, String(value)]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

const XML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};

function escapeXml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => XML_ESCAPES[ch] ?? ch);
}

function xmlNode(name: string, value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }
  if (Array.isArray(value)) {
    return value.map((item) => xmlNode(name, item)).join("");
  }
  if (typeof value === "object") {
    return `<${name}>${xmlChildren(value as Record<string, unknown>)}</${name}>`;
  }
  return `<${name}>${escapeXml(String(value))}</${name}>`;
}

function xmlChildren(obj: Record<string, unknown>): string {
  return Object.entries(obj)
    .map(([key, value]) => xmlNode(key, value))
    .join("");
}

/**
 * Serializes a request payload to XML, which is what the CloudFront REST API
 * expects. A single-key object becomes the document root, e.g.
 * `{ DistributionConfig: { ... } }` yields `<DistributionConfig>...</DistributionConfig>`.
 */
export function toXml(value: unknown, root = "Request"): string {
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    const entries = Object.entries(value as Record<string, unknown>);
    const first = entries[0];
    if (entries.length === 1 && first !== undefined) {
      return xmlNode(first[0], first[1]);
    }
  }
  return xmlNode(root, value);
}

function withIfMatch(
  ifMatch: string | undefined,
  options: RequestOptions | undefined
): RequestOptions | undefined {
  if (ifMatch === undefined) {
    return options;
  }
  return { headers: { "If-Match": ifMatch, ...options?.headers }, signal: options?.signal };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the Amazon CloudFront API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so every endpoint method stays a thin wrapper.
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
    this.defaultHeaders = { Accept: "text/xml", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request(
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<string> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : toXml(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "text/xml");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        if (response.ok) {
          return text;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new CloudFrontApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          text
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CloudFrontApiError) {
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

  private send(
    method: string,
    template: string,
    params: Record<string, string>,
    query: QueryParams,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<string> {
    return this.request(method, appendQuery(fillPath(template, params), query), body, options);
  }

  /** Creates a new origin access identity. */
  createCloudFrontOriginAccessIdentity(body: JsonObject, options?: RequestOptions): Promise<string> {
    return this.send("POST", "/2018-11-05/origin-access-identity/cloudfront", {}, {}, body, options);
  }

  /** Lists origin access identities. */
  listCloudFrontOriginAccessIdentities(
    query: ListQuery = {},
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "GET",
      "/2018-11-05/origin-access-identity/cloudfront",
      {},
      query,
      undefined,
      options
    );
  }

  /** Creates a new web distribution. */
  createDistribution(body: JsonObject, options?: RequestOptions): Promise<string> {
    return this.send("POST", "/2018-11-05/distribution", {}, {}, body, options);
  }

  /** Lists distributions. */
  listDistributions(query: ListQuery = {}, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2018-11-05/distribution", {}, query, undefined, options);
  }

  /** Creates a new web distribution with tags. */
  createDistributionWithTags(body: JsonObject, options?: RequestOptions): Promise<string> {
    return this.send(
      "POST",
      "/2018-11-05/distribution#WithTags",
      {},
      { WithTags: true },
      body,
      options
    );
  }

  /** Creates a new field-level encryption configuration. */
  createFieldLevelEncryptionConfig(body: JsonObject, options?: RequestOptions): Promise<string> {
    return this.send("POST", "/2018-11-05/field-level-encryption", {}, {}, body, options);
  }

  /** Lists field-level encryption configurations. */
  listFieldLevelEncryptionConfigs(query: ListQuery = {}, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2018-11-05/field-level-encryption", {}, query, undefined, options);
  }

  /** Creates a new field-level encryption profile. */
  createFieldLevelEncryptionProfile(body: JsonObject, options?: RequestOptions): Promise<string> {
    return this.send("POST", "/2018-11-05/field-level-encryption-profile", {}, {}, body, options);
  }

  /** Lists field-level encryption profiles. */
  listFieldLevelEncryptionProfiles(query: ListQuery = {}, options?: RequestOptions): Promise<string> {
    return this.send(
      "GET",
      "/2018-11-05/field-level-encryption-profile",
      {},
      query,
      undefined,
      options
    );
  }

  /** Creates a new invalidation batch for a distribution. */
  createInvalidation(
    distributionId: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "POST",
      "/2018-11-05/distribution/{DistributionId}/invalidation",
      { DistributionId: distributionId },
      {},
      body,
      options
    );
  }

  /** Lists invalidation batches of a distribution. */
  listInvalidations(
    distributionId: string,
    query: ListQuery = {},
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "GET",
      "/2018-11-05/distribution/{DistributionId}/invalidation",
      { DistributionId: distributionId },
      query,
      undefined,
      options
    );
  }

  /** Adds a public key to CloudFront. */
  createPublicKey(body: JsonObject, options?: RequestOptions): Promise<string> {
    return this.send("POST", "/2018-11-05/public-key", {}, {}, body, options);
  }

  /** Lists public keys. */
  listPublicKeys(query: ListQuery = {}, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2018-11-05/public-key", {}, query, undefined, options);
  }

  /** Creates an RTMP streaming distribution. */
  createStreamingDistribution(body: JsonObject, options?: RequestOptions): Promise<string> {
    return this.send("POST", "/2018-11-05/streaming-distribution", {}, {}, body, options);
  }

  /** Lists RTMP streaming distributions. */
  listStreamingDistributions(query: ListQuery = {}, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2018-11-05/streaming-distribution", {}, query, undefined, options);
  }

  /** Creates an RTMP streaming distribution with tags. */
  createStreamingDistributionWithTags(body: JsonObject, options?: RequestOptions): Promise<string> {
    return this.send(
      "POST",
      "/2018-11-05/streaming-distribution#WithTags",
      {},
      { WithTags: true },
      body,
      options
    );
  }

  /** Deletes an origin access identity. */
  deleteCloudFrontOriginAccessIdentity(
    id: string,
    ifMatch?: string,
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "DELETE",
      "/2018-11-05/origin-access-identity/cloudfront/{Id}",
      { Id: id },
      {},
      undefined,
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets an origin access identity. */
  getCloudFrontOriginAccessIdentity(id: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "GET",
      "/2018-11-05/origin-access-identity/cloudfront/{Id}",
      { Id: id },
      {},
      undefined,
      options
    );
  }

  /** Deletes a distribution. */
  deleteDistribution(id: string, ifMatch?: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "DELETE",
      "/2018-11-05/distribution/{Id}",
      { Id: id },
      {},
      undefined,
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets a distribution. */
  getDistribution(id: string, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2018-11-05/distribution/{Id}", { Id: id }, {}, undefined, options);
  }

  /** Deletes a field-level encryption configuration. */
  deleteFieldLevelEncryptionConfig(
    id: string,
    ifMatch?: string,
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "DELETE",
      "/2018-11-05/field-level-encryption/{Id}",
      { Id: id },
      {},
      undefined,
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets a field-level encryption configuration. */
  getFieldLevelEncryption(id: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "GET",
      "/2018-11-05/field-level-encryption/{Id}",
      { Id: id },
      {},
      undefined,
      options
    );
  }

  /** Deletes a field-level encryption profile. */
  deleteFieldLevelEncryptionProfile(
    id: string,
    ifMatch?: string,
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "DELETE",
      "/2018-11-05/field-level-encryption-profile/{Id}",
      { Id: id },
      {},
      undefined,
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets a field-level encryption profile. */
  getFieldLevelEncryptionProfile(id: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "GET",
      "/2018-11-05/field-level-encryption-profile/{Id}",
      { Id: id },
      {},
      undefined,
      options
    );
  }

  /** Deletes a public key. */
  deletePublicKey(id: string, ifMatch?: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "DELETE",
      "/2018-11-05/public-key/{Id}",
      { Id: id },
      {},
      undefined,
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets a public key. */
  getPublicKey(id: string, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2018-11-05/public-key/{Id}", { Id: id }, {}, undefined, options);
  }

  /** Deletes a streaming distribution. */
  deleteStreamingDistribution(
    id: string,
    ifMatch?: string,
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "DELETE",
      "/2018-11-05/streaming-distribution/{Id}",
      { Id: id },
      {},
      undefined,
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets a streaming distribution. */
  getStreamingDistribution(id: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "GET",
      "/2018-11-05/streaming-distribution/{Id}",
      { Id: id },
      {},
      undefined,
      options
    );
  }

  /** Gets the configuration of an origin access identity. */
  getCloudFrontOriginAccessIdentityConfig(id: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "GET",
      "/2018-11-05/origin-access-identity/cloudfront/{Id}/config",
      { Id: id },
      {},
      undefined,
      options
    );
  }

  /** Updates an origin access identity. */
  updateCloudFrontOriginAccessIdentity(
    id: string,
    body: JsonObject,
    ifMatch?: string,
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "PUT",
      "/2018-11-05/origin-access-identity/cloudfront/{Id}/config",
      { Id: id },
      {},
      body,
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets the configuration of a distribution. */
  getDistributionConfig(id: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "GET",
      "/2018-11-05/distribution/{Id}/config",
      { Id: id },
      {},
      undefined,
      options
    );
  }

  /** Updates a distribution. */
  updateDistribution(
    id: string,
    body: JsonObject,
    ifMatch?: string,
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "PUT",
      "/2018-11-05/distribution/{Id}/config",
      { Id: id },
      {},
      body,
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets the configuration of a field-level encryption configuration. */
  getFieldLevelEncryptionConfig(id: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "GET",
      "/2018-11-05/field-level-encryption/{Id}/config",
      { Id: id },
      {},
      undefined,
      options
    );
  }

  /** Updates a field-level encryption configuration. */
  updateFieldLevelEncryptionConfig(
    id: string,
    body: JsonObject,
    ifMatch?: string,
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "PUT",
      "/2018-11-05/field-level-encryption/{Id}/config",
      { Id: id },
      {},
      body,
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets the configuration of a field-level encryption profile. */
  getFieldLevelEncryptionProfileConfig(id: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "GET",
      "/2018-11-05/field-level-encryption-profile/{Id}/config",
      { Id: id },
      {},
      undefined,
      options
    );
  }

  /** Updates a field-level encryption profile. */
  updateFieldLevelEncryptionProfile(
    id: string,
    body: JsonObject,
    ifMatch?: string,
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "PUT",
      "/2018-11-05/field-level-encryption-profile/{Id}/config",
      { Id: id },
      {},
      body,
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets an invalidation batch. */
  getInvalidation(distributionId: string, id: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "GET",
      "/2018-11-05/distribution/{DistributionId}/invalidation/{Id}",
      { DistributionId: distributionId, Id: id },
      {},
      undefined,
      options
    );
  }

  /** Gets the configuration of a public key. */
  getPublicKeyConfig(id: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "GET",
      "/2018-11-05/public-key/{Id}/config",
      { Id: id },
      {},
      undefined,
      options
    );
  }

  /** Updates a public key. */
  updatePublicKey(
    id: string,
    body: JsonObject,
    ifMatch?: string,
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "PUT",
      "/2018-11-05/public-key/{Id}/config",
      { Id: id },
      {},
      body,
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets the configuration of a streaming distribution. */
  getStreamingDistributionConfig(id: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "GET",
      "/2018-11-05/streaming-distribution/{Id}/config",
      { Id: id },
      {},
      undefined,
      options
    );
  }

  /** Updates a streaming distribution. */
  updateStreamingDistribution(
    id: string,
    body: JsonObject,
    ifMatch?: string,
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "PUT",
      "/2018-11-05/streaming-distribution/{Id}/config",
      { Id: id },
      {},
      body,
      withIfMatch(ifMatch, options)
    );
  }

  /** Lists the distributions associated with an AWS WAF web ACL. */
  listDistributionsByWebACLId(
    webACLId: string,
    query: ListQuery = {},
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "GET",
      "/2018-11-05/distributionsByWebACLId/{WebACLId}",
      { WebACLId: webACLId },
      query,
      undefined,
      options
    );
  }

  /** Lists the tags of a CloudFront resource. */
  listTagsForResource(resource: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "GET",
      "/2018-11-05/tagging#Resource",
      {},
      { Resource: resource },
      undefined,
      options
    );
  }

  /** Adds tags to a CloudFront resource. */
  tagResource(resource: string, tags: JsonObject, options?: RequestOptions): Promise<string> {
    return this.send(
      "POST",
      "/2018-11-05/tagging#Operation=Tag&Resource",
      {},
      { Resource: resource, Operation: "Tag" },
      { Tags: tags },
      options
    );
  }

  /** Removes tags from a CloudFront resource. */
  untagResource(
    resource: string,
    tagKeys: readonly string[],
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "POST",
      "/2018-11-05/tagging#Operation=Untag&Resource",
      {},
      { Resource: resource, Operation: "Untag" },
      { TagKeys: { Items: tagKeys } },
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CloudFrontClientConfig = {}): CloudFrontClient {
  return new CloudFrontClient(config);
}
