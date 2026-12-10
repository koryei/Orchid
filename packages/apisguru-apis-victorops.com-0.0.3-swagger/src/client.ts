/**
 * Zero-dependency TypeScript SDK for the VictorOps Public API
 * (`apisguru-apis-victorops.com-0.0.3-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/api-public/v1/alerts/{uuid}", operationId: "getAlert" },
  { method: "GET", path: "/api-public/v1/incidents", operationId: "getIncidents" },
  { method: "POST", path: "/api-public/v1/incidents", operationId: "createIncident" },
  { method: "PATCH", path: "/api-public/v1/incidents/ack", operationId: "ackIncidents" },
  { method: "PATCH", path: "/api-public/v1/incidents/byUser/ack", operationId: "ackIncidentsByUser" },
  { method: "PATCH", path: "/api-public/v1/incidents/byUser/resolve", operationId: "resolveIncidentsByUser" },
  { method: "POST", path: "/api-public/v1/incidents/reroute", operationId: "rerouteIncidents" },
  { method: "PATCH", path: "/api-public/v1/incidents/resolve", operationId: "resolveIncidents" },
  { method: "GET", path: "/api-public/v1/maintenancemode", operationId: "getMaintenanceMode" },
  { method: "POST", path: "/api-public/v1/maintenancemode/start", operationId: "startMaintenanceMode" },
  { method: "PUT", path: "/api-public/v1/maintenancemode/{maintenancemodeid}/end", operationId: "endMaintenanceMode" },
  { method: "GET", path: "/api-public/v1/oncall/current", operationId: "getOnCallUsers" },
  { method: "GET", path: "/api-public/v1/org/routing-keys", operationId: "listRoutingKeys" },
  { method: "GET", path: "/api-public/v1/overrides", operationId: "listOverrides" },
  { method: "POST", path: "/api-public/v1/overrides", operationId: "createOverride" },
  { method: "DELETE", path: "/api-public/v1/overrides/{publicId}", operationId: "deleteOverride" },
  { method: "GET", path: "/api-public/v1/overrides/{publicId}", operationId: "getOverride" },
  { method: "GET", path: "/api-public/v1/overrides/{publicId}/assignments", operationId: "listOverrideAssignments" },
  {
    method: "DELETE",
    path: "/api-public/v1/overrides/{publicId}/assignments/{policySlug}",
    operationId: "deleteOverrideAssignment",
  },
  {
    method: "GET",
    path: "/api-public/v1/overrides/{publicId}/assignments/{policySlug}",
    operationId: "getOverrideAssignment",
  },
  {
    method: "PUT",
    path: "/api-public/v1/overrides/{publicId}/assignments/{policySlug}",
    operationId: "updateOverrideAssignment",
  },
  { method: "GET", path: "/api-public/v1/policies", operationId: "getEscalationPolicies" },
  { method: "GET", path: "/api-public/v1/policies/types/contacts", operationId: "getContactTypes" },
  { method: "GET", path: "/api-public/v1/policies/types/notifications", operationId: "getNotificationTypes" },
  { method: "GET", path: "/api-public/v1/policies/types/timeouts", operationId: "getTimeoutTypes" },
  { method: "PATCH", path: "/api-public/v1/policies/{policy}/oncall/user", operationId: "takeOnCallForPolicy" },
  { method: "GET", path: "/api-public/v1/profile/{username}/policies", operationId: "getUserPagingPolicy" },
  { method: "POST", path: "/api-public/v1/profile/{username}/policies", operationId: "createPagingPolicyStep" },
  { method: "GET", path: "/api-public/v1/profile/{username}/policies/{step}", operationId: "getPagingPolicyStep" },
  {
    method: "POST",
    path: "/api-public/v1/profile/{username}/policies/{step}",
    operationId: "createPagingPolicyStepRule",
  },
  {
    method: "PUT",
    path: "/api-public/v1/profile/{username}/policies/{step}",
    operationId: "updatePagingPolicyStep",
  },
  {
    method: "DELETE",
    path: "/api-public/v1/profile/{username}/policies/{step}/{rule}",
    operationId: "deletePagingPolicyStepRule",
  },
  {
    method: "GET",
    path: "/api-public/v1/profile/{username}/policies/{step}/{rule}",
    operationId: "getPagingPolicyStepRule",
  },
  {
    method: "PUT",
    path: "/api-public/v1/profile/{username}/policies/{step}/{rule}",
    operationId: "updatePagingPolicyStepRule",
  },
  { method: "GET", path: "/api-public/v1/team", operationId: "listTeams" },
  { method: "POST", path: "/api-public/v1/team", operationId: "addTeam" },
  { method: "DELETE", path: "/api-public/v1/team/{team}", operationId: "removeTeam" },
  { method: "GET", path: "/api-public/v1/team/{team}", operationId: "getTeam" },
  { method: "PUT", path: "/api-public/v1/team/{team}", operationId: "updateTeam" },
  { method: "GET", path: "/api-public/v1/team/{team}/admins", operationId: "getTeamAdmins" },
  { method: "GET", path: "/api-public/v1/team/{team}/members", operationId: "listTeamMembers" },
  { method: "POST", path: "/api-public/v1/team/{team}/members", operationId: "addTeamMember" },
  { method: "DELETE", path: "/api-public/v1/team/{team}/members/{user}", operationId: "removeTeamMember" },
  { method: "GET", path: "/api-public/v1/team/{team}/oncall/schedule", operationId: "getTeamOnCallSchedule" },
  { method: "PATCH", path: "/api-public/v1/team/{team}/oncall/user", operationId: "takeOnCallForTeam" },
  { method: "GET", path: "/api-public/v1/team/{team}/policies", operationId: "getTeamPolicies" },
  { method: "GET", path: "/api-public/v1/user", operationId: "listUsers" },
  { method: "POST", path: "/api-public/v1/user", operationId: "addUser" },
  { method: "DELETE", path: "/api-public/v1/user/{user}", operationId: "removeUser" },
  { method: "GET", path: "/api-public/v1/user/{user}", operationId: "getUser" },
  { method: "PUT", path: "/api-public/v1/user/{user}", operationId: "updateUser" },
  { method: "GET", path: "/api-public/v1/user/{user}/contact-methods", operationId: "getContactMethods" },
  { method: "GET", path: "/api-public/v1/user/{user}/contact-methods/devices", operationId: "getContactDevices" },
  {
    method: "DELETE",
    path: "/api-public/v1/user/{user}/contact-methods/devices/{contactId}",
    operationId: "deleteContactDevice",
  },
  {
    method: "GET",
    path: "/api-public/v1/user/{user}/contact-methods/devices/{contactId}",
    operationId: "getContactDevice",
  },
  {
    method: "PUT",
    path: "/api-public/v1/user/{user}/contact-methods/devices/{contactId}",
    operationId: "updateContactDevice",
  },
  { method: "GET", path: "/api-public/v1/user/{user}/contact-methods/emails", operationId: "getContactEmails" },
  { method: "POST", path: "/api-public/v1/user/{user}/contact-methods/emails", operationId: "createContactEmail" },
  {
    method: "DELETE",
    path: "/api-public/v1/user/{user}/contact-methods/emails/{contactId}",
    operationId: "deleteContactEmail",
  },
  {
    method: "GET",
    path: "/api-public/v1/user/{user}/contact-methods/emails/{contactId}",
    operationId: "getContactEmail",
  },
  { method: "GET", path: "/api-public/v1/user/{user}/contact-methods/phones", operationId: "getContactPhones" },
  { method: "POST", path: "/api-public/v1/user/{user}/contact-methods/phones", operationId: "createContactPhone" },
  {
    method: "DELETE",
    path: "/api-public/v1/user/{user}/contact-methods/phones/{contactId}",
    operationId: "deleteContactPhone",
  },
  {
    method: "GET",
    path: "/api-public/v1/user/{user}/contact-methods/phones/{contactId}",
    operationId: "getContactPhone",
  },
  { method: "GET", path: "/api-public/v1/user/{user}/oncall/schedule", operationId: "getUserOnCallSchedule" },
  { method: "GET", path: "/api-public/v1/user/{user}/policies", operationId: "getUserPolicies" },
  { method: "GET", path: "/api-public/v1/user/{user}/teams", operationId: "getUserTeams" },
  { method: "GET", path: "/api-public/v2/team/{team}/oncall/schedule", operationId: "getTeamOnCallScheduleV2" },
  { method: "GET", path: "/api-public/v2/user/{user}/oncall/schedule", operationId: "getUserOnCallScheduleV2" },
  { method: "GET", path: "/api-reporting/v1/incidents", operationId: "searchIncidents" },
  { method: "GET", path: "/api-reporting/v1/team/{team}/oncall/log", operationId: "getTeamShiftChanges" },
  { method: "GET", path: "/api-reporting/v2/incidents", operationId: "searchIncidentsV2" },
];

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

const DEFAULT_BASE_URL = "https://api.victorops.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = values[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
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
  private readonly apiId: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiId = options.apiId;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Auth headers for a request, honouring per-call overrides. */
  authHeaders(overrides?: Readonly<Record<string, string>>): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.apiId !== undefined) {
      headers.set("X-VO-Api-Id", sanitizeHeaderValue(this.apiId));
    }
    if (this.apiKey !== undefined) {
      headers.set("X-VO-Api-Key", sanitizeHeaderValue(this.apiKey));
    }
    for (const [key, value] of Object.entries(overrides ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    return headers;
  }

  /** Low-level request helper used by every generated endpoint method. */
  async request<T>(method: string, path: string, params: CallParams = {}, options: RequestOptions = {}): Promise<T> {
    const resolvedPath = fillPath(path, params.path ?? {});
    const url = this.buildUrl(resolvedPath, params.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.authHeaders(params.headers);
        let body: string | undefined;
        if (params.body !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(params.body);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${resolvedPath}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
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
    throw new Error(`Request failed: ${method} ${resolvedPath}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /api-public/v1/alerts/{uuid}` — retrieve alert details. */
  getAlert(uuid: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/api-public/v1/alerts/{uuid}", { path: { uuid } }, options);
  }

  /** `GET /api-public/v1/incidents` — current incident information. */
  getIncidents(options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/api-public/v1/incidents", {}, options);
  }

  /** `POST /api-public/v1/incidents` — create a new incident. */
  createIncident(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/api-public/v1/incidents", { body }, options);
  }

  /** `PATCH /api-public/v1/incidents/ack` — acknowledge incidents. */
  ackIncidents(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/api-public/v1/incidents/ack", { body }, options);
  }

  /** `PATCH /api-public/v1/incidents/byUser/ack` — acknowledge a user's incidents. */
  ackIncidentsByUser(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/api-public/v1/incidents/byUser/ack", { body }, options);
  }

  /** `PATCH /api-public/v1/incidents/byUser/resolve` — resolve a user's incidents. */
  resolveIncidentsByUser(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/api-public/v1/incidents/byUser/resolve", { body }, options);
  }

  /** `POST /api-public/v1/incidents/reroute` — reroute incidents. */
  rerouteIncidents(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/api-public/v1/incidents/reroute", { body }, options);
  }

  /** `PATCH /api-public/v1/incidents/resolve` — resolve incidents. */
  resolveIncidents(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/api-public/v1/incidents/resolve", { body }, options);
  }

  /** `GET /api-public/v1/maintenancemode` — current maintenance mode state. */
  getMaintenanceMode(options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/api-public/v1/maintenancemode", {}, options);
  }

  /** `POST /api-public/v1/maintenancemode/start` — start maintenance mode. */
  startMaintenanceMode(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/api-public/v1/maintenancemode/start", { body }, options);
  }

  /** `PUT /api-public/v1/maintenancemode/{maintenancemodeid}/end` — end maintenance mode. */
  endMaintenanceMode(maintenancemodeid: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PUT",
      "/api-public/v1/maintenancemode/{maintenancemodeid}/end",
      { path: { maintenancemodeid } },
      options
    );
  }

  /** `GET /api-public/v1/oncall/current` — on-call users and escalation policies. */
  getOnCallUsers(options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/api-public/v1/oncall/current", {}, options);
  }

  /** `GET /api-public/v1/org/routing-keys` — routing keys with teams. */
  listRoutingKeys(options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/api-public/v1/org/routing-keys", {}, options);
  }

  /** `GET /api-public/v1/overrides` — list scheduled overrides. */
  listOverrides(options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/api-public/v1/overrides", {}, options);
  }

  /** `POST /api-public/v1/overrides` — create a scheduled override. */
  createOverride(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/api-public/v1/overrides", { body }, options);
  }

  /** `DELETE /api-public/v1/overrides/{publicId}` — delete a scheduled override. */
  deleteOverride(publicId: string, options?: RequestOptions): Promise<unknown> {
    return this.request<unknown>("DELETE", "/api-public/v1/overrides/{publicId}", { path: { publicId } }, options);
  }

  /** `GET /api-public/v1/overrides/{publicId}` — get a scheduled override. */
  getOverride(publicId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/api-public/v1/overrides/{publicId}", { path: { publicId } }, options);
  }

  /** `GET /api-public/v1/overrides/{publicId}/assignments` — override assignments. */
  listOverrideAssignments(publicId: string, options?: RequestOptions): Promise<JsonObject[]> {
    return this.request<JsonObject[]>(
      "GET",
      "/api-public/v1/overrides/{publicId}/assignments",
      { path: { publicId } },
      options
    );
  }

  /** `DELETE /api-public/v1/overrides/{publicId}/assignments/{policySlug}`. */
  deleteOverrideAssignment(publicId: string, policySlug: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DELETE",
      "/api-public/v1/overrides/{publicId}/assignments/{policySlug}",
      { path: { publicId, policySlug } },
      options
    );
  }

  /** `GET /api-public/v1/overrides/{publicId}/assignments/{policySlug}`. */
  getOverrideAssignment(publicId: string, policySlug: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/api-public/v1/overrides/{publicId}/assignments/{policySlug}",
      { path: { publicId, policySlug } },
      options
    );
  }

  /** `PUT /api-public/v1/overrides/{publicId}/assignments/{policySlug}`. */
  updateOverrideAssignment(
    publicId: string,
    policySlug: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PUT",
      "/api-public/v1/overrides/{publicId}/assignments/{policySlug}",
      { path: { publicId, policySlug }, body },
      options
    );
  }

  /** `GET /api-public/v1/policies` — escalation policy info. */
  getEscalationPolicies(options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/api-public/v1/policies", {}, options);
  }

  /** `GET /api-public/v1/policies/types/contacts` — available contact types. */
  getContactTypes(options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/api-public/v1/policies/types/contacts", {}, options);
  }

  /** `GET /api-public/v1/policies/types/notifications` — available notification types. */
  getNotificationTypes(options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/api-public/v1/policies/types/notifications", {}, options);
  }

  /** `GET /api-public/v1/policies/types/timeouts` — available timeout values. */
  getTimeoutTypes(options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/api-public/v1/policies/types/timeouts", {}, options);
  }

  /** `PATCH /api-public/v1/policies/{policy}/oncall/user` — take on-call. */
  takeOnCallForPolicy(policy: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PATCH",
      "/api-public/v1/policies/{policy}/oncall/user",
      { path: { policy }, body },
      options
    );
  }

  /** `GET /api-public/v1/profile/{username}/policies` — user paging policy. */
  getUserPagingPolicy(username: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/api-public/v1/profile/{username}/policies",
      { path: { username } },
      options
    );
  }

  /** `POST /api-public/v1/profile/{username}/policies` — create a paging policy step. */
  createPagingPolicyStep(username: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/api-public/v1/profile/{username}/policies",
      { path: { username }, body },
      options
    );
  }

  /** `GET /api-public/v1/profile/{username}/policies/{step}`. */
  getPagingPolicyStep(username: string, step: number, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/api-public/v1/profile/{username}/policies/{step}",
      { path: { username, step } },
      options
    );
  }

  /** `POST /api-public/v1/profile/{username}/policies/{step}` — create a rule. */
  createPagingPolicyStepRule(
    username: string,
    step: number,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/api-public/v1/profile/{username}/policies/{step}",
      { path: { username, step }, body },
      options
    );
  }

  /** `PUT /api-public/v1/profile/{username}/policies/{step}` — update a step. */
  updatePagingPolicyStep(username: string, step: number, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PUT",
      "/api-public/v1/profile/{username}/policies/{step}",
      { path: { username, step }, body },
      options
    );
  }

  /** `DELETE /api-public/v1/profile/{username}/policies/{step}/{rule}`. */
  deletePagingPolicyStepRule(
    username: string,
    step: number,
    rule: number,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DELETE",
      "/api-public/v1/profile/{username}/policies/{step}/{rule}",
      { path: { username, step, rule } },
      options
    );
  }

  /** `GET /api-public/v1/profile/{username}/policies/{step}/{rule}`. */
  getPagingPolicyStepRule(username: string, step: number, rule: number, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/api-public/v1/profile/{username}/policies/{step}/{rule}",
      { path: { username, step, rule } },
      options
    );
  }

  /** `PUT /api-public/v1/profile/{username}/policies/{step}/{rule}` — update a rule. */
  updatePagingPolicyStepRule(
    username: string,
    step: number,
    rule: number,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PUT",
      "/api-public/v1/profile/{username}/policies/{step}/{rule}",
      { path: { username, step, rule }, body },
      options
    );
  }

  /** `GET /api-public/v1/team` — list teams. */
  listTeams(options?: RequestOptions): Promise<JsonObject[]> {
    return this.request<JsonObject[]>("GET", "/api-public/v1/team", {}, options);
  }

  /** `POST /api-public/v1/team` — add a team. */
  addTeam(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/api-public/v1/team", { body }, options);
  }

  /** `DELETE /api-public/v1/team/{team}` — remove a team. */
  removeTeam(team: string, options?: RequestOptions): Promise<unknown> {
    return this.request<unknown>("DELETE", "/api-public/v1/team/{team}", { path: { team } }, options);
  }

  /** `GET /api-public/v1/team/{team}` — team details. */
  getTeam(team: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/api-public/v1/team/{team}", { path: { team } }, options);
  }

  /** `PUT /api-public/v1/team/{team}` — update a team. */
  updateTeam(team: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", "/api-public/v1/team/{team}", { path: { team }, body }, options);
  }

  /** `GET /api-public/v1/team/{team}/admins` — team admins. */
  getTeamAdmins(team: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/api-public/v1/team/{team}/admins", { path: { team } }, options);
  }

  /** `GET /api-public/v1/team/{team}/members` — team members. */
  listTeamMembers(team: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/api-public/v1/team/{team}/members", { path: { team } }, options);
  }

  /** `POST /api-public/v1/team/{team}/members` — add a team member. */
  addTeamMember(team: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/api-public/v1/team/{team}/members",
      { path: { team }, body },
      options
    );
  }

  /** `DELETE /api-public/v1/team/{team}/members/{user}` — remove a team member. */
  removeTeamMember(team: string, user: string, body: JsonObject, options?: RequestOptions): Promise<unknown> {
    return this.request<unknown>(
      "DELETE",
      "/api-public/v1/team/{team}/members/{user}",
      { path: { team, user }, body },
      options
    );
  }

  /** `GET /api-public/v1/team/{team}/oncall/schedule` (deprecated upstream). */
  getTeamOnCallSchedule(
    team: string,
    query?: Readonly<Record<string, QueryValue>>,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/api-public/v1/team/{team}/oncall/schedule",
      { path: { team }, query },
      options
    );
  }

  /** `PATCH /api-public/v1/team/{team}/oncall/user` (deprecated upstream). */
  takeOnCallForTeam(team: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PATCH",
      "/api-public/v1/team/{team}/oncall/user",
      { path: { team }, body },
      options
    );
  }

  /** `GET /api-public/v1/team/{team}/policies` — escalation policies for a team. */
  getTeamPolicies(team: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/api-public/v1/team/{team}/policies", { path: { team } }, options);
  }

  /** `GET /api-public/v1/user` — list users. */
  listUsers(options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/api-public/v1/user", {}, options);
  }

  /** `POST /api-public/v1/user` — add a user. */
  addUser(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/api-public/v1/user", { body }, options);
  }

  /** `DELETE /api-public/v1/user/{user}` — remove a user. */
  removeUser(user: string, body: JsonObject, options?: RequestOptions): Promise<unknown> {
    return this.request<unknown>("DELETE", "/api-public/v1/user/{user}", { path: { user }, body }, options);
  }

  /** `GET /api-public/v1/user/{user}` — user details. */
  getUser(user: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/api-public/v1/user/{user}", { path: { user } }, options);
  }

  /** `PUT /api-public/v1/user/{user}` — update a user. */
  updateUser(user: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", "/api-public/v1/user/{user}", { path: { user }, body }, options);
  }

  /** `GET /api-public/v1/user/{user}/contact-methods`. */
  getContactMethods(user: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/api-public/v1/user/{user}/contact-methods",
      { path: { user } },
      options
    );
  }

  /** `GET /api-public/v1/user/{user}/contact-methods/devices`. */
  getContactDevices(user: string, options?: RequestOptions): Promise<JsonObject[]> {
    return this.request<JsonObject[]>(
      "GET",
      "/api-public/v1/user/{user}/contact-methods/devices",
      { path: { user } },
      options
    );
  }

  /** `DELETE /api-public/v1/user/{user}/contact-methods/devices/{contactId}`. */
  deleteContactDevice(user: string, contactId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DELETE",
      "/api-public/v1/user/{user}/contact-methods/devices/{contactId}",
      { path: { user, contactId } },
      options
    );
  }

  /** `GET /api-public/v1/user/{user}/contact-methods/devices/{contactId}`. */
  getContactDevice(user: string, contactId: string, options?: RequestOptions): Promise<JsonObject[]> {
    return this.request<JsonObject[]>(
      "GET",
      "/api-public/v1/user/{user}/contact-methods/devices/{contactId}",
      { path: { user, contactId } },
      options
    );
  }

  /** `PUT /api-public/v1/user/{user}/contact-methods/devices/{contactId}`. */
  updateContactDevice(
    user: string,
    contactId: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PUT",
      "/api-public/v1/user/{user}/contact-methods/devices/{contactId}",
      { path: { user, contactId }, body },
      options
    );
  }

  /** `GET /api-public/v1/user/{user}/contact-methods/emails`. */
  getContactEmails(user: string, options?: RequestOptions): Promise<JsonObject[]> {
    return this.request<JsonObject[]>(
      "GET",
      "/api-public/v1/user/{user}/contact-methods/emails",
      { path: { user } },
      options
    );
  }

  /** `POST /api-public/v1/user/{user}/contact-methods/emails`. */
  createContactEmail(user: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/api-public/v1/user/{user}/contact-methods/emails",
      { path: { user }, body },
      options
    );
  }

  /** `DELETE /api-public/v1/user/{user}/contact-methods/emails/{contactId}`. */
  deleteContactEmail(user: string, contactId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DELETE",
      "/api-public/v1/user/{user}/contact-methods/emails/{contactId}",
      { path: { user, contactId } },
      options
    );
  }

  /** `GET /api-public/v1/user/{user}/contact-methods/emails/{contactId}`. */
  getContactEmail(user: string, contactId: string, options?: RequestOptions): Promise<JsonObject[]> {
    return this.request<JsonObject[]>(
      "GET",
      "/api-public/v1/user/{user}/contact-methods/emails/{contactId}",
      { path: { user, contactId } },
      options
    );
  }

  /** `GET /api-public/v1/user/{user}/contact-methods/phones`. */
  getContactPhones(user: string, options?: RequestOptions): Promise<JsonObject[]> {
    return this.request<JsonObject[]>(
      "GET",
      "/api-public/v1/user/{user}/contact-methods/phones",
      { path: { user } },
      options
    );
  }

  /** `POST /api-public/v1/user/{user}/contact-methods/phones`. */
  createContactPhone(user: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/api-public/v1/user/{user}/contact-methods/phones",
      { path: { user }, body },
      options
    );
  }

  /** `DELETE /api-public/v1/user/{user}/contact-methods/phones/{contactId}`. */
  deleteContactPhone(user: string, contactId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DELETE",
      "/api-public/v1/user/{user}/contact-methods/phones/{contactId}",
      { path: { user, contactId } },
      options
    );
  }

  /** `GET /api-public/v1/user/{user}/contact-methods/phones/{contactId}`. */
  getContactPhone(user: string, contactId: string, options?: RequestOptions): Promise<JsonObject[]> {
    return this.request<JsonObject[]>(
      "GET",
      "/api-public/v1/user/{user}/contact-methods/phones/{contactId}",
      { path: { user, contactId } },
      options
    );
  }

  /** `GET /api-public/v1/user/{user}/oncall/schedule` (deprecated upstream). */
  getUserOnCallSchedule(
    user: string,
    query?: Readonly<Record<string, QueryValue>>,
    options?: RequestOptions
  ): Promise<JsonObject[]> {
    return this.request<JsonObject[]>(
      "GET",
      "/api-public/v1/user/{user}/oncall/schedule",
      { path: { user }, query },
      options
    );
  }

  /** `GET /api-public/v1/user/{user}/policies` — paging policies for a user. */
  getUserPolicies(user: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/api-public/v1/user/{user}/policies", { path: { user } }, options);
  }

  /** `GET /api-public/v1/user/{user}/teams` — team membership. */
  getUserTeams(user: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/api-public/v1/user/{user}/teams", { path: { user } }, options);
  }

  /** `GET /api-public/v2/team/{team}/oncall/schedule`. */
  getTeamOnCallScheduleV2(
    team: string,
    query?: Readonly<Record<string, QueryValue>>,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/api-public/v2/team/{team}/oncall/schedule",
      { path: { team }, query },
      options
    );
  }

  /** `GET /api-public/v2/user/{user}/oncall/schedule`. */
  getUserOnCallScheduleV2(
    user: string,
    query?: Readonly<Record<string, QueryValue>>,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/api-public/v2/user/{user}/oncall/schedule",
      { path: { user }, query },
      options
    );
  }

  /** `GET /api-reporting/v1/incidents` (deprecated upstream) — incident history. */
  searchIncidents(query?: Readonly<Record<string, QueryValue>>, options?: RequestOptions): Promise<JsonObject[]> {
    return this.request<JsonObject[]>("GET", "/api-reporting/v1/incidents", { query }, options);
  }

  /** `GET /api-reporting/v1/team/{team}/oncall/log` — shift changes for a team. */
  getTeamShiftChanges(
    team: string,
    query?: Readonly<Record<string, QueryValue>>,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/api-reporting/v1/team/{team}/oncall/log",
      { path: { team }, query },
      options
    );
  }

  /** `GET /api-reporting/v2/incidents` — incident history. */
  searchIncidentsV2(query?: Readonly<Record<string, QueryValue>>, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/api-reporting/v2/incidents", { query }, options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
