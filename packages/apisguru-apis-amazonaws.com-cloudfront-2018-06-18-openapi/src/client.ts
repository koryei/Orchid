/**
 * Zero-dependency TypeScript SDK for the Amazon CloudFront API (2018-06-18).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests are REST calls against
 * `https://cloudfront.amazonaws.com`, signed with AWS Signature V4 (the
 * `Authorization` header is supplied by the caller).
 */
import {
  SingleFlight,
  assertSafeHeader,
  assertSafeJson,
  assertSafePathValue,
  assertSafePayload,
  assertSafeQueryKey,
  collectSecrets,
  redactSecrets,
} from "./guards";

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
  /** Refreshes the authorization credential; concurrent calls are coalesced. */
  tokenProvider?: () => Promise<string> | string;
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
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/2018-06-18/origin-access-identity/cloudfront",
    operationId: "CreateCloudFrontOriginAccessIdentity2018_06_18",
  },
  {
    method: "GET",
    path: "/2018-06-18/origin-access-identity/cloudfront",
    operationId: "ListCloudFrontOriginAccessIdentities2018_06_18",
  },
  { method: "POST", path: "/2018-06-18/distribution", operationId: "CreateDistribution2018_06_18" },
  { method: "GET", path: "/2018-06-18/distribution", operationId: "ListDistributions2018_06_18" },
  {
    method: "POST",
    path: "/2018-06-18/distribution#WithTags",
    operationId: "CreateDistributionWithTags2018_06_18",
  },
  {
    method: "POST",
    path: "/2018-06-18/field-level-encryption",
    operationId: "CreateFieldLevelEncryptionConfig2018_06_18",
  },
  {
    method: "GET",
    path: "/2018-06-18/field-level-encryption",
    operationId: "ListFieldLevelEncryptionConfigs2018_06_18",
  },
  {
    method: "POST",
    path: "/2018-06-18/field-level-encryption-profile",
    operationId: "CreateFieldLevelEncryptionProfile2018_06_18",
  },
  {
    method: "GET",
    path: "/2018-06-18/field-level-encryption-profile",
    operationId: "ListFieldLevelEncryptionProfiles2018_06_18",
  },
  {
    method: "POST",
    path: "/2018-06-18/distribution/{DistributionId}/invalidation",
    operationId: "CreateInvalidation2018_06_18",
  },
  {
    method: "GET",
    path: "/2018-06-18/distribution/{DistributionId}/invalidation",
    operationId: "ListInvalidations2018_06_18",
  },
  { method: "POST", path: "/2018-06-18/public-key", operationId: "CreatePublicKey2018_06_18" },
  { method: "GET", path: "/2018-06-18/public-key", operationId: "ListPublicKeys2018_06_18" },
  {
    method: "POST",
    path: "/2018-06-18/streaming-distribution",
    operationId: "CreateStreamingDistribution2018_06_18",
  },
  {
    method: "GET",
    path: "/2018-06-18/streaming-distribution",
    operationId: "ListStreamingDistributions2018_06_18",
  },
  {
    method: "POST",
    path: "/2018-06-18/streaming-distribution#WithTags",
    operationId: "CreateStreamingDistributionWithTags2018_06_18",
  },
  {
    method: "DELETE",
    path: "/2018-06-18/origin-access-identity/cloudfront/{Id}",
    operationId: "DeleteCloudFrontOriginAccessIdentity2018_06_18",
  },
  {
    method: "GET",
    path: "/2018-06-18/origin-access-identity/cloudfront/{Id}",
    operationId: "GetCloudFrontOriginAccessIdentity2018_06_18",
  },
  {
    method: "DELETE",
    path: "/2018-06-18/distribution/{Id}",
    operationId: "DeleteDistribution2018_06_18",
  },
  { method: "GET", path: "/2018-06-18/distribution/{Id}", operationId: "GetDistribution2018_06_18" },
  {
    method: "DELETE",
    path: "/2018-06-18/field-level-encryption/{Id}",
    operationId: "DeleteFieldLevelEncryptionConfig2018_06_18",
  },
  {
    method: "GET",
    path: "/2018-06-18/field-level-encryption/{Id}",
    operationId: "GetFieldLevelEncryption2018_06_18",
  },
  {
    method: "DELETE",
    path: "/2018-06-18/field-level-encryption-profile/{Id}",
    operationId: "DeleteFieldLevelEncryptionProfile2018_06_18",
  },
  {
    method: "GET",
    path: "/2018-06-18/field-level-encryption-profile/{Id}",
    operationId: "GetFieldLevelEncryptionProfile2018_06_18",
  },
  {
    method: "DELETE",
    path: "/2018-06-18/public-key/{Id}",
    operationId: "DeletePublicKey2018_06_18",
  },
  { method: "GET", path: "/2018-06-18/public-key/{Id}", operationId: "GetPublicKey2018_06_18" },
  {
    method: "DELETE",
    path: "/2018-06-18/streaming-distribution/{Id}",
    operationId: "DeleteStreamingDistribution2018_06_18",
  },
  {
    method: "GET",
    path: "/2018-06-18/streaming-distribution/{Id}",
    operationId: "GetStreamingDistribution2018_06_18",
  },
  {
    method: "GET",
    path: "/2018-06-18/origin-access-identity/cloudfront/{Id}/config",
    operationId: "GetCloudFrontOriginAccessIdentityConfig2018_06_18",
  },
  {
    method: "PUT",
    path: "/2018-06-18/origin-access-identity/cloudfront/{Id}/config",
    operationId: "UpdateCloudFrontOriginAccessIdentity2018_06_18",
  },
  {
    method: "GET",
    path: "/2018-06-18/distribution/{Id}/config",
    operationId: "GetDistributionConfig2018_06_18",
  },
  {
    method: "PUT",
    path: "/2018-06-18/distribution/{Id}/config",
    operationId: "UpdateDistribution2018_06_18",
  },
  {
    method: "GET",
    path: "/2018-06-18/field-level-encryption/{Id}/config",
    operationId: "GetFieldLevelEncryptionConfig2018_06_18",
  },
  {
    method: "PUT",
    path: "/2018-06-18/field-level-encryption/{Id}/config",
    operationId: "UpdateFieldLevelEncryptionConfig2018_06_18",
  },
  {
    method: "GET",
    path: "/2018-06-18/field-level-encryption-profile/{Id}/config",
    operationId: "GetFieldLevelEncryptionProfileConfig2018_06_18",
  },
  {
    method: "PUT",
    path: "/2018-06-18/field-level-encryption-profile/{Id}/config",
    operationId: "UpdateFieldLevelEncryptionProfile2018_06_18",
  },
  {
    method: "GET",
    path: "/2018-06-18/distribution/{DistributionId}/invalidation/{Id}",
    operationId: "GetInvalidation2018_06_18",
  },
  {
    method: "GET",
    path: "/2018-06-18/public-key/{Id}/config",
    operationId: "GetPublicKeyConfig2018_06_18",
  },
  {
    method: "PUT",
    path: "/2018-06-18/public-key/{Id}/config",
    operationId: "UpdatePublicKey2018_06_18",
  },
  {
    method: "GET",
    path: "/2018-06-18/streaming-distribution/{Id}/config",
    operationId: "GetStreamingDistributionConfig2018_06_18",
  },
  {
    method: "PUT",
    path: "/2018-06-18/streaming-distribution/{Id}/config",
    operationId: "UpdateStreamingDistribution2018_06_18",
  },
  {
    method: "GET",
    path: "/2018-06-18/distributionsByWebACLId/{WebACLId}",
    operationId: "ListDistributionsByWebACLId2018_06_18",
  },
  {
    method: "GET",
    path: "/2018-06-18/tagging#Resource",
    operationId: "ListTagsForResource2018_06_18",
  },
  {
    method: "POST",
    path: "/2018-06-18/tagging#Operation=Tag&Resource",
    operationId: "TagResource2018_06_18",
  },
  {
    method: "POST",
    path: "/2018-06-18/tagging#Operation=Untag&Resource",
    operationId: "UntagResource2018_06_18",
  },
];

