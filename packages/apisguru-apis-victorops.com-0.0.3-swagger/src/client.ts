/**
 * Zero-dependency TypeScript SDK for the VictorOps Public API
 * (`apisguru-apis-victorops.com-0.0.3-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The 72 OpenAPI operations are described by one compact route table; the
 * typed method surface is declared as a TypeScript interface merged into
 * {@link OrchidClient}, and the runtime methods are installed from the table.
 *
 * Hardened against hostile input: origin pinning (SSRF), dot-segment path
 * traversal, prototype pollution, CRLF/header injection, oversized or deeply
 * nested payloads, concurrent token refresh races and secret leakage in errors.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * `[method, path, operationId, flags]` where flags is a subset of:
 * `b` (JSON request body), `q` (query string).
 */
type Route = readonly [method: string, path: string, operationId: string, flags: string];

const ROUTES: readonly Route[] = [
  ["GET", "/api-public/v1/alerts/{uuid}", "getAlert", ""],
  ["GET", "/api-public/v1/incidents", "getIncidents", ""],
  ["POST", "/api-public/v1/incidents", "createIncident", "b"],
  ["PATCH", "/api-public/v1/incidents/ack", "ackIncidents", "b"],
  ["PATCH", "/api-public/v1/incidents/byUser/ack", "ackIncidentsByUser", "b"],
  ["PATCH", "/api-public/v1/incidents/byUser/resolve", "resolveIncidentsByUser", "b"],
  ["POST", "/api-public/v1/incidents/reroute", "rerouteIncidents", "b"],
  ["PATCH", "/api-public/v1/incidents/resolve", "resolveIncidents", "b"],
  ["GET", "/api-public/v1/maintenancemode", "getMaintenanceMode", ""],
  ["POST", "/api-public/v1/maintenancemode/start", "startMaintenanceMode", "b"],
  ["PUT", "/api-public/v1/maintenancemode/{maintenancemodeid}/end", "endMaintenanceMode", ""],
  ["GET", "/api-public/v1/oncall/current", "getOnCallUsers", ""],
  ["GET", "/api-public/v1/org/routing-keys", "listRoutingKeys", ""],
  ["GET", "/api-public/v1/overrides", "listOverrides", ""],
  ["POST", "/api-public/v1/overrides", "createOverride", "b"],
  ["DELETE", "/api-public/v1/overrides/{publicId}", "deleteOverride", ""],
  ["GET", "/api-public/v1/overrides/{publicId}", "getOverride", ""],
  ["GET", "/api-public/v1/overrides/{publicId}/assignments", "listOverrideAssignments", ""],
  ["DELETE", "/api-public/v1/overrides/{publicId}/assignments/{policySlug}", "deleteOverrideAssignment", ""],
  ["GET", "/api-public/v1/overrides/{publicId}/assignments/{policySlug}", "getOverrideAssignment", ""],
  ["PUT", "/api-public/v1/overrides/{publicId}/assignments/{policySlug}", "updateOverrideAssignment", "b"],
  ["GET", "/api-public/v1/policies", "getEscalationPolicies", ""],
  ["GET", "/api-public/v1/policies/types/contacts", "getContactTypes", ""],
  ["GET", "/api-public/v1/policies/types/notifications", "getNotificationTypes", ""],
  ["GET", "/api-public/v1/policies/types/timeouts", "getTimeoutTypes", ""],
  ["PATCH", "/api-public/v1/policies/{policy}/oncall/user", "takeOnCallForPolicy", "b"],
  ["GET", "/api-public/v1/profile/{username}/policies", "getUserPagingPolicy", ""],
  ["POST", "/api-public/v1/profile/{username}/policies", "createPagingPolicyStep", "b"],
  ["GET", "/api-public/v1/profile/{username}/policies/{step}", "getPagingPolicyStep", ""],
  ["POST", "/api-public/v1/profile/{username}/policies/{step}", "createPagingPolicyStepRule", "b"],
  ["PUT", "/api-public/v1/profile/{username}/policies/{step}", "updatePagingPolicyStep", "b"],
  ["DELETE", "/api-public/v1/profile/{username}/policies/{step}/{rule}", "deletePagingPolicyStepRule", ""],
  ["GET", "/api-public/v1/profile/{username}/policies/{step}/{rule}", "getPagingPolicyStepRule", ""],
  ["PUT", "/api-public/v1/profile/{username}/policies/{step}/{rule}", "updatePagingPolicyStepRule", "b"],
  ["GET", "/api-public/v1/team", "listTeams", ""],
  ["POST", "/api-public/v1/team", "addTeam", "b"],
  ["DELETE", "/api-public/v1/team/{team}", "removeTeam", ""],
  ["GET", "/api-public/v1/team/{team}", "getTeam", ""],
  ["PUT", "/api-public/v1/team/{team}", "updateTeam", "b"],
  ["GET", "/api-public/v1/team/{team}/admins", "getTeamAdmins", ""],
  ["GET", "/api-public/v1/team/{team}/members", "listTeamMembers", ""],
  ["POST", "/api-public/v1/team/{team}/members", "addTeamMember", "b"],
  ["DELETE", "/api-public/v1/team/{team}/members/{user}", "removeTeamMember", "b"],
  ["GET", "/api-public/v1/team/{team}/oncall/schedule", "getTeamOnCallSchedule", "q"],
  ["PATCH", "/api-public/v1/team/{team}/oncall/user", "takeOnCallForTeam", "b"],
  ["GET", "/api-public/v1/team/{team}/policies", "getTeamPolicies", ""],
  ["GET", "/api-public/v1/user", "listUsers", ""],
  ["POST", "/api-public/v1/user", "addUser", "b"],
  ["DELETE", "/api-public/v1/user/{user}", "removeUser", "b"],
  ["GET", "/api-public/v1/user/{user}", "getUser", ""],
  ["PUT", "/api-public/v1/user/{user}", "updateUser", "b"],
  ["GET", "/api-public/v1/user/{user}/contact-methods", "getContactMethods", ""],
  ["GET", "/api-public/v1/user/{user}/contact-methods/devices", "getContactDevices", ""],
  ["DELETE", "/api-public/v1/user/{user}/contact-methods/devices/{contactId}", "deleteContactDevice", ""],
  ["GET", "/api-public/v1/user/{user}/contact-methods/devices/{contactId}", "getContactDevice", ""],
  ["PUT", "/api-public/v1/user/{user}/contact-methods/devices/{contactId}", "updateContactDevice", "b"],
  ["GET", "/api-public/v1/user/{user}/contact-methods/emails", "getContactEmails", ""],
  ["POST", "/api-public/v1/user/{user}/contact-methods/emails", "createContactEmail", "b"],
  ["DELETE", "/api-public/v1/user/{user}/contact-methods/emails/{contactId}", "deleteContactEmail", ""],
  ["GET", "/api-public/v1/user/{user}/contact-methods/emails/{contactId}", "getContactEmail", ""],
  ["GET", "/api-public/v1/user/{user}/contact-methods/phones", "getContactPhones", ""],
  ["POST", "/api-public/v1/user/{user}/contact-methods/phones", "createContactPhone", "b"],
  ["DELETE", "/api-public/v1/user/{user}/contact-methods/phones/{contactId}", "deleteContactPhone", ""],
  ["GET", "/api-public/v1/user/{user}/contact-methods/phones/{contactId}", "getContactPhone", ""],
  ["GET", "/api-public/v1/user/{user}/oncall/schedule", "getUserOnCallSchedule", "q"],
  ["GET", "/api-public/v1/user/{user}/policies", "getUserPolicies", ""],
  ["GET", "/api-public/v1/user/{user}/teams", "getUserTeams", ""],
  ["GET", "/api-public/v2/team/{team}/oncall/schedule", "getTeamOnCallScheduleV2", "q"],
  ["GET", "/api-public/v2/user/{user}/oncall/schedule", "getUserOnCallScheduleV2", "q"],
  ["GET", "/api-reporting/v1/incidents", "searchIncidents", "q"],
  ["GET", "/api-reporting/v1/team/{team}/oncall/log", "getTeamShiftChanges", "q"],
  ["GET", "/api-reporting/v2/incidents", "searchIncidentsV2", "q"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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
  /**
   * Optional bearer-token source. Concurrent requests share a single
   * in-flight refresh (single-flight), so a token is never minted twice.
   */
  tokenProvider?: () => Promise<string>;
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

const DEFAULT_BASE_URL = "https://api.victorops.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PLACEHOLDER = /\{([^}]+)\}/g;
const PROTO_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_DEPTH = 32;
const MAX_NODES = 5_000;
const MAX_PAYLOAD = 1_048_576;
const CONTROL = /[\r\n\u0000]/;
const SCHEME_ANYWHERE = /[a-z][a-z0-9+.-]*:\/\//i;

function sanitizeHeaderValue(value: string): string {
  if (CONTROL.test(value)) {
    throw new SecurityError("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizeHeaderName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new SecurityError("Invalid header name");
  }
  return name;
}

/** Fully percent-decode a path, refusing malformed encodings. */
function decodeFully(text: string): string {
  let decoded = text;
  for (let pass = 0; pass < 4; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      throw new SecurityError("Malformed percent-encoding in request path");
    }
    if (next === decoded) {
      return decoded;
    }
    decoded = next;
  }
  return decoded;
}

/**
 * Refuse absolute URLs, protocol-relative paths, dot segments and control
 * characters, checked both on the raw path and on its fully decoded form so
 * `%2e%2e`, `..%2f` and `%2F%2F` cannot smuggle a host override through.
 */
function assertSafePath(resolved: string): void {
  if (CONTROL.test(resolved)) {
    throw new SecurityError("Control characters in request path");
  }
  const decoded = decodeFully(resolved);
  if (CONTROL.test(decoded)) {
    throw new SecurityError("Control characters in request path");
  }
  for (const candidate of [resolved, decoded]) {
    const normalized = candidate.replace(/\\/g, "/");
    if (normalized.startsWith("//") || normalized.includes("//") || SCHEME_ANYWHERE.test(normalized)) {
      throw new SecurityError("Absolute URL in request path blocked");
    }
    for (const segment of normalized.split("/")) {
      if (segment === ".." || segment === ".") {
        throw new SecurityError("Path traversal blocked");
      }
    }
  }
}

/** Refuse prototype-polluting keys anywhere in a structured value. */
function assertNoProtoKeys(value: unknown, depth = 0, budget = { nodes: 0 }): void {
  if (depth > MAX_DEPTH) {
    throw new SecurityError("Payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  budget.nodes += 1;
  if (budget.nodes > MAX_NODES) {
    throw new SecurityError("Payload too large");
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      assertNoProtoKeys(entry, depth + 1, budget);
    }
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (PROTO_KEYS.has(key)) {
      throw new SecurityError("Prototype pollution key blocked");
    }
    assertNoProtoKeys(record[key], depth + 1, budget);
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
    if (PROTO_KEYS.has(key)) {
      continue;
    }
    target[key] = safeClone(source[key]);
  }
  return target as unknown as T;
}

/** Serialize and size-check a payload before sending it. */
function serializeBody(body: unknown): string {
  let text: string;
  try {
    text = JSON.stringify(body) ?? "";
  } catch {
    throw new SecurityError("Request body is not JSON-serializable");
  }
  if (text.length > MAX_PAYLOAD) {
    throw new SecurityError("Request body exceeds the maximum payload size");
  }
  return text;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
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

function fillPath(template: string, values: Readonly<Record<string, string | number>>): string {
  return template.replace(PLACEHOLDER, (_match: string, key: string): string => {
    const raw = Object.prototype.hasOwnProperty.call(values, key) ? values[key] : undefined;
    if (raw === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const value = String(raw);
    if (CONTROL.test(value)) {
      throw new SecurityError("Control characters in path parameter");
    }
    return encodeURIComponent(value);
  });
}

function pathParamNames(template: string): string[] {
  return Array.from(template.matchAll(PLACEHOLDER), (match) => match[1] ?? "");
}

/**
 * Typed client for the VictorOps Public API.
 *
 * Every method maps 1:1 to an operation of the OpenAPI document and returns the
 * decoded JSON payload. Authentication headers (`X-VO-Api-Id`, `X-VO-Api-Key`)
 * are supplied by the constructor or per call.
 *
 * @example
 * const client = new OrchidClient({ apiId: process.env.VO_API_ID, apiKey: process.env.VO_API_KEY });
 * const teams = await client.listTeams();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly apiId: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private inflightToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    let parsed: URL;
    try {
      parsed = new URL(options.baseUrl ?? DEFAULT_BASE_URL);
    } catch {
      throw new SecurityError("Invalid base URL");
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new SecurityError(`Unsupported protocol: ${parsed.protocol}`);
    }
    if (parsed.username !== "" || parsed.password !== "") {
      throw new SecurityError("Credentials in base URL are not allowed");
    }
    this.origin = parsed.origin;
    this.baseUrl = parsed.origin;
    this.apiId = options.apiId;
    this.apiKey = options.apiKey;
    this.headers = safeClone(options.headers ?? {});
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.tokenProvider = options.tokenProvider;
  }

  private secrets(): (string | undefined)[] {
    return [this.apiKey, this.apiId];
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const relative = path.startsWith("/") ? path : `/${path}`;
    assertSafePath(relative);
    const url = new URL(`${this.baseUrl}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new SecurityError(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin || url.username !== "" || url.password !== "") {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    if (url.pathname.split("/").some((segment) => segment === ".." || segment === ".")) {
      throw new SecurityError("Path traversal blocked");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (PROTO_KEYS.has(key)) {
        throw new SecurityError("Prototype pollution key blocked");
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Auth headers for a request, honouring per-call overrides. */
  authHeaders(overrides?: Readonly<Record<string, string>>, token?: string): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
    }
    if (this.apiId !== undefined) {
      headers.set("X-VO-Api-Id", sanitizeHeaderValue(this.apiId));
    }
    if (this.apiKey !== undefined) {
      headers.set("X-VO-Api-Key", sanitizeHeaderValue(this.apiKey));
    }
    if (token !== undefined) {
      headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
    }
    if (overrides !== undefined) {
      for (const [key, value] of Object.entries(overrides)) {
        const name = sanitizeHeaderName(key);
        const lowered = name.toLowerCase();
        if (lowered === "authorization" || lowered === "x-vo-api-key" || lowered === "x-vo-api-id") {
          throw new SecurityError("Auth header overrides are not allowed");
        }
        headers.set(name, sanitizeHeaderValue(value));
      }
    }
    headers.set("Accept", "application/json");
    return headers;
  }

  /**
   * Resolve a bearer token with single-flight semantics: every concurrent
   * caller shares the same in-flight refresh promise.
   */
  async getToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return undefined;
    }
    if (this.inflightToken === null) {
      this.inflightToken = this.tokenProvider().finally(() => {
        this.inflightToken = null;
      });
    }
    return this.inflightToken;
  }

  /** Low-level request helper used by every generated endpoint method. */
  async request<T>(method: string, path: string, params: CallParams = {}, options: RequestOptions = {}): Promise<T> {
    const resolvedPath = fillPath(path, params.path ?? {});
    const url = this.buildUrl(resolvedPath, params.query);
    let serializedBody: string | undefined;
    if (params.body !== undefined) {
      assertNoProtoKeys(params.body);
      serializedBody = serializeBody(safeClone(params.body));
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const token = await this.getToken();
        const headers = this.authHeaders(params.headers, token);
        if (serializedBody !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (serializedBody !== undefined) {
          init.body = serializedBody;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${resolvedPath}`, this.secrets()),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof SecurityError || error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw this.scrubError(error, method, resolvedPath);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw this.scrubError(lastError, method, resolvedPath);
    }
    throw new Error(redactSecrets(`Request failed: ${method} ${resolvedPath}`, this.secrets()));
  }

  /** Re-throw an error with every known secret removed from its message. */
  private scrubError(error: unknown, method: string, path: string): Error {
    const raw = error instanceof Error ? error.message : String(error);
    return new Error(redactSecrets(`${raw} (${method} ${path})`, this.secrets()));
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** One OpenAPI operation plus the metadata needed to build MCP tools. */
export interface RouteDescriptor extends EndpointSpec {
  /** Path parameter names, in path order. */
  readonly pathParams: readonly string[];
  /** Whether the operation accepts a JSON request body. */
  readonly hasBody: boolean;
  /** Whether the operation accepts query parameters. */
  readonly hasQuery: boolean;
}

/** Route table with parameter metadata (100% of the OpenAPI operations). */
export const SDK_ROUTES: readonly RouteDescriptor[] = ROUTES.map(([method, path, operationId, flags]) => ({
  method,
  path,
  operationId,
  pathParams: pathParamNames(path),
  hasBody: flags.includes("b"),
  hasQuery: flags.includes("q"),
}));

/**
 * Typed method surface installed from {@link ROUTES} at module load.
 *
 * Argument order is always: path parameters (in path order), then the JSON
 * body when the operation defines one, then the query object when the
 * operation accepts one, then optional {@link RequestOptions}.
 */
export interface OrchidClient {
  /** `GET /api-public/v1/alerts/{uuid}` — retrieve alert details. */
  getAlert(uuid: string, options?: RequestOptions): Promise<JsonObject>;
  /** `GET /api-public/v1/incidents` — current incident information. */
  getIncidents(options?: RequestOptions): Promise<JsonObject>;
  /** `POST /api-public/v1/incidents` — create a new incident. */
  createIncident(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  /** `PATCH /api-public/v1/incidents/ack` — acknowledge incidents. */
  ackIncidents(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  /** `PATCH /api-public/v1/incidents/byUser/ack` — acknowledge a user's incidents. */
  ackIncidentsByUser(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  /** `PATCH /api-public/v1/incidents/byUser/resolve` — resolve a user's incidents. */
  resolveIncidentsByUser(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  /** `POST /api-public/v1/incidents/reroute` — reroute incidents. */
  rerouteIncidents(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  /** `PATCH /api-public/v1/incidents/resolve` — resolve incidents. */
  resolveIncidents(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  /** `GET /api-public/v1/maintenancemode` — current maintenance mode state. */
  getMaintenanceMode(options?: RequestOptions): Promise<JsonObject>;
  /** `POST /api-public/v1/maintenancemode/start` — start maintenance mode. */
  startMaintenanceMode(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  /** `PUT /api-public/v1/maintenancemode/{maintenancemodeid}/end` — end maintenance mode. */
  endMaintenanceMode(maintenancemodeid: string, options?: RequestOptions): Promise<JsonObject>;
  /** `GET /api-public/v1/oncall/current` — on-call users and escalation policies. */
  getOnCallUsers(options?: RequestOptions): Promise<JsonObject>;
  /** `GET /api-public/v1/org/routing-keys` — routing keys with teams. */
  listRoutingKeys(options?: RequestOptions): Promise<JsonObject>;
  /** `GET /api-public/v1/overrides` — list scheduled overrides. */
  listOverrides(options?: RequestOptions): Promise<JsonObject>;
  /** `POST /api-public/v1/overrides` — create a scheduled override. */
  createOverride(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  /** `DELETE /api-public/v1/overrides/{publicId}` — delete a scheduled override. */
  deleteOverride(publicId: string, options?: RequestOptions): Promise<unknown>;
  /** `GET /api-public/v1/overrides/{publicId}` — get a scheduled override. */
  getOverride(publicId: string, options?: RequestOptions): Promise<JsonObject>;
  /** `GET /api-public/v1/overrides/{publicId}/assignments` — override assignments. */
  listOverrideAssignments(publicId: string, options?: RequestOptions): Promise<JsonObject[]>;
  /** `DELETE /api-public/v1/overrides/{publicId}/assignments/{policySlug}`. */
  deleteOverrideAssignment(publicId: string, policySlug: string, options?: RequestOptions): Promise<JsonObject>;
  /** `GET /api-public/v1/overrides/{publicId}/assignments/{policySlug}`. */
  getOverrideAssignment(publicId: string, policySlug: string, options?: RequestOptions): Promise<JsonObject>;
  /** `PUT /api-public/v1/overrides/{publicId}/assignments/{policySlug}`. */
  updateOverrideAssignment(
    publicId: string,
    policySlug: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject>;
  /** `GET /api-public/v1/policies` — escalation policy info. */
  getEscalationPolicies(options?: RequestOptions): Promise<JsonObject>;
  /** `GET /api-public/v1/policies/types/contacts` — available contact types. */
  getContactTypes(options?: RequestOptions): Promise<JsonObject>;
  /** `GET /api-public/v1/policies/types/notifications` — available notification types. */
  getNotificationTypes(options?: RequestOptions): Promise<JsonObject>;
  /** `GET /api-public/v1/policies/types/timeouts` — available timeout values. */
  getTimeoutTypes(options?: RequestOptions): Promise<JsonObject>;
  /** `PATCH /api-public/v1/policies/{policy}/oncall/user` — take on-call. */
  takeOnCallForPolicy(policy: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  /** `GET /api-public/v1/profile/{username}/policies` — user paging policy. */
  getUserPagingPolicy(username: string, options?: RequestOptions): Promise<JsonObject>;
  /** `POST /api-public/v1/profile/{username}/policies` — create a paging policy step. */
  createPagingPolicyStep(username: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  /** `GET /api-public/v1/profile/{username}/policies/{step}`. */
  getPagingPolicyStep(username: string, step: number, options?: RequestOptions): Promise<JsonObject>;
  /** `POST /api-public/v1/profile/{username}/policies/{step}` — create a rule. */
  createPagingPolicyStepRule(
    username: string,
    step: number,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject>;
  /** `PUT /api-public/v1/profile/{username}/policies/{step}` — update a step. */
  updatePagingPolicyStep(
    username: string,
    step: number,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject>;
  /** `DELETE /api-public/v1/profile/{username}/policies/{step}/{rule}`. */
  deletePagingPolicyStepRule(
    username: string,
    step: number,
    rule: number,
    options?: RequestOptions
  ): Promise<JsonObject>;
  /** `GET /api-public/v1/profile/{username}/policies/{step}/{rule}`. */
  getPagingPolicyStepRule(
    username: string,
    step: number,
    rule: number,
    options?: RequestOptions
  ): Promise<JsonObject>;
  /** `PUT /api-public/v1/profile/{username}/policies/{step}/{rule}` — update a rule. */
  updatePagingPolicyStepRule(
    username: string,
    step: number,
    rule: number,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject>;
  /** `GET /api-public/v1/team` — list teams. */
  listTeams(options?: RequestOptions): Promise<JsonObject[]>;
  /** `POST /api-public/v1/team` — add a team. */
  addTeam(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  /** `DELETE /api-public/v1/team/{team}` — remove a team. */
  removeTeam(team: string, options?: RequestOptions): Promise<unknown>;
  /** `GET /api-public/v1/team/{team}` — team details. */
  getTeam(team: string, options?: RequestOptions): Promise<JsonObject>;
  /** `PUT /api-public/v1/team/{team}` — update a team. */
  updateTeam(team: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  /** `GET /api-public/v1/team/{team}/admins` — team admins. */
  getTeamAdmins(team: string, options?: RequestOptions): Promise<JsonObject>;
  /** `GET /api-public/v1/team/{team}/members` — team members. */
  listTeamMembers(team: string, options?: RequestOptions): Promise<JsonObject>;
  /** `POST /api-public/v1/team/{team}/members` — add a team member. */
  addTeamMember(team: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  /** `DELETE /api-public/v1/team/{team}/members/{user}` — remove a team member. */
  removeTeamMember(team: string, user: string, body: JsonObject, options?: RequestOptions): Promise<unknown>;
  /** `GET /api-public/v1/team/{team}/oncall/schedule` (deprecated upstream). */
  getTeamOnCallSchedule(
    team: string,
    query?: Readonly<Record<string, QueryValue>>,
    options?: RequestOptions
  ): Promise<JsonObject>;
  /** `PATCH /api-public/v1/team/{team}/oncall/user` (deprecated upstream). */
  takeOnCallForTeam(team: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  /** `GET /api-public/v1/team/{team}/policies` — escalation policies for a team. */
  getTeamPolicies(team: string, options?: RequestOptions): Promise<JsonObject>;
  /** `GET /api-public/v1/user` — list users. */
  listUsers(options?: RequestOptions): Promise<JsonObject>;
  /** `POST /api-public/v1/user` — add a user. */
  addUser(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  /** `DELETE /api-public/v1/user/{user}` — remove a user. */
  removeUser(user: string, body: JsonObject, options?: RequestOptions): Promise<unknown>;
  /** `GET /api-public/v1/user/{user}` — user details. */
  getUser(user: string, options?: RequestOptions): Promise<JsonObject>;
  /** `PUT /api-public/v1/user/{user}` — update a user. */
  updateUser(user: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  /** `GET /api-public/v1/user/{user}/contact-methods`. */
  getContactMethods(user: string, options?: RequestOptions): Promise<JsonObject>;
  /** `GET /api-public/v1/user/{user}/contact-methods/devices`. */
  getContactDevices(user: string, options?: RequestOptions): Promise<JsonObject[]>;
  /** `DELETE /api-public/v1/user/{user}/contact-methods/devices/{contactId}`. */
  deleteContactDevice(user: string, contactId: string, options?: RequestOptions): Promise<JsonObject>;
  /** `GET /api-public/v1/user/{user}/contact-methods/devices/{contactId}`. */
  getContactDevice(user: string, contactId: string, options?: RequestOptions): Promise<JsonObject[]>;
  /** `PUT /api-public/v1/user/{user}/contact-methods/devices/{contactId}`. */
  updateContactDevice(
    user: string,
    contactId: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject>;
  /** `GET /api-public/v1/user/{user}/contact-methods/emails`. */
  getContactEmails(user: string, options?: RequestOptions): Promise<JsonObject[]>;
  /** `POST /api-public/v1/user/{user}/contact-methods/emails`. */
  createContactEmail(user: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  /** `DELETE /api-public/v1/user/{user}/contact-methods/emails/{contactId}`. */
  deleteContactEmail(user: string, contactId: string, options?: RequestOptions): Promise<JsonObject>;
  /** `GET /api-public/v1/user/{user}/contact-methods/emails/{contactId}`. */
  getContactEmail(user: string, contactId: string, options?: RequestOptions): Promise<JsonObject[]>;
  /** `GET /api-public/v1/user/{user}/contact-methods/phones`. */
  getContactPhones(user: string, options?: RequestOptions): Promise<JsonObject[]>;
  /** `POST /api-public/v1/user/{user}/contact-methods/phones`. */
  createContactPhone(user: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  /** `DELETE /api-public/v1/user/{user}/contact-methods/phones/{contactId}`. */
  deleteContactPhone(user: string, contactId: string, options?: RequestOptions): Promise<JsonObject>;
  /** `GET /api-public/v1/user/{user}/contact-methods/phones/{contactId}`. */
  getContactPhone(user: string, contactId: string, options?: RequestOptions): Promise<JsonObject[]>;
  /** `GET /api-public/v1/user/{user}/oncall/schedule` (deprecated upstream). */
  getUserOnCallSchedule(
    user: string,
    query?: Readonly<Record<string, QueryValue>>,
    options?: RequestOptions
  ): Promise<JsonObject[]>;
  /** `GET /api-public/v1/user/{user}/policies` — paging policies for a user. */
  getUserPolicies(user: string, options?: RequestOptions): Promise<JsonObject>;
  /** `GET /api-public/v1/user/{user}/teams` — team membership. */
  getUserTeams(user: string, options?: RequestOptions): Promise<JsonObject>;
  /** `GET /api-public/v2/team/{team}/oncall/schedule`. */
  getTeamOnCallScheduleV2(
    team: string,
    query?: Readonly<Record<string, QueryValue>>,
    options?: RequestOptions
  ): Promise<JsonObject>;
  /** `GET /api-public/v2/user/{user}/oncall/schedule`. */
  getUserOnCallScheduleV2(
    user: string,
    query?: Readonly<Record<string, QueryValue>>,
    options?: RequestOptions
  ): Promise<JsonObject>;
  /** `GET /api-reporting/v1/incidents` (deprecated upstream) — incident history. */
  searchIncidents(
    query?: Readonly<Record<string, QueryValue>>,
    options?: RequestOptions
  ): Promise<JsonObject[]>;
  /** `GET /api-reporting/v1/team/{team}/oncall/log` — shift changes for a team. */
  getTeamShiftChanges(
    team: string,
    query?: Readonly<Record<string, QueryValue>>,
    options?: RequestOptions
  ): Promise<JsonObject>;
  /** `GET /api-reporting/v2/incidents` — incident history. */
  searchIncidentsV2(
    query?: Readonly<Record<string, QueryValue>>,
    options?: RequestOptions
  ): Promise<JsonObject>;
}

type Dispatchable = (this: OrchidClient, ...args: unknown[]) => Promise<unknown>;

function dispatch(client: OrchidClient, route: Route, args: readonly unknown[]): Promise<unknown> {
  const [method, path, , flags] = route;
  const values: Record<string, string | number> = {};
  let index = 0;
  for (const name of pathParamNames(path)) {
    values[name] = args[index] as string;
    index += 1;
  }
  const params: {
    path: Record<string, string | number>;
    query?: Readonly<Record<string, QueryValue>>;
    body?: unknown;
  } = { path: values };
  if (flags.includes("b")) {
    params.body = args[index];
    index += 1;
  }
  if (flags.includes("q")) {
    params.query = args[index] as Readonly<Record<string, QueryValue>> | undefined;
    index += 1;
  }
  const options = args[index] as RequestOptions | undefined;
  return client.request<unknown>(method, path, params, options ?? {});
}

const prototype = OrchidClient.prototype as unknown as Record<string, Dispatchable>;

for (const route of ROUTES) {
  const operationId = route[2];
  prototype[operationId] = function (this: OrchidClient, ...args: unknown[]): Promise<unknown> {
    return dispatch(this, route, args);
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
