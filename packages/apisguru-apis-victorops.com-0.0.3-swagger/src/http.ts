/**
 * HTTP runtime for the VictorOps SDK: the generic request pipeline, hostile
 * input defences and the typed method surface of {@link OrchidClient}.
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`).
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic JSON object used where the specification leaves a payload open. */
export type JsonObject = Record<string, unknown>;

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Arguments shared by every generated endpoint method. */
export interface CallParams {
  readonly path?: Readonly<Record<string, string | number>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** VictorOps API id, sent as the `X-VO-Api-Id` header. */
  apiId?: string;
  /** VictorOps API key, sent as the `X-VO-Api-Key` header. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Optional bearer-token source shared by all concurrent requests. */
  tokenProvider?: () => Promise<string>;
}

/** One installed operation: method, path, operationId and parameter flags. */
export interface Route {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly pathParams: readonly string[];
  readonly hasBody: boolean;
  readonly hasQuery: boolean;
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

/** Error thrown when hostile input is refused before any request is made. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

const BASE = "https://api.victorops.com";
const RETRY = /^(429|502|503|504)$/;
const PH = /\{([^}]+)\}/g;
const PROTO = new Set(["__proto__", "constructor", "prototype"]);
const CTRL = /[\r\n\u0000]/;
const HNAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Validate a header name, or a header value when one is given. */
function hdr(name: string, value?: string): string {
  if (!HNAME.test(name)) {
    throw new SecurityError("Bad header name");
  }
  if (value === undefined) {
    return name;
  }
  if (CTRL.test(value)) {
    throw new SecurityError("Invalid CRLF sequence");
  }
  return value;
}

/** Refuse absolute URLs, protocol-relative paths, dot segments and control characters. */
function safePath(path: string): void {
  let decoded = path;
  for (let pass = 0; pass < 4; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      throw new SecurityError("Bad percent-encoding");
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  for (const candidate of [path, decoded]) {
    if (CTRL.test(candidate)) {
      throw new SecurityError("Control characters in path");
    }
    const normalized = candidate.replace(/\\/g, "/");
    for (const segment of normalized.split("/")) {
      if (segment === ".." || segment === ".") {
        throw new SecurityError("Path traversal blocked");
      }
    }
    if (normalized.startsWith("//") || normalized.includes("//") || /:\/\/|^\w+:$/.test(normalized)) {
      throw new SecurityError("Absolute URL blocked");
    }
  }
}

/** Refuse prototype-polluting keys or absurdly large/deep structured values. */
function noProto(value: unknown, depth = 0, budget = { nodes: 0 }): void {
  if (depth > 32) {
    throw new SecurityError("Nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  budget.nodes += 1;
  if (budget.nodes > 5_000) {
    throw new SecurityError("Payload too large");
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      noProto(entry, depth + 1, budget);
    }
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (PROTO.has(key)) {
      throw new SecurityError("Forbidden key");
    }
    noProto(record[key], depth + 1, budget);
  }
}

/** Redact known secrets from any message that leaves the SDK. */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out.replace(/(X-VO-Api-Key\s*[:=]\s*)\S+/gi, "$1[redacted]");
}

/** Clone that drops `__proto__`/`constructor`/`prototype` keys. */
export function safeClone<T>(value: T): T {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => safeClone(entry)) as unknown as T;
  }
  const source = value as Record<string, unknown>;
  const target: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (!PROTO.has(key)) {
      target[key] = safeClone(source[key]);
    }
  }
  return target as unknown as T;
}

/** Path parameter names of a route template, in path order. */
export function params(template: string): string[] {
  return Array.from(template.matchAll(PH), (m) => m[1] ?? "");
}

