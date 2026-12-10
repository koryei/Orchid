/**
 * Zero-dependency TypeScript SDK for the Tradematic Cloud API
 * (`apisguru-apis-tradematic.com-1.0.2-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Tradematic Cloud OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/autofollow/strategies", operationId: "listAutofollowStrategies" },
  { method: "POST", path: "/autofollow/strategies", operationId: "createAutofollowStrategy" },
  { method: "GET", path: "/autofollow/strategies/{strategyid}", operationId: "getAutofollowStrategy" },
  { method: "PUT", path: "/autofollow/strategies/{strategyid}", operationId: "updateAutofollowStrategy" },
  { method: "PUT", path: "/autofollow/strategies/{strategyid}/content", operationId: "updateAutofollowStrategyContent" },
  { method: "GET", path: "/autofollow/strategies/{strategyid}/positions", operationId: "listAutofollowStrategyPositions" },
  { method: "GET", path: "/autofollow/strategies/{strategyid}/signals", operationId: "listAutofollowStrategySignals" },
  { method: "POST", path: "/autofollow/strategies/{strategyid}/signals", operationId: "createAutofollowStrategySignal" },
  { method: "GET", path: "/builder/rules", operationId: "listBuilderRules" },
  { method: "GET", path: "/builder/rules/{ruleid}", operationId: "getBuilderRule" },
  { method: "GET", path: "/client/apikeys", operationId: "listApiKeys" },
  { method: "POST", path: "/client/apikeys", operationId: "createApiKey" },
  { method: "DELETE", path: "/client/apikeys/{keyid}", operationId: "deleteApiKey" },
  { method: "GET", path: "/client/users", operationId: "listUsers" },
  { method: "POST", path: "/client/users/login", operationId: "loginUser" },
  { method: "POST", path: "/client/users/register", operationId: "registerUser" },
  { method: "GET", path: "/client/users/{userid}", operationId: "getUser" },
  { method: "GET", path: "/cloud/accounts", operationId: "listAccounts" },
  { method: "GET", path: "/cloud/accounts/{accountid}", operationId: "getAccount" },
  { method: "POST", path: "/cloud/accounts/{accountid}/closeall", operationId: "closeAllPositions" },
  { method: "GET", path: "/cloud/accounts/{accountid}/orders", operationId: "listAccountOrders" },
  { method: "POST", path: "/cloud/accounts/{accountid}/orders", operationId: "placeAccountOrder" },
  { method: "DELETE", path: "/cloud/accounts/{accountid}/orders/{orderid}", operationId: "cancelAccountOrder" },
  { method: "GET", path: "/cloud/accounts/{accountid}/snapshots", operationId: "listAccountSnapshots" },
  { method: "POST", path: "/cloud/accounts/{accountid}/sync", operationId: "syncAccount" },
  { method: "GET", path: "/cloud/accounts/{accountid}/trades", operationId: "listAccountTrades" },
  { method: "GET", path: "/cloud/commands", operationId: "listCommands" },
  { method: "GET", path: "/cloud/commands/{commandid}", operationId: "getCommand" },
  { method: "GET", path: "/cloud/connections", operationId: "listConnections" },
  { method: "POST", path: "/cloud/connections", operationId: "createConnection" },
  { method: "DELETE", path: "/cloud/connections/{connectionid}", operationId: "deleteConnection" },
  { method: "GET", path: "/cloud/connections/{connectionid}", operationId: "getConnection" },
  { method: "PUT", path: "/cloud/connections/{connectionid}", operationId: "updateConnection" },
  { method: "GET", path: "/cloud/connectors", operationId: "listConnectors" },
  { method: "GET", path: "/cloud/connectors/{connectorid}", operationId: "getConnector" },
  { method: "GET", path: "/cloud/sessions", operationId: "listSessions" },
  { method: "GET", path: "/cloud/sessions/{sessionid}", operationId: "getSession" },
  { method: "GET", path: "/cloud/strategies", operationId: "listCloudStrategies" },
  { method: "POST", path: "/cloud/strategies/start", operationId: "startCloudStrategy" },
  { method: "GET", path: "/cloud/strategies/{strategyid}", operationId: "getCloudStrategy" },
  { method: "POST", path: "/cloud/strategies/{strategyid}/stop", operationId: "stopCloudStrategy" },
  { method: "GET", path: "/marketdata/markets", operationId: "listMarkets" },
  { method: "GET", path: "/marketdata/markets/{marketid}", operationId: "getMarket" },
  { method: "GET", path: "/marketdata/symbols", operationId: "listSymbols" },
  { method: "GET", path: "/marketdata/symbols/{symbolid}", operationId: "getSymbol" },
  { method: "GET", path: "/marketdata/symbols/{symbolid}/histdata", operationId: "getSymbolHistoricalData" },
  { method: "GET", path: "/news/news", operationId: "listNews" },
  { method: "GET", path: "/news/news/{newsid}", operationId: "getNews" },
  { method: "GET", path: "/ping", operationId: "ping" },
  { method: "GET", path: "/taskmanager/tasks", operationId: "listTasks" },
  { method: "POST", path: "/taskmanager/tasks", operationId: "createTask" },
  { method: "GET", path: "/taskmanager/tasks/{taskid}", operationId: "getTask" },
  { method: "GET", path: "/taskmanager/tasks/{taskid}/bymonths", operationId: "getTaskByMonths" },
  { method: "GET", path: "/taskmanager/tasks/{taskid}/byquarters", operationId: "getTaskByQuarters" },
  { method: "GET", path: "/taskmanager/tasks/{taskid}/byyears", operationId: "getTaskByYears" },
  { method: "GET", path: "/taskmanager/tasks/{taskid}/contribution", operationId: "getTaskContribution" },
  { method: "GET", path: "/taskmanager/tasks/{taskid}/drawdown", operationId: "getTaskDrawdown" },
  { method: "GET", path: "/taskmanager/tasks/{taskid}/equity", operationId: "getTaskEquity" },
  { method: "GET", path: "/taskmanager/tasks/{taskid}/equitypct", operationId: "getTaskEquityPct" },
  { method: "GET", path: "/taskmanager/tasks/{taskid}/equitypctsm", operationId: "getTaskEquityPctSm" },
  { method: "GET", path: "/taskmanager/tasks/{taskid}/folder", operationId: "getTaskFolder" },
  { method: "GET", path: "/taskmanager/tasks/{taskid}/performance", operationId: "getTaskPerformance" },
  { method: "GET", path: "/taskmanager/tasks/{taskid}/result", operationId: "getTaskResult" },
  { method: "GET", path: "/taskmanager/tasks/{taskid}/result2", operationId: "getTaskResultV2" },
  { method: "GET", path: "/taskmanager/tasks/{taskid}/status", operationId: "getTaskStatus" },
  { method: "GET", path: "/taskmanager/tasks/{taskid}/trades", operationId: "getTaskTrades" },
  { method: "GET", path: "/time", operationId: "getTime" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Loosely typed JSON payload returned by the API. */
