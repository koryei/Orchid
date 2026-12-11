/**
 * Zero-dependency TypeScript SDK for the Amazon CloudFront API (2017-10-30).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests are REST calls against
 * `https://cloudfront.amazonaws.com`, signed with AWS Signature V4 (the
 * `Authorization` header is supplied by the caller).
 */
import {
  MAX_BODY_LENGTH,
  SingleFlight,
  assertSafeDocument,
  assertSafeHeaders,
  assertSafeQueryKey,
  assertSafeQueryValue,
  assertSafeRelativePath,
  collectSecrets,
  encodePathValue,
  redactKnown,
  redactSecrets,
} from "./guard";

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

/** Supplies access tokens, refreshing them when they are stale. */
export interface TokenProvider {
  /** Resolves to a usable access token. Concurrent calls share one refresh. */
  getToken(): Promise<string>;
}

/** Configuration for {@link CloudFrontClient}. */
export interface CloudFrontClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  tokenProvider?: TokenProvider;
}

/** A single query-string value; arrays are repeated as `key=v1&key=v2`. */
export type QueryValue = string | number | boolean | readonly string[] | undefined;

/** Query-string parameters of one request. */
export type QueryParams = Record<string, QueryValue>;

/** Request payload: an XML document or a JSON object that gets serialized. */
export type RequestBody = string | JsonObject;

/** Marker/MaxItems pagination parameters shared by the list operations. */
export type PageQuery = { Marker?: string; MaxItems?: string };

