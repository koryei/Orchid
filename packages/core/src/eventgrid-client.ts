/**
 * Zero-dependency TypeScript SDK for the Azure Event Grid management API.
 *
 * Every operation is one row of a compact table; the typed methods and the
 * `EVENTGRID_ENDPOINTS` manifest are generated from it, so the bundle stays
 * small. Uses only Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EventGridEndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path, query and paging parameters accepted by a generated method. */
export type EventGridParams = { readonly [key: string]: string | number | boolean | undefined };

/** Structurally typed response of a generated method. */
export interface EventGridRes {
  readonly value?: readonly unknown[];
  readonly nextLink?: string;
  readonly name?: string;
  readonly endpointUrl?: string;
  readonly key1?: string;
  readonly key2?: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type EventGridFetchLike = (
  input: string | URL | Request,
  init?: RequestInit
) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type EventGridQueryValue = string | number | boolean | null | undefined;

/** Base definition of an Azure resource. */
export interface EventGridResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Azure resource that carries a location and tags. */
export interface EventGridTrackedResource extends EventGridResource {
  readonly location: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Retry policy of an event subscription. */
export interface EventGridRetryPolicy {
  readonly eventTimeToLiveInMinutes?: number;
  readonly maxDeliveryAttempts?: number;
}

/** Advanced filter applied to an event subscription. */
export interface EventGridAdvancedFilter {
  readonly key?: string;
  readonly operatorType: string;
  readonly value?: boolean | number;
  readonly values?: readonly (string | number)[];
}

/** Filter for an event subscription. */
export interface EventGridSubscriptionFilter {
  readonly advancedFilters?: readonly EventGridAdvancedFilter[];
  readonly includedEventTypes?: readonly string[];
  readonly isSubjectCaseSensitive?: boolean;
  readonly subjectBeginsWith?: string;
  readonly subjectEndsWith?: string;
}

/** Dead letter destination of an event subscription. */
export interface EventGridDeadLetterDestination {
  readonly endpointType: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Destination of an event subscription. */
export interface EventGridSubscriptionDestination {
  readonly endpointType: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Properties of an event subscription. */
export interface EventGridSubscriptionProperties {
  readonly deadLetterDestination?: EventGridDeadLetterDestination;
  readonly destination?: EventGridSubscriptionDestination;
  readonly expirationTimeUtc?: string;
  readonly filter?: EventGridSubscriptionFilter;
  readonly labels?: readonly string[];
  readonly provisioningState?: string;
  readonly retryPolicy?: EventGridRetryPolicy;
  readonly topic?: string;
}

/** Event subscription resource. */
export interface EventGridSubscription extends EventGridResource {
  readonly properties?: EventGridSubscriptionProperties;
}

/** Mutable subset of an event subscription. */
export interface EventGridSubscriptionUpdateParameters {
  readonly deadLetterDestination?: EventGridDeadLetterDestination;
  readonly destination?: EventGridSubscriptionDestination;
  readonly expirationTimeUtc?: string;
  readonly filter?: EventGridSubscriptionFilter;
  readonly labels?: readonly string[];
  readonly retryPolicy?: EventGridRetryPolicy;
}

/** Wire payload accepted when creating or updating an event subscription. */
export interface EventGridSubscriptionPayload extends EventGridResource {
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Wire payload accepted when updating an event subscription. */
export interface EventGridSubscriptionUpdatePayload {
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Full endpoint URL of an event subscription. */
export interface EventGridSubscriptionFullUrl {
  readonly endpointUrl?: string;
}

/** Properties of an event type. */
export interface EventGridTypeProperties {
  readonly description?: string;
  readonly displayName?: string;
  readonly isInDefaultSet?: boolean;
  readonly schemaUrl?: string;
}

/** Event type of a topic or topic type. */
export interface EventGridType extends EventGridResource {
  readonly properties?: EventGridTypeProperties;
}

/** Properties of a topic type. */
export interface EventGridTopicTypeProperties {
  readonly description?: string;
  readonly displayName?: string;
  readonly provider?: string;
  readonly provisioningState?: string;
  readonly resourceRegionType?: string;
  readonly supportedLocations?: readonly string[];
}

/** Topic type metadata. */
export interface EventGridTopicTypeInfo extends EventGridResource {
  readonly properties?: EventGridTopicTypeProperties;
}

/** Properties of a topic. */
export interface EventGridTopicProperties {
  readonly endpoint?: string;
  readonly provisioningState?: string;
}

/** Event Grid topic. */
export interface EventGridTopic extends EventGridTrackedResource {
  readonly properties?: EventGridTopicProperties;
}

/** Properties of a domain. */
export interface EventGridDomainProperties {
  readonly endpoint?: string;
  readonly provisioningState?: string;
}

/** Event Grid domain. */
export interface EventGridDomain extends EventGridTrackedResource {
  readonly properties?: EventGridDomainProperties;
}

/** Topic inside a domain. */
export interface EventGridDomainTopic extends EventGridResource {
  readonly properties?: { readonly provisioningState?: string };
}

/** Tags-only update payload. */
export interface EventGridTagsUpdateParameters {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Key regeneration request. */
export interface EventGridRegenerateKeyRequest {
  readonly keyName: string;
}

/** Shared access keys of a topic or domain. */
export interface EventGridSharedAccessKeys {
  readonly key1?: string;
  readonly key2?: string;
}

/** Display metadata of an operation. */
export interface EventGridOperationInfo {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One operation of the Event Grid resource provider. */
export interface EventGridOperation {
  readonly display?: EventGridOperationInfo;
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Generic paginated list envelope. */
export interface EventGridListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Constructor options for {@link EventGridClient}. */
export interface EventGridClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Single-flight async token source, refreshed at most once on `401`. */
  accessTokenProvider?: () => Promise<string>;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum response body size in bytes (default 4194304). */
  maxResponseBytes?: number;
  /** Maximum accepted JSON nesting depth (default 48). */
  maxJsonDepth?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: EventGridFetchLike;
}

/** Per-call options. */
export interface EventGridRequestOptions {
  readonly signal?: AbortSignal;
}

/** OData paging/filtering parameters shared by every list operation. */
export interface EventGridListParams {
  readonly filter?: string;
  readonly top?: number;
  readonly apiVersion?: string;
}

/** Parameters addressing an Azure subscription. */
export interface EventGridSubscriptionParams {
  readonly subscriptionId: string;
}

/** Parameters addressing a resource group inside a subscription. */
export interface EventGridResourceGroupParams extends EventGridSubscriptionParams {
  readonly resourceGroupName: string;
}

/** Parameters addressing a topic or domain inside a resource group. */
export interface EventGridNamedResourceParams extends EventGridResourceGroupParams {
  readonly apiVersion?: string;
}

/** Parameters addressing a topic. */
export interface EventGridTopicParams extends EventGridNamedResourceParams {
  readonly topicName: string;
}

/** Parameters addressing a domain. */
export interface EventGridDomainParams extends EventGridNamedResourceParams {
  readonly domainName: string;
}

/** Parameters addressing a topic inside a domain. */
export interface EventGridDomainTopicParams extends EventGridDomainParams {
  readonly domainTopicName: string;
}

/** Parameters addressing an event subscription by scope. */
export interface EventGridScopeSubscriptionParams {
  readonly scope: string;
  readonly eventSubscriptionName: string;
  readonly apiVersion?: string;
}

/** Shared path fragments: every operation row is built from these. */
const EG = "/providers/Microsoft.EventGrid";
const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const EGR = `${RG}/providers/Microsoft.EventGrid`;
const DOM = `${EGR}/domains/{domainName}`;
const TOP = `${EGR}/topics/{topicName}`;
const SCOPE = `${EG}/eventSubscriptions/{eventSubscriptionName}`;
const RES = `${RG}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}`;
const SUBEG = `${SUB}${EG}`;

/**
 * The complete operation table: `[method name, HTTP verb, path template]`.
 * `EVENTGRID_ENDPOINTS`, the client methods and the MCP tools all derive from it.
 */
export const EVENTGRID_OPS = [
  ["operationsList", "GET", `${EG}/operations`],
  ["topicTypesList", "GET", `${EG}/topicTypes`],
  ["topicTypesGet", "GET", `${EG}/topicTypes/{topicTypeName}`],
  ["topicTypesListEventTypes", "GET", `${EG}/topicTypes/{topicTypeName}/eventTypes`],
  ["domainsListBySubscription", "GET", `${SUBEG}/domains`],
  ["domainsListByResourceGroup", "GET", `${EGR}/domains`],
  ["domainsGet", "GET", DOM],
  ["domainsCreateOrUpdate", "PUT", DOM],
  ["domainsUpdate", "PATCH", DOM],
  ["domainsDelete", "DELETE", DOM],
  ["domainsListSharedAccessKeys", "POST", `${DOM}/listKeys`],
  ["domainsRegenerateKey", "POST", `${DOM}/regenerateKey`],
  ["domainTopicsListByDomain", "GET", `${DOM}/topics`],
  ["domainTopicsGet", "GET", `${DOM}/topics/{domainTopicName}`],
  ["domainTopicsCreateOrUpdate", "PUT", `${DOM}/topics/{domainTopicName}`],
  ["domainTopicsDelete", "DELETE", `${DOM}/topics/{domainTopicName}`],
  ["topicsListBySubscription", "GET", `${SUBEG}/topics`],
  ["topicsListByResourceGroup", "GET", `${EGR}/topics`],
  ["topicsGet", "GET", TOP],
  ["topicsCreateOrUpdate", "PUT", TOP],
  ["topicsUpdate", "PATCH", TOP],
  ["topicsDelete", "DELETE", TOP],
  ["topicsListSharedAccessKeys", "POST", `${TOP}/listKeys`],
  ["topicsRegenerateKey", "POST", `${TOP}/regenerateKey`],
  ["topicsListEventTypes", "GET", `${RES}${EG}/eventTypes`],
  ["eventSubscriptionsListGlobalBySubscription", "GET", `${SUB}${EG}/eventSubscriptions`],
  [
    "eventSubscriptionsListRegionalBySubscription",
    "GET",
    `${SUB}${EG}/locations/{location}/eventSubscriptions`,
  ],
  [
    "eventSubscriptionsListRegionalBySubscriptionForTopicType",
    "GET",
    `${SUB}${EG}/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions`,
  ],
  [
    "eventSubscriptionsListGlobalBySubscriptionForTopicType",
    "GET",
    `${SUB}${EG}/topicTypes/{topicTypeName}/eventSubscriptions`,
  ],
  ["eventSubscriptionsListGlobalByResourceGroup", "GET", `${EGR}/eventSubscriptions`],
  [
    "eventSubscriptionsListRegionalByResourceGroup",
    "GET",
    `${EGR}/locations/{location}/eventSubscriptions`,
  ],
  [
    "eventSubscriptionsListRegionalByResourceGroupForTopicType",
    "GET",
    `${EGR}/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions`,
  ],
  [
    "eventSubscriptionsListGlobalByResourceGroupForTopicType",
    "GET",
    `${EGR}/topicTypes/{topicTypeName}/eventSubscriptions`,
  ],
  ["eventSubscriptionsListByDomainTopic", "GET", `${DOM}/topics/{topicName}${EG}/eventSubscriptions`],
  ["eventSubscriptionsListByResource", "GET", `${RES}${EG}/eventSubscriptions`],
  ["eventSubscriptionsGet", "GET", `/{scope}${SCOPE}`],
  ["eventSubscriptionsCreateOrUpdate", "PUT", `/{scope}${SCOPE}`],
  ["eventSubscriptionsUpdate", "PATCH", `/{scope}${SCOPE}`],
  ["eventSubscriptionsDelete", "DELETE", `/{scope}${SCOPE}`],
  ["eventSubscriptionsGetFullUrl", "POST", `/{scope}${SCOPE}/getFullUrl`],
] as const;

/** 100% of the operations defined in the OpenAPI document. */
export const EVENTGRID_ENDPOINTS: readonly EventGridEndpointSpec[] = EVENTGRID_OPS.map(
  ([operationId, method, path]) => ({ method, path, operationId })
);

type OpName = (typeof EVENTGRID_OPS)[number][0];

/**
 * Every generated client method shares this signature: `params` first, then the
 * request body for operations that take one, then per-call options.
 */
export type EventGridOpMethods = {
  [K in OpName]: (params?: EventGridParams, second?: unknown, third?: EventGridRequestOptions) => Promise<EventGridRes>;
};

const HAS_BODY = new Set(["PUT", "POST", "PATCH"]);
const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-06-01";
const DEFAULT_MAX_RESPONSE_BYTES = 4 * 1024 * 1024;
const DEFAULT_MAX_JSON_DEPTH = 48;
const MAX_TEXT_SCAN = 8192;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const QUERY_NAME = /^[A-Za-z0-9_$.-]+$/;
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const SECRET_KEYS = new Set([
  "authorization",
  "accesstoken",
  "token",
  "id_token",
  "key",
  "key1",
  "key2",
  "password",
  "secret",
  "sig",
  "client_secret",
  "clientsecret",
  "apikey",
  "api-key",
]);
const JWT_SHAPE = /\beyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\b/g;
const TOKEN_SHAPE = /\b(?:bearer|basic)\s+[A-Za-z0-9._~+/=-]{6,}/gi;
const SECRET_QUERY = /([?&](?:sig|se|token|access_token|id_token|code|key|apikey|api[-_]?key|password)=)[^&\s"']+/gi;
const SECRET_FIELD =
  /("(?:key1|key2|accessToken|authorization|client_secret|clientSecret|password|token)"\s*:\s*")[^"]*(")/gi;

/**
 * Strip bearer tokens, JWTs and secret query/JSON values from free-form text
 * before it can reach an error message, a log line or an MCP tool result.
 */
export function redactSecrets(text: string): string {
  if (text.length === 0) {
    return text;
  }
  const bounded = text.length > MAX_TEXT_SCAN ? text.slice(0, MAX_TEXT_SCAN) : text;
  return bounded
    .replace(JWT_SHAPE, "[REDACTED]")
    .replace(TOKEN_SHAPE, "Bearer [REDACTED]")
    .replace(SECRET_QUERY, "$1[REDACTED]")
    .replace(SECRET_FIELD, "$1[REDACTED]$2");
}

function define(target: Record<string, unknown>, key: string, value: unknown): void {
  Object.defineProperty(target, key, { value, enumerable: true, configurable: true, writable: true });
}

/**
 * Recursively copy a JSON value, dropping prototype-polluting keys and
 * (optionally) redacting credential-bearing values.
 */
function sanitize(value: unknown, depth: number, maxDepth: number, redact: boolean): unknown {
  if (depth > maxDepth) {
    throw new RangeError(`JSON nesting depth exceeds the ${maxDepth} level limit`);
  }
  if (typeof value === "string") {
    return redact ? redactSecrets(value) : value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitize(entry, depth + 1, maxDepth, redact));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const target: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (UNSAFE_KEYS.has(key)) {
        continue;
      }
      define(
        target,
        key,
        redact && SECRET_KEYS.has(key.toLowerCase())
          ? "[REDACTED]"
          : sanitize(source[key], depth + 1, maxDepth, redact)
      );
    }
    return target;
  }
  return value;
}

function assertHeaderName(name: string): string {
  if (name.length === 0 || name.length > 128 || !HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

function decodeFully(value: string): string {
  let current = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

function assertSafeText(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  const decoded = decodeFully(value);
  if (CONTROL_CHARS.test(value) || CONTROL_CHARS.test(decoded)) {
    throw new Error(`Invalid control character in parameter: ${label}`);
  }
  if (decoded.includes("..")) {
    throw new Error(`Path traversal rejected in parameter: ${label}`);
  }
  return decoded;
}

function encodeSegment(value: string, label: string): string {
  const decoded = assertSafeText(value, label);
  if (decoded.includes("/") || decoded.includes("\\")) {
    throw new Error(`Invalid path separator in path parameter: ${label}`);
  }
  return encodeURIComponent(decoded);
}

function scopeSegment(scope: string): string {
  const decoded = assertSafeText(scope, "scope");
  if (decoded.includes("\\")) {
    throw new Error("Invalid path separator in path parameter: scope");
  }
  const trimmed = decoded.replace(/^\/+|\/+$/g, "");
  if (trimmed.length === 0) {
    throw new Error("Missing required path parameter: scope");
  }
  for (const part of trimmed.split("/")) {
    if (part.length === 0 || part === "." || part === "..") {
      throw new Error("Path traversal rejected in path parameter: scope");
    }
  }
  return trimmed;
}

/** Substitute `{name}` path parameters, encoding and validating each value. */
function fill(template: string, params: EventGridParams): string {
  const out: string[] = [];
  for (const segment of template.split("/")) {
    const name = segment.startsWith("{") && segment.endsWith("}") ? segment.slice(1, -1) : "";
    const raw = name.length > 0 ? params[name] : undefined;
    if (name.length === 0) {
      out.push(segment);
    } else if (raw === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    } else {
      out.push(name === "scope" ? scopeSegment(String(raw)) : encodeSegment(String(raw), name));
    }
  }
  return out.join("/");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class EventGridApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "EventGridApiError";
    this.status = status;
    this.body =
      typeof body === "string" ? redactSecrets(body) : sanitize(body, 0, DEFAULT_MAX_JSON_DEPTH, true);
  }
}

function parseBody(text: string, status: number, maxDepth: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const ok = status >= 200 && status < 300;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new EventGridApiError("Malformed JSON response", status, redactSecrets(text.slice(0, 512)));
    }
    return redactSecrets(text.slice(0, 2048));
  }
  try {
    return sanitize(parsed, 0, maxDepth, !ok);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid JSON payload";
    throw new EventGridApiError(message, status, undefined);
  }
}

/**
 * Typed client for the Azure Event Grid management API.
 *
 * @example
 * const client = new EventGridClient({ accessToken: token });
 * const topics = await client.topicsListByResourceGroup({ subscriptionId, resourceGroupName });
 */
export class EventGridClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxResponseBytes: number;
  private readonly maxJsonDepth: number;
  private readonly fetchFn: EventGridFetchLike;
  private cachedToken: string | null = null;
  private tokenPromise: Promise<string> | null = null;

