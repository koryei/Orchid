/**
 * Zero-dependency TypeScript SDK for the Amazon CloudFront API (2018-11-05).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests are signed with AWS Signature V4 by the caller and
 * passed in through the `Authorization` header.
 *
 * Every operation lives in one compact route table (`ROWS`) instead of a
 * hand-written method, which keeps the minified bundle tiny: the typed method
 * surface is a declaration-only interface (erased at compile time) and the
 * runtime methods are generated from the table by `invoke`.
 */
import {
  assertBoundedJson,
  assertSafeHeaders,
  assertSafePath,
  assertSafeXmlKey,
  encodePathParam,
  isForbiddenKey,
  redactSecrets,
  stripInvalidXmlChars,
} from "./security";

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

/** Prefix shared by every REST path of this API version. */
const P = "/2018-11-05/";

/** Suffix shared by every operation id of this API version. */
const S = "2018_11_05";

/** One declared endpoint. */
export type SdkEndpoint = EndpointSpec;

/**
 * One row of the route table: HTTP method, path below the version prefix,
 * operation id without the version suffix, and the positional argument shape
 * of the generated method, in call order.
 *
 * Shape letters: `p` path parameter, `i` If-Match ETag, `b` XML body,
 * `q` query object, `r` resource ARN query, `g` tag body, `k` untag body,
 * `w` WithTags flag.
 */
type Row = readonly [method: string, path: string, operationId: string, shape: string];

const ROWS: readonly Row[] = [
  ["POST", "origin-access-identity/cloudfront", "CreateCloudFrontOriginAccessIdentity", "b"],
  ["GET", "origin-access-identity/cloudfront", "ListCloudFrontOriginAccessIdentities", "q"],
  ["POST", "distribution", "CreateDistribution", "b"],
  ["GET", "distribution", "ListDistributions", "q"],
  ["POST", "distribution#WithTags", "CreateDistributionWithTags", "bw"],
  ["POST", "field-level-encryption", "CreateFieldLevelEncryptionConfig", "b"],
  ["GET", "field-level-encryption", "ListFieldLevelEncryptionConfigs", "q"],
  ["POST", "field-level-encryption-profile", "CreateFieldLevelEncryptionProfile", "b"],
  ["GET", "field-level-encryption-profile", "ListFieldLevelEncryptionProfiles", "q"],
  ["POST", "distribution/{DistributionId}/invalidation", "CreateInvalidation", "pb"],
  ["GET", "distribution/{DistributionId}/invalidation", "ListInvalidations", "pq"],
  ["POST", "public-key", "CreatePublicKey", "b"],
  ["GET", "public-key", "ListPublicKeys", "q"],
  ["POST", "streaming-distribution", "CreateStreamingDistribution", "b"],
  ["GET", "streaming-distribution", "ListStreamingDistributions", "q"],
  ["POST", "streaming-distribution#WithTags", "CreateStreamingDistributionWithTags", "bw"],
  ["DELETE", "origin-access-identity/cloudfront/{Id}", "DeleteCloudFrontOriginAccessIdentity", "pi"],
  ["GET", "origin-access-identity/cloudfront/{Id}", "GetCloudFrontOriginAccessIdentity", "p"],
  ["DELETE", "distribution/{Id}", "DeleteDistribution", "pi"],
  ["GET", "distribution/{Id}", "GetDistribution", "p"],
  ["DELETE", "field-level-encryption/{Id}", "DeleteFieldLevelEncryptionConfig", "pi"],
  ["GET", "field-level-encryption/{Id}", "GetFieldLevelEncryption", "p"],
  ["DELETE", "field-level-encryption-profile/{Id}", "DeleteFieldLevelEncryptionProfile", "pi"],
  ["GET", "field-level-encryption-profile/{Id}", "GetFieldLevelEncryptionProfile", "p"],
  ["DELETE", "public-key/{Id}", "DeletePublicKey", "pi"],
  ["GET", "public-key/{Id}", "GetPublicKey", "p"],
  ["DELETE", "streaming-distribution/{Id}", "DeleteStreamingDistribution", "pi"],
  ["GET", "streaming-distribution/{Id}", "GetStreamingDistribution", "p"],
  ["GET", "origin-access-identity/cloudfront/{Id}/config", "GetCloudFrontOriginAccessIdentityConfig", "p"],
  ["PUT", "origin-access-identity/cloudfront/{Id}/config", "UpdateCloudFrontOriginAccessIdentity", "pbi"],
  ["GET", "distribution/{Id}/config", "GetDistributionConfig", "p"],
  ["PUT", "distribution/{Id}/config", "UpdateDistribution", "pbi"],
  ["GET", "field-level-encryption/{Id}/config", "GetFieldLevelEncryptionConfig", "p"],
  ["PUT", "field-level-encryption/{Id}/config", "UpdateFieldLevelEncryptionConfig", "pbi"],
  ["GET", "field-level-encryption-profile/{Id}/config", "GetFieldLevelEncryptionProfileConfig", "p"],
  ["PUT", "field-level-encryption-profile/{Id}/config", "UpdateFieldLevelEncryptionProfile", "pbi"],
  ["GET", "distribution/{DistributionId}/invalidation/{Id}", "GetInvalidation", "pp"],
  ["GET", "public-key/{Id}/config", "GetPublicKeyConfig", "p"],
  ["PUT", "public-key/{Id}/config", "UpdatePublicKey", "pbi"],
  ["GET", "streaming-distribution/{Id}/config", "GetStreamingDistributionConfig", "p"],
  ["PUT", "streaming-distribution/{Id}/config", "UpdateStreamingDistribution", "pbi"],
  ["GET", "distributionsByWebACLId/{WebACLId}", "ListDistributionsByWebACLId", "pq"],
  ["GET", "tagging#Resource", "ListTagsForResource", "r"],
  ["POST", "tagging#Operation=Tag&Resource", "TagResource", "rg"],
  ["POST", "tagging#Operation=Untag&Resource", "UntagResource", "rk"],
];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map((row) => ({
  method: row[0],
  path: P + row[1],
  operationId: row[2] + S,
}));

