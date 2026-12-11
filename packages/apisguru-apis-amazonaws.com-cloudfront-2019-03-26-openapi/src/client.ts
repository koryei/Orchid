/**
 * Zero-dependency TypeScript SDK for the Amazon CloudFront API (2019-03-26).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is addressed by its REST path, with path
 * parameters substituted and optional query parameters appended.
 *
 * Hardening: paths are pinned to the configured origin, path parameters are
 * traversal-checked, headers are CRLF-checked, JSON payloads are scanned for
 * prototype-pollution keys and unbounded nesting, response bodies are size
 * capped, and error messages are redacted. Concurrent token refreshes are
 * single-flighted so a burst of requests never races on the refresh endpoint.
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

/** Supplies and refreshes the bearer token used for authorization. */
export interface TokenProvider {
  /** Returns the currently cached token, or undefined when none is cached. */
  getToken(): string | undefined;
  /** Fetches a fresh token. Never called concurrently by one client. */
  refresh(): Promise<string>;
}

/** Configuration for {@link CloudFrontClient}. */
export interface CloudFrontClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  maxBodyBytes?: number;
  tokenProvider?: TokenProvider;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class CloudFrontApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly operationId: string;

  constructor(message: string, status: number, body: unknown, operationId = "") {
    super(redactSecrets(message));
    this.name = "CloudFrontApiError";
    this.status = status;
    this.body = body;
    this.operationId = operationId;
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

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const FORBIDDEN_HEADERS = new Set([
  "connection",
  "content-length",
  "host",
  "keep-alive",
  "proxy-authorization",
  "proxy-connection",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);
const HEADER_NAME_PATTERN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const HEADER_VALUE_UNSAFE = /[\u0000-\u0008\u000a-\u001f\u007f]/;
const QUERY_KEY_PATTERN = /^[A-Za-z0-9_.-]+$/;
const MAX_JSON_DEPTH = 12;
const MAX_JSON_NODES = 50_000;
const MAX_JSON_STRING = 4 * 1024 * 1024;
const MAX_JSON_KEY = 256;

const SECRET_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/(bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]"],
  [/(signature=)[A-Fa-f0-9]+/gi, "$1[REDACTED]"],
  [/(AWS4-HMAC-SHA256[^,\n]*?)Credential=[^,\s]+/g, "$1Credential=[REDACTED]"],
  [
    /("?(?:authorization|x-amz-security-token|access_token|refresh_token|id_token|sessiontoken|password|secret|secret_access_key)"?\s*[:=]\s*"?)[^"\s,&}]+/gi,
    "$1[REDACTED]",
  ],
];

/** Masks credentials that could otherwise leak into logs or error messages. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/** Validates one header name/value pair against CRLF and host-override abuse. */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error(`invalid header name: ${JSON.stringify(name.slice(0, 64))}`);
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`header "${name}" may not be overridden`);
  }
  if (HEADER_VALUE_UNSAFE.test(value)) {
    throw new Error(`header "${name}" contains control characters`);
  }
}

/** Returns a problem description when a JSON-like value is unsafe, else null. */
export function checkSafeJson(value: unknown): string | null {
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 0 }];
  const seen = new Set<object>();
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) break;
    nodes += 1;
    if (nodes > MAX_JSON_NODES) return "payload exceeds the maximum node count";
    if (entry.depth > MAX_JSON_DEPTH) return "payload exceeds the maximum nesting depth";
    const node = entry.node;
    if (typeof node === "string") {
      if (node.length > MAX_JSON_STRING) return "payload contains an oversized string";
      continue;
    }
    if (node === null || typeof node !== "object") continue;
    if (seen.has(node)) return "payload contains a repeated or cyclic reference";
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) stack.push({ node: item, depth: entry.depth + 1 });
      continue;
    }
    for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) return `payload contains a forbidden key: ${key}`;
      if (key.length > MAX_JSON_KEY) return "payload contains an oversized key";
      stack.push({ node: child, depth: entry.depth + 1 });
    }
  }
  return null;
}

/** Throws when a JSON-like value carries prototype-pollution or DoS shapes. */
export function assertSafeJson(value: unknown, label = "payload"): void {
  const problem = checkSafeJson(value);
  if (problem !== null) throw new Error(`${label} rejected: ${problem}`);
}