/** One entry of {@link SDK_ENDPOINTS}. */
export type SdkEndpoint = EndpointSpec;

const TEMPLATE_PARAM = /\{([A-Za-z0-9_]+)\}/g;

/**
 * Substitutes `{name}` placeholders in a path template with URL-encoded values.
 *
 * Values are validated first: dot segments, encoded traversal, backslashes and
 * control characters are refused.
 *
 * @throws Error when a placeholder has no matching value or the value is hostile.
 */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(TEMPLATE_PARAM, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return assertSafePathValue(key, value);
  });
}

/**
 * Appends query parameters before the `#fragment` of `path`. `undefined` and
 * empty values are dropped, arrays are repeated, and booleans are stringified.
 *
 * @throws Error on prototype-pollution keys, nested objects or malformed names.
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
        if (typeof item !== "string") {
          throw new Error(`Invalid query parameter value: ${key}`);
        }
        entries.push([key, item]);
      }
      continue;
    }
    if (typeof value === "object") {
      throw new Error(`Invalid query parameter value: ${key}`);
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
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * userinfo or backslash-smuggled paths that would escape the base origin
 * (SSRF guard).
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\") || relative.includes("@")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

function withIfMatch(ifMatch: string | undefined, options?: RequestOptions): RequestOptions | undefined {
  if (ifMatch === undefined) {
    return options;
  }
  assertSafeHeader("If-Match", ifMatch);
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
 * Transport concerns (timeouts, abort signals, retry with backoff, credential
 * refresh and redaction) live in one place so each endpoint method stays a
 * thin, typed wrapper.
 */
