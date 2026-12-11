/**
 * Zero-dependency TypeScript SDK for Amazon VPC Lattice (2022-11-30).
 *
 * Built purely on Web Standards (`fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`). Every OpenAPI operation is one row of {@link SDK_ENDPOINTS}
 * and is dispatched by {@link VpcLatticeClient.call}; the typed methods are
 * generated lazily from that table on top of the same generic request function.
 */
import {
  assertSafeHeader,
  assertSafePathValue,
  hasControlCharacters,
  isUnsafeObjectKey,
  ownValue,
} from "./security";

/** Loose JSON object shape used for free-form AWS payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** One entry of {@link SDK_ENDPOINTS}. */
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

/** Pagination query parameters shared by the list operations. */
export interface PageQuery {
  maxResults?: number;
  nextToken?: string;
}

/** Map of tag keys to tag values. */
export type TagMap = Record<string, string>;

/** The type of IAM policy attached to a resource. */
export type AuthType = "NONE" | "AWS_IAM";

/** Configuration for {@link VpcLatticeClient}. */
export interface VpcLatticeClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Generic JSON response payload returned by the API. */
export type ApiResult = JsonObject;

/** Name of any operation exposed by this SDK. */
export type OperationId = string;

/** One element of {@link SDK_ENDPOINTS}. */
export type SdkEndpoint = EndpointSpec;

/** Error thrown for every non-2xx response. */
export class VpcLatticeApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "VpcLatticeApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";

/** Base URL used when neither a region nor a base URL is configured. */
export const DEFAULT_BASE_URL = `https://vpc-lattice.${DEFAULT_REGION}.amazonaws.com`;

/**
 * Every operation of the OpenAPI document as one compact `METHOD path opId` row,
 * so the whole surface costs one short string per endpoint.
 */
const ROWS = [
  "PATCH /services/{serviceIdentifier}/listeners/{listenerIdentifier}/rules BatchUpdateRule",
  "POST /services/{serviceIdentifier}/listeners/{listenerIdentifier}/rules CreateRule",
  "GET /services/{serviceIdentifier}/listeners/{listenerIdentifier}/rules ListRules",
  "POST /accesslogsubscriptions CreateAccessLogSubscription",
  "POST /services/{serviceIdentifier}/listeners CreateListener",
  "GET /services/{serviceIdentifier}/listeners ListListeners",
  "POST /services CreateService",
  "GET /services ListServices",
  "POST /servicenetworks CreateServiceNetwork",
  "GET /servicenetworks ListServiceNetworks",
  "POST /servicenetworkserviceassociations CreateServiceNetworkServiceAssociation",
  "GET /servicenetworkserviceassociations ListServiceNetworkServiceAssociations",
  "POST /servicenetworkvpcassociations CreateServiceNetworkVpcAssociation",
  "GET /servicenetworkvpcassociations ListServiceNetworkVpcAssociations",
  "POST /targetgroups CreateTargetGroup",
  "GET /targetgroups ListTargetGroups",
  "DELETE /accesslogsubscriptions/{accessLogSubscriptionIdentifier} DeleteAccessLogSubscription",
  "GET /accesslogsubscriptions/{accessLogSubscriptionIdentifier} GetAccessLogSubscription",
  "PATCH /accesslogsubscriptions/{accessLogSubscriptionIdentifier} UpdateAccessLogSubscription",
  "DELETE /authpolicy/{resourceIdentifier} DeleteAuthPolicy",
  "GET /authpolicy/{resourceIdentifier} GetAuthPolicy",
  "PUT /authpolicy/{resourceIdentifier} PutAuthPolicy",
  "DELETE /services/{serviceIdentifier}/listeners/{listenerIdentifier} DeleteListener",
  "GET /services/{serviceIdentifier}/listeners/{listenerIdentifier} GetListener",
  "PATCH /services/{serviceIdentifier}/listeners/{listenerIdentifier} UpdateListener",
  "DELETE /resourcepolicy/{resourceArn} DeleteResourcePolicy",
  "GET /resourcepolicy/{resourceArn} GetResourcePolicy",
  "PUT /resourcepolicy/{resourceArn} PutResourcePolicy",
  "DELETE /services/{serviceIdentifier}/listeners/{listenerIdentifier}/rules/{ruleIdentifier} DeleteRule",
  "GET /services/{serviceIdentifier}/listeners/{listenerIdentifier}/rules/{ruleIdentifier} GetRule",
  "PATCH /services/{serviceIdentifier}/listeners/{listenerIdentifier}/rules/{ruleIdentifier} UpdateRule",
  "DELETE /services/{serviceIdentifier} DeleteService",
  "GET /services/{serviceIdentifier} GetService",
  "PATCH /services/{serviceIdentifier} UpdateService",
  "DELETE /servicenetworks/{serviceNetworkIdentifier} DeleteServiceNetwork",
  "GET /servicenetworks/{serviceNetworkIdentifier} GetServiceNetwork",
  "PATCH /servicenetworks/{serviceNetworkIdentifier} UpdateServiceNetwork",
  "DELETE /servicenetworkserviceassociations/{serviceNetworkServiceAssociationIdentifier} DeleteServiceNetworkServiceAssociation",
  "GET /servicenetworkserviceassociations/{serviceNetworkServiceAssociationIdentifier} GetServiceNetworkServiceAssociation",
  "DELETE /servicenetworkvpcassociations/{serviceNetworkVpcAssociationIdentifier} DeleteServiceNetworkVpcAssociation",
  "GET /servicenetworkvpcassociations/{serviceNetworkVpcAssociationIdentifier} GetServiceNetworkVpcAssociation",
  "PATCH /servicenetworkvpcassociations/{serviceNetworkVpcAssociationIdentifier} UpdateServiceNetworkVpcAssociation",
  "DELETE /targetgroups/{targetGroupIdentifier} DeleteTargetGroup",
  "GET /targetgroups/{targetGroupIdentifier} GetTargetGroup",
  "PATCH /targetgroups/{targetGroupIdentifier} UpdateTargetGroup",
  "POST /targetgroups/{targetGroupIdentifier}/deregistertargets DeregisterTargets",
  "GET /accesslogsubscriptions#resourceIdentifier ListAccessLogSubscriptions",
  "GET /tags/{resourceArn} ListTagsForResource",
  "POST /tags/{resourceArn} TagResource",
  "POST /targetgroups/{targetGroupIdentifier}/listtargets ListTargets",
  "POST /targetgroups/{targetGroupIdentifier}/registertargets RegisterTargets",
  "DELETE /tags/{resourceArn}#tagKeys UntagResource",
] as const;