  constructor(options: EventGridClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.accessTokenProvider;
    const headers: Record<string, string> = {};
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      define(headers, key, value);
    }
    this.headers = headers;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
    this.maxJsonDepth = options.maxJsonDepth ?? DEFAULT_MAX_JSON_DEPTH;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, EventGridQueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    const origin = new URL(base);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    if (
      url.username.length > 0 ||
      url.password.length > 0 ||
      origin.username.length > 0 ||
      origin.password.length > 0
    ) {
      throw new Error("Credentials in URL are not allowed");
    }
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (UNSAFE_KEYS.has(key)) {
        continue;
      }
      if (!QUERY_NAME.test(key)) {
        throw new Error(`Invalid query parameter name: ${key.slice(0, 32)}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (CONTROL_CHARS.test(text)) {
          throw new Error(`Invalid control character in query parameter: ${key}`);
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /**
   * Resolve the bearer token exactly once under concurrency: every caller that
   * races while a refresh is in-flight awaits the same promise.
   */
  private resolveToken(forceRefresh: boolean): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return Promise.resolve(this.accessToken);
    }
    if (!forceRefresh && this.cachedToken !== null) {
      return Promise.resolve(this.cachedToken);
    }
    if (this.tokenPromise === null) {
      const pending = this.tokenProvider()
        .then((token) => {
          this.cachedToken = token;
          return token;
        })
        .finally(() => {
          this.tokenPromise = null;
        });
      this.tokenPromise = pending;
    }
    return this.tokenPromise;
  }

  private async readBody(response: Response): Promise<string> {
    const declared = Number(response.headers.get("Content-Length") ?? "0");
    if (Number.isFinite(declared) && declared > this.maxResponseBytes) {
      throw new EventGridApiError("Response body exceeds the configured size limit", response.status, undefined);
    }
    if (response.body === null) {
      return "";
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (value !== undefined) {
        total += value.byteLength;
        if (total > this.maxResponseBytes) {
          await reader.cancel();
          throw new EventGridApiError("Response body exceeds the configured size limit", response.status, undefined);
        }
        chunks.push(value);
      }
    }
    const buffer = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      buffer.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return new TextDecoder().decode(buffer);
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, EventGridQueryValue>,
    body: unknown,
    options: EventGridRequestOptions
  ): Promise<EventGridRes> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(sanitize(body, 0, this.maxJsonDepth, false));
    let lastError: unknown = null;
    let refreshed = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken(false);
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await this.readBody(response);
        const parsed = parseBody(text, response.status, this.maxJsonDepth);

        if (response.ok) {
          return parsed as EventGridRes;
        }
        if (response.status === 401 && !refreshed && this.tokenProvider !== undefined) {
          refreshed = true;
          this.cachedToken = null;
          await this.resolveToken(true);
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new EventGridApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof EventGridApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private query(params: EventGridParams): Record<string, EventGridQueryValue> {
    return {
      "api-version": params.apiVersion ?? this.apiVersion,
      $filter: params.filter as EventGridQueryValue,
      $top: params.top as EventGridQueryValue,
    };
  }

  /** Invoke one operation of the table by name. */
  call(
    name: string,
    params: EventGridParams = {},
    body?: unknown,
    options: EventGridRequestOptions = {}
  ): Promise<EventGridRes> {
    const row = EVENTGRID_OPS.find((entry) => entry[0] === name);
    if (row === undefined) {
      throw new Error(`Unknown operation: ${name}`);
    }
    return this.send(row[1], fill(row[2], params), this.query(params), body, options);
  }
}

/** Generated typed methods, one per row of {@link EVENTGRID_OPS}. */
export interface EventGridClient extends EventGridOpMethods {}

for (const row of EVENTGRID_OPS) {
  const name = row[0];
  const takesBody = HAS_BODY.has(row[1]);
  Object.defineProperty(EventGridClient.prototype, name, {
    value(
      this: EventGridClient,
      params: EventGridParams = {},
      second?: unknown,
      third?: EventGridRequestOptions
    ): Promise<EventGridRes> {
      return takesBody
        ? this.call(name, params, second, third ?? {})
        : this.call(name, params, undefined, (second as EventGridRequestOptions | undefined) ?? {});
    },
    configurable: true,
    writable: true,
  });
}

/** Convenience factory mirroring `new EventGridClient(options)`. */
export function createEventGridClient(options: EventGridClientOptions = {}): EventGridClient {
  return new EventGridClient(options);
}
