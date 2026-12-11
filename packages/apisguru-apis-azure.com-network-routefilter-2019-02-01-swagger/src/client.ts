/**
 * Zero-dependency TypeScript SDK for the Azure Network Route Filters REST API
 * (`apisguru-apis-azure.com-network-routefilter-2019-02-01-swagger`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers`,
 * `AbortController` and `setTimeout`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly sdkMethod: string;
}

/** Access mode of a route filter rule. */
export type Access = "Allow" | "Deny";

/** Rule type of a route filter rule. */
export type RouteFilterRuleType = "Community";

/** Reference to another subresource. */
export interface SubResource {
  /** Resource ID. */
  readonly id?: string;
}

/** A BGP peering of an Express Route circuit. */
export interface ExpressRouteCircuitPeering extends SubResource {
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: Record<string, unknown>;
}

/** Properties of a route filter rule. */
export interface RouteFilterRulePropertiesFormat {
  /** Access to be allowed or denied. */
  readonly access: Access;
  /** BGP community values to filter on, e.g. `12076:5010`. */
  readonly communities: readonly string[];
  /** Provisioning state of the resource. */
  readonly provisioningState?: string;
  /** The rule type of the rule. */
  readonly routeFilterRuleType: RouteFilterRuleType;
}

/** Route Filter Rule Resource. */
export interface RouteFilterRule extends SubResource {
  readonly etag?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: RouteFilterRulePropertiesFormat;
}

/** Patch representation of a route filter rule. */
export interface PatchRouteFilterRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: RouteFilterRulePropertiesFormat;
}

/** Properties of a route filter. */
export interface RouteFilterPropertiesFormat {
  /** References to express route circuit peerings. */
  readonly peerings?: readonly ExpressRouteCircuitPeering[];
  /** Provisioning state of the resource. */
  readonly provisioningState?: string;
  /** Rules contained within the route filter. */
  readonly rules?: readonly RouteFilterRule[];
}

/** Route Filter Resource. */
export interface RouteFilter extends SubResource {
  /** Resource location. */
  readonly location: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
  readonly properties?: RouteFilterPropertiesFormat;
}

/** Patch representation of a route filter. */
export interface PatchRouteFilter extends SubResource {
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
  readonly properties?: RouteFilterPropertiesFormat;
}

/** Response for the List Route Filters API call. */
export interface RouteFilterListResult {
  /** URL to get the next set of results. */
  readonly nextLink?: string;
  /** Route filters of the page. */
  readonly value?: readonly RouteFilter[];
}

/** Response for the List Route Filter Rules API call. */
export interface RouteFilterRuleListResult {
  /** URL to get the next set of results. */
  readonly nextLink?: string;
  /** Route filter rules of the page. */
  readonly value?: readonly RouteFilterRule[];
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to `2019-02-01`). */
  apiVersion?: string;
  /** Default Azure subscription id used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** Bearer token, or an async provider refreshing it on every request. */
  accessToken?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for retryable statuses and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Upper bound of a single backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Maximum number of in-flight requests (default 8). */
  maxConcurrentRequests?: number;
  /** Sliding-window request budget per second (default 50). */
  maxRequestsPerSecond?: number;
  /** Poll interval while awaiting a long-running operation (default 500). */
  pollIntervalMs?: number;
  /** Deadline while awaiting a long-running operation (default 60000). */
  pollTimeoutMs?: number;
  /** Clock used for backoff and throttling (default `Date.now`). */
  now?: () => number;
  /** Sleep implementation used for backoff and polling. */
  sleep?: (ms: number) => Promise<void>;
}

/** Per-call options shared by every operation. */
export interface CallOptions {
  /** Overrides the client `subscriptionId`. */
  subscriptionId?: string;
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
  /** Waits for Azure long-running operations to finish (mutations only). */
  waitForCompletion?: boolean;
}

/** Per-call arguments: path placeholders, query values and an optional body. */
export interface InvokeParams extends CallOptions {
  resourceGroupName?: string;
  routeFilterName?: string;
  ruleName?: string;
  expand?: string;
  body?: unknown;
}

/** Parameters of `RouteFilters_List`. */
export type RouteFilterListParams = CallOptions;

/** Parameters of `RouteFilters_ListByResourceGroup`. */
export interface RouteFilterListByResourceGroupParams extends CallOptions {
  resourceGroupName: string;
}

