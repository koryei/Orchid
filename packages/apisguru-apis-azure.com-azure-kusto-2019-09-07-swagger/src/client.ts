/**
 * Zero-dependency TypeScript SDK for the Azure Kusto Management API
 * (`Microsoft.Kusto` 2019-09-07, `KustoManagementClient`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import type {
  AttachedDatabaseConfiguration,
  AttachedDatabaseConfigurationListResult,
  CheckNameResult,
  ClientOptions,
  Cluster,
  ClusterListResult,
  DataConnection,
  DataConnectionListResult,
  DataConnectionValidationListResult,
  Database,
  DatabaseListResult,
  DatabasePrincipalListResult,
  EndpointSpec,
  FetchLike,
  FollowerDatabaseListResult,
  ListResourceSkusResult,
  OperationListResult,
  PathValue,
  QueryValue,
  RequestOptions,
  SkuDescriptionList,
} from "./types.js";

export type * from "./types.js";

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

const S = "/subscriptions/{subscriptionId}";
const RG = `${S}/resourceGroups/{resourceGroupName}`;
const P = "/providers/Microsoft.Kusto";
const C = `${RG}${P}/clusters`;
const CL = `${C}/{clusterName}`;
const DB = `${CL}/databases/{databaseName}`;
const DC = `${DB}/dataConnections/{dataConnectionName}`;
const ADC = `${CL}/attachedDatabaseConfigurations/{attachedDatabaseConfigurationName}`;

/** `[method, path, operationId]` for every operation in the OpenAPI document. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", `${P}/operations`, "Operations_List"],
  ["GET", `${S}${P}/clusters`, "Clusters_List"],
  ["POST", `${S}${P}/locations/{location}/checkNameAvailability`, "Clusters_CheckNameAvailability"],
  ["GET", `${S}${P}/skus`, "Clusters_ListSkus"],
  ["GET", C, "Clusters_ListByResourceGroup"],
  ["DELETE", CL, "Clusters_Delete"],
  ["GET", CL, "Clusters_Get"],
  ["PATCH", CL, "Clusters_Update"],
  ["PUT", CL, "Clusters_CreateOrUpdate"],
  ["GET", `${CL}/attachedDatabaseConfigurations`, "AttachedDatabaseConfigurations_ListByCluster"],
  ["DELETE", ADC, "AttachedDatabaseConfigurations_Delete"],
  ["GET", ADC, "AttachedDatabaseConfigurations_Get"],
  ["PUT", ADC, "AttachedDatabaseConfigurations_CreateOrUpdate"],
  ["POST", `${CL}/checkNameAvailability`, "Databases_CheckNameAvailability"],
  ["GET", `${CL}/databases`, "Databases_ListByCluster"],
  ["DELETE", DB, "Databases_Delete"],
  ["GET", DB, "Databases_Get"],
  ["PATCH", DB, "Databases_Update"],
  ["PUT", DB, "Databases_CreateOrUpdate"],
  ["POST", `${DB}/addPrincipals`, "Databases_AddPrincipals"],
  ["POST", `${DB}/checkNameAvailability`, "DataConnections_CheckNameAvailability"],
  ["POST", `${DB}/dataConnectionValidation`, "DataConnections_dataConnectionValidation"],
  ["GET", `${DB}/dataConnections`, "DataConnections_ListByDatabase"],
  ["DELETE", DC, "DataConnections_Delete"],
  ["GET", DC, "DataConnections_Get"],
  ["PATCH", DC, "DataConnections_Update"],
  ["PUT", DC, "DataConnections_CreateOrUpdate"],
  ["POST", `${DB}/listPrincipals`, "Databases_ListPrincipals"],
  ["POST", `${DB}/removePrincipals`, "Databases_RemovePrincipals"],
  ["POST", `${CL}/detachFollowerDatabases`, "Clusters_DetachFollowerDatabases"],
  ["POST", `${CL}/listFollowerDatabases`, "Clusters_ListFollowerDatabases"],
  ["GET", `${CL}/skus`, "Clusters_ListSkusByResource"],
  ["POST", `${CL}/start`, "Clusters_Start"],
  ["POST", `${CL}/stop`, "Clusters_Stop"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2019-09-07";
const RETRYABLE = [429, 502, 503, 504];
const FORBIDDEN = ["__proto__", "prototype", "constructor"];
const CONTROL = /[\u0000-\u001f\u007f]/;

/** Reject CRLF, control characters and non-token names before a header is set. */
function header(value: string, name = false): string {
  if (name ? !/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(value) : /[\r\n]/.test(value)) {
    throw new Error(name ? "Invalid header name" : "Invalid CRLF sequence");
  }
  if (!name && CONTROL.test(value)) {
    throw new Error("Invalid control character");
  }
  return value;
}