export class CloudFrontClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly tokenProvider: (() => Promise<string> | string) | undefined;
  private readonly refreshFlight = new SingleFlight();

  constructor(config: CloudFrontClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "text/xml", ...config.headers };
    for (const [name, value] of Object.entries(this.defaultHeaders)) {
      assertSafeHeader(name, value);
    }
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

  private async authHeader(): Promise<Record<string, string>> {
    const provider = this.tokenProvider;
    if (provider === undefined) {
      return {};
    }
    const token = await this.refreshFlight.run(async () => String(await provider()));
    assertSafeHeader("Authorization", `Bearer ${token}`);
    return { Authorization: `Bearer ${token}` };
  }

  private async request(
    method: string,
    path: string,
    body: RequestBody | undefined,
    options?: RequestOptions
  ): Promise<string> {
    const url = this.buildUrl(path);
    let payload: string | undefined;
    if (body !== undefined) {
      if (typeof body === "string") {
        assertSafePayload(body);
        payload = body;
      } else {
        assertSafeJson(body);
        payload = JSON.stringify(body);
        assertSafePayload(payload);
      }
    }
    const contentType = typeof body === "string" ? "text/xml" : "application/json";
    const external = options?.signal ?? this.signal;
    const auth = await this.authHeader();

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      let secrets: string[] = [];
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", contentType);
        }
        for (const [key, value] of Object.entries(auth)) {
          assertSafeHeader(key, value);
          headers.set(key, value);
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          assertSafeHeader(key, value);
          headers.set(key, value);
        }
        secrets = collectSecrets(headers);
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
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`, secrets),
          response.status,
          redactSecrets(text, secrets)
        );
      } catch (error) {
        if (error instanceof CloudFrontApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        const message = error instanceof Error ? error.message : "request failed";
        throw new Error(redactSecrets(`${method} ${path} failed: ${message}`, secrets));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw new Error(redactSecrets(`Request to ${method} ${path} exhausted retries`, []));
  }

  /**
   * Builds the request path and dispatches it. Path and query validation run
   * inside this async function, so hostile input always surfaces as a
   * rejection instead of a synchronous throw.
   */
  private async send(
    method: string,
    template: string,
    params: Record<string, string>,
    body?: RequestBody,
    query: QueryParams = {},
    options?: RequestOptions
  ): Promise<string> {
    const path = appendQuery(fillPath(template, params), query);
    return this.request(method, path, body, options);
  }

  /** Creates a new origin access identity. */
  createCloudFrontOriginAccessIdentity(body: RequestBody, options?: RequestOptions): Promise<string> {
    return this.send("POST", "/2018-06-18/origin-access-identity/cloudfront", {}, body, {}, options);
  }

  /** Lists origin access identities. */
  listCloudFrontOriginAccessIdentities(query: PageQuery = {}, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2018-06-18/origin-access-identity/cloudfront", {}, undefined, query, options);
  }

  /** Creates a new web distribution. */
  createDistribution(body: RequestBody, options?: RequestOptions): Promise<string> {
    return this.send("POST", "/2018-06-18/distribution", {}, body, {}, options);
  }

  /** Lists web distributions. */
  listDistributions(query: PageQuery = {}, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2018-06-18/distribution", {}, undefined, query, options);
  }

  /** Creates a new web distribution with tags. */
  createDistributionWithTags(body: RequestBody, options?: RequestOptions): Promise<string> {
    return this.send("POST", "/2018-06-18/distribution#WithTags", {}, body, { WithTags: true }, options);
  }

  /** Creates a new field-level encryption configuration. */
  createFieldLevelEncryptionConfig(body: RequestBody, options?: RequestOptions): Promise<string> {
    return this.send("POST", "/2018-06-18/field-level-encryption", {}, body, {}, options);
  }

  /** Lists field-level encryption configurations. */
  listFieldLevelEncryptionConfigs(query: PageQuery = {}, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2018-06-18/field-level-encryption", {}, undefined, query, options);
  }

  /** Creates a field-level encryption profile. */
  createFieldLevelEncryptionProfile(body: RequestBody, options?: RequestOptions): Promise<string> {
    return this.send("POST", "/2018-06-18/field-level-encryption-profile", {}, body, {}, options);
  }

  /** Lists field-level encryption profiles. */
  listFieldLevelEncryptionProfiles(query: PageQuery = {}, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2018-06-18/field-level-encryption-profile", {}, undefined, query, options);
  }

  /** Creates a new invalidation batch for a distribution. */
  createInvalidation(
    distributionId: string,
    body: RequestBody,
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "POST",
      "/2018-06-18/distribution/{DistributionId}/invalidation",
      { DistributionId: distributionId },
      body,
      {},
      options
    );
  }

  /** Lists invalidation batches of a distribution. */
  listInvalidations(
    distributionId: string,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "GET",
      "/2018-06-18/distribution/{DistributionId}/invalidation",
      { DistributionId: distributionId },
      undefined,
      query,
      options
    );
  }

  /** Adds a public key used for field-level encryption. */
  createPublicKey(body: RequestBody, options?: RequestOptions): Promise<string> {
    return this.send("POST", "/2018-06-18/public-key", {}, body, {}, options);
  }

  /** Lists public keys. */
  listPublicKeys(query: PageQuery = {}, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2018-06-18/public-key", {}, undefined, query, options);
  }

  /** Creates a new RTMP streaming distribution. */
  createStreamingDistribution(body: RequestBody, options?: RequestOptions): Promise<string> {
    return this.send("POST", "/2018-06-18/streaming-distribution", {}, body, {}, options);
  }

  /** Lists streaming distributions. */
  listStreamingDistributions(query: PageQuery = {}, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2018-06-18/streaming-distribution", {}, undefined, query, options);
  }

  /** Creates a new streaming distribution with tags. */
  createStreamingDistributionWithTags(body: RequestBody, options?: RequestOptions): Promise<string> {
    return this.send(
      "POST",
      "/2018-06-18/streaming-distribution#WithTags",
      {},
      body,
      { WithTags: true },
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
      "/2018-06-18/origin-access-identity/cloudfront/{Id}",
      { Id: id },
      undefined,
      {},
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets information about an origin access identity. */
  getCloudFrontOriginAccessIdentity(id: string, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2018-06-18/origin-access-identity/cloudfront/{Id}", { Id: id }, undefined, {}, options);
  }

  /** Deletes a web distribution. */
  deleteDistribution(id: string, ifMatch?: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "DELETE",
      "/2018-06-18/distribution/{Id}",
      { Id: id },
      undefined,
      {},
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets information about a distribution. */
  getDistribution(id: string, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2018-06-18/distribution/{Id}", { Id: id }, undefined, {}, options);
  }

  /** Removes a field-level encryption configuration. */
  deleteFieldLevelEncryptionConfig(
    id: string,
    ifMatch?: string,
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "DELETE",
      "/2018-06-18/field-level-encryption/{Id}",
      { Id: id },
      undefined,
      {},
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets a field-level encryption configuration. */
  getFieldLevelEncryption(id: string, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2018-06-18/field-level-encryption/{Id}", { Id: id }, undefined, {}, options);
  }

  /** Removes a field-level encryption profile. */
  deleteFieldLevelEncryptionProfile(
    id: string,
    ifMatch?: string,
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "DELETE",
      "/2018-06-18/field-level-encryption-profile/{Id}",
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
      "/2018-06-18/field-level-encryption-profile/{Id}",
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
      "/2018-06-18/public-key/{Id}",
      { Id: id },
      undefined,
      {},
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets a public key. */
  getPublicKey(id: string, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2018-06-18/public-key/{Id}", { Id: id }, undefined, {}, options);
  }

  /** Deletes a streaming distribution. */
  deleteStreamingDistribution(id: string, ifMatch?: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "DELETE",
      "/2018-06-18/streaming-distribution/{Id}",
      { Id: id },
      undefined,
      {},
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets information about a streaming distribution. */
  getStreamingDistribution(id: string, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2018-06-18/streaming-distribution/{Id}", { Id: id }, undefined, {}, options);
  }

  /** Gets the configuration of an origin access identity. */
  getCloudFrontOriginAccessIdentityConfig(id: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "GET",
      "/2018-06-18/origin-access-identity/cloudfront/{Id}/config",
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
      "/2018-06-18/origin-access-identity/cloudfront/{Id}/config",
      { Id: id },
      body,
      {},
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets the configuration of a distribution. */
  getDistributionConfig(id: string, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2018-06-18/distribution/{Id}/config", { Id: id }, undefined, {}, options);
  }

  /** Updates the configuration of a web distribution. */
  updateDistribution(
    id: string,
    body: RequestBody,
    ifMatch?: string,
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "PUT",
      "/2018-06-18/distribution/{Id}/config",
      { Id: id },
      body,
      {},
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets a field-level encryption configuration document. */
  getFieldLevelEncryptionConfig(id: string, options?: RequestOptions): Promise<string> {
    return this.send(
      "GET",
      "/2018-06-18/field-level-encryption/{Id}/config",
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
      "/2018-06-18/field-level-encryption/{Id}/config",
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
      "/2018-06-18/field-level-encryption-profile/{Id}/config",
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
      "/2018-06-18/field-level-encryption-profile/{Id}/config",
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
      "/2018-06-18/distribution/{DistributionId}/invalidation/{Id}",
      { DistributionId: distributionId, Id: id },
      undefined,
      {},
      options
    );
  }

  /** Gets the configuration of a public key. */
  getPublicKeyConfig(id: string, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2018-06-18/public-key/{Id}/config", { Id: id }, undefined, {}, options);
  }

  /** Updates public key information (only the comment can change). */
  updatePublicKey(
    id: string,
    body: RequestBody,
    ifMatch?: string,
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "PUT",
      "/2018-06-18/public-key/{Id}/config",
      { Id: id },
      body,
      {},
      withIfMatch(ifMatch, options)
    );
  }

  /** Gets the configuration of a streaming distribution. */
  getStreamingDistributionConfig(id: string, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2018-06-18/streaming-distribution/{Id}/config", { Id: id }, undefined, {}, options);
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
      "/2018-06-18/streaming-distribution/{Id}/config",
      { Id: id },
      body,
      {},
      withIfMatch(ifMatch, options)
    );
  }

  /** Lists the distributions associated with a WAF web ACL. */
  listDistributionsByWebACLId(
    webACLId: string,
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<string> {
    return this.send(
      "GET",
      "/2018-06-18/distributionsByWebACLId/{WebACLId}",
      { WebACLId: webACLId },
      undefined,
      query,
      options
    );
  }

  /** Lists the tags of a CloudFront resource. */
  listTagsForResource(resource: string, options?: RequestOptions): Promise<string> {
    return this.send("GET", "/2018-06-18/tagging#Resource", {}, undefined, { Resource: resource }, options);
  }

  /** Adds tags to a CloudFront resource. */
  tagResource(resource: string, body: RequestBody, options?: RequestOptions): Promise<string> {
    return this.send(
      "POST",
      "/2018-06-18/tagging#Operation=Tag&Resource",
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
      "/2018-06-18/tagging#Operation=Untag&Resource",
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
