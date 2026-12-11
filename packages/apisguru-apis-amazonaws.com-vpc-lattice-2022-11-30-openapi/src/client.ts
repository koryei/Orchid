/**
 * Zero-dependency TypeScript SDK for Amazon VPC Lattice (2022-11-30).
 *
 * Built purely on Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`
 * and `AbortController`. AWS Signature V4 headers are supplied by the caller
 * (for example through {@link VpcLatticeClientConfig.headers}); this package
 * never ships a signing implementation or any runtime dependency.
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

/** Request body of the CreateService operation. */
export interface CreateServiceRequest extends JsonObject {
  name: string;
  authType?: AuthType;
  certificateArn?: string;
  clientToken?: string;
  customDomainName?: string;
  tags?: TagMap;
}

/** Request body of the CreateServiceNetwork operation. */
export interface CreateServiceNetworkRequest extends JsonObject {
  name: string;
  authType?: AuthType;
  clientToken?: string;
  tags?: TagMap;
}

/** Request body of the CreateListener operation. */
export interface CreateListenerRequest extends JsonObject {
  name: string;
  protocol: "HTTP" | "HTTPS";
  defaultAction: JsonObject;
  clientToken?: string;
  port?: number;
  tags?: TagMap;
}

/** Request body of the CreateRule operation. */
export interface CreateRuleRequest extends JsonObject {
  name: string;
  priority: number;
  action: JsonObject;
  match: JsonObject;
  clientToken?: string;
  tags?: TagMap;
}

/** Request body of the CreateTargetGroup operation. */
export interface CreateTargetGroupRequest extends JsonObject {
  name: string;
  type: "IP" | "LAMBDA" | "INSTANCE" | "ALB";
  clientToken?: string;
  config?: JsonObject;
  tags?: TagMap;
}

/** One target of a target group. */
export interface Target extends JsonObject {
  id: string;
  port?: number;
}

/** One rule update of the BatchUpdateRule operation. */
export interface RuleUpdate extends JsonObject {
  ruleIdentifier: string;
  action?: JsonObject;
  match?: JsonObject;
  priority?: number;
}

/** Generic JSON response payload returned by the API. */
export type ApiResult = JsonObject;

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
 * Every (method, path) pair exposed by this SDK, identical to the operation
 * surface of the OpenAPI document.
 */