/**
 * Typed method surface of {@link CloudFrontClient}.
 *
 * It is a pure declaration: interfaces are erased, so none of these signatures
 * costs a byte at runtime while callers still get full IDE and typecheck
 * support.
 */
export interface CloudFrontClientMethods {
  createCloudFrontOriginAccessIdentity(body: JsonObject, options?: RequestOptions): Promise<string>;
  listCloudFrontOriginAccessIdentities(query?: ListQuery, options?: RequestOptions): Promise<string>;
  createDistribution(body: JsonObject, options?: RequestOptions): Promise<string>;
  listDistributions(query?: ListQuery, options?: RequestOptions): Promise<string>;
  createDistributionWithTags(body: JsonObject, options?: RequestOptions): Promise<string>;
  createFieldLevelEncryptionConfig(body: JsonObject, options?: RequestOptions): Promise<string>;
  listFieldLevelEncryptionConfigs(query?: ListQuery, options?: RequestOptions): Promise<string>;
  createFieldLevelEncryptionProfile(body: JsonObject, options?: RequestOptions): Promise<string>;
  listFieldLevelEncryptionProfiles(query?: ListQuery, options?: RequestOptions): Promise<string>;
  createInvalidation(distributionId: string, body: JsonObject, options?: RequestOptions): Promise<string>;
  listInvalidations(distributionId: string, query?: ListQuery, options?: RequestOptions): Promise<string>;
  createPublicKey(body: JsonObject, options?: RequestOptions): Promise<string>;
  listPublicKeys(query?: ListQuery, options?: RequestOptions): Promise<string>;
  createStreamingDistribution(body: JsonObject, options?: RequestOptions): Promise<string>;
  listStreamingDistributions(query?: ListQuery, options?: RequestOptions): Promise<string>;
  createStreamingDistributionWithTags(body: JsonObject, options?: RequestOptions): Promise<string>;
  deleteCloudFrontOriginAccessIdentity(id: string, ifMatch?: string, options?: RequestOptions): Promise<string>;
  getCloudFrontOriginAccessIdentity(id: string, options?: RequestOptions): Promise<string>;
  deleteDistribution(id: string, ifMatch?: string, options?: RequestOptions): Promise<string>;
  getDistribution(id: string, options?: RequestOptions): Promise<string>;
  deleteFieldLevelEncryptionConfig(id: string, ifMatch?: string, options?: RequestOptions): Promise<string>;
  getFieldLevelEncryption(id: string, options?: RequestOptions): Promise<string>;
  deleteFieldLevelEncryptionProfile(id: string, ifMatch?: string, options?: RequestOptions): Promise<string>;
  getFieldLevelEncryptionProfile(id: string, options?: RequestOptions): Promise<string>;
  deletePublicKey(id: string, ifMatch?: string, options?: RequestOptions): Promise<string>;
  getPublicKey(id: string, options?: RequestOptions): Promise<string>;
  deleteStreamingDistribution(id: string, ifMatch?: string, options?: RequestOptions): Promise<string>;
  getStreamingDistribution(id: string, options?: RequestOptions): Promise<string>;
  getCloudFrontOriginAccessIdentityConfig(id: string, options?: RequestOptions): Promise<string>;
  updateCloudFrontOriginAccessIdentity(id: string, body: JsonObject, ifMatch?: string, options?: RequestOptions): Promise<string>;
  getDistributionConfig(id: string, options?: RequestOptions): Promise<string>;
  updateDistribution(id: string, body: JsonObject, ifMatch?: string, options?: RequestOptions): Promise<string>;
  getFieldLevelEncryptionConfig(id: string, options?: RequestOptions): Promise<string>;
  updateFieldLevelEncryptionConfig(id: string, body: JsonObject, ifMatch?: string, options?: RequestOptions): Promise<string>;
  getFieldLevelEncryptionProfileConfig(id: string, options?: RequestOptions): Promise<string>;
  updateFieldLevelEncryptionProfile(id: string, body: JsonObject, ifMatch?: string, options?: RequestOptions): Promise<string>;
  getInvalidation(distributionId: string, id: string, options?: RequestOptions): Promise<string>;
  getPublicKeyConfig(id: string, options?: RequestOptions): Promise<string>;
  updatePublicKey(id: string, body: JsonObject, ifMatch?: string, options?: RequestOptions): Promise<string>;
  getStreamingDistributionConfig(id: string, options?: RequestOptions): Promise<string>;
  updateStreamingDistribution(id: string, body: JsonObject, ifMatch?: string, options?: RequestOptions): Promise<string>;
  listDistributionsByWebACLId(webACLId: string, query?: ListQuery, options?: RequestOptions): Promise<string>;
  listTagsForResource(resource: string, options?: RequestOptions): Promise<string>;
  tagResource(resource: string, tags: JsonObject, options?: RequestOptions): Promise<string>;
  untagResource(resource: string, tagKeys: readonly string[], options?: RequestOptions): Promise<string>;
}

