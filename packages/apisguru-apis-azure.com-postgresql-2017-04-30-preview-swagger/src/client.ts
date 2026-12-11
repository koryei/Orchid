/**
 * Zero-dependency TypeScript SDK for the Azure Database for PostgreSQL
 * management API.
 *
 * Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is one row of `SDK_ENDPOINTS`; a single generic request
 * builder resolves path parameters and performs retries.
 */
import type {
  ApiVersionParams,
  ClientOptions,
  Configuration,
  ConfigurationListResult,
  ConfigurationParams,
  Database,
  DatabaseListResult,
  DatabaseParams,
  EndpointSpec,
  FetchLike,
  FirewallRule,
  FirewallRuleListResult,
  FirewallRuleParams,
  LocationParams,
  LogFileListResult,
  NameAvailability,
  NameAvailabilityRequest,
  OperationListResult,
  PerformanceTierListResult,
  QueryValue,
  RequestOptions,
  ResourceGroupParams,
  Server,
  ServerForCreate,
  ServerListResult,
  ServerParams,
  ServerUpdateParameters,
  SubscriptionParams,
} from "./types";

export type {
  ApiVersionParams,
  ClientOptions,
  Configuration,
  ConfigurationListResult,
  ConfigurationParams,
  ConfigurationProperties,
  CreateMode,
  Database,
  DatabaseListResult,
  DatabaseParams,
  DatabaseProperties,
  EndpointSpec,
  FetchLike,
  FirewallRule,
  FirewallRuleListResult,
  FirewallRuleParams,
  FirewallRuleProperties,
  LocationParams,
  LogFile,
  LogFileListResult,
  LogFileProperties,
  NameAvailability,
  NameAvailabilityRequest,
  Operation,
  OperationDisplay,
  OperationListResult,
  Params,
  PerformanceTierListResult,
  PerformanceTierProperties,
  PerformanceTierServiceLevelObjectives,
  ProxyResource,
  QueryValue,
  RequestOptions,
  ResourceGroupParams,
  Server,
  ServerForCreate,
  ServerListResult,
  ServerParams,
  ServerProperties,
  ServerPropertiesForCreate,
  ServerPropertiesForDefaultCreate,
  ServerPropertiesForRestore,
  ServerState,
  ServerUpdateParameters,
  ServerVersion,
  Sku,
  SkuTier,
  SslEnforcement,
  SubscriptionParams,
  TrackedResource,
} from "./types";

const PROVIDER = "Microsoft.DBforPostgreSQL";
const SUB = "/subscriptions/{subscriptionId}";
const SUB_PROVIDER = `${SUB}/providers/${PROVIDER}`;
const GROUP = `${SUB}/resourceGroups/{resourceGroupName}/providers/${PROVIDER}`;
const SERVER = `${GROUP}/servers/{serverName}`;

/**
 * The operation table, in SDK_ENDPOINTS order:
 *
 * | idx | operation |
 * |-----|-----------|
 * | 0   | Operations_List |
 * | 1   | CheckNameAvailability_Execute |
 * | 2   | LocationBasedPerformanceTier_List |
 * | 3   | PerformanceTiers_List |
 * | 4   | Servers_List |
 * | 5   | Servers_ListByResourceGroup |
 * | 6   | Servers_Delete |
 * | 7   | Servers_Get |
 * | 8   | Servers_Update |
 * | 9   | Servers_Create |
 * | 10  | Configurations_ListByServer |
 * | 11  | Configurations_Get |
 * | 12  | Configurations_CreateOrUpdate |
 * | 13  | Databases_ListByServer |
 * | 14  | Databases_Delete |
 * | 15  | Databases_Get |
 * | 16  | Databases_CreateOrUpdate |
 * | 17  | FirewallRules_ListByServer |
 * | 18  | FirewallRules_Delete |
 * | 19  | FirewallRules_Get |
 * | 20  | FirewallRules_CreateOrUpdate |
 * | 21  | LogFiles_ListByServer |
 */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `/providers/${PROVIDER}/operations`, operationId: "Operations_List" },
  { method: "POST", path: `${SUB_PROVIDER}/checkNameAvailability`, operationId: "CheckNameAvailability_Execute" },
  {
    method: "GET",
    path: `${SUB_PROVIDER}/locations/{locationName}/performanceTiers`,
    operationId: "LocationBasedPerformanceTier_List",
  },
  { method: "GET", path: `${SUB_PROVIDER}/performanceTiers`, operationId: "PerformanceTiers_List" },
  { method: "GET", path: `${SUB_PROVIDER}/servers`, operationId: "Servers_List" },
  { method: "GET", path: `${GROUP}/servers`, operationId: "Servers_ListByResourceGroup" },
  { method: "DELETE", path: SERVER, operationId: "Servers_Delete" },
  { method: "GET", path: SERVER, operationId: "Servers_Get" },
  { method: "PATCH", path: SERVER, operationId: "Servers_Update" },
  { method: "PUT", path: SERVER, operationId: "Servers_Create" },
  { method: "GET", path: `${SERVER}/configurations`, operationId: "Configurations_ListByServer" },
  { method: "GET", path: `${SERVER}/configurations/{configurationName}`, operationId: "Configurations_Get" },
  { method: "PUT", path: `${SERVER}/configurations/{configurationName}`, operationId: "Configurations_CreateOrUpdate" },
  { method: "GET", path: `${SERVER}/databases`, operationId: "Databases_ListByServer" },
  { method: "DELETE", path: `${SERVER}/databases/{databaseName}`, operationId: "Databases_Delete" },
  { method: "GET", path: `${SERVER}/databases/{databaseName}`, operationId: "Databases_Get" },
  { method: "PUT", path: `${SERVER}/databases/{databaseName}`, operationId: "Databases_CreateOrUpdate" },
  { method: "GET", path: `${SERVER}/firewallRules`, operationId: "FirewallRules_ListByServer" },
  { method: "DELETE", path: `${SERVER}/firewallRules/{firewallRuleName}`, operationId: "FirewallRules_Delete" },
  { method: "GET", path: `${SERVER}/firewallRules/{firewallRuleName}`, operationId: "FirewallRules_Get" },
  { method: "PUT", path: `${SERVER}/firewallRules/{firewallRuleName}`, operationId: "FirewallRules_CreateOrUpdate" },
  { method: "GET", path: `${SERVER}/logFiles`, operationId: "LogFiles_ListByServer" },
];