export const SDK_ENDPOINTS = [
  { method: "PATCH", path: "/services/{serviceIdentifier}/listeners/{listenerIdentifier}/rules", operationId: "BatchUpdateRule" },
  { method: "POST", path: "/services/{serviceIdentifier}/listeners/{listenerIdentifier}/rules", operationId: "CreateRule" },
  { method: "GET", path: "/services/{serviceIdentifier}/listeners/{listenerIdentifier}/rules", operationId: "ListRules" },
  { method: "POST", path: "/accesslogsubscriptions", operationId: "CreateAccessLogSubscription" },
  { method: "POST", path: "/services/{serviceIdentifier}/listeners", operationId: "CreateListener" },
  { method: "GET", path: "/services/{serviceIdentifier}/listeners", operationId: "ListListeners" },
  { method: "POST", path: "/services", operationId: "CreateService" },
  { method: "GET", path: "/services", operationId: "ListServices" },
  { method: "POST", path: "/servicenetworks", operationId: "CreateServiceNetwork" },
  { method: "GET", path: "/servicenetworks", operationId: "ListServiceNetworks" },
  { method: "POST", path: "/servicenetworkserviceassociations", operationId: "CreateServiceNetworkServiceAssociation" },
  { method: "GET", path: "/servicenetworkserviceassociations", operationId: "ListServiceNetworkServiceAssociations" },
  { method: "POST", path: "/servicenetworkvpcassociations", operationId: "CreateServiceNetworkVpcAssociation" },
  { method: "GET", path: "/servicenetworkvpcassociations", operationId: "ListServiceNetworkVpcAssociations" },
  { method: "POST", path: "/targetgroups", operationId: "CreateTargetGroup" },
  { method: "GET", path: "/targetgroups", operationId: "ListTargetGroups" },
  { method: "DELETE", path: "/accesslogsubscriptions/{accessLogSubscriptionIdentifier}", operationId: "DeleteAccessLogSubscription" },
  { method: "GET", path: "/accesslogsubscriptions/{accessLogSubscriptionIdentifier}", operationId: "GetAccessLogSubscription" },
  { method: "PATCH", path: "/accesslogsubscriptions/{accessLogSubscriptionIdentifier}", operationId: "UpdateAccessLogSubscription" },
  { method: "DELETE", path: "/authpolicy/{resourceIdentifier}", operationId: "DeleteAuthPolicy" },
  { method: "GET", path: "/authpolicy/{resourceIdentifier}", operationId: "GetAuthPolicy" },
  { method: "PUT", path: "/authpolicy/{resourceIdentifier}", operationId: "PutAuthPolicy" },
  { method: "DELETE", path: "/services/{serviceIdentifier}/listeners/{listenerIdentifier}", operationId: "DeleteListener" },
  { method: "GET", path: "/services/{serviceIdentifier}/listeners/{listenerIdentifier}", operationId: "GetListener" },
  { method: "PATCH", path: "/services/{serviceIdentifier}/listeners/{listenerIdentifier}", operationId: "UpdateListener" },
  { method: "DELETE", path: "/resourcepolicy/{resourceArn}", operationId: "DeleteResourcePolicy" },
  { method: "GET", path: "/resourcepolicy/{resourceArn}", operationId: "GetResourcePolicy" },
  { method: "PUT", path: "/resourcepolicy/{resourceArn}", operationId: "PutResourcePolicy" },
  { method: "DELETE", path: "/services/{serviceIdentifier}/listeners/{listenerIdentifier}/rules/{ruleIdentifier}", operationId: "DeleteRule" },
  { method: "GET", path: "/services/{serviceIdentifier}/listeners/{listenerIdentifier}/rules/{ruleIdentifier}", operationId: "GetRule" },
  { method: "PATCH", path: "/services/{serviceIdentifier}/listeners/{listenerIdentifier}/rules/{ruleIdentifier}", operationId: "UpdateRule" },
  { method: "DELETE", path: "/services/{serviceIdentifier}", operationId: "DeleteService" },
  { method: "GET", path: "/services/{serviceIdentifier}", operationId: "GetService" },
  { method: "PATCH", path: "/services/{serviceIdentifier}", operationId: "UpdateService" },
  { method: "DELETE", path: "/servicenetworks/{serviceNetworkIdentifier}", operationId: "DeleteServiceNetwork" },
  { method: "GET", path: "/servicenetworks/{serviceNetworkIdentifier}", operationId: "GetServiceNetwork" },
  { method: "PATCH", path: "/servicenetworks/{serviceNetworkIdentifier}", operationId: "UpdateServiceNetwork" },
  { method: "DELETE", path: "/servicenetworkserviceassociations/{serviceNetworkServiceAssociationIdentifier}", operationId: "DeleteServiceNetworkServiceAssociation" },
  { method: "GET", path: "/servicenetworkserviceassociations/{serviceNetworkServiceAssociationIdentifier}", operationId: "GetServiceNetworkServiceAssociation" },
  { method: "DELETE", path: "/servicenetworkvpcassociations/{serviceNetworkVpcAssociationIdentifier}", operationId: "DeleteServiceNetworkVpcAssociation" },
  { method: "GET", path: "/servicenetworkvpcassociations/{serviceNetworkVpcAssociationIdentifier}", operationId: "GetServiceNetworkVpcAssociation" },
  { method: "PATCH", path: "/servicenetworkvpcassociations/{serviceNetworkVpcAssociationIdentifier}", operationId: "UpdateServiceNetworkVpcAssociation" },
  { method: "DELETE", path: "/targetgroups/{targetGroupIdentifier}", operationId: "DeleteTargetGroup" },
  { method: "GET", path: "/targetgroups/{targetGroupIdentifier}", operationId: "GetTargetGroup" },
  { method: "PATCH", path: "/targetgroups/{targetGroupIdentifier}", operationId: "UpdateTargetGroup" },
  { method: "POST", path: "/targetgroups/{targetGroupIdentifier}/deregistertargets", operationId: "DeregisterTargets" },
  { method: "GET", path: "/accesslogsubscriptions#resourceIdentifier", operationId: "ListAccessLogSubscriptions" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/targetgroups/{targetGroupIdentifier}/listtargets", operationId: "ListTargets" },
  { method: "POST", path: "/targetgroups/{targetGroupIdentifier}/registertargets", operationId: "RegisterTargets" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
] as const satisfies readonly EndpointSpec[];

/** Name of any operation exposed by this SDK. */
export type OperationId = (typeof SDK_ENDPOINTS)[number]["operationId"];

/** One element of {@link SDK_ENDPOINTS}. */
export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

const OPERATION_INDEX: Record<string, EndpointSpec> = SDK_ENDPOINTS.reduce<
  Record<string, EndpointSpec>
>((acc, endpoint) => {
  acc[endpoint.operationId] = endpoint;
  return acc;
}, {});

const PATH_PARAM = /\{([A-Za-z0-9_]+)\}/g;

/**
 * Substitutes `{name}` placeholders of `template` with URL-encoded values.
 * Values are always encoded, so a slash inside an ARN stays inside the single
 * path segment it belongs to; traversal sequences (including percent-encoded
 * and double-encoded ones), backslashes and control characters are rejected.
 *
 * @throws Error when a placeholder has no value or the value is unsafe.
 */
export function fillPath(template: string, params: Record<string, unknown>): string {
  return template.replace(PATH_PARAM, (_match, key: string) => {
    const value = ownValue(params, key);
    if (value === undefined || value === null) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const raw = String(value);
    assertSafePathValue(key, raw);
    return encodeURIComponent(raw);
  });
}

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
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  url.hash = "";
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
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

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Builds the request path for `endpoint` from the supplied input: `{param}`
 * placeholders are filled from `input`, every other key becomes a query
 * parameter (arrays repeat the key) and `input.body` is the JSON payload.
 * Keys that would pollute an object prototype are ignored and query values
 * containing CR/LF/NUL are rejected.
 */
function buildPath(endpoint: EndpointSpec, input: JsonObject): { path: string; body: unknown } {
  const hashAt = endpoint.path.indexOf("#");
  const template = hashAt < 0 ? endpoint.path : endpoint.path.slice(0, hashAt);
  const pathParamNames = new Set<string>();
  for (const match of template.matchAll(PATH_PARAM)) {
    const name = match[1];
    if (name !== undefined) {
      pathParamNames.add(name);
    }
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
    const values = Array.isArray(value) ? value : [value];
    for (const item of values) {
      const text = String(item);
      if (hasControlCharacters(text)) {
        throw new Error(`Invalid query parameter: ${key}`);
      }
      query.push([key, text]);
    }
  }
  if (query.length === 0) {
    return { path: filled, body: ownValue(input, "body") };
  }
  const search = new URLSearchParams(query).toString();
  return { path: `${filled}${filled.includes("?") ? "&" : "?"}${search}`, body: ownValue(input, "body") };
}

/** Header names whose values are redacted before an error is surfaced. */
const SENSITIVE_HEADERS = new Set(["authorization", "cookie", "x-amz-security-token", "proxy-authorization"]);

function assertSafeHeaders(headers: Record<string, string>): void {
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeader(name, String(value));
  }
}

function redactHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    out[name] = SENSITIVE_HEADERS.has(name.toLowerCase()) ? "[redacted]" : value;
  }
  return out;
}