/** Parameters addressing a single route filter. */
export interface RouteFilterScopedParams extends CallOptions {
  resourceGroupName: string;
  routeFilterName: string;
}

/** Parameters of `RouteFilters_Get`. */
export interface RouteFilterGetParams extends RouteFilterScopedParams {
  /** Expands referenced express route bgp peering resources. */
  expand?: string;
}

/** Parameters of `RouteFilters_CreateOrUpdate`. */
export interface RouteFilterCreateOrUpdateParams extends RouteFilterScopedParams {
  body: RouteFilter;
}

/** Parameters of `RouteFilters_Update`. */
export interface RouteFilterUpdateParams extends RouteFilterScopedParams {
  body: PatchRouteFilter;
}

/** Parameters of `RouteFilterRules_ListByRouteFilter`. */
export type RouteFilterRuleListParams = RouteFilterScopedParams;

/** Parameters addressing a single route filter rule. */
export interface RouteFilterRuleScopedParams extends RouteFilterScopedParams {
  ruleName: string;
}

/** Parameters of `RouteFilterRules_CreateOrUpdate`. */
export interface RouteFilterRuleCreateOrUpdateParams extends RouteFilterRuleScopedParams {
  body: RouteFilterRule;
}

/** Parameters of `RouteFilterRules_Update`. */
export interface RouteFilterRuleUpdateParams extends RouteFilterRuleScopedParams {
  body: PatchRouteFilterRule;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;
  readonly requestId: string | undefined;

  constructor(
    message: string,
    status: number,
    body: unknown,
    code?: string,
    requestId?: string
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.code = code;
    this.requestId = requestId;
  }
}

const SUB = "/subscriptions/{subscriptionId}";
const NET = "/providers/Microsoft.Network/routeFilters";
const RG = "/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters";
const RF = SUB + RG;
const RFN = RF + "/{routeFilterName}";
const RFR = RFN + "/routeFilterRules";
const RRN = RFR + "/{ruleName}";

type Route = readonly [method: string, path: string, operationId: string, sdkMethod: string];