/** Error thrown for every non-2xx response. */
export class CloudFrontApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(message: string, status: number, body: string) {
    super(message);
    this.name = "CloudFrontApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default API host: the general CloudFront multi-region endpoint. */
export const DEFAULT_BASE_URL = "https://cloudfront.amazonaws.com";

/** Every (method, path) pair defined by the OpenAPI document. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/2017-10-30/origin-access-identity/cloudfront",
    operationId: "CreateCloudFrontOriginAccessIdentity2017_10_30",
  },
  {
    method: "GET",
    path: "/2017-10-30/origin-access-identity/cloudfront",
    operationId: "ListCloudFrontOriginAccessIdentities2017_10_30",
  },
  { method: "POST", path: "/2017-10-30/distribution", operationId: "CreateDistribution2017_10_30" },
  { method: "GET", path: "/2017-10-30/distribution", operationId: "ListDistributions2017_10_30" },
  {
    method: "POST",
    path: "/2017-10-30/distribution#WithTags",
    operationId: "CreateDistributionWithTags2017_10_30",
  },
  {
    method: "POST",
    path: "/2017-10-30/field-level-encryption",
    operationId: "CreateFieldLevelEncryptionConfig2017_10_30",
  },
  {
    method: "GET",
    path: "/2017-10-30/field-level-encryption",
    operationId: "ListFieldLevelEncryptionConfigs2017_10_30",
  },
  {
    method: "POST",
    path: "/2017-10-30/field-level-encryption-profile",
    operationId: "CreateFieldLevelEncryptionProfile2017_10_30",
  },
  {
    method: "GET",
    path: "/2017-10-30/field-level-encryption-profile",
    operationId: "ListFieldLevelEncryptionProfiles2017_10_30",
  },
  {
    method: "POST",
    path: "/2017-10-30/distribution/{DistributionId}/invalidation",
    operationId: "CreateInvalidation2017_10_30",
  },
  {
    method: "GET",
    path: "/2017-10-30/distribution/{DistributionId}/invalidation",
    operationId: "ListInvalidations2017_10_30",
  },
  { method: "POST", path: "/2017-10-30/public-key", operationId: "CreatePublicKey2017_10_30" },
  { method: "GET", path: "/2017-10-30/public-key", operationId: "ListPublicKeys2017_10_30" },
  {
    method: "POST",
    path: "/2017-10-30/streaming-distribution",
    operationId: "CreateStreamingDistribution2017_10_30",
  },
  {
    method: "GET",
    path: "/2017-10-30/streaming-distribution",
    operationId: "ListStreamingDistributions2017_10_30",
  },
  {
    method: "POST",
    path: "/2017-10-30/streaming-distribution#WithTags",
    operationId: "CreateStreamingDistributionWithTags2017_10_30",
  },
  {
    method: "DELETE",
    path: "/2017-10-30/origin-access-identity/cloudfront/{Id}",
    operationId: "DeleteCloudFrontOriginAccessIdentity2017_10_30",
  },
  {
    method: "GET",
    path: "/2017-10-30/origin-access-identity/cloudfront/{Id}",
    operationId: "GetCloudFrontOriginAccessIdentity2017_10_30",
  },
  { method: "DELETE", path: "/2017-10-30/distribution/{Id}", operationId: "DeleteDistribution2017_10_30" },
  { method: "GET", path: "/2017-10-30/distribution/{Id}", operationId: "GetDistribution2017_10_30" },
  {
    method: "DELETE",
    path: "/2017-10-30/field-level-encryption/{Id}",
    operationId: "DeleteFieldLevelEncryptionConfig2017_10_30",
  },
  {
    method: "GET",
    path: "/2017-10-30/field-level-encryption/{Id}",
    operationId: "GetFieldLevelEncryption2017_10_30",
  },
  {
    method: "DELETE",
    path: "/2017-10-30/field-level-encryption-profile/{Id}",
    operationId: "DeleteFieldLevelEncryptionProfile2017_10_30",
  },
  {
    method: "GET",
    path: "/2017-10-30/field-level-encryption-profile/{Id}",
    operationId: "GetFieldLevelEncryptionProfile2017_10_30",
  },
  { method: "DELETE", path: "/2017-10-30/public-key/{Id}", operationId: "DeletePublicKey2017_10_30" },
  { method: "GET", path: "/2017-10-30/public-key/{Id}", operationId: "GetPublicKey2017_10_30" },
  {
    method: "DELETE",
    path: "/2017-10-30/streaming-distribution/{Id}",
    operationId: "DeleteStreamingDistribution2017_10_30",
  },
  {
    method: "GET",
    path: "/2017-10-30/streaming-distribution/{Id}",
    operationId: "GetStreamingDistribution2017_10_30",
  },
  {
    method: "GET",
    path: "/2017-10-30/origin-access-identity/cloudfront/{Id}/config",
    operationId: "GetCloudFrontOriginAccessIdentityConfig2017_10_30",
  },
  {
    method: "PUT",
    path: "/2017-10-30/origin-access-identity/cloudfront/{Id}/config",
    operationId: "UpdateCloudFrontOriginAccessIdentity2017_10_30",
  },
  {
    method: "GET",
    path: "/2017-10-30/distribution/{Id}/config",
    operationId: "GetDistributionConfig2017_10_30",
  },
  {
    method: "PUT",
    path: "/2017-10-30/distribution/{Id}/config",
    operationId: "UpdateDistribution2017_10_30",
  },
  {
    method: "GET",
    path: "/2017-10-30/field-level-encryption/{Id}/config",
    operationId: "GetFieldLevelEncryptionConfig2017_10_30",
  },
  {
    method: "PUT",
    path: "/2017-10-30/field-level-encryption/{Id}/config",
    operationId: "UpdateFieldLevelEncryptionConfig2017_10_30",
  },
  {
    method: "GET",
    path: "/2017-10-30/field-level-encryption-profile/{Id}/config",
    operationId: "GetFieldLevelEncryptionProfileConfig2017_10_30",
  },
  {
    method: "PUT",
    path: "/2017-10-30/field-level-encryption-profile/{Id}/config",
    operationId: "UpdateFieldLevelEncryptionProfile2017_10_30",
  },
  {
    method: "GET",
    path: "/2017-10-30/distribution/{DistributionId}/invalidation/{Id}",
    operationId: "GetInvalidation2017_10_30",
  },
  {
    method: "GET",
    path: "/2017-10-30/public-key/{Id}/config",
    operationId: "GetPublicKeyConfig2017_10_30",
  },
  {
    method: "PUT",
    path: "/2017-10-30/public-key/{Id}/config",
    operationId: "UpdatePublicKey2017_10_30",
  },
  {
    method: "GET",
    path: "/2017-10-30/streaming-distribution/{Id}/config",
    operationId: "GetStreamingDistributionConfig2017_10_30",
  },
  {
    method: "PUT",
    path: "/2017-10-30/streaming-distribution/{Id}/config",
    operationId: "UpdateStreamingDistribution2017_10_30",
  },
  {
    method: "GET",
    path: "/2017-10-30/distributionsByWebACLId/{WebACLId}",
    operationId: "ListDistributionsByWebACLId2017_10_30",
  },
  {
    method: "GET",
    path: "/2017-10-30/tagging#Resource",
    operationId: "ListTagsForResource2017_10_30",
  },
  {
    method: "POST",
    path: "/2017-10-30/tagging#Operation=Tag&Resource",
    operationId: "TagResource2017_10_30",
  },
  {
    method: "POST",
    path: "/2017-10-30/tagging#Operation=Untag&Resource",
    operationId: "UntagResource2017_10_30",
  },
] as const;

/** One entry of {@link SDK_ENDPOINTS}. */
export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

const TEMPLATE_PARAM = /\{([A-Za-z0-9_]+)\}/g;

/**
 * Substitutes `{name}` placeholders in a path template with URL-encoded values.
 * Values are percent-encoded and dot segments are neutralised so a parameter
 * can never traverse to another resource.
 *
 * @throws Error when a placeholder has no matching value or the value is unsafe.
 */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(TEMPLATE_PARAM, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathValue(value);
  });
}