/**
 * Client for Amazon VPC Lattice.
 *
 * Transport concerns (timeouts, abort signals and retry with exponential
 * backoff) live in one place so every endpoint method stays a thin typed
 * wrapper around {@link VpcLatticeClient.call}.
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
    // Rejects non-HTTP protocols and credentials embedded in the base URL.
    resolveSameOrigin(this.baseUrl, "/");
    const headers = { Accept: "application/json", ...config.headers };
    assertSafeHeaders(headers);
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
    return redactHeaders(this.defaultHeaders);
  }

  /**
   * Invokes one OpenAPI operation by id.
   *
   * @throws VpcLatticeApiError on a non-2xx response that is not retried.
   */
  async call(
    operationId: OperationId,
    input: JsonObject = {},
    options?: RequestOptions
  ): Promise<ApiResult> {
    const endpoint = OPERATION_INDEX[operationId];
    if (endpoint === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    if (options?.headers !== undefined) {
      assertSafeHeaders(options.headers);
    }
    const { path, body } = buildPath(endpoint, input);
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      if (external?.aborted === true) {
        controller.abort();
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method: endpoint.method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return (parsed ?? {}) as ApiResult;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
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

  /** Updates the listener rules in a batch. */
  batchUpdateRule(serviceIdentifier: string, listenerIdentifier: string, rules: RuleUpdate[], options?: RequestOptions): Promise<ApiResult> {
    return this.call("BatchUpdateRule", { serviceIdentifier, listenerIdentifier, body: { rules } }, options);
  }

  /** Creates a listener rule. */
  createRule(serviceIdentifier: string, listenerIdentifier: string, body: CreateRuleRequest, options?: RequestOptions): Promise<ApiResult> {
    return this.call("CreateRule", { serviceIdentifier, listenerIdentifier, body }, options);
  }

  /** Lists the rules for the listener. */
  listRules(serviceIdentifier: string, listenerIdentifier: string, query: PageQuery = {}, options?: RequestOptions): Promise<ApiResult> {
    return this.call("ListRules", { serviceIdentifier, listenerIdentifier, ...query }, options);
  }

  /** Enables access logs for a service network or service. */
  createAccessLogSubscription(body: JsonObject, options?: RequestOptions): Promise<ApiResult> {
    return this.call("CreateAccessLogSubscription", { body }, options);
  }

  /** Creates a listener for a service. */
  createListener(serviceIdentifier: string, body: CreateListenerRequest, options?: RequestOptions): Promise<ApiResult> {
    return this.call("CreateListener", { serviceIdentifier, body }, options);
  }

  /** Lists the listeners for the specified service. */
  listListeners(serviceIdentifier: string, query: PageQuery = {}, options?: RequestOptions): Promise<ApiResult> {
    return this.call("ListListeners", { serviceIdentifier, ...query }, options);
  }

  /** Creates a service. */
  createService(body: CreateServiceRequest, options?: RequestOptions): Promise<ApiResult> {
    return this.call("CreateService", { body }, options);
  }

  /** Lists the services owned by or shared with the caller account. */
  listServices(query: PageQuery = {}, options?: RequestOptions): Promise<ApiResult> {
    return this.call("ListServices", { ...query }, options);
  }

  /** Creates a service network. */
  createServiceNetwork(body: CreateServiceNetworkRequest, options?: RequestOptions): Promise<ApiResult> {
    return this.call("CreateServiceNetwork", { body }, options);
  }

  /** Lists the service networks owned by or shared with the caller account. */
  listServiceNetworks(query: PageQuery = {}, options?: RequestOptions): Promise<ApiResult> {
    return this.call("ListServiceNetworks", { ...query }, options);
  }

  /** Associates a service with a service network. */
  createServiceNetworkServiceAssociation(body: JsonObject, options?: RequestOptions): Promise<ApiResult> {
    return this.call("CreateServiceNetworkServiceAssociation", { body }, options);
  }

  /** Lists the associations between service networks and services. */
  listServiceNetworkServiceAssociations(query: PageQuery & { serviceIdentifier?: string; serviceNetworkIdentifier?: string } = {}, options?: RequestOptions): Promise<ApiResult> {
    return this.call("ListServiceNetworkServiceAssociations", { ...query }, options);
  }

  /** Associates a VPC with a service network. */
  createServiceNetworkVpcAssociation(body: JsonObject, options?: RequestOptions): Promise<ApiResult> {
    return this.call("CreateServiceNetworkVpcAssociation", { body }, options);
  }

  /** Lists the service network and VPC associations. */
  listServiceNetworkVpcAssociations(query: PageQuery & { serviceNetworkIdentifier?: string; vpcIdentifier?: string } = {}, options?: RequestOptions): Promise<ApiResult> {
    return this.call("ListServiceNetworkVpcAssociations", { ...query }, options);
  }

  /** Creates a target group. */
  createTargetGroup(body: CreateTargetGroupRequest, options?: RequestOptions): Promise<ApiResult> {
    return this.call("CreateTargetGroup", { body }, options);
  }

  /** Lists the target groups. */
  listTargetGroups(query: PageQuery & { targetGroupType?: string; vpcIdentifier?: string } = {}, options?: RequestOptions): Promise<ApiResult> {
    return this.call("ListTargetGroups", { ...query }, options);
  }

  /** Deletes the specified access log subscription. */
  deleteAccessLogSubscription(accessLogSubscriptionIdentifier: string, options?: RequestOptions): Promise<ApiResult> {
    return this.call("DeleteAccessLogSubscription", { accessLogSubscriptionIdentifier }, options);
  }

  /** Retrieves information about the specified access log subscription. */
  getAccessLogSubscription(accessLogSubscriptionIdentifier: string, options?: RequestOptions): Promise<ApiResult> {
    return this.call("GetAccessLogSubscription", { accessLogSubscriptionIdentifier }, options);
  }

  /** Updates the specified access log subscription. */
  updateAccessLogSubscription(accessLogSubscriptionIdentifier: string, destinationArn: string, options?: RequestOptions): Promise<ApiResult> {
    return this.call("UpdateAccessLogSubscription", { accessLogSubscriptionIdentifier, body: { destinationArn } }, options);
  }

  /** Deletes the specified auth policy. */
  deleteAuthPolicy(resourceIdentifier: string, options?: RequestOptions): Promise<ApiResult> {
    return this.call("DeleteAuthPolicy", { resourceIdentifier }, options);
  }

  /** Retrieves information about the auth policy of a service or service network. */
  getAuthPolicy(resourceIdentifier: string, options?: RequestOptions): Promise<ApiResult> {
    return this.call("GetAuthPolicy", { resourceIdentifier }, options);
  }

  /** Creates or updates the auth policy. */
  putAuthPolicy(resourceIdentifier: string, policy: string, options?: RequestOptions): Promise<ApiResult> {
    return this.call("PutAuthPolicy", { resourceIdentifier, body: { policy } }, options);
  }

  /** Deletes the specified listener. */
  deleteListener(serviceIdentifier: string, listenerIdentifier: string, options?: RequestOptions): Promise<ApiResult> {
    return this.call("DeleteListener", { serviceIdentifier, listenerIdentifier }, options);
  }

  /** Retrieves information about the specified listener. */
  getListener(serviceIdentifier: string, listenerIdentifier: string, options?: RequestOptions): Promise<ApiResult> {
    return this.call("GetListener", { serviceIdentifier, listenerIdentifier }, options);
  }

  /** Updates the specified listener. */
  updateListener(serviceIdentifier: string, listenerIdentifier: string, defaultAction: JsonObject, options?: RequestOptions): Promise<ApiResult> {
    return this.call("UpdateListener", { serviceIdentifier, listenerIdentifier, body: { defaultAction } }, options);
  }

  /** Deletes the specified resource policy. */
  deleteResourcePolicy(resourceArn: string, options?: RequestOptions): Promise<ApiResult> {
    return this.call("DeleteResourcePolicy", { resourceArn }, options);
  }

  /** Retrieves information about the resource policy. */
  getResourcePolicy(resourceArn: string, options?: RequestOptions): Promise<ApiResult> {
    return this.call("GetResourcePolicy", { resourceArn }, options);
  }

  /** Attaches a resource-based permission policy to a service or service network. */
  putResourcePolicy(resourceArn: string, policy: string, options?: RequestOptions): Promise<ApiResult> {
    return this.call("PutResourcePolicy", { resourceArn, body: { policy } }, options);
  }

  /** Deletes a listener rule. */
  deleteRule(serviceIdentifier: string, listenerIdentifier: string, ruleIdentifier: string, options?: RequestOptions): Promise<ApiResult> {
    return this.call("DeleteRule", { serviceIdentifier, listenerIdentifier, ruleIdentifier }, options);
  }

  /** Retrieves information about a listener rule. */
  getRule(serviceIdentifier: string, listenerIdentifier: string, ruleIdentifier: string, options?: RequestOptions): Promise<ApiResult> {
    return this.call("GetRule", { serviceIdentifier, listenerIdentifier, ruleIdentifier }, options);
  }

  /** Updates a rule for the listener. */
  updateRule(serviceIdentifier: string, listenerIdentifier: string, ruleIdentifier: string, body: JsonObject, options?: RequestOptions): Promise<ApiResult> {
    return this.call("UpdateRule", { serviceIdentifier, listenerIdentifier, ruleIdentifier, body }, options);
  }

  /** Deletes a service. */
  deleteService(serviceIdentifier: string, options?: RequestOptions): Promise<ApiResult> {
    return this.call("DeleteService", { serviceIdentifier }, options);
  }

  /** Retrieves information about the specified service. */
  getService(serviceIdentifier: string, options?: RequestOptions): Promise<ApiResult> {
    return this.call("GetService", { serviceIdentifier }, options);
  }

  /** Updates the specified service. */
  updateService(serviceIdentifier: string, body: JsonObject, options?: RequestOptions): Promise<ApiResult> {
    return this.call("UpdateService", { serviceIdentifier, body }, options);
  }

  /** Deletes a service network. */
  deleteServiceNetwork(serviceNetworkIdentifier: string, options?: RequestOptions): Promise<ApiResult> {
    return this.call("DeleteServiceNetwork", { serviceNetworkIdentifier }, options);
  }

  /** Retrieves information about the specified service network. */
  getServiceNetwork(serviceNetworkIdentifier: string, options?: RequestOptions): Promise<ApiResult> {
    return this.call("GetServiceNetwork", { serviceNetworkIdentifier }, options);
  }

  /** Updates the specified service network. */
  updateServiceNetwork(serviceNetworkIdentifier: string, authType: AuthType, options?: RequestOptions): Promise<ApiResult> {
    return this.call("UpdateServiceNetwork", { serviceNetworkIdentifier, body: { authType } }, options);
  }

  /** Deletes the association between a service and a service network. */
  deleteServiceNetworkServiceAssociation(serviceNetworkServiceAssociationIdentifier: string, options?: RequestOptions): Promise<ApiResult> {
    return this.call("DeleteServiceNetworkServiceAssociation", { serviceNetworkServiceAssociationIdentifier }, options);
  }

  /** Retrieves information about a service network and service association. */
  getServiceNetworkServiceAssociation(serviceNetworkServiceAssociationIdentifier: string, options?: RequestOptions): Promise<ApiResult> {
    return this.call("GetServiceNetworkServiceAssociation", { serviceNetworkServiceAssociationIdentifier }, options);
  }

  /** Disassociates the VPC from the service network. */
  deleteServiceNetworkVpcAssociation(serviceNetworkVpcAssociationIdentifier: string, options?: RequestOptions): Promise<ApiResult> {
    return this.call("DeleteServiceNetworkVpcAssociation", { serviceNetworkVpcAssociationIdentifier }, options);
  }

  /** Retrieves information about a service network and VPC association. */
  getServiceNetworkVpcAssociation(serviceNetworkVpcAssociationIdentifier: string, options?: RequestOptions): Promise<ApiResult> {
    return this.call("GetServiceNetworkVpcAssociation", { serviceNetworkVpcAssociationIdentifier }, options);
  }

  /** Updates the service network and VPC association. */
  updateServiceNetworkVpcAssociation(serviceNetworkVpcAssociationIdentifier: string, securityGroupIds: string[], options?: RequestOptions): Promise<ApiResult> {
    return this.call("UpdateServiceNetworkVpcAssociation", { serviceNetworkVpcAssociationIdentifier, body: { securityGroupIds } }, options);
  }

  /** Deletes a target group. */
  deleteTargetGroup(targetGroupIdentifier: string, options?: RequestOptions): Promise<ApiResult> {
    return this.call("DeleteTargetGroup", { targetGroupIdentifier }, options);
  }

  /** Retrieves information about the specified target group. */
  getTargetGroup(targetGroupIdentifier: string, options?: RequestOptions): Promise<ApiResult> {
    return this.call("GetTargetGroup", { targetGroupIdentifier }, options);
  }

  /** Updates the specified target group. */
  updateTargetGroup(targetGroupIdentifier: string, healthCheck: JsonObject, options?: RequestOptions): Promise<ApiResult> {
    return this.call("UpdateTargetGroup", { targetGroupIdentifier, body: { healthCheck } }, options);
  }

  /** Deregisters the specified targets from the target group. */
  deregisterTargets(targetGroupIdentifier: string, targets: Target[], options?: RequestOptions): Promise<ApiResult> {
    return this.call("DeregisterTargets", { targetGroupIdentifier, body: { targets } }, options);
  }

  /** Lists all access log subscriptions for a service network or service. */
  listAccessLogSubscriptions(resourceIdentifier: string, query: PageQuery = {}, options?: RequestOptions): Promise<ApiResult> {
    return this.call("ListAccessLogSubscriptions", { resourceIdentifier, ...query }, options);
  }

  /** Lists the tags for the specified resource. */
  listTagsForResource(resourceArn: string, options?: RequestOptions): Promise<ApiResult> {
    return this.call("ListTagsForResource", { resourceArn }, options);
  }

  /** Adds the specified tags to the specified resource. */
  tagResource(resourceArn: string, tags: TagMap, options?: RequestOptions): Promise<ApiResult> {
    return this.call("TagResource", { resourceArn, body: { tags } }, options);
  }

  /** Lists the targets for the target group. */
  listTargets(targetGroupIdentifier: string, query: PageQuery = {}, targets?: Target[], options?: RequestOptions): Promise<ApiResult> {
    const body = targets === undefined ? undefined : { targets };
    return this.call("ListTargets", { targetGroupIdentifier, ...query, body }, options);
  }

  /** Registers the targets with the target group. */
  registerTargets(targetGroupIdentifier: string, targets: Target[], options?: RequestOptions): Promise<ApiResult> {
    return this.call("RegisterTargets", { targetGroupIdentifier, body: { targets } }, options);
  }

  /** Removes the specified tags from the specified resource. */
  untagResource(resourceArn: string, tagKeys: string[], options?: RequestOptions): Promise<ApiResult> {
    return this.call("UntagResource", { resourceArn, tagKeys }, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: VpcLatticeClientConfig = {}): VpcLatticeClient {
  return new VpcLatticeClient(config);
}