const ROUTES: readonly Route[] = [
  ["GET", SUB + NET, "RouteFilters_List", "listRouteFilters"],
  ["GET", RF, "RouteFilters_ListByResourceGroup", "listRouteFiltersByResourceGroup"],
  ["DELETE", RFN, "RouteFilters_Delete", "deleteRouteFilter"],
  ["GET", RFN, "RouteFilters_Get", "getRouteFilter"],
  ["PATCH", RFN, "RouteFilters_Update", "updateRouteFilter"],
  ["PUT", RFN, "RouteFilters_CreateOrUpdate", "createOrUpdateRouteFilter"],
  ["GET", RFR, "RouteFilterRules_ListByRouteFilter", "listRouteFilterRules"],
  ["DELETE", RRN, "RouteFilterRules_Delete", "deleteRouteFilterRule"],
  ["GET", RRN, "RouteFilterRules_Get", "getRouteFilterRule"],
  ["PATCH", RRN, "RouteFilterRules_Update", "updateRouteFilterRule"],
  ["PUT", RRN, "RouteFilterRules_CreateOrUpdate", "createOrUpdateRouteFilterRule"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(
  ([method, path, operationId, sdkMethod]) => ({ method, path, operationId, sdkMethod })
);

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2019-02-01";
const RETRYABLE = new Set<number>([408, 429, 500, 502, 503, 504]);
const PENDING = new Set<string>(["Accepted", "Creating", "Deleting", "InProgress", "Updating"]);
const DANGEROUS_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const TOKEN_PATTERN = /[A-Za-z0-9._~+/=-]{16,}/g;
const CONTROL = /[\u0000-\u001f\u007f]/;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isRec(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function safe(v: string, name: string): string {
  if (/[\r\n]/.test(v)) {
    throw new Error(`Invalid CRLF sequence in header ${name}`);
  }
  return v;
}

/**
 * Encodes one path parameter, refusing percent-encoded traversal payloads
 * (`%2e%2e`, `%2f`, `%5c`), control characters and bare dot segments.
 */
export function safeSegment(value: string, name: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (CONTROL.test(value)) {
    throw new Error(`Invalid path parameter ${name}: control characters rejected`);
  }
  if (value === "." || value === "..") {
    throw new Error(`Invalid path parameter ${name}: dot segments rejected`);
  }
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    decoded = value;
  }
  const encoded = decoded !== value;
  if (
    CONTROL.test(decoded) ||
    (encoded && (decoded.includes("/") || decoded.includes("\\") || decoded.includes("..")))
  ) {
    throw new Error(`Invalid path parameter ${name}: traversal sequence rejected`);
  }
  return encodeURIComponent(value);
}

function sameOrigin(target: URL, base: string): URL {
  if (target.protocol !== "https:" && target.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${target.protocol}`);
  }
  const expected = new URL(base);
  if (
    target.origin !== expected.origin ||
    target.username.length > 0 ||
    target.password.length > 0
  ) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return target;
}

function redact(text: string, secrets: readonly (string | undefined)[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out.replace(TOKEN_PATTERN, "[redacted]");
}

/** Copies a JSON value while dropping prototype-polluting keys and deep nesting. */
export function sanitizeJson(value: unknown, depth = 0, maxDepth = 32): unknown {
  if (depth > maxDepth) {
    throw new Error("Payload nesting depth exceeded");
  }
  if (Array.isArray(value)) {
    return value.slice(0, 2048).map((item) => sanitizeJson(item, depth + 1, maxDepth));
  }
  if (!isRec(value)) {
    return value;
  }
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value)) {
    if (DANGEROUS_KEYS.has(key)) {
      throw new Error(`Prototype pollution key rejected: ${key}`);
    }
    out[key] = sanitizeJson(value[key], depth + 1, maxDepth);
  }
  return out;
}

async function readJson(res: Response): Promise<unknown> {
  const text = await res.text();
  if (text.trim().length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ApiError("Malformed JSON response", res.status, text);
  }
}

type Params = Record<string, string | undefined>;
type Op = (params: InvokeParams) => Promise<unknown>;

/**
 * Typed client for the Azure Network Route Filters API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "sub", accessToken: token });
 * const filters = await client.listRouteFilters();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;

  private readonly tk: string | (() => string | Promise<string>) | undefined;
  private readonly hd: Readonly<Record<string, string>>;
  private readonly fx: FetchLike;
  private readonly tm: number;
  private readonly mr: number;
  private readonly bd: number;
  private readonly md: number;
  private readonly pm: number;
  private readonly pt: number;
  private readonly nw: () => number;
  private readonly sl: (ms: number) => Promise<void>;
  private readonly ps: number;
  private readonly cap: number;
  private readonly q: Array<() => void> = [];
  private readonly st: number[] = [];
  private live = 0;
  private refresh: Promise<string> | undefined;

  constructor(o: ClientOptions = {}) {
    this.baseUrl = (o.baseUrl ?? BASE_URL).replace(/\/+$/, "");
    this.apiVersion = o.apiVersion ?? API_VERSION;
    this.subscriptionId = o.subscriptionId;
    this.tk = o.accessToken;
    this.hd = Object.fromEntries(
      Object.entries(o.headers ?? {}).filter(([key]) => !DANGEROUS_KEYS.has(key))
    );
    this.fx = o.fetch ?? globalThis.fetch;
    this.tm = o.timeoutMs ?? 30_000;
    this.mr = o.maxRetries ?? 2;
    this.bd = o.baseDelayMs ?? 100;
    this.md = o.maxDelayMs ?? 2_000;
    this.pm = o.pollIntervalMs ?? 500;
    this.pt = o.pollTimeoutMs ?? 60_000;
    this.nw = o.now ?? Date.now;
    this.sl = o.sleep ?? sleep;
    this.ps = Math.max(1, Math.floor(o.maxRequestsPerSecond ?? 50));
    this.cap = Math.max(1, Math.floor(o.maxConcurrentRequests ?? 8));
    const ops = this as unknown as Record<string, Op>;
    for (const [method, path, , name] of ROUTES) {
      ops[name] = (p: InvokeParams = {}) => this.invoke(method, path, p);
    }
  }

  /** Builds a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Params = {}, query: Record<string, QueryValue> = {}): URL {
    const base = new URL(this.baseUrl);
    const expanded = path.replace(/\{([^}]+)\}/g, (_m: string, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return safeSegment(value, name);
    });
    const url = sameOrigin(new URL(expanded, base), this.baseUrl);
    for (const [key, value] of Object.entries(query)) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error(`Prototype pollution key rejected: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private invoke(method: string, path: string, a: InvokeParams): Promise<unknown> {
    return this.send(
      method,
      path,
      {
        subscriptionId: a.subscriptionId ?? this.subscriptionId ?? "",
        resourceGroupName: a.resourceGroupName,
        routeFilterName: a.routeFilterName,
        ruleName: a.ruleName,
      },
      { "api-version": a.apiVersion ?? this.apiVersion, $expand: a.expand },
      a
    );
  }

  /** Resolves the bearer token, coalescing concurrent refreshes into one call. */
  private async token(): Promise<string | undefined> {
    const source = this.tk;
    if (source === undefined) {
      return undefined;
    }
    if (typeof source === "string") {
      return source;
    }
    const pending = this.refresh;
    if (pending !== undefined) {
      return pending;
    }
    const started: Promise<string> = Promise.resolve().then(() => source());
    this.refresh = started;
    try {
      return await started;
    } finally {
      if (this.refresh === started) {
        this.refresh = undefined;
      }
    }
  }

  private headers(
    token: string | undefined,
    extra: Record<string, string | undefined> = {}
  ): Headers {
    const out = new Headers();
    for (const [key, value] of Object.entries(this.hd)) {
      out.set(safe(key, "header name"), safe(value, key));
    }
    for (const [key, value] of Object.entries(extra)) {
      if (value !== undefined && value !== "") {
        out.set(key, safe(value, key));
      }
    }
    out.set("Accept", "application/json");
    if (token !== undefined && token.length > 0) {
      out.set("Authorization", `Bearer ${safe(token, "accessToken")}`);
    }
    return out;
  }

  private secrets(token: string | undefined): readonly (string | undefined)[] {
    const raw = typeof this.tk === "string" ? this.tk : undefined;
    return [token, raw];
  }

  private async send<T>(
    method: string,
    path: string,
    pp: Params,
    query: Record<string, QueryValue>,
    a: InvokeParams
  ): Promise<T> {
    const url = this.buildUrl(path, pp, query);
    const token = await this.token();
    const headers = this.headers(token);
    const body = a.body === undefined ? undefined : JSON.stringify(sanitizeJson(a.body));
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    let res = await this.execute(method, url, headers, body, a.signal);
    if (!res.ok) {
      throw await this.failure(res, method, url.pathname, token);
    }
    if (res.status === 202 && a.waitForCompletion === true) {
      await this.awaitOperation(res, headers, a.signal, token);
      if (method === "DELETE") {
        return undefined as T;
      }
      res = await this.execute("GET", url, headers, undefined, a.signal);
      if (!res.ok) {
        throw await this.failure(res, "GET", url.pathname, token);
      }
    }
    if (method === "DELETE" || res.status === 204) {
      await res.body?.cancel();
      return undefined as T;
    }
    return (await readJson(res)) as T;
  }

  private async acquire(): Promise<() => void> {
    if (this.live < this.cap) {
      this.live += 1;
    } else {
      await new Promise<void>((resolve) => {
        this.q.push(resolve);
      });
    }
    let done = false;
    return () => {
      if (done) {
        return;
      }
      done = true;
      const next = this.q.shift();
      if (next === undefined) {
        this.live -= 1;
      } else {
        next();
      }
    };
  }

  private async throttle(): Promise<void> {
    for (;;) {
      const now = this.nw();
      while (this.st.length > 0 && now - (this.st[0] ?? now) >= 1000) {
        this.st.shift();
      }
      if (this.st.length < this.ps) {
        this.st.push(now);
        return;
      }
      await this.sl(Math.max(1, 1000 - (now - (this.st[0] ?? now))));
    }
  }

  private async execute(
    method: string,
    url: URL,
    headers: Headers,
    body: string | undefined,
    signal: AbortSignal | undefined
  ): Promise<Response> {
    for (let attempt = 0; ; attempt += 1) {
      await this.throttle();
      const release = await this.acquire();
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.tm);
        const forward = (): void => controller.abort();
        if (signal !== undefined) {
          if (signal.aborted) {
            controller.abort();
          } else {
            signal.addEventListener("abort", forward, { once: true });
          }
        }
        try {
          const init: RequestInit = { method, headers, signal: controller.signal };
          if (body !== undefined) {
            init.body = body;
          }
          const res = await this.fx(url, init);
          if (RETRYABLE.has(res.status) && attempt < this.mr) {
            const delay = this.retryDelay(res, attempt);
            await res.body?.cancel();
            await this.sl(delay);
            continue;
          }
          return res;
        } catch (error) {
          if (signal?.aborted === true || controller.signal.aborted || attempt >= this.mr) {
            throw error;
          }
          await this.sl(this.backoff(attempt));
        } finally {
          clearTimeout(timer);
          signal?.removeEventListener("abort", forward);
        }
      } finally {
        release();
      }
    }
  }

  private backoff(attempt: number): number {
    const ms = Math.min(this.md, this.bd * 2 ** attempt);
    return Math.max(1, Math.round(ms * (0.5 + Math.random() / 2)));
  }

  private retryDelay(res: Response, attempt: number): number {
    const value = res.headers.get("Retry-After");
    if (value !== null) {
      const seconds = Number(value);
      if (Number.isFinite(seconds) && seconds >= 0) {
        return Math.min(this.md, Math.round(seconds * 1000));
      }
      const date = Date.parse(value);
      if (!Number.isNaN(date)) {
        return Math.min(this.md, Math.max(0, date - this.nw()));
      }
    }
    return this.backoff(attempt);
  }

  private async awaitOperation(
    res: Response,
    headers: Headers,
    signal: AbortSignal | undefined,
    token: string | undefined
  ): Promise<void> {
    const location = res.headers.get("Azure-AsyncOperation") ?? res.headers.get("Location");
    await res.body?.cancel();
    if (location === null) {
      return;
    }
    const url = sameOrigin(new URL(location, this.baseUrl), this.baseUrl);
    const deadline = this.nw() + this.pt;
    for (;;) {
      if (this.nw() >= deadline) {
        throw new ApiError("Timed out waiting for the long-running operation", 408, undefined);
      }
      await this.sl(this.pm);
      const poll = await this.execute("GET", url, headers, undefined, signal);
      if (poll.status === 202) {
        await poll.body?.cancel();
        continue;
      }
      if (!poll.ok) {
        throw await this.failure(poll, "GET", url.pathname, token);
      }
      const payload = await readJson(poll);
      const status =
        isRec(payload) && typeof payload["status"] === "string" ? payload["status"] : "Succeeded";
      if (PENDING.has(status)) {
        continue;
      }
      if (status === "Failed" || status === "Canceled") {
        throw new ApiError(`Long-running operation ${status}`, poll.status, payload);
      }
      return;
    }
  }

  private async failure(
    res: Response,
    method: string,
    path: string,
    token: string | undefined
  ): Promise<ApiError> {
    const text = await res.text();
    let payload: unknown = text;
    if (text.length > 0) {
      try {
        payload = JSON.parse(text) as unknown;
      } catch {
        payload = text;
      }
    }
    const raw =
      isRec(payload) && typeof payload["message"] === "string"
        ? payload["message"]
        : `HTTP ${res.status} for ${method} ${path}`;
    const message = redact(raw, this.secrets(token));
    const code = isRec(payload) && typeof payload["code"] === "string" ? payload["code"] : undefined;
    return new ApiError(
      message,
      res.status,
      payload,
      code,
      res.headers.get("x-ms-request-id") ?? undefined
    );
  }
}

/** Typed operation surface generated from the route table at construction time. */
export interface OrchidClient {
  listRouteFilters(params?: RouteFilterListParams): Promise<RouteFilterListResult>;
  listRouteFiltersByResourceGroup(
    params: RouteFilterListByResourceGroupParams
  ): Promise<RouteFilterListResult>;
  deleteRouteFilter(params: RouteFilterScopedParams): Promise<void>;
  getRouteFilter(params: RouteFilterGetParams): Promise<RouteFilter>;
  updateRouteFilter(params: RouteFilterUpdateParams): Promise<RouteFilter>;
  createOrUpdateRouteFilter(params: RouteFilterCreateOrUpdateParams): Promise<RouteFilter>;
  listRouteFilterRules(params: RouteFilterRuleListParams): Promise<RouteFilterRuleListResult>;
  deleteRouteFilterRule(params: RouteFilterRuleScopedParams): Promise<void>;
  getRouteFilterRule(params: RouteFilterRuleScopedParams): Promise<RouteFilterRule>;
  updateRouteFilterRule(params: RouteFilterRuleUpdateParams): Promise<RouteFilterRule>;
  createOrUpdateRouteFilterRule(
    params: RouteFilterRuleCreateOrUpdateParams
  ): Promise<RouteFilterRule>;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