/**
 * Appends query parameters before the `#fragment` of `path`. `undefined` and
 * empty values are dropped, arrays are repeated, and booleans are stringified.
 * Prototype-polluting keys and CRLF values are refused.
 */
export function appendQuery(path: string, params: QueryParams): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    assertSafeQueryKey(key);
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        assertSafeQueryValue(key, item);
        entries.push([key, item]);
      }
      continue;
    }
    const text = String(value);
    assertSafeQueryValue(key, text);
    entries.push([key, text]);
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
 * backslash-smuggled paths that would escape the base origin (SSRF guard),
 * as well as dot segments, userinfo and control characters.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  assertSafeRelativePath(relative);
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

function withIfMatch(ifMatch: string | undefined, options?: RequestOptions): RequestOptions {
  if (ifMatch === undefined) {
    return options ?? {};
  }
  return { ...options, headers: { ...options?.headers, "If-Match": ifMatch } };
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
 * Transport concerns (timeouts, abort signals, retry with backoff, token
 * refresh coalescing, credential redaction) live in one place so each endpoint
 * method stays a thin, typed wrapper.
 */
export class CloudFrontClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly tokenFlight = new SingleFlight<string>();

  constructor(config: CloudFrontClientConfig = {}) {
    assertSafeHeaders(config.headers ?? {});
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "text/xml", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.tokenProvider = config.tokenProvider;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /**
   * Resolves an access token, sharing one in-flight refresh between every
   * concurrent caller so a rotated token can never be raced or double-spent.
   */
  getToken(): Promise<string> {
    if (this.tokenProvider === undefined) {
      return Promise.reject(new Error("No token provider configured"));
    }
    const provider = this.tokenProvider;
    return this.tokenFlight.run(() => provider.getToken());
  }

  private serializeBody(body: RequestBody): string {
    if (typeof body === "string") {
      if (body.length > MAX_BODY_LENGTH) {
        throw new Error("Refusing request body: payload is too large");
      }
      return body;
    }
    assertSafeDocument(body);
    const payload = JSON.stringify(body);
    if (payload.length > MAX_BODY_LENGTH) {
      throw new Error("Refusing request body: payload is too large");
    }
    return payload;
  }

  private async request(
    method: string,
    path: string,
    body: RequestBody | undefined,
    options?: RequestOptions
  ): Promise<string> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : this.serializeBody(body);
    const contentType = typeof body === "string" ? "text/xml" : "application/json";
    const extraHeaders = options?.headers ?? {};
    assertSafeHeaders(extraHeaders);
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
          headers.set("Content-Type", contentType);
        }
        if (this.tokenProvider !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${await this.getToken()}`);
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        const secrets = collectSecrets(headers);
        const scrub = (text: string): string => redactKnown(redactSecrets(text), secrets);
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
          scrub(`HTTP ${response.status} for ${method} ${path}`),
          response.status,
          scrub(text)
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
        const message = error instanceof Error ? error.message : "request failed";
        throw new Error(redactSecrets(`Request failed for ${method} ${path}: ${message}`));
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
    body?: RequestBody,
    query: QueryParams = {},
    options?: RequestOptions
  ): Promise<string> {
    return this.request(method, appendQuery(fillPath(template, params), query), body, options);
  }

  /** Creates a new origin access identity. */
  createCloudFrontOriginAccessIdentity(body: RequestBody, options?: RequestOptions): Promise<string> {
    return this.send("POST", "/2017-10-30/origin-access-identity/cloudfront", {}, body, {}, options);
  }

  /** Lists origin access identities. */
  listCloudFrontOriginAccessIdentities(query: PageQuery = {}, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2017-10-30/origin-access-identity/cloudfront", {}, undefined, query, options);
  }

  /** Creates a new web distribution. */
  createDistribution(body: RequestBody, options?: RequestOptions): Promise<string> {
    return this.send("POST", "/2017-10-30/distribution", {}, body, {}, options);
  }

  /** Lists web distributions. */
  listDistributions(query: PageQuery = {}, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2017-10-30/distribution", {}, undefined, query, options);
  }

  /** Creates a new web distribution with tags. */
  createDistributionWithTags(body: RequestBody, options?: RequestOptions): Promise<string> {
    return this.send("POST", "/2017-10-30/distribution#WithTags", {}, body, { WithTags: true }, options);
  }

  /** Creates a new field-level encryption configuration. */
  createFieldLevelEncryptionConfig(body: RequestBody, options?: RequestOptions): Promise<string> {
    return this.send("POST", "/2017-10-30/field-level-encryption", {}, body, {}, options);
  }

  /** Lists field-level encryption configurations. */
  listFieldLevelEncryptionConfigs(query: PageQuery = {}, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2017-10-30/field-level-encryption", {}, undefined, query, options);
  }

  /** Creates a new field-level encryption profile. */
  createFieldLevelEncryptionProfile(body: RequestBody, options?: RequestOptions): Promise<string> {
    return this.send("POST", "/2017-10-30/field-level-encryption-profile", {}, body, {}, options);
  }

  /** Lists field-level encryption profiles. */
  listFieldLevelEncryptionProfiles(query: PageQuery = {}, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2017-10-30/field-level-encryption-profile", {}, undefined, query, options);
  }

  /** Creates a new invalidation batch for a distribution. */
  createInvalidation(distributionId: string, body: RequestBody, options?: RequestOptions): Promise<string> {
    return this.send(
      "POST",
      "/2017-10-30/distribution/{DistributionId}/invalidation",
      { DistributionId: distributionId },
      body,
      {},
      options
    );
  }

  /** Lists invalidation batches of a distribution. */
  listInvalidations(distributionId: string, query: PageQuery = {}, options?: RequestOptions): Promise<string> {
    return this.send(
      "GET",
      "/2017-10-30/distribution/{DistributionId}/invalidation",
      { DistributionId: distributionId },
      undefined,
      query,
      options
    );
  }

  /** Adds a new public key to CloudFront. */
  createPublicKey(body: RequestBody, options?: RequestOptions): Promise<string> {
    return this.send("POST", "/2017-10-30/public-key", {}, body, {}, options);
  }

  /** Lists public keys. */
  listPublicKeys(query: PageQuery = {}, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2017-10-30/public-key", {}, undefined, query, options);
  }

  /** Creates a new RTMP streaming distribution. */
  createStreamingDistribution(body: RequestBody, options?: RequestOptions): Promise<string> {
    return this.send("POST", "/2017-10-30/streaming-distribution", {}, body, {}, options);
  }

  /** Lists streaming distributions. */
  listStreamingDistributions(query: PageQuery = {}, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2017-10-30/streaming-distribution", {}, undefined, query, options);
  }

  /** Creates a new streaming distribution with tags. */
  createStreamingDistributionWithTags(body: RequestBody, options?: RequestOptions): Promise<string> {
    return this.send(
      "POST",
      "/2017-10-30/streaming-distribution#WithTags",
      {},
      body,
      { WithTags: true },
      options
    );
  }

  /** Deletes an origin access identity. */
  deleteCloudFrontOriginAccessIdentity(id: string, ifMatch?: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "DELETE",
      "/2017-10-30/origin-access-identity/cloudfront/{Id}",
      { Id: id },
      undefined,
      {},
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets information about an origin access identity. */
  getCloudFrontOriginAccessIdentity(id: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "GET",
      "/2017-10-30/origin-access-identity/cloudfront/{Id}",
      { Id: id },
      undefined,
      {},
      options
    );
  }

  /** Deletes a web distribution. */
  deleteDistribution(id: string, ifMatch?: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "DELETE",
      "/2017-10-30/distribution/{Id}",
      { Id: id },
      undefined,
      {},
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets information about a web distribution. */
  getDistribution(id: string, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2017-10-30/distribution/{Id}", { Id: id }, undefined, {}, options);
  }

  /** Removes a field-level encryption configuration. */
  deleteFieldLevelEncryptionConfig(id: string, ifMatch?: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "DELETE",
      "/2017-10-30/field-level-encryption/{Id}",
      { Id: id },
      undefined,
      {},
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets a field-level encryption configuration. */
  getFieldLevelEncryption(id: string, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2017-10-30/field-level-encryption/{Id}", { Id: id }, undefined, {}, options);
  }

  /** Removes a field-level encryption profile. */
  deleteFieldLevelEncryptionProfile(id: string, ifMatch?: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "DELETE",
      "/2017-10-30/field-level-encryption-profile/{Id}",
      { Id: id },
      undefined,
      {},
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets a field-level encryption profile. */
  getFieldLevelEncryptionProfile(id: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "GET",
      "/2017-10-30/field-level-encryption-profile/{Id}",
      { Id: id },
      undefined,
      {},
      options
    );
  }

  /** Removes a public key. */
  deletePublicKey(id: string, ifMatch?: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "DELETE",
      "/2017-10-30/public-key/{Id}",
      { Id: id },
      undefined,
      {},
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets a public key. */
  getPublicKey(id: string, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2017-10-30/public-key/{Id}", { Id: id }, undefined, {}, options);
  }

  /** Deletes a streaming distribution. */
  deleteStreamingDistribution(id: string, ifMatch?: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "DELETE",
      "/2017-10-30/streaming-distribution/{Id}",
      { Id: id },
      undefined,
      {},
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets information about a streaming distribution. */
  getStreamingDistribution(id: string, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2017-10-30/streaming-distribution/{Id}", { Id: id }, undefined, {}, options);
  }

  /** Gets the configuration of an origin access identity. */
  getCloudFrontOriginAccessIdentityConfig(id: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "GET",
      "/2017-10-30/origin-access-identity/cloudfront/{Id}/config",
      { Id: id },
      undefined,
      {},
      options
    );
  }

  /** Updates an origin access identity. */
  updateCloudFrontOriginAccessIdentity(
    id: string,
    body: RequestBody,
    ifMatch?: string,
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "PUT",
      "/2017-10-30/origin-access-identity/cloudfront/{Id}/config",
      { Id: id },
      body,
      {},
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets the configuration of a web distribution. */
  getDistributionConfig(id: string, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2017-10-30/distribution/{Id}/config", { Id: id }, undefined, {}, options);
  }

  /** Updates a web distribution. */
  updateDistribution(id: string, body: RequestBody, ifMatch?: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "PUT",
      "/2017-10-30/distribution/{Id}/config",
      { Id: id },
      body,
      {},
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets a field-level encryption configuration. */
  getFieldLevelEncryptionConfig(id: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "GET",
      "/2017-10-30/field-level-encryption/{Id}/config",
      { Id: id },
      undefined,
      {},
      options
    );
  }

  /** Updates a field-level encryption configuration. */
  updateFieldLevelEncryptionConfig(
    id: string,
    body: RequestBody,
    ifMatch?: string,
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "PUT",
      "/2017-10-30/field-level-encryption/{Id}/config",
      { Id: id },
      body,
      {},
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets a field-level encryption profile configuration. */
  getFieldLevelEncryptionProfileConfig(id: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "GET",
      "/2017-10-30/field-level-encryption-profile/{Id}/config",
      { Id: id },
      undefined,
      {},
      options
    );
  }

  /** Updates a field-level encryption profile. */
  updateFieldLevelEncryptionProfile(
    id: string,
    body: RequestBody,
    ifMatch?: string,
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "PUT",
      "/2017-10-30/field-level-encryption-profile/{Id}/config",
      { Id: id },
      body,
      {},
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets information about an invalidation batch. */
  getInvalidation(distributionId: string, id: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "GET",
      "/2017-10-30/distribution/{DistributionId}/invalidation/{Id}",
      { DistributionId: distributionId, Id: id },
      undefined,
      {},
      options
    );
  }

  /** Gets the configuration of a public key. */
  getPublicKeyConfig(id: string, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2017-10-30/public-key/{Id}/config", { Id: id }, undefined, {}, options);
  }

  /** Updates a public key. */
  updatePublicKey(id: string, body: RequestBody, ifMatch?: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "PUT",
      "/2017-10-30/public-key/{Id}/config",
      { Id: id },
      body,
      {},
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets the configuration of a streaming distribution. */
  getStreamingDistributionConfig(id: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "GET",
      "/2017-10-30/streaming-distribution/{Id}/config",
      { Id: id },
      undefined,
      {},
      options
    );
  }

  /** Updates a streaming distribution. */
  updateStreamingDistribution(
    id: string,
    body: RequestBody,
    ifMatch?: string,
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "PUT",
      "/2017-10-30/streaming-distribution/{Id}/config",
      { Id: id },
      body,
      {},
      withIfMatch(ifMatch, options)
    );
  }

  /** Lists the distributions associated with a WAF web ACL. */
  listDistributionsByWebACLId(webACLId: string, query: PageQuery = {}, options?: RequestOptions): Promise<string> {
    return this.send(
      "GET",
      "/2017-10-30/distributionsByWebACLId/{WebACLId}",
      { WebACLId: webACLId },
      undefined,
      query,
      options
    );
  }

  /** Lists the tags of a CloudFront resource. */
  listTagsForResource(resource: string, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2017-10-30/tagging#Resource", {}, undefined, { Resource: resource }, options);
  }

  /** Adds tags to a CloudFront resource. */
  tagResource(resource: string, body: RequestBody, options?: RequestOptions): Promise<string> {
    return this.send(
      "POST",
      "/2017-10-30/tagging#Operation=Tag&Resource",
      {},
      body,
      { Resource: resource, Operation: "Tag" },
      options
    );
  }

  /** Removes tags from a CloudFront resource. */
  untagResource(resource: string, body: RequestBody, options?: RequestOptions): Promise<string> {
    return this.send(
      "POST",
      "/2017-10-30/tagging#Operation=Untag&Resource",
      {},
      body,
      { Resource: resource, Operation: "Untag" },
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CloudFrontClientConfig = {}): CloudFrontClient {
  return new CloudFrontClient(config);
}
