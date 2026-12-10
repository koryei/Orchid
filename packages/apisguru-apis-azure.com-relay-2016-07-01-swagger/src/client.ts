/**
 * Zero-dependency TypeScript SDK for the Azure Relay Management API
 * (`apisguru-apis-azure.com-relay-2016-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Built from a compact route table plus one shared transport routine so the
 * minified + gzipped payload stays well below 5 KB.
 */

import { RETRYING, headerValue, pathValue, wait } from "./primitives";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const P = "/providers/Microsoft.Relay";
const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const NS = `${RG}${P}/namespaces/{namespaceName}`;
const R = "{authorizationRuleName}";
const NAR = `${NS}/AuthorizationRules`;
const NARI = `${NAR}/${R}`;
const HC = `${NS}/HybridConnections/{hybridConnectionName}`;
const HCAR = `${HC}/authorizationRules`;
const HCARI = `${HCAR}/${R}`;
const WR = `${NS}/WcfRelays/{relayName}`;
const WRAR = `${WR}/authorizationRules`;
const WRARI = `${WRAR}/${R}`;
const LK = `${NARI}/listKeys`;
const RK = `${NARI}/regenerateKeys`;
const HLK = `${HCARI}/ListKeys`;
const HRK = `${HCARI}/regenerateKeys`;
const WLK = `${WRARI}/ListKeys`;
const WRK = `${WRARI}/regenerateKeys`;

const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", `${P}/operations`, "Operations_List"],
  ["POST", `${SUB}${P}/CheckNameAvailability`, "Namespaces_CheckNameAvailability"],
  ["GET", `${SUB}${P}/Namespaces`, "Namespaces_List"],
  ["GET", `${RG}${P}/Namespaces`, "Namespaces_ListByResourceGroup"],
  ["DELETE", NS, "Namespaces_Delete"],
  ["GET", NS, "Namespaces_Get"],
  ["PATCH", NS, "Namespaces_Update"],
  ["PUT", NS, "Namespaces_CreateOrUpdate"],
  ["GET", NAR, "Namespaces_ListAuthorizationRules"],
  ["POST", NAR, "Namespaces_ListPostAuthorizationRules"],
  ["DELETE", NARI, "Namespaces_DeleteAuthorizationRule"],
  ["GET", NARI, "Namespaces_GetAuthorizationRule"],
  ["POST", NARI, "Namespaces_PostAuthorizationRule"],
  ["PUT", NARI, "Namespaces_CreateOrUpdateAuthorizationRule"],
  ["POST", LK, "Namespaces_ListKeys"],
  ["POST", RK, "Namespaces_RegenerateKeys"],
  ["GET", `${NS}/HybridConnections`, "HybridConnections_ListByNamespace"],
  ["DELETE", HC, "HybridConnections_Delete"],
  ["GET", HC, "HybridConnections_Get"],
  ["PUT", HC, "HybridConnections_CreateOrUpdate"],
  ["GET", HCAR, "HybridConnections_ListAuthorizationRules"],
  ["POST", HCAR, "HybridConnections_ListPostAuthorizationRules"],
  ["DELETE", HCARI, "HybridConnections_DeleteAuthorizationRule"],
  ["GET", HCARI, "HybridConnections_GetAuthorizationRule"],
  ["POST", HCARI, "HybridConnections_PostAuthorizationRule"],
  ["PUT", HCARI, "HybridConnections_CreateOrUpdateAuthorizationRule"],
  ["POST", HLK, "HybridConnections_ListKeys"],
  ["POST", HRK, "HybridConnections_RegenerateKeys"],
  ["GET", `${NS}/WcfRelays`, "WCFRelays_ListByNamespace"],
  ["DELETE", WR, "WCFRelays_Delete"],
  ["GET", WR, "WCFRelays_Get"],
  ["PUT", WR, "WCFRelays_CreateOrUpdate"],
  ["GET", WRAR, "WCFRelays_ListAuthorizationRules"],
  ["POST", WRAR, "WCFRelays_ListPostAuthorizationRules"],
  ["DELETE", WRARI, "WCFRelays_DeleteAuthorizationRule"],
  ["GET", WRARI, "WCFRelays_GetAuthorizationRule"],
  ["POST", WRARI, "WCFRelays_PostAuthorizationRule"],
  ["PUT", WRARI, "WCFRelays_CreateOrUpdateAuthorizationRule"],
  ["POST", WLK, "WCFRelays_ListKeys"],
  ["POST", WRK, "WCFRelays_RegenerateKeys"],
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

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** An EventHub/Relay REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
  };
}