/** Reject traversal, separators, encoded separators and control characters in path values. */
function pathParam(value: PathValue): string {
  const raw = String(value);
  let decoded = raw;
  for (let pass = 0; pass < 3; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      break;
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  for (const candidate of [raw, decoded]) {
    if (candidate.includes("..") || candidate.includes("/") || candidate.includes("\\")) {
      throw new Error("Unsafe path parameter");
    }
  }
  if (CONTROL.test(decoded) || /%2f|%5c|%2e|%00/i.test(decoded)) {
    throw new Error("Unsafe path parameter");
  }
  return encodeURIComponent(raw);
}

/** Reject prototype-polluting keys and hostile nesting before a payload is serialized. */
function safePayload(value: unknown, depth = 0): void {
  if (depth > 32) {
    throw new Error("Payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      safePayload(item, depth + 1);
    }
    return;
  }
  const proto: unknown = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    throw new Error("Unsupported payload object type");
  }
  for (const key of Object.keys(value)) {
    if (FORBIDDEN.includes(key)) {
      throw new Error("Prototype pollution key rejected");
    }
    safePayload((value as Record<string, unknown>)[key], depth + 1);
  }
}

/** Remove a secret from any string that may end up in an error message or log. */
function redact(text: string, secret: string | undefined): string {
  return secret ? text.split(secret).join("[REDACTED]") : text;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for the Azure Kusto Management API.
 *
 * @example
 * const client = new KustoClient({ accessToken, subscriptionId });
 * const clusters = await client.clustersList();
 */
export class KustoClient {
  /** API root used for every request. */
  readonly baseUrl: string;
  /** Subscription id filling `{subscriptionId}` path parameters. */
  readonly subscriptionId: string;
  /* Internals use short names to keep the minified bundle small. */
  private readonly v: string;
  private readonly a: ClientOptions["accessToken"];
  private readonly h: Readonly<Record<string, string>>;
  private readonly t: number;
  private readonly r: number;
  private readonly d: number;
  private readonly f: FetchLike;
  private p: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.v = options.apiVersion ?? API_VERSION;
    this.a = options.accessToken;
    this.h = options.headers ?? {};
    this.t = options.timeoutMs ?? 15_000;
    this.r = options.maxRetries ?? 2;
    this.d = options.baseDelayMs ?? 50;
    this.f = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path template.
   *
   * Path values may be given as a record keyed by placeholder name (public
   * form) or as a positional array matching the template placeholders in
   * order, where `{subscriptionId}` is always taken from the client.
   */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> | readonly PathValue[] = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error("Unsupported protocol");
    }
    if (base.username !== "" || base.password !== "") {
      throw new Error("Base URL must not contain credentials");
    }
    if (/[\\\s]/.test(this.baseUrl) || CONTROL.test(this.baseUrl)) {
      throw new Error("Unsafe base URL");
    }
    const positional = Array.isArray(pathParams) ? (pathParams as readonly PathValue[]) : null;
    let index = 0;
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      let value: PathValue | undefined;
      if (positional) {
        if (key === "subscriptionId") {
          value = this.subscriptionId;
        } else {
          value = positional[index];
          index += 1;
        }
      } else {
        const record = pathParams as Record<string, PathValue>;
        value = key === "subscriptionId" && record[key] === undefined ? this.subscriptionId : record[key];
      }
      if (value == null || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return pathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    if (/[?#\\]/.test(relative)) {
      throw new Error("Unsafe path template");
    }
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin || !url.pathname.startsWith(basePath)) {
      throw new Error("URL escaped base origin");
    }
    for (const [key, value] of Object.entries(query)) {
      if (FORBIDDEN.includes(key)) {
        throw new Error("Prototype pollution key rejected");
      }
      if (value != null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Kusto/operations` - list available operations. */
  async operationsList(o: RequestOptions = {}): Promise<OperationListResult> {
    return this.call<OperationListResult>("GET", `${P}/operations`, [], o);
  }

  /** `GET .../Microsoft.Kusto/clusters` - list all clusters within a subscription. */
  async clustersList(o: RequestOptions = {}): Promise<ClusterListResult> {
    return this.call<ClusterListResult>("GET", `${S}${P}/clusters`, [], o);
  }

  /** `POST .../locations/{location}/checkNameAvailability` - check cluster name availability. */
  async clustersCheckNameAvailability(loc: string, body: unknown, o: RequestOptions = {}): Promise<CheckNameResult> {
    return this.call<CheckNameResult>("POST", `${S}${P}/locations/{location}/checkNameAvailability`, [loc], o, body);
  }

  /** `GET .../Microsoft.Kusto/skus` - list eligible SKUs for the resource provider. */
  async clustersListSkus(o: RequestOptions = {}): Promise<SkuDescriptionList> {
    return this.call<SkuDescriptionList>("GET", `${S}${P}/skus`, [], o);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../clusters` - list clusters in a resource group. */
  async clustersListByResourceGroup(rg: string, o: RequestOptions = {}): Promise<ClusterListResult> {
    return this.call<ClusterListResult>("GET", C, [rg], o);
  }

  /** `DELETE .../clusters/{clusterName}` - delete a cluster (long running). */
  async clustersDelete(rg: string, cn: string, o: RequestOptions = {}): Promise<void> {
    await this.call<unknown>("DELETE", CL, [rg, cn], o);
  }

  /** `GET .../clusters/{clusterName}` - get a cluster. */
  async clustersGet(rg: string, cn: string, o: RequestOptions = {}): Promise<Cluster> {
    return this.call<Cluster>("GET", CL, [rg, cn], o);
  }

  /** `PATCH .../clusters/{clusterName}` - update a cluster (long running). */
  async clustersUpdate(rg: string, cn: string, body: unknown, o: RequestOptions = {}): Promise<Cluster> {
    return this.call<Cluster>("PATCH", CL, [rg, cn], o, body);
  }

  /** `PUT .../clusters/{clusterName}` - create or update a cluster (long running). */
  async clustersCreateOrUpdate(rg: string, cn: string, body: unknown, o: RequestOptions = {}): Promise<Cluster> {
    return this.call<Cluster>("PUT", CL, [rg, cn], o, body);
  }

  /** `GET .../clusters/{clusterName}/attachedDatabaseConfigurations` - list attached configurations. */
  async attachedDatabaseConfigurationsListByCluster(
    rg: string,
    cn: string,
    o: RequestOptions = {}
  ): Promise<AttachedDatabaseConfigurationListResult> {
    return this.call<AttachedDatabaseConfigurationListResult>(
      "GET",
      `${CL}/attachedDatabaseConfigurations`,
      [rg, cn],
      o
    );
  }

  /** `DELETE .../attachedDatabaseConfigurations/{name}` - delete an attached configuration (long running). */
  async attachedDatabaseConfigurationsDelete(rg: string, cn: string, adc: string, o: RequestOptions = {}): Promise<void> {
    await this.call<unknown>("DELETE", ADC, [rg, cn, adc], o);
  }

  /** `GET .../attachedDatabaseConfigurations/{name}` - get an attached configuration. */
  async attachedDatabaseConfigurationsGet(
    rg: string,
    cn: string,
    adc: string,
    o: RequestOptions = {}
  ): Promise<AttachedDatabaseConfiguration> {
    return this.call<AttachedDatabaseConfiguration>("GET", ADC, [rg, cn, adc], o);
  }

  /** `PUT .../attachedDatabaseConfigurations/{name}` - create or update an attached configuration (long running). */
  async attachedDatabaseConfigurationsCreateOrUpdate(
    rg: string,
    cn: string,
    adc: string,
    body: unknown,
    o: RequestOptions = {}
  ): Promise<AttachedDatabaseConfiguration> {
    return this.call<AttachedDatabaseConfiguration>("PUT", ADC, [rg, cn, adc], o, body);
  }

  /** `POST .../clusters/{clusterName}/checkNameAvailability` - check database name availability. */
  async databasesCheckNameAvailability(rg: string, cn: string, body: unknown, o: RequestOptions = {}): Promise<CheckNameResult> {
    return this.call<CheckNameResult>("POST", `${CL}/checkNameAvailability`, [rg, cn], o, body);
  }

  /** `GET .../clusters/{clusterName}/databases` - list databases of a cluster. */
  async databasesListByCluster(rg: string, cn: string, o: RequestOptions = {}): Promise<DatabaseListResult> {
    return this.call<DatabaseListResult>("GET", `${CL}/databases`, [rg, cn], o);
  }

  /** `DELETE .../databases/{databaseName}` - delete a database (long running). */
  async databasesDelete(rg: string, cn: string, db: string, o: RequestOptions = {}): Promise<void> {
    await this.call<unknown>("DELETE", DB, [rg, cn, db], o);
  }

  /** `GET .../databases/{databaseName}` - get a database. */
  async databasesGet(rg: string, cn: string, db: string, o: RequestOptions = {}): Promise<Database> {
    return this.call<Database>("GET", DB, [rg, cn, db], o);
  }

  /** `PATCH .../databases/{databaseName}` - update a database (long running). */
  async databasesUpdate(rg: string, cn: string, db: string, body: unknown, o: RequestOptions = {}): Promise<Database> {
    return this.call<Database>("PATCH", DB, [rg, cn, db], o, body);
  }

  /** `PUT .../databases/{databaseName}` - create or update a database (long running). */
  async databasesCreateOrUpdate(
    rg: string,
    cn: string,
    db: string,
    body: unknown,
    o: RequestOptions = {}
  ): Promise<Database> {
    return this.call<Database>("PUT", DB, [rg, cn, db], o, body);
  }

  /** `POST .../databases/{databaseName}/addPrincipals` - add database principals. */
  async databasesAddPrincipals(
    rg: string,
    cn: string,
    db: string,
    body: unknown,
    o: RequestOptions = {}
  ): Promise<DatabasePrincipalListResult> {
    return this.call<DatabasePrincipalListResult>("POST", `${DB}/addPrincipals`, [rg, cn, db], o, body);
  }

  /** `POST .../databases/{databaseName}/checkNameAvailability` - check data connection name availability. */
  async dataConnectionsCheckNameAvailability(
    rg: string,
    cn: string,
    db: string,
    body: unknown,
    o: RequestOptions = {}
  ): Promise<CheckNameResult> {
    return this.call<CheckNameResult>("POST", `${DB}/checkNameAvailability`, [rg, cn, db], o, body);
  }

  /** `POST .../databases/{databaseName}/dataConnectionValidation` - validate data connection parameters. */
  async dataConnectionsValidate(
    rg: string,
    cn: string,
    db: string,
    body: unknown,
    o: RequestOptions = {}
  ): Promise<DataConnectionValidationListResult> {
    return this.call<DataConnectionValidationListResult>("POST", `${DB}/dataConnectionValidation`, [rg, cn, db], o, body);
  }

  /** `GET .../databases/{databaseName}/dataConnections` - list data connections. */
  async dataConnectionsListByDatabase(
    rg: string,
    cn: string,
    db: string,
    o: RequestOptions = {}
  ): Promise<DataConnectionListResult> {
    return this.call<DataConnectionListResult>("GET", `${DB}/dataConnections`, [rg, cn, db], o);
  }

  /** `DELETE .../dataConnections/{dataConnectionName}` - delete a data connection (long running). */
  async dataConnectionsDelete(rg: string, cn: string, db: string, dc: string, o: RequestOptions = {}): Promise<void> {
    await this.call<unknown>("DELETE", DC, [rg, cn, db, dc], o);
  }

  /** `GET .../dataConnections/{dataConnectionName}` - get a data connection. */
  async dataConnectionsGet(
    rg: string,
    cn: string,
    db: string,
    dc: string,
    o: RequestOptions = {}
  ): Promise<DataConnection> {
    return this.call<DataConnection>("GET", DC, [rg, cn, db, dc], o);
  }

  /** `PATCH .../dataConnections/{dataConnectionName}` - update a data connection (long running). */
  async dataConnectionsUpdate(
    rg: string,
    cn: string,
    db: string,
    dc: string,
    body: unknown,
    o: RequestOptions = {}
  ): Promise<DataConnection> {
    return this.call<DataConnection>("PATCH", DC, [rg, cn, db, dc], o, body);
  }

  /** `PUT .../dataConnections/{dataConnectionName}` - create or update a data connection (long running). */
  async dataConnectionsCreateOrUpdate(
    rg: string,
    cn: string,
    db: string,
    dc: string,
    body: unknown,
    o: RequestOptions = {}
  ): Promise<DataConnection> {
    return this.call<DataConnection>("PUT", DC, [rg, cn, db, dc], o, body);
  }

  /** `POST .../databases/{databaseName}/listPrincipals` - list database principals. */
  async databasesListPrincipals(
    rg: string,
    cn: string,
    db: string,
    o: RequestOptions = {}
  ): Promise<DatabasePrincipalListResult> {
    return this.call<DatabasePrincipalListResult>("POST", `${DB}/listPrincipals`, [rg, cn, db], o);
  }

  /** `POST .../databases/{databaseName}/removePrincipals` - remove database principals. */
  async databasesRemovePrincipals(
    rg: string,
    cn: string,
    db: string,
    body: unknown,
    o: RequestOptions = {}
  ): Promise<DatabasePrincipalListResult> {
    return this.call<DatabasePrincipalListResult>("POST", `${DB}/removePrincipals`, [rg, cn, db], o, body);
  }

  /** `POST .../clusters/{clusterName}/detachFollowerDatabases` - detach follower databases (long running). */
  async clustersDetachFollowerDatabases(rg: string, cn: string, body: unknown, o: RequestOptions = {}): Promise<void> {
    await this.call<unknown>("POST", `${CL}/detachFollowerDatabases`, [rg, cn], o, body);
  }

  /** `POST .../clusters/{clusterName}/listFollowerDatabases` - list follower databases. */
  async clustersListFollowerDatabases(
    rg: string,
    cn: string,
    o: RequestOptions = {}
  ): Promise<FollowerDatabaseListResult> {
    return this.call<FollowerDatabaseListResult>("POST", `${CL}/listFollowerDatabases`, [rg, cn], o);
  }

  /** `GET .../clusters/{clusterName}/skus` - list SKUs available for a cluster. */
  async clustersListSkusByResource(
    rg: string,
    cn: string,
    o: RequestOptions = {}
  ): Promise<ListResourceSkusResult> {
    return this.call<ListResourceSkusResult>("GET", `${CL}/skus`, [rg, cn], o);
  }

  /** `POST .../clusters/{clusterName}/start` - start a cluster (long running). */
  async clustersStart(rg: string, cn: string, o: RequestOptions = {}): Promise<void> {
    await this.call<unknown>("POST", `${CL}/start`, [rg, cn], o);
  }

  /** `POST .../clusters/{clusterName}/stop` - stop a cluster (long running). */
  async clustersStop(rg: string, cn: string, o: RequestOptions = {}): Promise<void> {
    await this.call<unknown>("POST", `${CL}/stop`, [rg, cn], o);
  }

  /** Resolve the bearer token at most once per concurrent refresh wave (no thundering herd). */
  private async token(): Promise<string | undefined> {
    if (typeof this.a !== "function") {
      return this.a;
    }
    if (this.p === null) {
      this.p = Promise.resolve()
        .then(() => (this.a as () => string | Promise<string>)())
        .then(
          (value) => {
            this.p = null;
            return value;
          },
          (error: unknown) => {
            this.p = null;
            throw error;
          }
        );
    }
    return this.p;
  }

  private async call<T>(
    method: string,
    path: string,
    params: readonly PathValue[],
    o: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, params, { "api-version": o.apiVersion ?? this.v });
    if (body !== undefined) {
      safePayload(body);
    }
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; attempt <= this.r; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.t);
      const forward = (): void => controller.abort();
      o.signal?.addEventListener("abort", forward, { once: true });
      let token: string | undefined;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.h)) {
          headers.set(header(key, true), header(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        token = await this.token();
        if (token) {
          headers.set("Authorization", header(`Bearer ${token}`));
        }

        const response = await this.f(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = text;
        if (text === "") {
          parsed = undefined;
        } else {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", response.status, text);
            }
          }
        }

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.r) {
          const after = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(after > 0 ? Math.min(after * 1000, 2_000) : this.d * (attempt + 1));
          continue;
        }
        throw new ApiError(redact(`HTTP ${response.status} for ${method} ${path}`, token), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.r) {
          await sleep(this.d * (attempt + 1));
          continue;
        }
        throw new Error(
          redact(`${error instanceof Error ? error.message : "Request failed"} (${method} ${path})`, token)
        );
      } finally {
        clearTimeout(timer);
        o.signal?.removeEventListener("abort", forward);
      }
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new KustoClient(options)`. */
export function createClient(options: ClientOptions = {}): KustoClient {
  return new KustoClient(options);
}
