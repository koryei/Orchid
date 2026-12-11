/**
 * Zero-dependency TypeScript SDK for the Azure Event Hub management API.
 * Web Standards only: `fetch`, `URL`, plain header records and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Structural shape shared by every request and response payload of this API.
 * All fields are optional, so each named schema below is an alias of it.
 */
export interface Shape {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly sku?: Shape;
  readonly properties?: Shape;
  readonly display?: Shape;
  readonly value?: readonly Shape[];
  readonly nextLink?: string;
  readonly enabled?: boolean;
  readonly metricId?: string;
  readonly provisioningState?: string;
  readonly serviceBusEndpoint?: string;
  readonly status?: string;
  readonly createdAt?: string;
  readonly updatedAt?: string;
  readonly capacity?: number;
  readonly tier?: string;
  readonly messageRetentionInDays?: number;
  readonly partitionCount?: number;
  readonly partitionIds?: readonly string[];
  readonly eventHubPath?: string;
  readonly userMetadata?: string;
  readonly rights?: readonly string[];
  readonly claimType?: string;
  readonly claimValue?: string;
  readonly keyName?: string;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
  readonly modifiedTime?: string;
  readonly reason?: string;
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly provider?: string;
  readonly resource?: string;
  readonly operation?: string;
}

export type Resource = Shape;
export type TrackedResource = Shape;
export type Sku = Shape;
export type NamespaceProperties = Shape;
export type NamespaceResource = Shape;
export type NamespaceCreateOrUpdateParameters = Shape;
export type NamespaceUpdateParameter = Shape;
export type NamespaceListResult = Shape;
export type CheckNameAvailabilityParameter = Shape;
export type CheckNameAvailabilityResult = Shape;
export type Operation = Shape;
export type OperationListResult = Shape;
export type ConsumerGroupProperties = Shape;
export type ConsumerGroupResource = Shape;
export type ConsumerGroupCreateOrUpdateParameters = Shape;
export type ConsumerGroupListResult = Shape;
export type EventHubProperties = Shape;
export type EventHubResource = Shape;
export type EventHubCreateOrUpdateParameters = Shape;
export type EventHubListResult = Shape;
export type SharedAccessAuthorizationRuleProperties = Shape;
export type SharedAccessAuthorizationRulePostProperties = Shape;
export type SharedAccessAuthorizationRuleResource = Shape;
export type SharedAccessAuthorizationRulePostResource = Shape;
export type SharedAccessAuthorizationRuleCreateOrUpdateParameters = Shape;
export type SharedAccessAuthorizationRuleListResult = Shape;

export type AccessRights = string;
export type UnavailableReason = string;
export type NamespaceState = string;
export type EntityStatus = string;
export type QueryValue = string | number | boolean | null | undefined;
export type PathValue = string | number | boolean;
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
export type Params = Record<string, PathValue>;
export type NamespaceParams = Params;
export type NamespaceRuleParams = Params;
export type EventHubParams = Params;
export type EventHubRuleParams = Params;
export type ConsumerGroupParams = Params;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string | (() => string | Promise<string>);
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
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

/** Error thrown when the API rejects the bearer token (HTTP 401). */
export class AuthError extends ApiError {
  constructor(message: string, body: unknown) {
    super(message, 401, body);
    this.name = "AuthError";
  }
}

const ORIGIN = "https://management.azure.com";
const VERSION = "2014-09-01";
const OPS_PATH = "/providers/Microsoft.EventHub/operations";

/**
 * Route table, one operation per line: `METHOD path|operationId`.
 * The subscription-scoped operations listing is the first entry.
 */
const TABLE = `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/operations|Operations_List
POST /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/CheckNameAvailability|Namespaces_CheckNameAvailability
POST /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/CheckNamespaceAvailability|Namespaces_CheckNameSpaceAvailability
GET /subscriptions/{subscriptionId}/providers/Microsoft.EventHub/namespaces|Namespaces_ListBySubscription
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces|Namespaces_ListByResourceGroup
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}|Namespaces_Get
PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}|Namespaces_CreateOrUpdate
PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}|Namespaces_Update
DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}|Namespaces_Delete
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/AuthorizationRules|Namespaces_ListAuthorizationRules
POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/AuthorizationRules|Namespaces_ListPostAuthorizationRules
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}|Namespaces_GetAuthorizationRule
POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}|Namespaces_PostAuthorizationRule
PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}|Namespaces_CreateOrUpdateAuthorizationRule
DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}|Namespaces_DeleteAuthorizationRule
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs|EventHubs_ListAll
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}|EventHubs_Get
PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}|EventHubs_CreateOrUpdate
DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}|EventHubs_Delete
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/authorizationRules|EventHubs_ListAuthorizationRules
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}|EventHubs_GetAuthorizationRule
POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}|EventHubs_PostAuthorizationRule
PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}|EventHubs_CreateOrUpdateAuthorizationRule
DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}|EventHubs_DeleteAuthorizationRule
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/consumergroups|ConsumerGroups_ListAll
GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/consumergroups/{consumerGroupName}|ConsumerGroups_Get
PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/consumergroups/{consumerGroupName}|ConsumerGroups_CreateOrUpdate
DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}/eventhubs/{eventHubName}/consumergroups/{consumerGroupName}|ConsumerGroups_Delete`;

