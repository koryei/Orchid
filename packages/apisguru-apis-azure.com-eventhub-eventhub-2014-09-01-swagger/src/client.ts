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

/* Path fragments shared by the route table, so no template is written twice. */
const S = "/subscriptions/{subscriptionId}";
const M = "/providers/Microsoft.EventHub";
const P = `${S}${M}`;
const G = `${S}/resourceGroups/{resourceGroupName}${M}`;
const N = `${G}/namespaces/{namespaceName}`;
const A = `${N}/AuthorizationRules`;
const R = `${A}/{authorizationRuleName}`;
const E = `${N}/eventhubs`;
const H = `${E}/{eventHubName}`;
const HA = `${H}/authorizationRules`;
const HR = `${HA}/{authorizationRuleName}`;
const C = `${H}/consumergroups`;
const CR = `${C}/{consumerGroupName}`;
const OPS_PATH = `${M}/operations`;

/** One route row: `[method, path template, operationId]`. */
type Route = readonly [method: string, path: string, operationId: string];

/** Route table, one row per operation: the subscription-scoped listing is first. */
const ROUTES: readonly Route[] = [
  ["GET", `${S}${OPS_PATH}`, "Operations_List"],
  ["POST", `${P}/CheckNameAvailability`, "Namespaces_CheckNameAvailability"],
  ["POST", `${P}/CheckNamespaceAvailability`, "Namespaces_CheckNameSpaceAvailability"],
  ["GET", `${P}/namespaces`, "Namespaces_ListBySubscription"],
  ["GET", `${G}/namespaces`, "Namespaces_ListByResourceGroup"],
  ["GET", N, "Namespaces_Get"],
  ["PUT", N, "Namespaces_CreateOrUpdate"],
  ["PATCH", N, "Namespaces_Update"],
  ["DELETE", N, "Namespaces_Delete"],
  ["GET", A, "Namespaces_ListAuthorizationRules"],
  ["POST", A, "Namespaces_ListPostAuthorizationRules"],
  ["GET", R, "Namespaces_GetAuthorizationRule"],
  ["POST", R, "Namespaces_PostAuthorizationRule"],
  ["PUT", R, "Namespaces_CreateOrUpdateAuthorizationRule"],
  ["DELETE", R, "Namespaces_DeleteAuthorizationRule"],
  ["GET", E, "EventHubs_ListAll"],
  ["GET", H, "EventHubs_Get"],
  ["PUT", H, "EventHubs_CreateOrUpdate"],
  ["DELETE", H, "EventHubs_Delete"],
  ["GET", HA, "EventHubs_ListAuthorizationRules"],
  ["GET", HR, "EventHubs_GetAuthorizationRule"],
  ["POST", HR, "EventHubs_PostAuthorizationRule"],
  ["PUT", HR, "EventHubs_CreateOrUpdateAuthorizationRule"],
  ["DELETE", HR, "EventHubs_DeleteAuthorizationRule"],
  ["GET", C, "ConsumerGroups_ListAll"],
  ["GET", CR, "ConsumerGroups_Get"],
  ["PUT", CR, "ConsumerGroups_CreateOrUpdate"],
  ["DELETE", CR, "ConsumerGroups_Delete"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId], index) => ({
  method,
  path: index ? path : OPS_PATH,
  operationId,
}));

const UNSAFE = /^(?:__proto__|constructor|prototype)$/;
const BAD_SEG = /\.\.|\/|\\|[\u0000-\u001f\u007f]/;
const ABS = /^(?:\/\/|[a-zA-Z][a-zA-Z0-9+.-]*:)/;
const HNAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const CRLF = /[\r\n\u0000]/;
const SSRF = "URL origin mismatch (SSRF blocked)";
const UNSAFE_SEG = "Unsafe path parameter: ";
const UNSAFE_BODY = "Unsafe payload";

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
      fail(UNSAFE_SEG + raw);
    }
    try {
      const decoded = decodeURIComponent(cur);
      if (decoded === cur) {
        return encodeURIComponent(raw);
      }
      cur = decoded;
    } catch {
      fail(UNSAFE_SEG + raw);
    }
  }
  return fail(UNSAFE_SEG + raw);
}

