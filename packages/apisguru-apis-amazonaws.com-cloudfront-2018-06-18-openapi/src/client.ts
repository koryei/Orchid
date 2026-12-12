/**
 * Zero-dependency TypeScript SDK for the Amazon CloudFront API (2018-06-18).
 *
 * Every operation lives in one compact table (`TABLE`); `SDK_ENDPOINTS`, the
 * client methods and the MCP tools are all derived from it, so the SDK, the
 * MCP server and the OpenAPI document can never drift apart. Only web
 * standards are used: fetch, URL, URLSearchParams, Headers, AbortController.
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

const V = "/2018-06-18/";
const S = "2018_06_18";

/**
 * One line per operation: `METHOD path-suffix methodName argumentTokens`.
 *
 * The version prefix, the operation id suffix and the client method name are
 * all derived from these columns. Argument tokens, in call order: `b` request
 * body, `q` page query, `m` If-Match header, `o` request options, `I`/`D`/`W`
 * the Id, DistributionId and WebACLId path parameters, `R` the tagging
 * resource, `T`/`U` the Tag/Untag operation and `t` the `WithTags` flag (the
 * last three take no argument).
 */
const TABLE = `POST origin-access-identity/cloudfront createCloudFrontOriginAccessIdentity bo
GET origin-access-identity/cloudfront listCloudFrontOriginAccessIdentities qo
POST distribution createDistribution bo
GET distribution listDistributions qo
POST distribution#WithTags createDistributionWithTags tbo
POST field-level-encryption createFieldLevelEncryptionConfig bo
GET field-level-encryption listFieldLevelEncryptionConfigs qo
POST field-level-encryption-profile createFieldLevelEncryptionProfile bo
GET field-level-encryption-profile listFieldLevelEncryptionProfiles qo
POST distribution/{DistributionId}/invalidation createInvalidation Dbo
GET distribution/{DistributionId}/invalidation listInvalidations Dqo
POST public-key createPublicKey bo
GET public-key listPublicKeys qo
POST streaming-distribution createStreamingDistribution bo
GET streaming-distribution listStreamingDistributions qo
POST streaming-distribution#WithTags createStreamingDistributionWithTags tbo
DELETE origin-access-identity/cloudfront/{Id} deleteCloudFrontOriginAccessIdentity Imo
GET origin-access-identity/cloudfront/{Id} getCloudFrontOriginAccessIdentity Io
DELETE distribution/{Id} deleteDistribution Imo
GET distribution/{Id} getDistribution Io
DELETE field-level-encryption/{Id} deleteFieldLevelEncryptionConfig Imo
GET field-level-encryption/{Id} getFieldLevelEncryption Io
DELETE field-level-encryption-profile/{Id} deleteFieldLevelEncryptionProfile Imo
GET field-level-encryption-profile/{Id} getFieldLevelEncryptionProfile Io
DELETE public-key/{Id} deletePublicKey Imo
GET public-key/{Id} getPublicKey Io
DELETE streaming-distribution/{Id} deleteStreamingDistribution Imo
GET streaming-distribution/{Id} getStreamingDistribution Io
GET origin-access-identity/cloudfront/{Id}/config getCloudFrontOriginAccessIdentityConfig Io
PUT origin-access-identity/cloudfront/{Id}/config updateCloudFrontOriginAccessIdentity Ibmo
GET distribution/{Id}/config getDistributionConfig Io
PUT distribution/{Id}/config updateDistribution Ibmo
GET field-level-encryption/{Id}/config getFieldLevelEncryptionConfig Io
PUT field-level-encryption/{Id}/config updateFieldLevelEncryptionConfig Ibmo
GET field-level-encryption-profile/{Id}/config getFieldLevelEncryptionProfileConfig Io
PUT field-level-encryption-profile/{Id}/config updateFieldLevelEncryptionProfile Ibmo
GET distribution/{DistributionId}/invalidation/{Id} getInvalidation DIo
GET public-key/{Id}/config getPublicKeyConfig Io
PUT public-key/{Id}/config updatePublicKey Ibmo
GET streaming-distribution/{Id}/config getStreamingDistributionConfig Io
PUT streaming-distribution/{Id}/config updateStreamingDistribution Ibmo
GET distributionsByWebACLId/{WebACLId} listDistributionsByWebACLId Wqo
GET tagging#Resource listTagsForResource Ro
POST tagging#Operation=Tag&Resource tagResource RbTo
POST tagging#Operation=Untag&Resource untagResource RbUo`.split("\n");

/** The table split into columns: method, path suffix, method name, tokens. */
const ROWS = TABLE.map((row) => row.split(" "));

const operationId = (name: string): string => name[0]!.toUpperCase() + name.slice(1) + S;