export type Json = JsonValue;

/** JSON object payload. */
export type JsonObject = { [key: string]: JsonValue };

/** Id of a strategy, task, account, user or other resource. */
export type ResourceId = number | string;

/** Arguments accepted by {@link TradematicClient.callEndpoint}. */
export interface EndpointCall {
  /** Values substituted into `{name}` placeholders of the path template. */
  path?: Record<string, ResourceId>;
  /** Query-string parameters. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: JsonObject;
}

/** Constructor options for {@link TradematicClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `X-API-Key` header. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://api.tradematic.com";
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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function segment(value: ResourceId): string {
  return encodeURIComponent(String(value));
}

/**
 * Typed client for the Tradematic Cloud API.
 *
 * @example
 * const client = new TradematicClient({ apiKey: process.env.TRADEMATIC_API_KEY });
 * const markets = await client.listMarkets();
 */
export class TradematicClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** Resolve an OpenAPI path template such as `/news/news/{newsid}`. */
  resolvePath(template: string, values: Record<string, ResourceId> = {}): string {
    return template.replace(/\{([^}]+)\}/g, (match, name: string) => {
      const value = values[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return segment(value);
    });
  }

  /** Invoke any documented operation by HTTP method and OpenAPI path template. */
  callEndpoint(method: string, path: string, call: EndpointCall = {}, options: RequestOptions = {}): Promise<Json> {
    const resolved = this.resolvePath(path, call.path);
    return this.request(method.toUpperCase(), resolved, call.query ?? {}, call.body, options);
  }