function safe(value: unknown, depth = 0): void {
  if (depth > 32) {
    fail(`${UNSAFE_BODY}: nesting too deep`);
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      safe(item, depth + 1);
    }
  } else if (value !== null && typeof value === "object") {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      fail(`${UNSAFE_BODY}: unexpected prototype`);
    }
    for (const key of Object.keys(value)) {
      if (UNSAFE.test(key)) {
        fail(`${UNSAFE_BODY} key: ${key}`);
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
  private readonly o: ClientOptions;
  private pending: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? ORIGIN;
    this.subscriptionId = options.subscriptionId ?? "";
    this.o = options;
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
      const value = params[key] ?? (key === "subscriptionId" ? this.subscriptionId : undefined);
      if (value === undefined || value === "") {
        fail(`Missing required path parameter: ${key}`);
      }
      return seg(value);
    });
    if (ABS.test(path)) {
      fail(SSRF);
    }
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}/${path.replace(/^\//, "")}`);
    if (url.origin !== base.origin) {
      fail(SSRF);
    }
    for (const [key, value] of Object.entries(query)) {
      if (UNSAFE.test(key)) {
        fail(`Unsafe query parameter: ${key}`);
      }
      if (value != null && value !== "") {
        url.searchParams.set(key, hdr(key, String(value)));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.EventHub/operations` — list available REST API operations. */
  listOperations(o?: RequestOptions): Promise<Shape> {
    return this.send(0, o);
  }

  /** `POST .../CheckNameAvailability` — check namespace name availability. */
  checkNameAvailability(body: Shape, o?: RequestOptions): Promise<Shape> {
    return this.send(1, o, {}, body);
  }

  /** `POST .../CheckNamespaceAvailability` — check namespace name availability (legacy path). */
  checkNamespaceAvailability(body: Shape, o?: RequestOptions): Promise<Shape> {
    return this.send(2, o, {}, body);
  }

  /** `GET .../Microsoft.EventHub/namespaces` — list namespaces in a subscription. */
  listNamespacesBySubscription(o?: RequestOptions): Promise<Shape> {
    return this.send(3, o);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../namespaces` — list namespaces in a resource group. */
  listNamespacesByResourceGroup(resourceGroupName: string, o?: RequestOptions): Promise<Shape> {
    return this.send(4, o, { resourceGroupName });
  }

  /** `GET .../namespaces/{namespaceName}` — get one namespace. */
  getNamespace(p: Params, o?: RequestOptions): Promise<Shape> {
    return this.send(5, o, p);
  }

  /** `PUT .../namespaces/{namespaceName}` — create or update a namespace (long running). */
  createOrUpdateNamespace(p: Params, body: Shape, o?: RequestOptions): Promise<Shape> {
    return this.send(6, o, p, body);
  }

  /** `PATCH .../namespaces/{namespaceName}` — update a namespace. */
  updateNamespace(p: Params, body: Shape, o?: RequestOptions): Promise<Shape> {
    return this.send(7, o, p, body);
  }

  /** `DELETE .../namespaces/{namespaceName}` — delete a namespace (long running). */
  async deleteNamespace(p: Params, o?: RequestOptions): Promise<void> {
    await this.send(8, o, p);
  }

  /** `GET .../namespaces/{namespaceName}/AuthorizationRules` — list namespace rules. */
  listAuthorizationRules(p: Params, o?: RequestOptions): Promise<Shape> {
    return this.send(9, o, p);
  }

  /** `POST .../namespaces/{namespaceName}/AuthorizationRules` — list namespace rules via POST. */
  listPostAuthorizationRules(p: Params, o?: RequestOptions): Promise<Shape> {
    return this.send(10, o, p);
  }

  /** `GET .../AuthorizationRules/{authorizationRuleName}` — get one namespace rule. */
  getAuthorizationRule(p: Params, o?: RequestOptions): Promise<Shape> {
    return this.send(11, o, p);
  }

  /** `POST .../AuthorizationRules/{authorizationRuleName}` — get one namespace rule via POST. */
  postAuthorizationRule(p: Params, o?: RequestOptions): Promise<Shape> {
    return this.send(12, o, p);
  }

  /** `PUT .../AuthorizationRules/{authorizationRuleName}` — create or update a namespace rule. */
  createOrUpdateAuthorizationRule(p: Params, body: Shape, o?: RequestOptions): Promise<Shape> {
    return this.send(13, o, p, body);
  }

  /** `DELETE .../AuthorizationRules/{authorizationRuleName}` — delete a namespace rule. */
  async deleteAuthorizationRule(p: Params, o?: RequestOptions): Promise<void> {
    await this.send(14, o, p);
  }

  /** `GET .../namespaces/{namespaceName}/eventhubs` — list Event Hubs in a namespace. */
  listEventHubs(p: Params, o?: RequestOptions): Promise<Shape> {
    return this.send(15, o, p);
  }

  /** `GET .../eventhubs/{eventHubName}` — get one Event Hub. */
  getEventHub(p: Params, o?: RequestOptions): Promise<Shape> {
    return this.send(16, o, p);
  }

  /** `PUT .../eventhubs/{eventHubName}` — create or update an Event Hub. */
  createOrUpdateEventHub(p: Params, body: Shape, o?: RequestOptions): Promise<Shape> {
    return this.send(17, o, p, body);
  }

  /** `DELETE .../eventhubs/{eventHubName}` — delete an Event Hub. */
  async deleteEventHub(p: Params, o?: RequestOptions): Promise<void> {
    await this.send(18, o, p);
  }

  /** `GET .../eventhubs/{eventHubName}/authorizationRules` — list Event Hub rules. */
  listEventHubAuthorizationRules(p: Params, o?: RequestOptions): Promise<Shape> {
    return this.send(19, o, p);
  }

  /** `GET .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}`. */
  getEventHubAuthorizationRule(p: Params, o?: RequestOptions): Promise<Shape> {
    return this.send(20, o, p);
  }

  /** `POST .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}`. */
  postEventHubAuthorizationRule(p: Params, o?: RequestOptions): Promise<Shape> {
    return this.send(21, o, p);
  }

  /** `PUT .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}`. */
  createOrUpdateEventHubAuthorizationRule(p: Params, body: Shape, o?: RequestOptions): Promise<Shape> {
    return this.send(22, o, p, body);
  }

  /** `DELETE .../eventhubs/{eventHubName}/authorizationRules/{authorizationRuleName}`. */
  async deleteEventHubAuthorizationRule(p: Params, o?: RequestOptions): Promise<void> {
    await this.send(23, o, p);
  }

  /** `GET .../consumergroups` — list consumer groups in an Event Hub. */
  listConsumerGroups(p: Params, o?: RequestOptions): Promise<Shape> {
    return this.send(24, o, p);
  }

  /** `GET .../consumergroups/{consumerGroupName}` — get one consumer group. */
  getConsumerGroup(p: Params, o?: RequestOptions): Promise<Shape> {
    return this.send(25, o, p);
  }

  /** `PUT .../consumergroups/{consumerGroupName}` — create or update a consumer group. */
  createOrUpdateConsumerGroup(p: Params, body: Shape, o?: RequestOptions): Promise<Shape> {
    return this.send(26, o, p, body);
  }

  /** `DELETE .../consumergroups/{consumerGroupName}` — delete a consumer group. */
  async deleteConsumerGroup(p: Params, o?: RequestOptions): Promise<void> {
    await this.send(27, o, p);
  }

  /** Resolve the bearer token, refreshing at most once for concurrent callers. */
  private token(): Promise<string | undefined> {
    const source = this.o.accessToken;
    if (typeof source !== "function") {
      return Promise.resolve(source);
    }
    if (this.pending === null) {
      const pending: Promise<string | undefined> = Promise.resolve()
        .then(() => source())
        .then(
          (value) => {
            if (this.pending === pending) {
              this.pending = null;
            }
            return value;
          },
          (error: unknown) => {
            if (this.pending === pending) {
              this.pending = null;
            }
            throw error;
          }
        );
      this.pending = pending;
    }
    return this.pending;
  }

  /** Retry delay for a transient failure: capped `Retry-After`, else linear backoff. */
  private retryDelay(headers: Headers | undefined, attempt: number): number {
    const raw = headers?.get("Retry-After") ?? "";
    const after = Number(raw);
    if (raw !== "" && Number.isFinite(after) && after >= 0) {
      return Math.min(after * 1e3, 2_000);
    }
    return (this.o.baseDelayMs ?? 50) * (attempt + 1);
  }

  private async send(index: number, o: RequestOptions = {}, params: Params = {}, body?: unknown): Promise<Shape> {
    const [method = "GET", template = "/"] = ROUTES[index] ?? [];
    const url = this.buildUrl(template, params, { "api-version": o.apiVersion ?? this.o.apiVersion ?? VERSION });
    if (body !== undefined) {
      safe(body);
    }
    const data = body === undefined ? undefined : JSON.stringify(body);
    const token = await this.token();
    const headers: Record<string, string> = { Accept: "application/json" };
    for (const [key, value] of Object.entries(this.o.headers ?? {})) {
      headers[key] = hdr(key, value);
    }
    if (data !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    if (token) {
      headers.Authorization = hdr("Authorization", `Bearer ${token}`);
    }
    if (o.signal?.aborted) {
      throw Object.assign(new Error("Request aborted"), { name: "AbortError" });
    }
    const timeoutMs = this.o.timeoutMs ?? 15_000;
    const maxRetries = this.o.maxRetries ?? 2;
    for (let attempt = 0; ; attempt += 1) {
      const timeout = AbortSignal.timeout(timeoutMs);
      const signal = o.signal ? AbortSignal.any([o.signal, timeout]) : timeout;
      try {
        const response = await (this.o.fetch ?? globalThis.fetch)(url, {
          method,
          headers,
          body: data,
          signal,
          redirect: "error",
        });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as Shape;
        }
        if (
          (response.status === 429 || (response.status > 501 && response.status < 505)) &&
          attempt < maxRetries &&
          !o.signal?.aborted
        ) {
          await sleep(this.retryDelay(response.headers, attempt));
          continue;
        }
        const message = `HTTP ${response.status}`;
        if (response.status === 401) {
          throw new AuthError(message, parsed);
        }
        throw new ApiError(message, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        const timedOut = timeout.aborted;
        const aborted =
          timedOut || o.signal?.aborted === true || (error instanceof Error && error.name === "AbortError");
        if (attempt < maxRetries && !aborted) {
          await sleep(this.retryDelay(undefined, attempt));
          continue;
        }
        const raw = timedOut
          ? `Request timeout after ${timeoutMs}ms`
          : error instanceof Error
            ? error.message
            : "Request failed";
        throw new Error(token ? raw.split(token).join("[REDACTED]") : raw);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