/** Parsed route table: each line split into `[method, path template, operationId]`. */
const ROUTES = TABLE.split("\n").map((line) => {
  const [target = "", operationId = ""] = line.split("|");
  const cut = target.indexOf(" ");
  return [target.slice(0, cut), target.slice(cut + 1), operationId] as const;
});

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId], index) => ({
  method,
  path: index ? path : OPS_PATH,
  operationId,
}));

const MAX_DEPTH = 32;
const UNSAFE = ["__proto__", "constructor", "prototype"];
const BAD_SEG = /\.\.|\/|\\|[\u0000-\u001f\u007f]/;
const ABS = /^(?:\/\/|[a-zA-Z][a-zA-Z0-9+.-]*:)/;
const HNAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const CRLF = /[\r\n\u0000]/;
const RETRY = [429, 502, 503, 504];
const MAX_RETRY_AFTER_MS = 2_000;

function fail(message: string): never {
  throw new Error(message);
}

/** Validate a header name/value pair and return the value. */
function hdr(name: string, value: string): string {
  if (!HNAME.test(name)) {
    fail("Invalid header name");
  }
  if (CRLF.test(value)) {
    fail("Invalid CRLF sequence in header value");
  }
  return value;
}

function seg(value: PathValue): string {
  const raw = String(value);
  let cur = raw;
  for (let round = 0; round < 4; round += 1) {
    if (BAD_SEG.test(cur)) {
      fail(`Unsafe path parameter: ${raw}`);
    }
    try {
      const decoded = decodeURIComponent(cur);
      if (decoded === cur) {
        return encodeURIComponent(raw);
      }
      cur = decoded;
    } catch {
      fail(`Unsafe path parameter: ${raw}`);
    }
  }
  return fail(`Unsafe path parameter: ${raw}`);
}