/** Every (method, path) pair exposed by this SDK, identical to the spec surface. */
export const SDK_ENDPOINTS: EndpointSpec[] = ROWS.map((row) => {
  const [method, path, operationId] = row.split(" ") as [string, string, string];
  return { method, path, operationId };
});

const OPS: Record<string, EndpointSpec> = {};
for (const endpoint of SDK_ENDPOINTS) {
  OPS[endpoint.operationId] = endpoint;
}

const PARAM = /\{([A-Za-z0-9_]+)\}/g;

/**
 * Substitutes `{name}` placeholders of `template` with URL-encoded values.
 * Traversal sequences (including percent-encoded and double-encoded ones),
 * backslashes and control characters are rejected.
 *
 * @throws Error when a placeholder has no value or the value is unsafe.
 */
export function fillPath(template: string, params: Record<string, unknown>): string {
  return template.replace(PARAM, (_match, key: string) => {
    const value = ownValue(params, key);
    if (value === undefined || value === null) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const raw = String(value);
    assertSafePathValue(key, raw);
    return encodeURIComponent(raw);
  });
}

const FOREIGN = "Refusing to send a request to a foreign origin";

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 * A `#fragment` in an OpenAPI path is documentation only and is never sent.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error("Refusing to use a non-HTTP base URL");
  }
  if (base.username !== "" || base.password !== "") {
    throw new Error("Refusing to use a base URL with embedded credentials");
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\") || hasControlCharacters(relative)) {
    throw new Error(FOREIGN);
  }
  const url = new URL(`${base.origin}${relative}`);
  if (
    url.origin !== base.origin ||
    url.protocol !== base.protocol ||
    url.username !== "" ||
    url.password !== ""
  ) {
    throw new Error(FOREIGN);
  }
  url.hash = "";
  return url.toString();
}