const PLACEHOLDER = /\{([A-Za-z0-9_]+)\}/g;

/** Names of the `{placeholder}`s of a path template, in order. */
function templateNames(template: string): string[] {
  return Array.from(template.matchAll(PLACEHOLDER), (match) => match[1] ?? "");
}

/**
 * Substitutes `{name}` placeholders in a path template with URL-encoded values,
 * refusing values that could rewrite the path (dot segments, encoded slashes,
 * control characters).
 *
 * @throws Error when a placeholder has no matching value or the value is hostile.
 */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(PLACEHOLDER, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathParam(key, value);
  });
}

/**
 * Appends query parameters before the `#fragment` of `path`. `undefined` and
 * empty values are dropped so callers can pass optional fields directly.
 *
 * @throws Error when a parameter name would pollute an object prototype.
 */
export function appendQuery(path: string, params: QueryParams): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (isForbiddenKey(key)) {
      throw new Error(`Refusing unsafe query parameter: ${key}`);
    }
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

const FOREIGN_ORIGIN = "Refusing to send a request to a foreign origin";

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled or dot-segment paths that would escape the base origin
 * (SSRF and path traversal guard).
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//")) {
    throw new Error(FOREIGN_ORIGIN);
  }
  assertSafePath(relative);
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error(FOREIGN_ORIGIN);
  }
  if (!url.pathname.startsWith(base.pathname)) {
    throw new Error(FOREIGN_ORIGIN);
  }
  return url.toString();
}

const XML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "'": "&apos;",
};