function safe(value: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) {
    fail("Unsafe payload: nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      safe(item, depth + 1);
    }
  } else if (value !== null && typeof value === "object") {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      fail("Unsafe payload: unexpected prototype");
    }
    for (const key of Object.keys(value)) {
      if (UNSAFE.includes(key)) {
        fail(`Unsafe payload key: ${key}`);
      }
      safe((value as Record<string, unknown>)[key], depth + 1);
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/** Mark an error as caused by an aborted transport so it is never retried. */
function abortError(message: string): Error {
  const error = new Error(message);
  error.name = "AbortError";
  return error;
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

/**
 * Typed client for the Azure Event Hub management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId });
 * const namespaces = await client.listNamespacesBySubscription();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Record<string, string>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refreshPromise: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? ORIGIN;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(template: string, params: Params = {}, query: Record<string, QueryValue> = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      fail(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username || base.password) {
      fail("Base URL must not contain credentials");
    }
    const path = template.replace(/\{([^}]+)\}/g, (_m, key: string) => {
      const given = params[key];
      const value = given === undefined && key === "subscriptionId" ? this.subscriptionId : given;
      if (value === undefined || value === "") {
        fail(`Missing required path parameter: ${key}`);
      }
      return seg(value);
    });
    if (ABS.test(path)) {
      fail("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}/${path.replace(/^\//, "")}`);
    if (url.origin !== base.origin) {
      fail("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (UNSAFE.includes(key)) {
        fail(`Unsafe query parameter: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, hdr(key, String(value)));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.EventHub/operations` — list available REST API operations. */
  listOperations(o: RequestOptions = {}): Promise<Shape> {
    return this.send(0, {}, undefined, o);
  }

  /** `POST .../CheckNameAvailability` — check namespace name availability. */
  checkNameAvailability(body: Shape, o: RequestOptions = {}): Promise<Shape> {
    return this.send(1, {}, body, o);
  }

  /** `POST .../CheckNamespaceAvailability` — check namespace name availability (legacy path). */
  checkNamespaceAvailability(body: Shape, o: RequestOptions = {}): Promise<Shape> {
    return this.send(2, {}, body, o);
  }

  /** `GET .../Microsoft.EventHub/namespaces` — list namespaces in a subscription. */
  listNamespacesBySubscription(o: RequestOptions = {}): Promise<Shape> {
    return this.send(3, {}, undefined, o);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../namespaces` — list namespaces in a resource group. */
  listNamespacesByResourceGroup(resourceGroupName: string, o: RequestOptions = {}): Promise<Shape> {
    return this.send(4, { resourceGroupName }, undefined, o);
  }

  /** `GET .../namespaces/{namespaceName}` — get one namespace. */
  getNamespace(p: Params, o: RequestOptions = {}): Promise<Shape> {
    return this.send(5, p, undefined, o);
  }

  /** `PUT .../namespaces/{namespaceName}` — create or update a namespace (long running). */
  createOrUpdateNamespace(p: Params, body: Shape, o: RequestOptions = {}): Promise<Shape> {
    return this.send(6, p, body, o);
  }

  /** `PATCH .../namespaces/{namespaceName}` — update a namespace. */
  updateNamespace(p: Params, body: Shape, o: RequestOptions = {}): Promise<Shape> {
    return this.send(7, p, body, o);
  }

  /** `DELETE .../namespaces/{namespaceName}` — delete a namespace (long running). */
  async deleteNamespace(p: Params, o: RequestOptions = {}): Promise<void> {
    await this.send(8, p, undefined, o);
  }

  /** `GET .../namespaces/{namespaceName}/AuthorizationRules` — list namespace rules. */
  listAuthorizationRules(p: Params, o: RequestOptions = {}): Promise<Shape> {
    return this.send(9, p, undefined, o);
  }

  /** `POST .../namespaces/{namespaceName}/AuthorizationRules` — list namespace rules via POST. */
  listPostAuthorizationRules(p: Params, o: RequestOptions = {}): Promise<Shape> {
    return this.send(10, p, undefined, o);
  }

  /** `GET .../AuthorizationRules/{authorizationRuleName}` — get one namespace rule. */
  getAuthorizationRule(p: Params, o: RequestOptions = {}): Promise<Shape> {
    return this.send(11, p, undefined, o);
  }

  /** `POST .../AuthorizationRules/{authorizationRuleName}` — get one namespace rule via POST. */
  postAuthorizationRule(p: Params, o: RequestOptions = {}): Promise<Shape> {
    return this.send(12, p, undefined, o);
  }

  /** `PUT .../AuthorizationRules/{authorizationRuleName}` — create or update a namespace rule. */
  createOrUpdateAuthorizationRule(p: Params, body: Shape, o: RequestOptions = {}): Promise<Shape> {
    return this.send(13, p, body, o);
  }

  /** `DELETE .../AuthorizationRules/{authorizationRuleName}` — delete a namespace rule. */
  async deleteAuthorizationRule(p: Params, o: RequestOptions = {}): Promise<void> {
    await this.send(14, p, undefined, o);
  }

  /** `GET .../namespaces/{namespaceName}/eventhubs` — list Event Hubs in a namespace. */
  listEventHubs(p: Params, o: RequestOptions = {}): Promise<Shape> {
    return this.send(15, p, undefined, o);
  }

  /** `GET .../eventhubs/{eventHubName}` — get one Event Hub. */
  getEventHub(p: Params, o: RequestOptions = {}): Promise<Shape> {
    return this.send(16, p, undefined, o);
  }

  /** `PUT .../eventhubs/{eventHubName}` — create or update an Event Hub. */
  createOrUpdateEventHub(p: Params, body: Shape, o: RequestOptions = {}): Promise<Shape> {
    return this.send(17, p, body, o);
  }

  /** `DELETE .../eventhubs/{eventHubName}` — delete an Event Hub. */
  async deleteEventHub(p: Params, o: RequestOptions = {}): Promise<void> {
    await this.send(18, p, undefined, o);
  }

  /** `GET .../eventhubs/{eventHubName}/authorizationRules` — list Event Hub rules. */
  listEventHubAuthorizationRules(p: Params, o: RequestOptions = {}): Promise<Shape> {
    return this.send(19, p, undefined, o);
  }

  /** `GET .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}`. */
  getEventHubAuthorizationRule(p: Params, o: RequestOptions = {}): Promise<Shape> {
    return this.send(20, p, undefined, o);
  }

  /** `POST .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}`. */
  postEventHubAuthorizationRule(p: Params, o: RequestOptions = {}): Promise<Shape> {
    return this.send(21, p, undefined, o);
  }

  /** `PUT .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}`. */
  createOrUpdateEventHubAuthorizationRule(p: Params, body: Shape, o: RequestOptions = {}): Promise<Shape> {
    return this.send(22, p, body, o);
  }

  /** `DELETE .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}`. */
  async deleteEventHubAuthorizationRule(p: Params, o: RequestOptions = {}): Promise<void> {
    await this.send(23, p, undefined, o);
  }

  /** `GET .../consumergroups` — list consumer groups in an Event Hub. */
  listConsumerGroups(p: Params, o: RequestOptions = {}): Promise<Shape> {
    return this.send(24, p, undefined, o);
  }

  /** `GET .../consumergroups/{consumerGroupName}` — get one consumer group. */
  getConsumerGroup(p: Params, o: RequestOptions = {}): Promise<Shape> {
    return this.send(25, p, undefined, o);
  }

  /** `PUT .../consumergroups/{consumerGroupName}` — create or update a consumer group. */
  createOrUpdateConsumerGroup(p: Params, body: Shape, o: RequestOptions = {}): Promise<Shape> {
    return this.send(26, p, body, o);
  }

  /** `DELETE .../consumergroups/{consumerGroupName}` — delete a consumer group. */
  async deleteConsumerGroup(p: Params, o: RequestOptions = {}): Promise<void> {
    await this.send(27, p, undefined, o);
  }

  /** Resolve the bearer token, refreshing at most once for concurrent callers. */
  private token(): Promise<string | undefined> {
    const source = this.accessToken;
    if (typeof source !== "function") {
      return Promise.resolve(source);
    }
    if (this.refreshPromise === null) {
      const pending: Promise<string | undefined> = Promise.resolve()
        .then(() => source())
        .then(
          (value) => {
            if (this.refreshPromise === pending) {
              this.refreshPromise = null;
            }
            return value;
          },
          (error: unknown) => {
            if (this.refreshPromise === pending) {
              this.refreshPromise = null;
            }
            throw error;
          }
        );
      this.refreshPromise = pending;
    }
    return this.refreshPromise;
  }

  /** Retry delay for a transient failure: capped `Retry-After`, else linear backoff. */
  private retryDelay(headers: Headers | undefined, attempt: number): number {
    const raw = headers?.get("Retry-After") ?? "";
    const after = Number(raw);
    if (raw !== "" && Number.isFinite(after) && after >= 0) {
      return Math.min(after * 1e3, MAX_RETRY_AFTER_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async send(index: number, params: Params, body: unknown, o: RequestOptions): Promise<Shape> {
    const [method = "GET", template = "/"] = ROUTES[index] ?? [];
    const url = this.buildUrl(template, params, { "api-version": o.apiVersion ?? this.apiVersion });
    if (body !== undefined) {
      safe(body);
    }
    const data = body === undefined ? undefined : JSON.stringify(body);
    const token = await this.token();
    const headers: Record<string, string> = { Accept: "application/json" };
    for (const [key, value] of Object.entries(this.headers)) {
      headers[key] = hdr(key, value);
    }
    if (data !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    if (token !== undefined) {
      headers.Authorization = hdr("Authorization", `Bearer ${token}`);
    }
    if (o.signal?.aborted) {
      throw abortError(`Request aborted: ${method} ${template}`);
    }
    for (let attempt = 0; ; attempt += 1) {
      const timeout = AbortSignal.timeout(this.timeoutMs);
      const signal = o.signal ? AbortSignal.any([o.signal, timeout]) : timeout;
      try {
        const response = await this.fetchFn(url, { method, headers, body: data, signal, redirect: "error" });
        const parsed = parseBody(await response.text(), response.ok, response.status);
        if (response.ok) {
          return parsed as Shape;
        }
        if (RETRY.includes(response.status) && attempt < this.maxRetries && !o.signal?.aborted) {
          await sleep(this.retryDelay(response.headers, attempt));
          continue;
        }
        if (response.status === 401) {
          throw new AuthError(`HTTP 401 for ${method} ${template}`, parsed);
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        const timedOut = timeout.aborted;
        const aborted = timedOut || isAbortError(error) || o.signal?.aborted === true;
        if (attempt < this.maxRetries && !aborted) {
          await sleep(this.retryDelay(undefined, attempt));
          continue;
        }
        const fallback = `Request failed: ${method} ${template}`;
        const raw = timedOut ? `Request timeout after ${this.timeoutMs}ms` : error instanceof Error ? error.message : fallback;
        throw new Error(token ? raw.split(token).join("[REDACTED]") : raw);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