/** Parses a response body; a blank body (204, 304) yields `undefined`. */
function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** True when `value` is a plain JSON object, the only shape this API returns. */
function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Reads the abort state without letting TypeScript narrow it across the retry loop. */
function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

const RETRYABLE_STATUS = [429, 500, 502, 503, 504];

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

/**
 * Builds the request path for `endpoint`: `{param}` placeholders are filled
 * from `input`, every other key becomes a query parameter (arrays repeat the
 * key) and `input.body` is the JSON payload. Prototype-polluting keys are
 * ignored and query values with control characters are rejected.
 */
function buildPath(endpoint: EndpointSpec, input: JsonObject): { path: string; body: unknown } {
  const template = endpoint.path.split("#")[0] ?? endpoint.path;
  const pathParamNames = new Set<string>();
  for (const match of template.matchAll(PARAM)) {
    pathParamNames.add(match[1] ?? "");
  }
  const filled = fillPath(template, input);
  const query: Array<[string, string]> = [];
  for (const key of Object.keys(input)) {
    if (isUnsafeObjectKey(key)) {
      continue;
    }
    const value = ownValue(input, key);
    if (key === "body" || pathParamNames.has(key) || value === undefined || value === null) {
      continue;
    }
    for (const item of Array.isArray(value) ? value : [value]) {
      const text = String(item);
      if (hasControlCharacters(text)) {
        throw new Error(`Invalid query parameter: ${key}`);
      }
      query.push([key, text]);
    }
  }
  const body = ownValue(input, "body");
  if (query.length === 0) {
    return { path: filled, body };
  }
  const search = new URLSearchParams(query).toString();
  return { path: `${filled}${filled.includes("?") ? "&" : "?"}${search}`, body };
}

/** Header names whose values are redacted before an error is surfaced. */
const SENSITIVE_HEADERS = [
  "authorization",
  "cookie",
  "x-amz-security-token",
  "proxy-authorization",
];

/**
 * Client for Amazon VPC Lattice.
 *
 * Transport concerns (timeouts, abort signals and retry with exponential
 * backoff) live in {@link VpcLatticeClient.call}; the endpoint methods are thin
 * wrappers around it, installed once from {@link SDK_ENDPOINTS}.
 */