/** Anything carrying the optional `api-version` override. */
type Scope = { apiVersion?: string };

/** Client settings kept in one place to keep the bundle small. */
interface Cfg {
  v: string;
  t: string | undefined;
  h: Record<string, string>;
  ms: number;
  r: number;
  d: number;
  f: FetchLike;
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

const RETRYABLE = new Set<number>([429, 502, 503, 504]);

function clean(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Replace every `{name}` placeholder with an encoded parameter value. */
function fill(path: string, params: object): string {
  const source = params as Record<string, unknown>;
  return path.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = source[key];
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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

function backoff(response: Response, attempt: number, base: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  return retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : base * (attempt + 1);
}

/**
 * Typed client for the Azure Database for PostgreSQL management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const servers = await client.serversList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  /** Default subscription used when a call does not supply one. */
  readonly subscriptionId: string | undefined;
  private readonly cfg: Cfg;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.subscriptionId = options.subscriptionId;
    this.cfg = {
      v: options.apiVersion ?? "2017-04-30-preview",
      t: options.accessToken,
      h: options.headers ?? {},
      ms: options.timeoutMs ?? 15_000,
      r: options.maxRetries ?? 2,
      d: options.baseDelayMs ?? 50,
      f: options.fetch ?? globalThis.fetch,
    };
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Resolve table row `index` and execute it. */
  call<T>(index: number, params: object = {}, body?: unknown, options?: RequestOptions): Promise<T> {
    const endpoint = SDK_ENDPOINTS[index] as EndpointSpec;
    const apiVersion = (params as Scope).apiVersion ?? this.cfg.v;
    return this.request<T>(endpoint.method, fill(endpoint.path, params), apiVersion, body, options ?? {});
  }

  /** Resolve one table row for a typed convenience method. */
  private op<T>(index: number, params: Scope = {}, body?: unknown, options?: RequestOptions): Promise<T> {
    return this.call<T>(index, params, body, options);
  }

  /** `GET /providers/Microsoft.DBforPostgreSQL/operations` — list REST API operations. */
  operationsList(params: ApiVersionParams = {}, options?: RequestOptions): Promise<OperationListResult> {
    return this.op<OperationListResult>(0, params, undefined, options);
  }

  /** `POST .../checkNameAvailability` — check resource name availability. */
  checkNameAvailabilityExecute(
    params: SubscriptionParams,
    body: NameAvailabilityRequest,
    options?: RequestOptions
  ): Promise<NameAvailability> {
    return this.op<NameAvailability>(1, params, body, options);
  }

  /** `GET .../locations/{locationName}/performanceTiers` — list performance tiers at a location. */
  locationBasedPerformanceTierList(
    params: LocationParams,
    options?: RequestOptions
  ): Promise<PerformanceTierListResult> {
    return this.op<PerformanceTierListResult>(2, params, undefined, options);
  }

  /** `GET .../performanceTiers` — list performance tiers in a subscription. */
  performanceTiersList(params: SubscriptionParams, options?: RequestOptions): Promise<PerformanceTierListResult> {
    return this.op<PerformanceTierListResult>(3, params, undefined, options);
  }

  /** `GET .../servers` — list all servers in a subscription. */
  serversList(params: SubscriptionParams, options?: RequestOptions): Promise<ServerListResult> {
    return this.op<ServerListResult>(4, params, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../servers` — list servers in a group. */
  serversListByResourceGroup(params: ResourceGroupParams, options?: RequestOptions): Promise<ServerListResult> {
    return this.op<ServerListResult>(5, params, undefined, options);
  }

  /** `DELETE .../servers/{serverName}` — delete a server. */
  async serversDelete(params: ServerParams, options?: RequestOptions): Promise<void> {
    await this.op<unknown>(6, params, undefined, options);
  }

  /** `GET .../servers/{serverName}` — get information about a server. */
  serversGet(params: ServerParams, options?: RequestOptions): Promise<Server> {
    return this.op<Server>(7, params, undefined, options);
  }

  /** `PATCH .../servers/{serverName}` — update an existing server. */
  serversUpdate(params: ServerParams, body: ServerUpdateParameters, options?: RequestOptions): Promise<Server> {
    return this.op<Server>(8, params, body, options);
  }

  /** `PUT .../servers/{serverName}` — create or overwrite a server. */
  serversCreate(params: ServerParams, body: ServerForCreate, options?: RequestOptions): Promise<Server> {
    return this.op<Server>(9, params, body, options);
  }

  /** `GET .../servers/{serverName}/configurations` — list server configurations. */
  configurationsListByServer(params: ServerParams, options?: RequestOptions): Promise<ConfigurationListResult> {
    return this.op<ConfigurationListResult>(10, params, undefined, options);
  }

  /** `GET .../configurations/{configurationName}` — get one configuration. */
  configurationsGet(params: ConfigurationParams, options?: RequestOptions): Promise<Configuration> {
    return this.op<Configuration>(11, params, undefined, options);
  }

  /** `PUT .../configurations/{configurationName}` — update a configuration. */
  configurationsCreateOrUpdate(
    params: ConfigurationParams,
    body: Configuration,
    options?: RequestOptions
  ): Promise<Configuration> {
    return this.op<Configuration>(12, params, body, options);
  }

  /** `GET .../servers/{serverName}/databases` — list databases of a server. */
  databasesListByServer(params: ServerParams, options?: RequestOptions): Promise<DatabaseListResult> {
    return this.op<DatabaseListResult>(13, params, undefined, options);
  }

  /** `DELETE .../databases/{databaseName}` — delete a database. */
  async databasesDelete(params: DatabaseParams, options?: RequestOptions): Promise<void> {
    await this.op<unknown>(14, params, undefined, options);
  }

  /** `GET .../databases/{databaseName}` — get one database. */
  databasesGet(params: DatabaseParams, options?: RequestOptions): Promise<Database> {
    return this.op<Database>(15, params, undefined, options);
  }

  /** `PUT .../databases/{databaseName}` — create or update a database. */
  databasesCreateOrUpdate(params: DatabaseParams, body: Database, options?: RequestOptions): Promise<Database> {
    return this.op<Database>(16, params, body, options);
  }

  /** `GET .../servers/{serverName}/firewallRules` — list firewall rules. */
  firewallRulesListByServer(params: ServerParams, options?: RequestOptions): Promise<FirewallRuleListResult> {
    return this.op<FirewallRuleListResult>(17, params, undefined, options);
  }

  /** `DELETE .../firewallRules/{firewallRuleName}` — delete a firewall rule. */
  async firewallRulesDelete(params: FirewallRuleParams, options?: RequestOptions): Promise<void> {
    await this.op<unknown>(18, params, undefined, options);
  }

  /** `GET .../firewallRules/{firewallRuleName}` — get one firewall rule. */
  firewallRulesGet(params: FirewallRuleParams, options?: RequestOptions): Promise<FirewallRule> {
    return this.op<FirewallRule>(19, params, undefined, options);
  }

  /** `PUT .../firewallRules/{firewallRuleName}` — create or update a firewall rule. */
  firewallRulesCreateOrUpdate(
    params: FirewallRuleParams,
    body: FirewallRule,
    options?: RequestOptions
  ): Promise<FirewallRule> {
    return this.op<FirewallRule>(20, params, body, options);
  }

  /** `GET .../servers/{serverName}/logFiles` — list log files of a server. */
  logFilesListByServer(params: ServerParams, options?: RequestOptions): Promise<LogFileListResult> {
    return this.op<LogFileListResult>(21, params, undefined, options);
  }

  private async request<T>(
    method: string,
    path: string,
    apiVersion: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": apiVersion });
    const cfg = this.cfg;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), cfg.ms);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(cfg.h)) {
          headers.set(key, clean(value));
        }
        headers.set("Accept", "application/json");
        if (cfg.t !== undefined) {
          headers.set("Authorization", `Bearer ${clean(cfg.t)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await cfg.f(url, init);
        const parsed = parse(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < cfg.r) {
          await sleep(backoff(response, attempt, cfg.d));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= cfg.r) {
          throw error;
        }
        await sleep(cfg.d * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