/** Result of the operations listing. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Name availability request body. */
export interface CheckNameAvailability {
  readonly name: string;
}

/** Reason a namespace name is unavailable. */
export type UnavailableReason =
  | "None"
  | "InvalidName"
  | "SubscriptionIsDisabled"
  | "NameInUse"
  | "NameInLockdown"
  | "TooManyNamespaceInCurrentSubscription";

/** Name availability response. */
export interface CheckNameAvailabilityResult {
  readonly nameAvailable?: boolean;
  readonly reason?: UnavailableReason;
  readonly message?: string;
}

/** Shared Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** A tracked Azure resource. */
export interface TrackedResource extends Resource {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** Namespace SKU. */
export interface Sku {
  readonly name: "Standard";
  readonly tier: "Standard";
}

/** Mutable namespace properties. */
export interface RelayNamespaceProperties {
  readonly createdAt?: string;
  readonly updatedAt?: string;
  readonly metricId?: string;
  readonly provisioningState?: string;
  readonly serviceBusEndpoint?: string;
}

/** Description of a Relay namespace. */
export interface RelayNamespace extends TrackedResource {
  readonly sku?: Sku;
  readonly properties?: RelayNamespaceProperties;
}

/** Namespace update payload. */
export interface RelayNamespaceUpdateParameter {
  readonly tags?: Record<string, string>;
  readonly sku?: Sku;
}

/** Paged namespace listing. */
export interface RelayNamespaceListResult {
  readonly value?: readonly RelayNamespace[];
  readonly nextLink?: string;
}

/** Rights granted by an authorization rule. */
export type AccessRights = "Manage" | "Send" | "Listen";

/** Authorization rule properties. */
export interface AuthorizationRuleProperties {
  readonly rights: readonly AccessRights[];
}

/** Description of an authorization rule. */
export interface AuthorizationRule extends Resource {
  readonly properties: AuthorizationRuleProperties;
}

/** Paged authorization rule listing. */
export interface AuthorizationRuleListResult {
  readonly value?: readonly AuthorizationRule[];
  readonly nextLink?: string;
}

/** Namespace/relay connection string bundle. */
export interface AuthorizationRuleKeys {
  readonly keyName?: string;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
  readonly primaryConnectionString?: string;
  readonly secondaryConnectionString?: string;
}

/** Key regeneration payload. */
export interface RegenerateKeysParameters {
  readonly policyKey?: "PrimaryKey" | "SecondaryKey";
}

/** Mutable hybrid connection properties. */
export interface HybridConnectionProperties {
  readonly createdAt?: string;
  readonly updatedAt?: string;
  readonly listenerCount?: number;
  readonly requiresClientAuthorization?: boolean;
  readonly userMetadata?: string;
}

/** Description of a hybrid connection. */
export interface HybridConnection extends Resource {
  readonly properties?: HybridConnectionProperties;
}

/** Paged hybrid connection listing. */
export interface HybridConnectionListResult {
  readonly value?: readonly HybridConnection[];
  readonly nextLink?: string;
}

/** Relay type of a WCF relay. */
export type Relaytype = "NetTcp" | "Http";

/** Mutable WCF relay properties. */
export interface WcfRelayProperties {
  readonly createdAt?: string;
  readonly updatedAt?: string;
  readonly isDynamic?: boolean;
  readonly listenerCount?: number;
  readonly relayType?: Relaytype;
  readonly requiresClientAuthorization?: boolean;
  readonly requiresTransportSecurity?: boolean;
  readonly userMetadata?: string;
}

/** Description of a WCF relay. */
export interface WcfRelay extends Resource {
  readonly properties?: WcfRelayProperties;
}

/** Paged WCF relay listing. */
export interface WcfRelaysListResult {
  readonly value?: readonly WcfRelay[];
  readonly nextLink?: string;
}

/** Relay service error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Parameters identifying a namespace. */
export interface NamespaceParams {
  readonly resourceGroupName: string;
  readonly namespaceName: string;
}

/** Parameters identifying an authorization rule. */
export interface AuthorizationRuleParams extends NamespaceParams {
  readonly authorizationRuleName: string;
}

/** Parameters identifying a hybrid connection. */
export interface HybridConnectionParams extends NamespaceParams {
  readonly hybridConnectionName: string;
}

/** Parameters identifying a hybrid connection authorization rule. */
export interface HybridConnectionRuleParams extends HybridConnectionParams {
  readonly authorizationRuleName: string;
}

/** Parameters identifying a WCF relay. */
export interface WcfRelayParams extends NamespaceParams {
  readonly relayName: string;
}

/** Parameters identifying a WCF relay authorization rule. */
export interface WcfRelayRuleParams extends WcfRelayParams {
  readonly authorizationRuleName: string;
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

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Relay Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const namespaces = await client.listNamespaces();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly version: string;
  private readonly token: ClientOptions["accessToken"];
  private readonly extra: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly delay: number;
  private readonly http: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.subscriptionId = options.subscriptionId ?? "";
    this.version = options.apiVersion ?? "2016-07-01";
    this.token = options.accessToken;
    this.extra = options.headers ?? {};
    this.timeout = options.timeoutMs ?? 15_000;
    this.retries = options.maxRetries ?? 2;
    this.delay = options.baseDelayMs ?? 50;
    this.http = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return pathValue(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  // ---------------------------------------------------------------- operations

  /** `GET /providers/Microsoft.Relay/operations` */
  listOperations(o: RequestOptions = {}): Promise<OperationListResult> {
    return this.call<OperationListResult>("GET", `${P}/operations`, o);
  }

  // ---------------------------------------------------------------- namespaces

  /** `POST .../CheckNameAvailability` */
  checkNameAvailability(body: CheckNameAvailability, o: RequestOptions = {}): Promise<CheckNameAvailabilityResult> {
    return this.call<CheckNameAvailabilityResult>("POST", `${SUB}${P}/CheckNameAvailability`, o, {}, body);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Relay/Namespaces` */
  listNamespaces(o: RequestOptions = {}): Promise<RelayNamespaceListResult> {
    return this.call<RelayNamespaceListResult>("GET", `${SUB}${P}/Namespaces`, o);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../Namespaces` */
  listNamespacesByResourceGroup(resourceGroupName: string, o: RequestOptions = {}): Promise<RelayNamespaceListResult> {
    return this.call<RelayNamespaceListResult>("GET", `${RG}${P}/Namespaces`, o, { resourceGroupName });
  }

  /** `GET .../namespaces/{namespaceName}` */
  getNamespace(p: NamespaceParams, o: RequestOptions = {}): Promise<RelayNamespace> {
    return this.call<RelayNamespace>("GET", NS, o, { ...p });
  }

  /** `PUT .../namespaces/{namespaceName}` */
  createOrUpdateNamespace(p: NamespaceParams, body: RelayNamespace, o: RequestOptions = {}): Promise<RelayNamespace> {
    return this.call<RelayNamespace>("PUT", NS, o, { ...p }, body);
  }

  /** `PATCH .../namespaces/{namespaceName}` */
  updateNamespace(
    p: NamespaceParams,
    body: RelayNamespaceUpdateParameter,
    o: RequestOptions = {}
  ): Promise<RelayNamespace> {
    return this.call<RelayNamespace>("PATCH", NS, o, { ...p }, body);
  }

  /** `DELETE .../namespaces/{namespaceName}` */
  async deleteNamespace(p: NamespaceParams, o: RequestOptions = {}): Promise<void> {
    await this.call("DELETE", NS, o, { ...p });
  }

  // ------------------------------------------------- namespace authorization

  /** `GET .../namespaces/{namespaceName}/AuthorizationRules` */
  listNamespaceAuthorizationRules(p: NamespaceParams, o: RequestOptions = {}): Promise<AuthorizationRuleListResult> {
    return this.call<AuthorizationRuleListResult>("GET", NAR, o, { ...p });
  }

  /** `POST .../namespaces/{namespaceName}/AuthorizationRules` */
  postNamespaceAuthorizationRules(p: NamespaceParams, o: RequestOptions = {}): Promise<AuthorizationRuleListResult> {
    return this.call<AuthorizationRuleListResult>("POST", NAR, o, { ...p });
  }

  /** `GET .../AuthorizationRules/{authorizationRuleName}` */
  getNamespaceAuthorizationRule(p: AuthorizationRuleParams, o: RequestOptions = {}): Promise<AuthorizationRule> {
    return this.call<AuthorizationRule>("GET", NARI, o, { ...p });
  }

  /** `POST .../AuthorizationRules/{authorizationRuleName}` */
  postNamespaceAuthorizationRule(p: AuthorizationRuleParams, o: RequestOptions = {}): Promise<AuthorizationRule> {
    return this.call<AuthorizationRule>("POST", NARI, o, { ...p });
  }

  /** `PUT .../AuthorizationRules/{authorizationRuleName}` */
  createOrUpdateNamespaceAuthorizationRule(
    p: AuthorizationRuleParams,
    body: AuthorizationRule,
    o: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.call<AuthorizationRule>("PUT", NARI, o, { ...p }, body);
  }

  /** `DELETE .../AuthorizationRules/{authorizationRuleName}` */
  async deleteNamespaceAuthorizationRule(p: AuthorizationRuleParams, o: RequestOptions = {}): Promise<void> {
    await this.call("DELETE", NARI, o, { ...p });
  }

  /** `POST .../AuthorizationRules/{authorizationRuleName}/listKeys` */
  listNamespaceKeys(p: AuthorizationRuleParams, o: RequestOptions = {}): Promise<AuthorizationRuleKeys> {
    return this.call<AuthorizationRuleKeys>("POST", LK, o, { ...p });
  }

  /** `POST .../AuthorizationRules/{authorizationRuleName}/regenerateKeys` */
  regenerateNamespaceKeys(
    p: AuthorizationRuleParams,
    body: RegenerateKeysParameters,
    o: RequestOptions = {}
  ): Promise<AuthorizationRuleKeys> {
    return this.call<AuthorizationRuleKeys>("POST", RK, o, { ...p }, body);
  }

  // ------------------------------------------------------- hybrid connections

  /** `GET .../HybridConnections` */
  listHybridConnections(p: NamespaceParams, o: RequestOptions = {}): Promise<HybridConnectionListResult> {
    return this.call<HybridConnectionListResult>("GET", `${NS}/HybridConnections`, o, { ...p });
  }

  /** `GET .../HybridConnections/{hybridConnectionName}` */
  getHybridConnection(p: HybridConnectionParams, o: RequestOptions = {}): Promise<HybridConnection> {
    return this.call<HybridConnection>("GET", HC, o, { ...p });
  }

  /** `PUT .../HybridConnections/{hybridConnectionName}` */
  createOrUpdateHybridConnection(
    p: HybridConnectionParams,
    body: HybridConnection,
    o: RequestOptions = {}
  ): Promise<HybridConnection> {
    return this.call<HybridConnection>("PUT", HC, o, { ...p }, body);
  }

  /** `DELETE .../HybridConnections/{hybridConnectionName}` */
  async deleteHybridConnection(p: HybridConnectionParams, o: RequestOptions = {}): Promise<void> {
    await this.call("DELETE", HC, o, { ...p });
  }

  /** `GET .../HybridConnections/{hybridConnectionName}/authorizationRules` */
  listHybridConnectionAuthorizationRules(
    p: HybridConnectionParams,
    o: RequestOptions = {}
  ): Promise<AuthorizationRuleListResult> {
    return this.call<AuthorizationRuleListResult>("GET", HCAR, o, { ...p });
  }

  /** `POST .../HybridConnections/{hybridConnectionName}/authorizationRules` */
  postHybridConnectionAuthorizationRules(
    p: HybridConnectionParams,
    o: RequestOptions = {}
  ): Promise<AuthorizationRuleListResult> {
    return this.call<AuthorizationRuleListResult>("POST", HCAR, o, { ...p });
  }

  /** `GET .../authorizationRules/{authorizationRuleName}` */
  getHybridConnectionAuthorizationRule(
    p: HybridConnectionRuleParams,
    o: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.call<AuthorizationRule>("GET", HCARI, o, { ...p });
  }

  /** `POST .../authorizationRules/{authorizationRuleName}` */
  postHybridConnectionAuthorizationRule(
    p: HybridConnectionRuleParams,
    o: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.call<AuthorizationRule>("POST", HCARI, o, { ...p });
  }

  /** `PUT .../authorizationRules/{authorizationRuleName}` */
  createOrUpdateHybridConnectionAuthorizationRule(
    p: HybridConnectionRuleParams,
    body: AuthorizationRule,
    o: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.call<AuthorizationRule>("PUT", HCARI, o, { ...p }, body);
  }

  /** `DELETE .../authorizationRules/{authorizationRuleName}` */
  async deleteHybridConnectionAuthorizationRule(p: HybridConnectionRuleParams, o: RequestOptions = {}): Promise<void> {
    await this.call("DELETE", HCARI, o, { ...p });
  }

  /** `POST .../authorizationRules/{authorizationRuleName}/ListKeys` */
  listHybridConnectionKeys(p: HybridConnectionRuleParams, o: RequestOptions = {}): Promise<AuthorizationRuleKeys> {
    return this.call<AuthorizationRuleKeys>("POST", HLK, o, { ...p });
  }

  /** `POST .../authorizationRules/{authorizationRuleName}/regenerateKeys` */
  regenerateHybridConnectionKeys(
    p: HybridConnectionRuleParams,
    body: RegenerateKeysParameters,
    o: RequestOptions = {}
  ): Promise<AuthorizationRuleKeys> {
    return this.call<AuthorizationRuleKeys>("POST", HRK, o, { ...p }, body);
  }

  // ------------------------------------------------------------- WCF relays

  /** `GET .../WcfRelays` */
  listWcfRelays(p: NamespaceParams, o: RequestOptions = {}): Promise<WcfRelaysListResult> {
    return this.call<WcfRelaysListResult>("GET", `${NS}/WcfRelays`, o, { ...p });
  }

  /** `GET .../WcfRelays/{relayName}` */
  getWcfRelay(p: WcfRelayParams, o: RequestOptions = {}): Promise<WcfRelay> {
    return this.call<WcfRelay>("GET", WR, o, { ...p });
  }

  /** `PUT .../WcfRelays/{relayName}` */
  createOrUpdateWcfRelay(p: WcfRelayParams, body: WcfRelay, o: RequestOptions = {}): Promise<WcfRelay> {
    return this.call<WcfRelay>("PUT", WR, o, { ...p }, body);
  }

  /** `DELETE .../WcfRelays/{relayName}` */
  async deleteWcfRelay(p: WcfRelayParams, o: RequestOptions = {}): Promise<void> {
    await this.call("DELETE", WR, o, { ...p });
  }

  /** `GET .../WcfRelays/{relayName}/authorizationRules` */
  listWcfRelayAuthorizationRules(p: WcfRelayParams, o: RequestOptions = {}): Promise<AuthorizationRuleListResult> {
    return this.call<AuthorizationRuleListResult>("GET", WRAR, o, { ...p });
  }

  /** `POST .../WcfRelays/{relayName}/authorizationRules` */
  postWcfRelayAuthorizationRules(p: WcfRelayParams, o: RequestOptions = {}): Promise<AuthorizationRuleListResult> {
    return this.call<AuthorizationRuleListResult>("POST", WRAR, o, { ...p });
  }

  /** `GET .../authorizationRules/{authorizationRuleName}` */
  getWcfRelayAuthorizationRule(p: WcfRelayRuleParams, o: RequestOptions = {}): Promise<AuthorizationRule> {
    return this.call<AuthorizationRule>("GET", WRARI, o, { ...p });
  }

  /** `POST .../authorizationRules/{authorizationRuleName}` */
  postWcfRelayAuthorizationRule(p: WcfRelayRuleParams, o: RequestOptions = {}): Promise<AuthorizationRule> {
    return this.call<AuthorizationRule>("POST", WRARI, o, { ...p });
  }

  /** `PUT .../authorizationRules/{authorizationRuleName}` */
  createOrUpdateWcfRelayAuthorizationRule(
    p: WcfRelayRuleParams,
    body: AuthorizationRule,
    o: RequestOptions = {}
  ): Promise<AuthorizationRule> {
    return this.call<AuthorizationRule>("PUT", WRARI, o, { ...p }, body);
  }

  /** `DELETE .../authorizationRules/{authorizationRuleName}` */
  async deleteWcfRelayAuthorizationRule(p: WcfRelayRuleParams, o: RequestOptions = {}): Promise<void> {
    await this.call("DELETE", WRARI, o, { ...p });
  }

  /** `POST .../authorizationRules/{authorizationRuleName}/ListKeys` */
  listWcfRelayKeys(p: WcfRelayRuleParams, o: RequestOptions = {}): Promise<AuthorizationRuleKeys> {
    return this.call<AuthorizationRuleKeys>("POST", WLK, o, { ...p });
  }

  /** `POST .../authorizationRules/{authorizationRuleName}/regenerateKeys` */
  regenerateWcfRelayKeys(
    p: WcfRelayRuleParams,
    body: RegenerateKeysParameters,
    o: RequestOptions = {}
  ): Promise<AuthorizationRuleKeys> {
    return this.call<AuthorizationRuleKeys>("POST", WRK, o, { ...p }, body);
  }

  // ---------------------------------------------------------------- transport

  private async call<T>(
    method: string,
    path: string,
    o: RequestOptions = {},
    params: Record<string, PathValue> = {},
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, params, { "api-version": o.apiVersion ?? this.version });
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const forward = (): void => controller.abort();
      o.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.extra)) {
          headers.set(key, headerValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = typeof this.token === "function" ? await this.token() : this.token;
        if (token) {
          headers.set("Authorization", headerValue(`Bearer ${token}`));
        }

        const response = await this.http(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYING.includes(response.status) && attempt < this.retries) {
          const after = Number(response.headers.get("Retry-After") ?? "0");
          await wait(Number.isFinite(after) && after > 0 ? Math.min(after * 1_000, 2_000) : this.delay * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.retries) {
          await wait(this.delay * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        o.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