function xmlNode(name: string, value: unknown): string {
  assertSafeXmlKey(name);
  if (value === null || value === undefined) {
    return "";
  }
  if (Array.isArray(value)) {
    return value.map((item) => xmlNode(name, item)).join("");
  }
  if (typeof value === "object") {
    const children = Object.entries(value as Record<string, unknown>)
      .map(([key, child]) => xmlNode(key, child))
      .join("");
    return `<${name}>${children}</${name}>`;
  }
  const text = stripInvalidXmlChars(String(value)).replace(
    /[&<>']/g,
    (ch) => XML_ESCAPES[ch] ?? ch
  );
  return `<${name}>${text}</${name}>`;
}

/**
 * Serializes a request payload to XML, which is what the CloudFront REST API
 * expects. A single-key object becomes the document root, e.g.
 * `{ DistributionConfig: { ... } }` yields `<DistributionConfig>...</DistributionConfig>`.
 *
 * @throws Error when the document is oversized, too deep or contains a
 * prototype-polluting key.
 */
export function toXml(value: unknown, root = "Request"): string {
  assertBoundedJson(value);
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

/** Statuses worth retrying: throttling and transient upstream failures. */
function retryable(status: number): boolean {
  return status === 429 || status >= 500;
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

type Args = readonly unknown[];

function str(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function obj(value: unknown): JsonObject | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonObject)
    : undefined;
}

/** One request assembled from the positional arguments of a generated method. */
interface CallParts {
  pathParams: Record<string, string>;
  query: QueryParams;
  body: JsonObject | undefined;
  options: RequestOptions | undefined;
}

/**
 * Turns the positional arguments of a generated method into the parts of one
 * HTTP request, consuming the shape letters of its table row in call order.
 */
function shapeOf(shape: string, names: readonly string[], args: Args): CallParts {
  const pathParams: Record<string, string> = {};
  const tags: QueryParams = {};
  let query: QueryParams = {};
  let body: JsonObject | undefined;
  let ifMatch: string | undefined;
  let index = 0;
  let pathIndex = 0;

  for (const letter of shape) {
    const value = args[index];
    if (letter === "p") {
      pathParams[names[pathIndex] ?? "Id"] = str(value) ?? "";
      pathIndex += 1;
      index += 1;
    } else if (letter === "i") {
      ifMatch = str(value);
      index += 1;
    } else if (letter === "b") {
      body = obj(value);
      index += 1;
    } else if (letter === "q") {
      query = (obj(value) ?? {}) as QueryParams;
      index += 1;
    } else if (letter === "r") {
      tags.Resource = str(value);
      index += 1;
    } else if (letter === "g") {
      tags.Operation = "Tag";
      body = { Tags: value };
      index += 1;
    } else if (letter === "k") {
      tags.Operation = "Untag";
      body = { TagKeys: { Items: value } };
      index += 1;
    } else if (letter === "w") {
      tags.WithTags = true;
    }
  }

  const tail = args[index];
  const options =
    tail !== null && typeof tail === "object" && !Array.isArray(tail)
      ? (tail as RequestOptions)
      : undefined;

  return {
    pathParams,
    query: { ...query, ...tags },
    body,
    options: withIfMatch(ifMatch, options),
  };
}

/**
 * Client for the Amazon CloudFront API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so every endpoint method stays a thin wrapper around {@link dispatch}.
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
    assertSafeHeaders(this.defaultHeaders);
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    const self = this as unknown as Record<string, unknown>;
    for (const row of ROWS) {
      const name = row[2];
      self[name.charAt(0).toLowerCase() + name.slice(1)] = (...args: Args): Promise<string> =>
        this.invoke(row, args);
    }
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
    if (options?.headers !== undefined) {
      assertSafeHeaders(options.headers);
    }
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
        if (retryable(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new CloudFrontApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`),
          response.status,
          redactSecrets(text)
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
        if (error instanceof Error) {
          throw new Error(redactSecrets(error.message));
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /**
   * Fills the path template and appends the query, turning a hostile parameter
   * error into a rejection instead of a synchronous throw.
   */
  dispatch(
    method: string,
    template: string,
    params: Record<string, string>,
    query: QueryParams,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<string> {
    let path: string;
    try {
      path = appendQuery(fillPath(template, params), query);
    } catch (error) {
      return Promise.reject(error);
    }
    return this.request(method, path, body, options);
  }

  /** Runs one table row with the positional arguments of its generated method. */
  private invoke(row: Row, args: Args): Promise<string> {
    const parts = shapeOf(row[3], templateNames(row[1]), args);
    return this.dispatch(
      row[0],
      P + row[1],
      parts.pathParams,
      parts.query,
      parts.body,
      parts.options
    );
  }
}

/** The client exposes the declared typed surface in addition to the table. */
export interface CloudFrontClient extends CloudFrontClientMethods {}

/** Creates a client with the given configuration. */
export function createClient(config: CloudFrontClientConfig = {}): CloudFrontClient {
  return new CloudFrontClient(config);
}