  // Autofollow API
  listAutofollowStrategies(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/autofollow/strategies", {}, undefined, options);
  }
  createAutofollowStrategy(body: JsonObject, options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", "/autofollow/strategies", {}, body, options);
  }
  getAutofollowStrategy(params: { strategyid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("GET", "/autofollow/strategies/{strategyid}", { path: params }, options);
  }
  updateAutofollowStrategy(params: { strategyid: ResourceId }, body: JsonObject, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("PUT", "/autofollow/strategies/{strategyid}", { path: params, body }, options);
  }
  updateAutofollowStrategyContent(params: { strategyid: ResourceId }, body: JsonObject, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("PUT", "/autofollow/strategies/{strategyid}/content", { path: params, body }, options);
  }
  listAutofollowStrategyPositions(params: { strategyid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("GET", "/autofollow/strategies/{strategyid}/positions", { path: params }, options);
  }
  listAutofollowStrategySignals(
    params: { strategyid: ResourceId },
    query: { count: number },
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.callEndpoint("GET", "/autofollow/strategies/{strategyid}/signals", { path: params, query }, options);
  }
  createAutofollowStrategySignal(params: { strategyid: ResourceId }, body: JsonObject, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("POST", "/autofollow/strategies/{strategyid}/signals", { path: params, body }, options);
  }

  // Builder API
  listBuilderRules(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/builder/rules", {}, undefined, options);
  }
  getBuilderRule(params: { ruleid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("GET", "/builder/rules/{ruleid}", { path: params }, options);
  }

  // Client API
  listApiKeys(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/client/apikeys", {}, undefined, options);
  }
  createApiKey(options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", "/client/apikeys", {}, undefined, options);
  }
  deleteApiKey(params: { keyid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("DELETE", "/client/apikeys/{keyid}", { path: params }, options);
  }
  listUsers(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/client/users", {}, undefined, options);
  }
  loginUser(options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", "/client/users/login", {}, undefined, options);
  }
  registerUser(body: JsonObject, options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", "/client/users/register", {}, body, options);
  }
  getUser(params: { userid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("GET", "/client/users/{userid}", { path: params }, options);
  }

  // Cloud API
  listAccounts(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/cloud/accounts", {}, undefined, options);
  }
  getAccount(params: { accountid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("GET", "/cloud/accounts/{accountid}", { path: params }, options);
  }
  closeAllPositions(params: { accountid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("POST", "/cloud/accounts/{accountid}/closeall", { path: params }, options);
  }
  listAccountOrders(params: { accountid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("GET", "/cloud/accounts/{accountid}/orders", { path: params }, options);
  }
  placeAccountOrder(params: { accountid: ResourceId }, body: JsonObject, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("POST", "/cloud/accounts/{accountid}/orders", { path: params, body }, options);
  }
  cancelAccountOrder(params: { accountid: ResourceId; orderid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("DELETE", "/cloud/accounts/{accountid}/orders/{orderid}", { path: params }, options);
  }
  listAccountSnapshots(params: { accountid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("GET", "/cloud/accounts/{accountid}/snapshots", { path: params }, options);
  }
  syncAccount(params: { accountid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("POST", "/cloud/accounts/{accountid}/sync", { path: params }, options);
  }
  listAccountTrades(params: { accountid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("GET", "/cloud/accounts/{accountid}/trades", { path: params }, options);
  }
  listCommands(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/cloud/commands", {}, undefined, options);
  }
  getCommand(params: { commandid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("GET", "/cloud/commands/{commandid}", { path: params }, options);
  }
  listConnections(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/cloud/connections", {}, undefined, options);
  }
  createConnection(body: JsonObject, options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", "/cloud/connections", {}, body, options);
  }
  deleteConnection(params: { connectionid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("DELETE", "/cloud/connections/{connectionid}", { path: params }, options);
  }
  getConnection(params: { connectionid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("GET", "/cloud/connections/{connectionid}", { path: params }, options);
  }
  updateConnection(params: { connectionid: ResourceId }, body: JsonObject, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("PUT", "/cloud/connections/{connectionid}", { path: params, body }, options);
  }
  listConnectors(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/cloud/connectors", {}, undefined, options);
  }
  getConnector(params: { connectorid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("GET", "/cloud/connectors/{connectorid}", { path: params }, options);
  }
  listSessions(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/cloud/sessions", {}, undefined, options);
  }
  getSession(params: { sessionid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("GET", "/cloud/sessions/{sessionid}", { path: params }, options);
  }
  listCloudStrategies(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/cloud/strategies", {}, undefined, options);
  }
  startCloudStrategy(body: JsonObject, options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", "/cloud/strategies/start", {}, body, options);
  }
  getCloudStrategy(params: { strategyid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("GET", "/cloud/strategies/{strategyid}", { path: params }, options);
  }
  stopCloudStrategy(params: { strategyid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("POST", "/cloud/strategies/{strategyid}/stop", { path: params }, options);
  }

  // MarketData API
  listMarkets(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/marketdata/markets", {}, undefined, options);
  }
  getMarket(params: { marketid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("GET", "/marketdata/markets/{marketid}", { path: params }, options);
  }
  listSymbols(query: { marketid: number; filter: number }, options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/marketdata/symbols", { marketid: query.marketid, filter: query.filter }, undefined, options);
  }
  getSymbol(params: { symbolid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("GET", "/marketdata/symbols/{symbolid}", { path: params }, options);
  }
  getSymbolHistoricalData(
    params: { symbolid: ResourceId },
    query: { tf: number; from: number; to: number },
    options: RequestOptions = {}
  ): Promise<Json> {
    return this.callEndpoint(
      "GET",
      "/marketdata/symbols/{symbolid}/histdata",
      { path: params, query: { tf: query.tf, from: query.from, to: query.to } },
      options
    );
  }

  // News API
  listNews(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/news/news", {}, undefined, options);
  }
  getNews(params: { newsid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.callEndpoint("GET", "/news/news/{newsid}", { path: params }, options);
  }

  // Status API
  ping(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/ping", {}, undefined, options);
  }
  getTime(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/time", {}, undefined, options);
  }

  // TaskManager API
  listTasks(options: RequestOptions = {}): Promise<Json> {
    return this.request("GET", "/taskmanager/tasks", {}, undefined, options);
  }
  createTask(body: JsonObject, options: RequestOptions = {}): Promise<Json> {
    return this.request("POST", "/taskmanager/tasks", {}, body, options);
  }
  getTask(params: { taskid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.taskGet(params.taskid, "", options);
  }
  getTaskByMonths(params: { taskid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.taskGet(params.taskid, "bymonths", options);
  }
  getTaskByQuarters(params: { taskid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.taskGet(params.taskid, "byquarters", options);
  }
  getTaskByYears(params: { taskid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.taskGet(params.taskid, "byyears", options);
  }
  getTaskContribution(params: { taskid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.taskGet(params.taskid, "contribution", options);
  }
  getTaskDrawdown(params: { taskid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.taskGet(params.taskid, "drawdown", options);
  }
  getTaskEquity(params: { taskid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.taskGet(params.taskid, "equity", options);
  }
  getTaskEquityPct(params: { taskid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.taskGet(params.taskid, "equitypct", options);
  }
  getTaskEquityPctSm(params: { taskid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.taskGet(params.taskid, "equitypctsm", options);
  }
  getTaskFolder(params: { taskid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.taskGet(params.taskid, "folder", options);
  }
  getTaskPerformance(params: { taskid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.taskGet(params.taskid, "performance", options);
  }
  getTaskResult(params: { taskid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.taskGet(params.taskid, "result", options);
  }
  getTaskResultV2(params: { taskid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.taskGet(params.taskid, "result2", options);
  }
  getTaskStatus(params: { taskid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.taskGet(params.taskid, "status", options);
  }
  getTaskTrades(params: { taskid: ResourceId }, options: RequestOptions = {}): Promise<Json> {
    return this.taskGet(params.taskid, "trades", options);
  }

  private taskGet(taskid: ResourceId, sub: string, options: RequestOptions): Promise<Json> {
    const suffix = sub.length > 0 ? `/${sub}` : "";
    return this.request("GET", `/taskmanager/tasks/${segment(taskid)}${suffix}`, {}, undefined, options);
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
    options: RequestOptions
  ): Promise<Json> {
    const url = this.buildUrl(path, query);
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
        headers.set("Accept", "application/json");
        if (this.apiKey !== undefined) {
          headers.set("X-API-Key", sanitizeHeaderValue(this.apiKey));
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as Json;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new TradematicClient(options)`. */
export function createClient(options: ClientOptions = {}): TradematicClient {
  return new TradematicClient(options);
}