/** Rejects path parameter values that could escape their path segment. */
export function assertSafePathValue(name: string, value: string): void {
  let decoded = value;
  for (let round = 0; round < 4; round += 1) {
    if (/[/\\]/.test(decoded) || /[\u0000-\u001f\u007f]/.test(decoded)) {
      throw new Error(`unsafe path parameter: ${name}`);
    }
    if (decoded === "." || decoded === "..") {
      throw new Error(`unsafe path parameter: ${name}`);
    }
    let next = decoded;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      next = decoded;
    }
    if (next === decoded) break;
    decoded = next;
  }
  if (/[/\\]/.test(decoded) || decoded === "." || decoded === "..") {
    throw new Error(`unsafe path parameter: ${name}`);
  }
}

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
    if (!QUERY_KEY_PATTERN.test(key) || FORBIDDEN_KEYS.has(key)) {
      throw new Error(`invalid query parameter name: ${key}`);
    }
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
    assertSafePathValue(name, value);
    return encodeURIComponent(value);
  });
}

/** Resolves a relative path against the base URL without escaping its origin. */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  if (/[\u0000-\u001f\u007f]/.test(path)) {
    throw new Error("refusing to resolve a path containing control characters");
  }
  const base = new URL(baseUrl);
  const normalized = path.replace(/\\/g, "/");
  if (normalized.startsWith("//") || normalized.startsWith("/\\")) {
    throw new Error(`refusing to resolve a foreign origin path: ${path}`);
  }
  const resolved = new URL(normalized, base);
  if (resolved.origin !== base.origin) {
    throw new Error(`refusing to resolve a foreign origin path: ${path}`);
  }
  if (resolved.protocol !== base.protocol) {
    throw new Error(`refusing to resolve a foreign protocol path: ${path}`);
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
  private readonly maxBodyBytes: number;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly signal: AbortSignal | undefined;
  private tokenRequest: Promise<string> | null = null;

  constructor(config: CloudFrontClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    for (const [name, value] of Object.entries(this.defaultHeaders)) {
      assertSafeHeader(name, value);
    }
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.maxBodyBytes = config.maxBodyBytes ?? 8 * 1024 * 1024;
    this.tokenProvider = config.tokenProvider;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /**
   * Single-flight bearer token acquisition.
   *
   * Concurrent callers share one refresh promise, so a burst of requests can
   * never race the refresh endpoint or double-spend a rotating token.
   */
  private async authHeader(): Promise<string | undefined> {
    const provider = this.tokenProvider;
    if (provider === undefined) return undefined;
    const cached = provider.getToken();
    if (cached !== undefined && cached.length > 0) return `Bearer ${cached}`;
    if (this.tokenRequest === null) {
      const pending = provider.refresh();
      this.tokenRequest = pending;
      try {
        await pending;
      } finally {
        this.tokenRequest = null;
      }
    }
    const shared = this.tokenRequest;
    const token = shared === null ? provider.getToken() : await shared;
    if (token === undefined || token.length === 0) {
      throw new Error("token refresh returned an empty token");
    }
    return `Bearer ${token}`;
  }

  private async readBody(response: Response): Promise<string> {
    const declared = response.headers.get("content-length");
    if (declared !== null && Number(declared) > this.maxBodyBytes) {
      throw new Error(`response body exceeds ${this.maxBodyBytes} bytes`);
    }
    const text = await response.text();
    if (text.length > this.maxBodyBytes) {
      throw new Error(`response body exceeds ${this.maxBodyBytes} bytes`);
    }
    return text;
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    options: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path);
    const external = options.signal ?? this.signal;
    if (options.body !== undefined && typeof options.body !== "string") {
      assertSafeJson(options.body, "request body");
    }
    const payload =
      options.body === undefined
        ? undefined
        : typeof options.body === "string"
          ? options.body
          : JSON.stringify(options.body);
    const extraHeaders = options.headers ?? {};
    for (const [name, value] of Object.entries(extraHeaders)) {
      assertSafeHeader(name, value);
    }
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        const authorization = await this.authHeader();
        if (authorization !== undefined) headers.set("Authorization", authorization);
        if (payload !== undefined) headers.set("Content-Type", "application/json");
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await this.readBody(response);
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new CloudFrontApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          operationId
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CloudFrontApiError) throw error;
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        const detail = error instanceof Error ? error.message : String(error);
        throw new Error(redactSecrets(`request ${operationId} failed: ${detail}`));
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
  if (etag === undefined) return {};
  assertSafeHeader("If-Match", etag);
  return { "If-Match": etag };
}

/** Creates a client with the given configuration. */
export function createClient(config: CloudFrontClientConfig = {}): CloudFrontClient {
  return new CloudFrontClient(config);
}