export class VpcLatticeClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: VpcLatticeClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://vpc-lattice.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    resolveSameOrigin(this.baseUrl, "/");
    const headers = { Accept: "application/json", ...config.headers };
    for (const [name, value] of Object.entries(headers)) {
      assertSafeHeader(name, String(value));
    }
    this.defaultHeaders = headers;
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** The origin every request is locked to. */
  get origin(): string {
    return new URL(this.baseUrl).origin;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Headers sent with every request, with secrets redacted (for logging). */
  describeHeaders(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [name, value] of Object.entries(this.defaultHeaders)) {
      out[name] = SENSITIVE_HEADERS.includes(name.toLowerCase()) ? "[redacted]" : value;
    }
    return out;
  }

  /**
   * Invokes one OpenAPI operation by id.
   *
   * Retries 429/5xx responses (honouring `Retry-After`), transport failures and
   * timeouts with backoff, but never retries once the caller's own signal has
   * been aborted, and never dispatches at all for an already-aborted signal.
   *
   * @throws VpcLatticeApiError on a non-2xx response that is not retried, or on
   *   a successful response whose body is not a JSON object.
   */
  async call(
    operationId: OperationId,
    input: JsonObject = {},
    options?: RequestOptions
  ): Promise<ApiResult> {
    const endpoint = OPS[operationId];
    if (endpoint === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    for (const [name, value] of Object.entries(options?.headers ?? {})) {
      assertSafeHeader(name, value);
    }
    const { path, body } = buildPath(endpoint, input);
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    if (isAborted(external)) {
      throw new Error(`The ${endpoint.method} ${endpoint.path} request was aborted by the caller`);
    }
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
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = {
          method: endpoint.method,
          headers,
          signal: controller.signal,
          body: payload,
        };
        const response = await this.fetchImpl(url, init);
        const parsed = parseBody(await response.text());
        if (response.ok) {
          if (parsed === undefined) {
            return {};
          }
          if (!isJsonObject(parsed)) {
            throw new VpcLatticeApiError(
              `Malformed JSON body for ${endpoint.method} ${endpoint.path}`,
              response.status,
              parsed
            );
          }
          return parsed;
        }
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new VpcLatticeApiError(
          `HTTP ${response.status} for ${endpoint.method} ${endpoint.path}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof VpcLatticeApiError) {
          throw error;
        }
        if (isAborted(external)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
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

/**
 * Typed surface of the SDK methods installed from {@link SDK_ENDPOINTS}.
 * Positional arguments fill the path parameters of the operation in order;
 * further arguments are merged into the query string (read operations) or sent
 * as the JSON body (write operations), and a trailing {@link RequestOptions}
 * object configures the call.
 */
export interface VpcLatticeClient {
  batchUpdateRule(input: JsonObject, options?: RequestOptions): Promise<ApiResult>;
  createRule(input: JsonObject, options?: RequestOptions): Promise<ApiResult>;
  listRules(service: string, listener: string, query?: PageQuery, options?: RequestOptions): Promise<ApiResult>;
  createAccessLogSubscription(input: JsonObject, options?: RequestOptions): Promise<ApiResult>;
  createListener(input: JsonObject, options?: RequestOptions): Promise<ApiResult>;
  listListeners(service: string, query?: PageQuery, options?: RequestOptions): Promise<ApiResult>;
  createService(body: JsonObject, options?: RequestOptions): Promise<ApiResult>;
  listServices(query?: PageQuery, options?: RequestOptions): Promise<ApiResult>;
  createServiceNetwork(input: JsonObject, options?: RequestOptions): Promise<ApiResult>;
  listServiceNetworks(query?: PageQuery, options?: RequestOptions): Promise<ApiResult>;
  createServiceNetworkServiceAssociation(input: JsonObject, options?: RequestOptions): Promise<ApiResult>;
  listServiceNetworkServiceAssociations(query?: JsonObject, options?: RequestOptions): Promise<ApiResult>;
  createServiceNetworkVpcAssociation(input: JsonObject, options?: RequestOptions): Promise<ApiResult>;
  listServiceNetworkVpcAssociations(query?: JsonObject, options?: RequestOptions): Promise<ApiResult>;
  createTargetGroup(input: JsonObject, options?: RequestOptions): Promise<ApiResult>;
  listTargetGroups(query?: JsonObject, options?: RequestOptions): Promise<ApiResult>;
  deleteAccessLogSubscription(id: string, options?: RequestOptions): Promise<ApiResult>;
  getAccessLogSubscription(id: string, options?: RequestOptions): Promise<ApiResult>;
  updateAccessLogSubscription(input: JsonObject, options?: RequestOptions): Promise<ApiResult>;
  deleteAuthPolicy(resource: string, options?: RequestOptions): Promise<ApiResult>;
  getAuthPolicy(resource: string, options?: RequestOptions): Promise<ApiResult>;
  putAuthPolicy(resource: string, policy: string, options?: RequestOptions): Promise<ApiResult>;
  deleteListener(service: string, listener: string, options?: RequestOptions): Promise<ApiResult>;
  getListener(service: string, listener: string, options?: RequestOptions): Promise<ApiResult>;
  updateListener(input: JsonObject, options?: RequestOptions): Promise<ApiResult>;
  deleteResourcePolicy(arn: string, options?: RequestOptions): Promise<ApiResult>;
  getResourcePolicy(arn: string, options?: RequestOptions): Promise<ApiResult>;
  putResourcePolicy(arn: string, policy: string, options?: RequestOptions): Promise<ApiResult>;
  deleteRule(service: string, listener: string, rule: string, options?: RequestOptions): Promise<ApiResult>;
  getRule(service: string, listener: string, rule: string, options?: RequestOptions): Promise<ApiResult>;
  updateRule(input: JsonObject, options?: RequestOptions): Promise<ApiResult>;
  deleteService(service: string, options?: RequestOptions): Promise<ApiResult>;
  getService(service: string, options?: RequestOptions): Promise<ApiResult>;
  updateService(input: JsonObject, options?: RequestOptions): Promise<ApiResult>;
  deleteServiceNetwork(network: string, options?: RequestOptions): Promise<ApiResult>;
  getServiceNetwork(network: string, options?: RequestOptions): Promise<ApiResult>;
  updateServiceNetwork(input: JsonObject, options?: RequestOptions): Promise<ApiResult>;
  deleteServiceNetworkServiceAssociation(id: string, options?: RequestOptions): Promise<ApiResult>;
  getServiceNetworkServiceAssociation(id: string, options?: RequestOptions): Promise<ApiResult>;
  deleteServiceNetworkVpcAssociation(id: string, options?: RequestOptions): Promise<ApiResult>;
  getServiceNetworkVpcAssociation(id: string, options?: RequestOptions): Promise<ApiResult>;
  updateServiceNetworkVpcAssociation(input: JsonObject, options?: RequestOptions): Promise<ApiResult>;
  deleteTargetGroup(group: string, options?: RequestOptions): Promise<ApiResult>;
  getTargetGroup(group: string, options?: RequestOptions): Promise<ApiResult>;
  updateTargetGroup(input: JsonObject, options?: RequestOptions): Promise<ApiResult>;
  deregisterTargets(group: string, targets: JsonObject[], options?: RequestOptions): Promise<ApiResult>;
  listAccessLogSubscriptions(resource: string, query?: PageQuery, options?: RequestOptions): Promise<ApiResult>;
  listTagsForResource(arn: string, options?: RequestOptions): Promise<ApiResult>;
  tagResource(arn: string, tags: TagMap, options?: RequestOptions): Promise<ApiResult>;
  listTargets(group: string, query?: PageQuery, targets?: JsonObject[], options?: RequestOptions): Promise<ApiResult>;
  registerTargets(group: string, targets: JsonObject[], options?: RequestOptions): Promise<ApiResult>;
  untagResource(arn: string, tagKeys: string[], options?: RequestOptions): Promise<ApiResult>;
}

/** Body field wrapped around an array or scalar argument of a write operation. */
const BODY_KEY: Record<string, string> = {
  RegisterTargets: "targets",
  DeregisterTargets: "targets",
  ListTargets: "targets",
  TagResource: "tags",
  PutResourcePolicy: "policy",
  PutAuthPolicy: "policy",
};

function isOptions(value: unknown): value is RequestOptions {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const keys = Object.keys(value);
  return keys.length > 0 && keys.every((key) => key === "headers" || key === "signal");
}

/** Maps positional method arguments onto the flat input object of `call`. */
function toInput(endpoint: EndpointSpec, args: unknown[]): { input: JsonObject; options?: RequestOptions } {
  const input: JsonObject = {};
  let index = 0;
  for (const match of endpoint.path.matchAll(PARAM)) {
    input[match[1] ?? ""] = args[index];
    index += 1;
  }
  let options: RequestOptions | undefined;
  const last = args[args.length - 1];
  if (isOptions(last)) {
    options = last;
    args = args.slice(0, -1);
  }
  const fragment = endpoint.path.split("#")[1];
  const bodyKey = BODY_KEY[endpoint.operationId];
  const readOnly = endpoint.method === "GET" || endpoint.method === "DELETE";
  for (; index < args.length; index += 1) {
    const value = args[index];
    if (value === undefined) {
      continue;
    }
    if (readOnly) {
      if (fragment !== undefined && !(typeof value === "object" && value !== null && !Array.isArray(value))) {
        input[fragment] = value;
      } else if (typeof value === "object" && value !== null) {
        Object.assign(input, value);
      }
    } else if (bodyKey !== undefined && index === args.length - 1) {
      input.body = { [bodyKey]: value };
    } else if (bodyKey !== undefined && typeof value === "object" && value !== null && !Array.isArray(value)) {
      Object.assign(input, value);
    } else {
      input.body = value;
    }
  }
  return { input, options };
}

type MethodTable = Record<string, (this: VpcLatticeClient, ...args: unknown[]) => Promise<ApiResult>>;
const METHODS = VpcLatticeClient.prototype as unknown as MethodTable;
for (const endpoint of SDK_ENDPOINTS) {
  const operationId = endpoint.operationId;
  METHODS[operationId.charAt(0).toLowerCase() + operationId.slice(1)] = function (
    this: VpcLatticeClient,
    ...args: unknown[]
  ): Promise<ApiResult> {
    const { input, options } = toInput(endpoint, args);
    return this.call(operationId, input, options);
  };
}

/** Creates a client with the given configuration. */
export function createClient(config: VpcLatticeClientConfig = {}): VpcLatticeClient {
  return new VpcLatticeClient(config);
}