/** Fill a path template, percent-encoding every value. */
function fill(template: string, values: Readonly<Record<string, string | number>>): string {
  return template.replace(PH, (_m: string, key: string): string => {
    const raw = Object.prototype.hasOwnProperty.call(values, key) ? values[key] : undefined;
    if (raw === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const value = String(raw);
    if (CTRL.test(value)) {
      throw new SecurityError("Control characters in path");
    }
    return encodeURIComponent(value);
  });
}

function serialize(body: unknown): string {
  let text: string;
  try {
    text = JSON.stringify(body) ?? "";
  } catch {
    throw new SecurityError("Body is not JSON-serializable");
  }
  if (text.length > 1_048_576) {
    throw new SecurityError("Body too large");
  }
  return text;
}

function parse(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for the VictorOps Public API.
 *
 * Every method maps 1:1 to an operation of the OpenAPI document and returns the
 * decoded JSON payload. Authentication headers (`X-VO-Api-Id`, `X-VO-Api-Key`)
 * are supplied by the constructor or per call.
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly cfg: Required<Omit<ClientOptions, "apiId" | "apiKey" | "headers" | "tokenProvider" | "baseUrl">>;
  private readonly apiId: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private inflight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    let parsed: URL;
    try {
      parsed = new URL(options.baseUrl ?? BASE);
    } catch {
      throw new SecurityError("Invalid base URL");
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new SecurityError(`Unsupported protocol: ${parsed.protocol}`);
    }
    if (parsed.username !== "" || parsed.password !== "") {
      throw new SecurityError("Credentials in base URL are not allowed");
    }
    this.baseUrl = parsed.origin;
    this.apiId = options.apiId;
    this.apiKey = options.apiKey;
    this.headers = safeClone(options.headers ?? {});
    this.tokenProvider = options.tokenProvider;
    this.cfg = {
      timeoutMs: options.timeoutMs ?? 15_000,
      maxRetries: options.maxRetries ?? 2,
      baseDelayMs: options.baseDelayMs ?? 50,
      fetch: options.fetch ?? globalThis.fetch,
    };
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const relative = path.startsWith("/") ? path : `/${path}`;
    safePath(relative);
    const url = new URL(this.baseUrl + relative);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new SecurityError(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.baseUrl || url.username !== "" || url.password !== "") {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (PROTO.has(key)) {
        throw new SecurityError("Forbidden query key");
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Auth headers for a request, honouring per-call overrides. */
  authHeaders(overrides?: Readonly<Record<string, string>>, token?: string): Headers {
    const h = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      h.set(hdr(key), hdr(key, value));
    }
    if (this.apiId !== undefined) {
      h.set("X-VO-Api-Id", hdr("X-VO-Api-Id", this.apiId));
    }
    if (this.apiKey !== undefined) {
      h.set("X-VO-Api-Key", hdr("X-VO-Api-Key", this.apiKey));
    }
    if (token !== undefined) {
      h.set("Authorization", hdr("Authorization", `Bearer ${token}`));
    }
    for (const [key, value] of Object.entries(overrides ?? {})) {
      const name = hdr(key);
      const lowered = name.toLowerCase();
      if (lowered === "authorization" || lowered === "x-vo-api-key" || lowered === "x-vo-api-id") {
        throw new SecurityError("Auth header overrides are not allowed");
      }
      h.set(name, hdr(name, value));
    }
    h.set("Accept", "application/json");
    return h;
  }

  /** Resolve a bearer token with single-flight semantics. */
  async getToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return undefined;
    }
    if (this.inflight === null) {
      this.inflight = this.tokenProvider().finally(() => {
        this.inflight = null;
      });
    }
    return this.inflight;
  }

  /** Low-level request helper used by every generated endpoint method. */
  async request<T>(method: string, path: string, params: CallParams = {}, options: RequestOptions = {}): Promise<T> {
    const { timeoutMs, maxRetries, baseDelayMs, fetch: fetchFn } = this.cfg;
    const secrets = [this.apiKey, this.apiId];
    const resolvedPath = fill(path, params.path ?? {});
    const url = this.buildUrl(resolvedPath, params.query);
    let body: string | undefined;
    if (params.body !== undefined) {
      noProto(params.body);
      body = serialize(safeClone(params.body));
    }

    for (let attempt = 0; ; attempt += 1) {
      const timeout = AbortSignal.timeout(timeoutMs);
      const signal = options.signal === undefined ? timeout : AbortSignal.any([options.signal, timeout]);
      try {
        const headers = this.authHeaders(params.headers, await this.getToken());
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const response = await fetchFn(url, { method, headers, signal, body });
        const parsed = parse(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRY.test(String(response.status)) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${resolvedPath}`, secrets),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof SecurityError || error instanceof ApiError) {
          throw error;
        }
        if (attempt < maxRetries) {
          await sleep(baseDelayMs * (attempt + 1));
          continue;
        }
        const raw = error instanceof Error ? error.message : String(error);
        throw new Error(redactSecrets(`${raw} (${method} ${resolvedPath})`, secrets));
      }
    }
  }
}

type Call = (this: OrchidClient, ...args: unknown[]) => Promise<unknown>;

/** Map positional method arguments onto the generic request helper. */
function dispatch(client: OrchidClient, route: Route, args: readonly unknown[]): Promise<unknown> {
  const { method, path, pathParams, hasBody, hasQuery } = route;
  const values: Record<string, string | number> = {};
  let index = 0;
  for (const name of pathParams) {
    values[name] = args[index] as string;
    index += 1;
  }
  const p: { path: Record<string, string | number>; query?: Readonly<Record<string, QueryValue>>; body?: unknown } = {
    path: values,
  };
  if (hasBody) {
    p.body = args[index];
    index += 1;
  }
  if (hasQuery) {
    p.query = args[index] as Readonly<Record<string, QueryValue>> | undefined;
    index += 1;
  }
  return client.request<unknown>(method, path, p, (args[index] as RequestOptions | undefined) ?? {});
}

/** Install one method per route on the client prototype. */
export function install(routes: readonly Route[]): void {
  const proto = OrchidClient.prototype as unknown as Record<string, Call>;
  for (const route of routes) {
    proto[route.operationId] = function (this: OrchidClient, ...args: unknown[]): Promise<unknown> {
      return dispatch(this, route, args);
    };
  }
}

/**
 * Typed method surface installed from the route table at module load.
 *
 * Argument order is always: path parameters (in path order), then the JSON
 * body when the operation defines one, then the query object when the
 * operation accepts one, then optional {@link RequestOptions}.
 */
export interface OrchidClient {
  getAlert(uuid: string, options?: RequestOptions): Promise<JsonObject>;
  getIncidents(options?: RequestOptions): Promise<JsonObject>;
  createIncident(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  ackIncidents(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  ackIncidentsByUser(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  resolveIncidentsByUser(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  rerouteIncidents(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  resolveIncidents(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  getMaintenanceMode(options?: RequestOptions): Promise<JsonObject>;
  startMaintenanceMode(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  endMaintenanceMode(maintenancemodeid: string, options?: RequestOptions): Promise<JsonObject>;
  getOnCallUsers(options?: RequestOptions): Promise<JsonObject>;
  listRoutingKeys(options?: RequestOptions): Promise<JsonObject>;
  listOverrides(options?: RequestOptions): Promise<JsonObject>;
  createOverride(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  deleteOverride(publicId: string, options?: RequestOptions): Promise<unknown>;
  getOverride(publicId: string, options?: RequestOptions): Promise<JsonObject>;
  listOverrideAssignments(publicId: string, options?: RequestOptions): Promise<JsonObject[]>;
  deleteOverrideAssignment(publicId: string, policySlug: string, options?: RequestOptions): Promise<JsonObject>;
  getOverrideAssignment(publicId: string, policySlug: string, options?: RequestOptions): Promise<JsonObject>;
  updateOverrideAssignment(
    publicId: string,
    policySlug: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject>;
  getEscalationPolicies(options?: RequestOptions): Promise<JsonObject>;
  getContactTypes(options?: RequestOptions): Promise<JsonObject>;
  getNotificationTypes(options?: RequestOptions): Promise<JsonObject>;
  getTimeoutTypes(options?: RequestOptions): Promise<JsonObject>;
  takeOnCallForPolicy(policy: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  getUserPagingPolicy(username: string, options?: RequestOptions): Promise<JsonObject>;
  createPagingPolicyStep(username: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  getPagingPolicyStep(username: string, step: number, options?: RequestOptions): Promise<JsonObject>;
  createPagingPolicyStepRule(
    username: string,
    step: number,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject>;
  updatePagingPolicyStep(
    username: string,
    step: number,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject>;
  deletePagingPolicyStepRule(
    username: string,
    step: number,
    rule: number,
    options?: RequestOptions
  ): Promise<JsonObject>;
  getPagingPolicyStepRule(
    username: string,
    step: number,
    rule: number,
    options?: RequestOptions
  ): Promise<JsonObject>;
  updatePagingPolicyStepRule(
    username: string,
    step: number,
    rule: number,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject>;
  listTeams(options?: RequestOptions): Promise<JsonObject[]>;
  addTeam(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  removeTeam(team: string, options?: RequestOptions): Promise<unknown>;
  getTeam(team: string, options?: RequestOptions): Promise<JsonObject>;
  updateTeam(team: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  getTeamAdmins(team: string, options?: RequestOptions): Promise<JsonObject>;
  listTeamMembers(team: string, options?: RequestOptions): Promise<JsonObject>;
  addTeamMember(team: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  removeTeamMember(team: string, user: string, body: JsonObject, options?: RequestOptions): Promise<unknown>;
  getTeamOnCallSchedule(
    team: string,
    query?: Readonly<Record<string, QueryValue>>,
    options?: RequestOptions
  ): Promise<JsonObject>;
  takeOnCallForTeam(team: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  getTeamPolicies(team: string, options?: RequestOptions): Promise<JsonObject>;
  listUsers(options?: RequestOptions): Promise<JsonObject>;
  addUser(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  removeUser(user: string, body: JsonObject, options?: RequestOptions): Promise<unknown>;
  getUser(user: string, options?: RequestOptions): Promise<JsonObject>;
  updateUser(user: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  getContactMethods(user: string, options?: RequestOptions): Promise<JsonObject>;
  getContactDevices(user: string, options?: RequestOptions): Promise<JsonObject[]>;
  deleteContactDevice(user: string, contactId: string, options?: RequestOptions): Promise<JsonObject>;
  getContactDevice(user: string, contactId: string, options?: RequestOptions): Promise<JsonObject[]>;
  updateContactDevice(user: string, contactId: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  getContactEmails(user: string, options?: RequestOptions): Promise<JsonObject[]>;
  createContactEmail(user: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  deleteContactEmail(user: string, contactId: string, options?: RequestOptions): Promise<JsonObject>;
  getContactEmail(user: string, contactId: string, options?: RequestOptions): Promise<JsonObject[]>;
  getContactPhones(user: string, options?: RequestOptions): Promise<JsonObject[]>;
  createContactPhone(user: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  deleteContactPhone(user: string, contactId: string, options?: RequestOptions): Promise<JsonObject>;
  getContactPhone(user: string, contactId: string, options?: RequestOptions): Promise<JsonObject[]>;
  getUserOnCallSchedule(
    user: string,
    query?: Readonly<Record<string, QueryValue>>,
    options?: RequestOptions
  ): Promise<JsonObject[]>;
  getUserPolicies(user: string, options?: RequestOptions): Promise<JsonObject>;
  getUserTeams(user: string, options?: RequestOptions): Promise<JsonObject>;
  getTeamOnCallScheduleV2(
    team: string,
    query?: Readonly<Record<string, QueryValue>>,
    options?: RequestOptions
  ): Promise<JsonObject>;
  getUserOnCallScheduleV2(
    user: string,
    query?: Readonly<Record<string, QueryValue>>,
    options?: RequestOptions
  ): Promise<JsonObject>;
  searchIncidents(query?: Readonly<Record<string, QueryValue>>, options?: RequestOptions): Promise<JsonObject[]>;
  getTeamShiftChanges(
    team: string,
    query?: Readonly<Record<string, QueryValue>>,
    options?: RequestOptions
  ): Promise<JsonObject>;
  searchIncidentsV2(query?: Readonly<Record<string, QueryValue>>, options?: RequestOptions): Promise<JsonObject>;
}