/** Every (method, path) pair defined by the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map((row) => ({
  method: row[0]!,
  path: V + row[1]!,
  operationId: operationId(row[2]!),
}));

/** One entry of {@link SDK_ENDPOINTS}. */
export type SdkEndpoint = EndpointSpec;

const TEMPLATE_PARAM = /\{([A-Za-z0-9_]+)\}/g;

/**
 * Substitutes `{name}` placeholders in a path template with URL-encoded values.
 *
 * @throws Error when a placeholder has no matching value or the value is hostile.
 */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(TEMPLATE_PARAM, (_m, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return assertSafePathValue(key, value);
  });
}

/**
 * Appends query parameters before the `#fragment` of `path`. `undefined` and
 * empty values are dropped, arrays are repeated, booleans are stringified.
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
  return `${head}${head.includes("?") ? "&" : "?"}${qs}${tail}`;
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * userinfo or backslash-smuggled paths that would escape the base origin.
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

const RETRYABLE = new Set([429, 500, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoff(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

function withIfMatch(ifMatch: string | undefined, options?: RequestOptions): RequestOptions | undefined {
  if (ifMatch === undefined) {
    return options;
  }
  assertSafeHeader("If-Match", ifMatch);
  return { ...options, headers: { ...options?.headers, "If-Match": ifMatch } };
}

/** Public surface of {@link CloudFrontClient}: one method per operation. */
export interface CloudFrontClient {
  createCloudFrontOriginAccessIdentity(body: RequestBody, o?: RequestOptions): Promise<string>;
  listCloudFrontOriginAccessIdentities(q?: PageQuery, o?: RequestOptions): Promise<string>;
  createDistribution(body: RequestBody, o?: RequestOptions): Promise<string>;
  listDistributions(q?: PageQuery, o?: RequestOptions): Promise<string>;
  createDistributionWithTags(body: RequestBody, o?: RequestOptions): Promise<string>;
  createFieldLevelEncryptionConfig(body: RequestBody, o?: RequestOptions): Promise<string>;
  listFieldLevelEncryptionConfigs(q?: PageQuery, o?: RequestOptions): Promise<string>;
  createFieldLevelEncryptionProfile(body: RequestBody, o?: RequestOptions): Promise<string>;
  listFieldLevelEncryptionProfiles(q?: PageQuery, o?: RequestOptions): Promise<string>;
  createInvalidation(distributionId: string, body: RequestBody, o?: RequestOptions): Promise<string>;
  listInvalidations(distributionId: string, q?: PageQuery, o?: RequestOptions): Promise<string>;
  createPublicKey(body: RequestBody, o?: RequestOptions): Promise<string>;
  listPublicKeys(q?: PageQuery, o?: RequestOptions): Promise<string>;
  createStreamingDistribution(body: RequestBody, o?: RequestOptions): Promise<string>;
  listStreamingDistributions(q?: PageQuery, o?: RequestOptions): Promise<string>;
  createStreamingDistributionWithTags(body: RequestBody, o?: RequestOptions): Promise<string>;
  deleteCloudFrontOriginAccessIdentity(id: string, ifMatch?: string, o?: RequestOptions): Promise<string>;
  getCloudFrontOriginAccessIdentity(id: string, o?: RequestOptions): Promise<string>;
  deleteDistribution(id: string, ifMatch?: string, o?: RequestOptions): Promise<string>;
  getDistribution(id: string, o?: RequestOptions): Promise<string>;
  deleteFieldLevelEncryptionConfig(id: string, ifMatch?: string, o?: RequestOptions): Promise<string>;
  getFieldLevelEncryption(id: string, o?: RequestOptions): Promise<string>;
  deleteFieldLevelEncryptionProfile(id: string, ifMatch?: string, o?: RequestOptions): Promise<string>;
  getFieldLevelEncryptionProfile(id: string, o?: RequestOptions): Promise<string>;
  deletePublicKey(id: string, ifMatch?: string, o?: RequestOptions): Promise<string>;
  getPublicKey(id: string, o?: RequestOptions): Promise<string>;
  deleteStreamingDistribution(id: string, ifMatch?: string, o?: RequestOptions): Promise<string>;
  getStreamingDistribution(id: string, o?: RequestOptions): Promise<string>;
  getCloudFrontOriginAccessIdentityConfig(id: string, o?: RequestOptions): Promise<string>;
  updateCloudFrontOriginAccessIdentity(id: string, body: RequestBody, ifMatch?: string, o?: RequestOptions): Promise<string>;
  getDistributionConfig(id: string, o?: RequestOptions): Promise<string>;
  updateDistribution(id: string, body: RequestBody, ifMatch?: string, o?: RequestOptions): Promise<string>;
  getFieldLevelEncryptionConfig(id: string, o?: RequestOptions): Promise<string>;
  updateFieldLevelEncryptionConfig(id: string, body: RequestBody, ifMatch?: string, o?: RequestOptions): Promise<string>;
  getFieldLevelEncryptionProfileConfig(id: string, o?: RequestOptions): Promise<string>;
  updateFieldLevelEncryptionProfile(id: string, body: RequestBody, ifMatch?: string, o?: RequestOptions): Promise<string>;
  getInvalidation(distributionId: string, id: string, o?: RequestOptions): Promise<string>;
  getPublicKeyConfig(id: string, o?: RequestOptions): Promise<string>;
  updatePublicKey(id: string, body: RequestBody, ifMatch?: string, o?: RequestOptions): Promise<string>;
  getStreamingDistributionConfig(id: string, o?: RequestOptions): Promise<string>;
  updateStreamingDistribution(id: string, body: RequestBody, ifMatch?: string, o?: RequestOptions): Promise<string>;
  listDistributionsByWebACLId(webACLId: string, q?: PageQuery, o?: RequestOptions): Promise<string>;
  listTagsForResource(resource: string, o?: RequestOptions): Promise<string>;
  tagResource(resource: string, body: RequestBody, o?: RequestOptions): Promise<string>;
  untagResource(resource: string, body: RequestBody, o?: RequestOptions): Promise<string>;
}

