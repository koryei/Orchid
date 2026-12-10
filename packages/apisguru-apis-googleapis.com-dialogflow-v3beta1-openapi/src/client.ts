/**
 * Zero-dependency TypeScript SDK for the Dialogflow API (`v3beta1`).
 *
 * Every operation of the OpenAPI document is described by {@link SDK_ENDPOINTS}
 * and callable through {@link OrchidClient.call}. Transport uses only Web
 * Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** Default API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://dialogflow.googleapis.com";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly hasBody: boolean;
  readonly queryParams: readonly string[];
}

interface OpDef {
  readonly m: string;
  readonly p: string;
  readonly o: string;
  readonly b?: boolean;
  readonly q?: string;
}

const OPS: readonly OpDef[] = [
  { m: "GET", p: "/v3beta1/{agent}/testCases:calculateCoverage", o: "dialogflow.projects.locations.agents.testCases.calculateCoverage", q: "type" },
  { m: "POST", p: "/v3beta1/{baseVersion}:compareVersions", o: "dialogflow.projects.locations.agents.flows.versions.compareVersions", b: true },
  { m: "POST", p: "/v3beta1/{environment}:deployFlow", o: "dialogflow.projects.locations.agents.environments.deployFlow", b: true },
  { m: "POST", p: "/v3beta1/{environment}:runContinuousTest", o: "dialogflow.projects.locations.agents.environments.runContinuousTest", b: true },
  { m: "DELETE", p: "/v3beta1/{name}", o: "dialogflow.projects.locations.securitySettings.delete", q: "force" },
  { m: "GET", p: "/v3beta1/{name}", o: "dialogflow.projects.operations.get", q: "languageCode" },
  { m: "PATCH", p: "/v3beta1/{name}", o: "dialogflow.projects.locations.securitySettings.patch", b: true, q: "updateMask" },
  { m: "GET", p: "/v3beta1/{name}/locations", o: "dialogflow.projects.locations.list", q: "filter,pageSize,pageToken" },
  { m: "GET", p: "/v3beta1/{name}/operations", o: "dialogflow.projects.operations.list", q: "filter,pageSize,pageToken" },
  { m: "POST", p: "/v3beta1/{name}:cancel", o: "dialogflow.projects.operations.cancel" },
  { m: "POST", p: "/v3beta1/{name}:export", o: "dialogflow.projects.locations.agents.flows.export", b: true },
  { m: "POST", p: "/v3beta1/{name}:load", o: "dialogflow.projects.locations.agents.flows.versions.load", b: true },
  { m: "GET", p: "/v3beta1/{name}:lookupEnvironmentHistory", o: "dialogflow.projects.locations.agents.environments.lookupEnvironmentHistory", q: "pageSize,pageToken" },
  { m: "POST", p: "/v3beta1/{name}:restore", o: "dialogflow.projects.locations.agents.restore", b: true },
  { m: "POST", p: "/v3beta1/{name}:run", o: "dialogflow.projects.locations.agents.testCases.run", b: true },
  { m: "POST", p: "/v3beta1/{name}:start", o: "dialogflow.projects.locations.agents.environments.experiments.start", b: true },
  { m: "POST", p: "/v3beta1/{name}:stop", o: "dialogflow.projects.locations.agents.environments.experiments.stop", b: true },
  { m: "POST", p: "/v3beta1/{name}:train", o: "dialogflow.projects.locations.agents.flows.train", b: true },
  { m: "POST", p: "/v3beta1/{name}:validate", o: "dialogflow.projects.locations.agents.flows.validate", b: true },
  { m: "GET", p: "/v3beta1/{parent}/agents", o: "dialogflow.projects.locations.agents.list", q: "pageSize,pageToken" },
  { m: "POST", p: "/v3beta1/{parent}/agents", o: "dialogflow.projects.locations.agents.create", b: true },
  { m: "GET", p: "/v3beta1/{parent}/changelogs", o: "dialogflow.projects.locations.agents.changelogs.list", q: "filter,pageSize,pageToken" },
  { m: "GET", p: "/v3beta1/{parent}/continuousTestResults", o: "dialogflow.projects.locations.agents.environments.continuousTestResults.list", q: "pageSize,pageToken" },
  { m: "GET", p: "/v3beta1/{parent}/deployments", o: "dialogflow.projects.locations.agents.environments.deployments.list", q: "pageSize,pageToken" },
  { m: "GET", p: "/v3beta1/{parent}/entityTypes", o: "dialogflow.projects.locations.agents.sessions.entityTypes.list", q: "pageSize,pageToken" },
  { m: "POST", p: "/v3beta1/{parent}/entityTypes", o: "dialogflow.projects.locations.agents.sessions.entityTypes.create", b: true, q: "languageCode" },
  { m: "POST", p: "/v3beta1/{parent}/entityTypes:export", o: "dialogflow.projects.locations.agents.entityTypes.export", b: true },
  { m: "POST", p: "/v3beta1/{parent}/entityTypes:import", o: "dialogflow.projects.locations.agents.entityTypes.import", b: true },
  { m: "GET", p: "/v3beta1/{parent}/environments", o: "dialogflow.projects.locations.agents.environments.list", q: "pageSize,pageToken" },
  { m: "POST", p: "/v3beta1/{parent}/environments", o: "dialogflow.projects.locations.agents.environments.create", b: true },
  { m: "GET", p: "/v3beta1/{parent}/experiments", o: "dialogflow.projects.locations.agents.environments.experiments.list", q: "pageSize,pageToken" },
  { m: "POST", p: "/v3beta1/{parent}/experiments", o: "dialogflow.projects.locations.agents.environments.experiments.create", b: true },
  { m: "GET", p: "/v3beta1/{parent}/flows", o: "dialogflow.projects.locations.agents.flows.list", q: "languageCode,pageSize,pageToken" },
  { m: "POST", p: "/v3beta1/{parent}/flows", o: "dialogflow.projects.locations.agents.flows.create", b: true, q: "languageCode" },
  { m: "POST", p: "/v3beta1/{parent}/flows:import", o: "dialogflow.projects.locations.agents.flows.import", b: true },
  { m: "GET", p: "/v3beta1/{parent}/generators", o: "dialogflow.projects.locations.agents.generators.list", q: "languageCode,pageSize,pageToken" },
  { m: "POST", p: "/v3beta1/{parent}/generators", o: "dialogflow.projects.locations.agents.generators.create", b: true, q: "languageCode" },
  { m: "GET", p: "/v3beta1/{parent}/intents", o: "dialogflow.projects.locations.agents.intents.list", q: "intentView,languageCode,pageSize,pageToken" },
  { m: "POST", p: "/v3beta1/{parent}/intents", o: "dialogflow.projects.locations.agents.intents.create", b: true, q: "languageCode" },
  { m: "POST", p: "/v3beta1/{parent}/intents:export", o: "dialogflow.projects.locations.agents.intents.export", b: true },
  { m: "POST", p: "/v3beta1/{parent}/intents:import", o: "dialogflow.projects.locations.agents.intents.import", b: true },
  { m: "GET", p: "/v3beta1/{parent}/pages", o: "dialogflow.projects.locations.agents.flows.pages.list", q: "languageCode,pageSize,pageToken" },
  { m: "POST", p: "/v3beta1/{parent}/pages", o: "dialogflow.projects.locations.agents.flows.pages.create", b: true, q: "languageCode" },
  { m: "GET", p: "/v3beta1/{parent}/results", o: "dialogflow.projects.locations.agents.testCases.results.list", q: "filter,pageSize,pageToken" },
  { m: "GET", p: "/v3beta1/{parent}/securitySettings", o: "dialogflow.projects.locations.securitySettings.list", q: "pageSize,pageToken" },
  { m: "POST", p: "/v3beta1/{parent}/securitySettings", o: "dialogflow.projects.locations.securitySettings.create", b: true },
  { m: "GET", p: "/v3beta1/{parent}/testCases", o: "dialogflow.projects.locations.agents.testCases.list", q: "pageSize,pageToken,view" },
  { m: "POST", p: "/v3beta1/{parent}/testCases", o: "dialogflow.projects.locations.agents.testCases.create", b: true },
  { m: "POST", p: "/v3beta1/{parent}/testCases:batchDelete", o: "dialogflow.projects.locations.agents.testCases.batchDelete", b: true },
  { m: "POST", p: "/v3beta1/{parent}/testCases:batchRun", o: "dialogflow.projects.locations.agents.testCases.batchRun", b: true },
  { m: "POST", p: "/v3beta1/{parent}/testCases:export", o: "dialogflow.projects.locations.agents.testCases.export", b: true },
  { m: "POST", p: "/v3beta1/{parent}/testCases:import", o: "dialogflow.projects.locations.agents.testCases.import", b: true },
  { m: "GET", p: "/v3beta1/{parent}/transitionRouteGroups", o: "dialogflow.projects.locations.agents.transitionRouteGroups.list", q: "languageCode,pageSize,pageToken" },
  { m: "POST", p: "/v3beta1/{parent}/transitionRouteGroups", o: "dialogflow.projects.locations.agents.transitionRouteGroups.create", b: true, q: "languageCode" },
  { m: "GET", p: "/v3beta1/{parent}/versions", o: "dialogflow.projects.locations.agents.flows.versions.list", q: "pageSize,pageToken" },
  { m: "POST", p: "/v3beta1/{parent}/versions", o: "dialogflow.projects.locations.agents.flows.versions.create", b: true },
  { m: "GET", p: "/v3beta1/{parent}/webhooks", o: "dialogflow.projects.locations.agents.webhooks.list", q: "pageSize,pageToken" },
  { m: "POST", p: "/v3beta1/{parent}/webhooks", o: "dialogflow.projects.locations.agents.webhooks.create", b: true },
  { m: "POST", p: "/v3beta1/{session}:detectIntent", o: "dialogflow.projects.locations.agents.sessions.detectIntent", b: true },
  { m: "POST", p: "/v3beta1/{session}:fulfillIntent", o: "dialogflow.projects.locations.agents.sessions.fulfillIntent", b: true },
  { m: "POST", p: "/v3beta1/{session}:matchIntent", o: "dialogflow.projects.locations.agents.sessions.matchIntent", b: true },
  { m: "POST", p: "/v3beta1/{session}:serverStreamingDetectIntent", o: "dialogflow.projects.locations.agents.sessions.serverStreamingDetectIntent", b: true },
  { m: "POST", p: "/v3beta1/{session}:submitAnswerFeedback", o: "dialogflow.projects.locations.agents.sessions.submitAnswerFeedback", b: true },
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map((op) => ({
  method: op.m,
  path: op.p,
  operationId: op.o,
  hasBody: op.b === true,
  queryParams: op.q ? op.q.split(",") : [],
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON object used for Dialogflow resource payloads. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI `servers` entry. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** OAuth 2.0 access token sent as a `Bearer` authorization header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

/** Options accepted by {@link OrchidClient.call}. */
export interface CallOptions extends RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Names of the `{placeholders}` used by an OpenAPI path template. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name) names.push(name);
  }
  return names;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathValue(name: string, value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (/[\r\n?#\\]/.test(raw)) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  const segments = raw.split("/");
  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      throw new Error(`Path traversal blocked in parameter: ${name}`);
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    if (ok) throw new ApiError("Malformed JSON response", 200, text);
    return text;
  }
}

const ENDPOINTS_BY_OPERATION_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/**
 * Typed client for the Dialogflow API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const agents = await client.listAgents("projects/p/locations/global");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Every operation this client can call. */
  get endpoints(): readonly EndpointSpec[] {
    return SDK_ENDPOINTS;
  }

  /** Look up an operation by its OpenAPI `operationId`. */
  endpoint(operationId: string): EndpointSpec | undefined {
    return ENDPOINTS_BY_OPERATION_ID.get(operationId);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string | number> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = path.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
      const value = pathParams[name];
      if (value === undefined || value === null) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return sanitizePathValue(name, value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") continue;
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** Invoke any OpenAPI operation by its `operationId`. */
  async call<T = unknown>(operationId: string, options: CallOptions = {}): Promise<T> {
    const endpoint = ENDPOINTS_BY_OPERATION_ID.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(endpoint, options);
  }

  /** GET `/v3beta1/{name}/locations` */
  listLocations(
    name: string,
    params: { filter?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("dialogflow.projects.locations.list", {
      pathParams: { name },
      query: { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** GET `/v3beta1/{name}` — latest state of a long-running operation. */
  getOperation(name: string, params: { languageCode?: string } = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("dialogflow.projects.operations.get", {
      pathParams: { name },
      query: { languageCode: params.languageCode },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** POST `/v3beta1/{name}:cancel` */
  cancelOperation(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("dialogflow.projects.operations.cancel", {
      pathParams: { name },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** GET `/v3beta1/{parent}/agents` */
  listAgents(
    parent: string,
    params: { pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("dialogflow.projects.locations.agents.list", {
      pathParams: { parent },
      query: { pageSize: params.pageSize, pageToken: params.pageToken },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** GET `/v3beta1/{agent}/testCases:calculateCoverage` */
  calculateTestCaseCoverage(
    agent: string,
    params: { type?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("dialogflow.projects.locations.agents.testCases.calculateCoverage", {
      pathParams: { agent },
      query: { type: params.type },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** POST `/v3beta1/{session}:detectIntent` */
  detectIntent(session: string, body: JsonObject, options: RequestOptions = {}): Promise<DetectIntentResponse> {
    return this.call<DetectIntentResponse>("dialogflow.projects.locations.agents.sessions.detectIntent", {
      pathParams: { session },
      body,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** POST `/v3beta1/{session}:matchIntent` */
  matchIntent(session: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("dialogflow.projects.locations.agents.sessions.matchIntent", {
      pathParams: { session },
      body,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** POST `/v3beta1/{session}:fulfillIntent` */
  fulfillIntent(session: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("dialogflow.projects.locations.agents.sessions.fulfillIntent", {
      pathParams: { session },
      body,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** POST `/v3beta1/{name}:train` */
  trainFlow(name: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("dialogflow.projects.locations.agents.flows.train", {
      pathParams: { name },
      body,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** POST `/v3beta1/{name}:validate` */
  validateFlow(name: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("dialogflow.projects.locations.agents.flows.validate", {
      pathParams: { name },
      body,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** POST `/v3beta1/{parent}/flows:import` */
  importFlow(parent: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("dialogflow.projects.locations.agents.flows.import", {
      pathParams: { parent },
      body,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** POST `/v3beta1/{environment}:deployFlow` */
  deployFlow(environment: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("dialogflow.projects.locations.agents.environments.deployFlow", {
      pathParams: { environment },
      body,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** GET `/v3beta1/{parent}/webhooks` */
  listWebhooks(
    parent: string,
    params: { pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("dialogflow.projects.locations.agents.webhooks.list", {
      pathParams: { parent },
      query: { pageSize: params.pageSize, pageToken: params.pageToken },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** POST `/v3beta1/{parent}/webhooks` */
  createWebhook(parent: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("dialogflow.projects.locations.agents.webhooks.create", {
      pathParams: { parent },
      body,
      headers: options.headers,
      signal: options.signal,
    });
  }

  private async request<T>(endpoint: EndpointSpec, options: CallOptions): Promise<T> {
    const query: Record<string, QueryValue> = { ...options.query };
    if (this.apiKey !== undefined && query["key"] === undefined) {
      query["key"] = this.apiKey;
    }
    const url = this.buildUrl(endpoint.path, options.pathParams ?? {}, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method: endpoint.method, headers, signal: controller.signal };
        if (endpoint.hasBody && options.body !== undefined) {
          init.body = JSON.stringify(options.body);
          headers.set("Content-Type", "application/json");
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
          `HTTP ${response.status} for ${endpoint.method} ${endpoint.path}`,
          response.status,
          parsed
        );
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
    throw new Error(`Request failed: ${endpoint.method} ${endpoint.path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Response shape of `POST /v3beta1/{session}:detectIntent`. */
export interface DetectIntentResponse {
  readonly responseId?: string;
  readonly responseType?: string;
  readonly outputAudio?: string;
  readonly queryResult?: JsonObject;
  readonly outputAudioConfig?: JsonObject;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
