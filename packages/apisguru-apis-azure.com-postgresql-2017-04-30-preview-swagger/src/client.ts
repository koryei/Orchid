/**
 * Zero-dependency TypeScript SDK for the Azure Database for PostgreSQL
 * management API.
 *
 * Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is one row of `SDK_ENDPOINTS` (see `endpoints.ts`); a single
 * generic request builder resolves path parameters and performs retries.
 */
import { SDK_ENDPOINTS } from "./endpoints";
import { ApiError, DEFAULT_BASE_URL, buildUrl, fill, makeCfg, send, type Cfg } from "./http";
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

export { ApiError } from "./http";
export { SDK_ENDPOINTS } from "./endpoints";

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

/** Anything carrying the optional `api-version` override. */
type Scope = { apiVersion?: string };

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
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.cfg = makeCfg(options);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    return buildUrl(this.baseUrl, path, query);
  }

  /** Resolve table row `index` and execute it. */
  call<T>(index: number, params: object = {}, body?: unknown, options?: RequestOptions): Promise<T> {
    const endpoint = SDK_ENDPOINTS[index] as EndpointSpec;
    const apiVersion = (params as Scope).apiVersion ?? this.cfg.v;
    return send(
      this.cfg,
      this.baseUrl,
      endpoint.method,
      fill(endpoint.path, params),
      apiVersion,
      body,
      options ?? {}
    ) as Promise<T>;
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
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