/**
 * Client for the Amazon CloudFront API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff, credential
 * refresh and redaction) live in one place; the per-operation methods are
 * generated from {@link TABLE} and stay thin wrappers around {@link send}.
 */
export class CloudFrontClient {
  private readonly base: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly tokenProvider: (() => Promise<string> | string) | undefined;
  private readonly flight = new SingleFlight();

  static {
    const proto = CloudFrontClient.prototype as unknown as Record<
      string,
      (...args: unknown[]) => Promise<string>
    >;
    ROWS.forEach((row, index) => {
      const tokens = row[3] ?? "";
      proto[row[2]!] = function (this: CloudFrontClient, ...args: unknown[]): Promise<string> {
        const params: Record<string, string> = {};
        let body: RequestBody | undefined;
        let query: QueryParams | undefined;
        let options: RequestOptions | undefined;
        let ifMatch: string | undefined;
        let arg = 0;
        for (const token of tokens) {
          if (token === "t") {
            query = { WithTags: true };
            continue;
          }
          if (token === "T" || token === "U") {
            (query ??= {}).Operation = token === "T" ? "Tag" : "Untag";
            continue;
          }
          const value = args[arg++];
          if (token === "b") body = value as RequestBody;
          else if (token === "q") query = value as QueryParams;
          else if (token === "m") ifMatch = value as string;
          else if (token === "o") options = value as RequestOptions;
          else if (token === "I") params.Id = value as string;
          else if (token === "D") params.DistributionId = value as string;
          else if (token === "W") params.WebACLId = value as string;
          else if (token === "R") (query ??= {}).Resource = value as string;
        }
        return this.send(index, params, body, query, withIfMatch(ifMatch, options));
      };
    });
  }

  constructor(config: CloudFrontClientConfig = {}) {
    this.base = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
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
    return resolveSameOrigin(this.base, path);
  }

  private async authHeader(): Promise<Record<string, string>> {
    const provider = this.tokenProvider;
    if (provider === undefined) {
      return {};
    }
    const token = await this.flight.run(async () => String(await provider()));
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
    let contentType = "application/json";
    if (body !== undefined) {
      if (typeof body === "string") {
        assertSafePayload(body);
        payload = body;
        contentType = "text/xml";
      } else {
        assertSafeJson(body);
        payload = JSON.stringify(body);
        assertSafePayload(payload);
      }
    }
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
        for (const [key, value] of Object.entries({ ...auth, ...options?.headers })) {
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
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoff(attempt, response.headers.get("Retry-After")));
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
          await sleep(backoff(attempt, null));
          continue;
        }
        const message = error instanceof Error ? error.message : "request failed";
        throw new Error(redactSecrets(`${method} ${path} failed: ${message}`, secrets));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw new Error(`Request to ${method} ${path} exhausted retries`);
  }

  /**
   * Fills the path template of operation `i`, appends the query and sends it.
   * Validation runs inside this async function, so hostile input always
   * surfaces as a rejection instead of a synchronous throw.
   */
  async send(
    i: number,
    params: Record<string, string> = {},
    body?: RequestBody,
    query?: QueryParams,
    options?: RequestOptions
  ): Promise<string> {
    const endpoint = SDK_ENDPOINTS[i]!;
    return this.request(
      endpoint.method,
      appendQuery(fillPath(endpoint.path, params), query ?? {}),
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CloudFrontClientConfig = {}): CloudFrontClient {
  return new CloudFrontClient(config);
}
