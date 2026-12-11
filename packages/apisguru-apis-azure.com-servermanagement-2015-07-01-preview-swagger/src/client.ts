/**
 * Zero-dependency TypeScript SDK for the Azure Server Management service
 * (`apisguru-apis-azure.com-servermanagement-2015-07-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every path, query, header and body value is validated before it reaches the
 * network so hostile input cannot pivot the request origin, traverse the path,
 * pollute prototypes, inject headers or leak credentials into error messages.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const GATEWAYS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways";
const GATEWAY = `${GATEWAYS}/{gatewayName}`;
const NODES = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes";
const NODE = `${NODES}/{nodeName}`;
const SESSIONS = `${NODE}/sessions/{session}`;
const PSSESSIONS = `${SESSIONS}/features/powerShellConsole/pssessions`;
const PSSESSION = `${PSSESSIONS}/{pssession}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServerManagement/gateways",
    operationId: "Gateway_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ServerManagement/nodes",
    operationId: "Node_List",
  },
  { method: "GET", path: GATEWAYS, operationId: "Gateway_ListForResourceGroup" },
  { method: "DELETE", path: GATEWAY, operationId: "Gateway_Delete" },
  { method: "GET", path: GATEWAY, operationId: "Gateway_Get" },
  { method: "PATCH", path: GATEWAY, operationId: "Gateway_Update" },
  { method: "PUT", path: GATEWAY, operationId: "Gateway_Create" },
  { method: "POST", path: `${GATEWAY}/profile`, operationId: "Gateway_GetProfile" },
  { method: "POST", path: `${GATEWAY}/regenerateprofile`, operationId: "Gateway_RegenerateProfile" },
  { method: "POST", path: `${GATEWAY}/upgradetolatest`, operationId: "Gateway_Upgrade" },
  { method: "GET", path: NODES, operationId: "Node_ListForResourceGroup" },
  { method: "DELETE", path: NODE, operationId: "Node_Delete" },
  { method: "GET", path: NODE, operationId: "Node_Get" },
  { method: "PATCH", path: NODE, operationId: "Node_Update" },
  { method: "PUT", path: NODE, operationId: "Node_Create" },
  { method: "DELETE", path: SESSIONS, operationId: "Session_Delete" },
  { method: "GET", path: SESSIONS, operationId: "Session_Get" },
  { method: "PUT", path: SESSIONS, operationId: "Session_Create" },
  { method: "GET", path: PSSESSIONS, operationId: "PowerShell_ListSession" },
  { method: "GET", path: PSSESSION, operationId: "PowerShell_GetCommandStatus" },
  { method: "PATCH", path: PSSESSION, operationId: "PowerShell_UpdateCommand" },
  { method: "PUT", path: PSSESSION, operationId: "PowerShell_CreateSession" },
  { method: "POST", path: `${PSSESSION}/cancel`, operationId: "PowerShell_CancelCommand" },
  { method: "POST", path: `${PSSESSION}/invokeCommand`, operationId: "PowerShell_InvokeCommand" },
  { method: "POST", path: `${PSSESSION}/tab`, operationId: "PowerShell_TabCompletion" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure Resource Manager resource information. */
export interface Resource {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Error message returned by the service. */
export interface ErrorDefinition {
  readonly code?: number;
  readonly fields?: string;
  readonly message?: string;
}

/** Auto upgrade setting of a gateway. */
export type AutoUpgrade = "On" | "Off";

/** Expanded gateway status information. */
export interface GatewayStatus {
  readonly availableMemoryMByte?: number;
  readonly friendlyOsName?: string;
  readonly gatewayCpuUtilizationPercent?: number;
  readonly gatewayId?: string;
  readonly gatewayVersion?: string;
  readonly gatewayWorkingSetMByte?: number;
  readonly installedDate?: string;
  readonly logicalProcessorCount?: number;
  readonly name?: string;
  readonly statusUpdated?: string;
  readonly totalCpuUtilizationPercent?: number;
}

/** Parameters supplied to gateway create/update operations. */
export interface GatewayParameters {
  readonly location?: string;
  readonly properties?: { readonly autoUpgrade?: AutoUpgrade };
  readonly tags?: Record<string, string>;
}

/** Gateway resource properties. */
export interface GatewayResourceProperties {
  readonly activeMessageCount?: number;
  readonly autoUpgrade?: AutoUpgrade;
  readonly created?: string;
  readonly desiredVersion?: string;
  readonly instances?: readonly GatewayStatus[];
  readonly latestPublishedMsiVersion?: string;
  readonly publishedTimeUtc?: string;
  readonly updated?: string;
}

/** A gateway resource. */
export interface GatewayResource extends Resource {
  readonly properties?: GatewayResourceProperties;
}

/** Collection of gateway resources. */
export interface GatewayResources {
  readonly nextLink?: string;
  readonly value?: readonly GatewayResource[];
}

/** JSON properties used by the gateway service to communicate with the resource. */
export interface GatewayProfile {
  readonly dataPlaneServiceBaseAddress?: string;
  readonly environment?: string;
  readonly gatewayId?: string;
  readonly messagingAccount?: string;
  readonly messagingKey?: string;
  readonly messagingNamespace?: string;
  readonly requestQueue?: string;
  readonly responseTopic?: string;
  readonly statusBlobSignature?: string;
  readonly upgradeManifestUrl?: string;
}

/** Parameters supplied to node create/update operations. */
export interface NodeParameters {
  readonly location?: string;
  readonly properties?: {
    readonly connectionName?: string;
    readonly gatewayId?: string;
    readonly password?: string;
    readonly userName?: string;
  };
  readonly tags?: Record<string, string>;
}

/** Node resource properties. */
export interface NodeResourceProperties {
  readonly connectionName?: string;
  readonly created?: string;
  readonly gatewayId?: string;
  readonly updated?: string;
}

/** A node resource. */
export interface NodeResource extends Resource {
  readonly properties?: NodeResourceProperties;
}

/** Collection of node resources. */
export interface NodeResources {
  readonly nextLink?: string;
  readonly value?: readonly NodeResource[];
}

/** Parameters supplied to session create. */
export interface SessionParameters {
  readonly properties?: {
    readonly password?: string;
    readonly userName?: string;
  };
}

/** Session resource properties. */
export interface SessionResourceProperties {
  readonly created?: string;
  readonly updated?: string;
  readonly userName?: string;
}

/** The session object. */
export interface SessionResource extends Resource {
  readonly properties?: SessionResourceProperties;
}

/** Multipart-numeric version number. */
export interface Version {
  readonly build?: number;
  readonly major?: number;
  readonly majorRevision?: number;
  readonly minor?: number;
  readonly minorRevision?: number;
  readonly revision?: number;
}

/** A PowerShell session resource (runspace instance). */
export interface PowerShellSessionResource extends Resource {
  readonly properties?: {
    readonly disconnectedOn?: string;
    readonly expiresOn?: string;
    readonly name?: string;
    readonly runspaceAvailability?: string;
    readonly sessionId?: string;
    readonly state?: string;
    readonly version?: Version;
  };
}

/** Collection of PowerShell session resources. */
export interface PowerShellSessionResources {
  readonly nextLink?: string;
  readonly value?: readonly PowerShellSessionResource[];
}

/** Field description for a PowerShell prompt. */
export interface PromptFieldDescription {
  readonly helpMessage?: string;
  readonly label?: string;
  readonly name?: string;
  readonly promptFieldType?: "String" | "SecureString" | "Credential";
  readonly promptFieldTypeIsList?: boolean;
}

/** One result item of a PowerShell command. */
export interface PowerShellCommandResult {
  readonly backgroundColor?: string;
  readonly caption?: string;
  readonly descriptions?: readonly PromptFieldDescription[];
  readonly exitCode?: number;
  readonly foregroundColor?: string;
  readonly id?: number;
  readonly message?: string;
  readonly messageType?: number;
  readonly prompt?: string;
  readonly value?: string;
}

/** Collection of results from a PowerShell command. */
export interface PowerShellCommandResults {
  readonly command?: string;
  readonly completed?: boolean;
  readonly pssession?: string;
  readonly results?: readonly PowerShellCommandResult[];
}

/** Status of an asynchronous PowerShell command. */
export interface PowerShellCommandStatus extends Resource {
  readonly properties?: PowerShellCommandResults;
}

/** Parameters of a PowerShell script execution command. */
export interface PowerShellCommandParameters {
  readonly properties?: { readonly command?: string };
}

/** Parameters supplied to a tab completion call. */
export interface PowerShellTabCompletionParameters {
  readonly command?: string;
}

/** Tab completion candidates. */
export interface PowerShellTabCompletionResults {
  readonly results?: readonly string[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Path parameters shared by resource-group scoped operations. */
export interface ResourceGroupScope {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Path parameters of gateway operations. */
export interface GatewayScope extends ResourceGroupScope {
  gatewayName: string;
}

/** Path parameters of node operations. */
export interface NodeScope extends ResourceGroupScope {
  nodeName: string;
}

/** Path parameters of session operations. */
export interface SessionScope extends NodeScope {
  session: string;
}

/** Path parameters of PowerShell session operations. */
export interface PowerShellScope extends SessionScope {
  pssession: string;
}

/** Options accepted by subscription-wide list operations. */
export interface SubscriptionScope {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `Gateway_Get` (`$expand=status`). */
export interface GatewayGetParams extends GatewayScope {
  expand?: "status";
}

/** Options accepted by `PowerShell_GetCommandStatus` (`$expand=output`). */
export interface PowerShellGetCommandStatusParams extends PowerShellScope {
  expand?: "output";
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2015-07-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Maximum accepted JSON nesting depth (ReDoS / stack-exhaustion guard). */
export const MAX_JSON_DEPTH = 32;

/** Maximum accepted JSON payload length in characters. */
export const MAX_JSON_LENGTH = 1_000_000;

/** Maximum accepted length of a single header value. */
export const MAX_HEADER_LENGTH = 8_192;

const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const FORBIDDEN_HEADERS = new Set(["host", "content-length", "connection", "transfer-encoding"]);

function isBlockedKey(key: string): boolean {
  const lowered = key.toLowerCase();
  return lowered === "__proto__" || lowered === "constructor" || lowered === "prototype";
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\0]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_HEADER_LENGTH) {
    throw new Error("Header value too long");
  }
  return value;
}

function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Header ${name} may not be overridden`);
  }
  return name;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  const decoded = (() => {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  })();
  if (decoded === "." || decoded === ".." || decoded.includes("..") || /[\\/]/.test(decoded)) {
    throw new Error(`Invalid path parameter ${label}: path traversal rejected`);
  }
  if (/[\r\n\0]/.test(value)) {
    throw new Error(`Invalid path parameter ${label}: CRLF rejected`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function checkDepth(value: unknown, depth: number, seen: Set<object>): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  const asObject = value as object;
  if (seen.has(asObject)) {
    throw new Error("JSON payload contains a cycle");
  }
  seen.add(asObject);
  const children: readonly unknown[] = Array.isArray(value)
    ? (value as readonly unknown[])
    : Object.values(value as Record<string, unknown>);
  for (const child of children) {
    checkDepth(child, depth + 1, seen);
  }
  seen.delete(asObject);
}

/** Copy JSON data while dropping prototype-pollution keys and enforcing depth. */
function cloneSafe(value: unknown, depth: number): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload nesting too deep");
  }
  if (Array.isArray(value)) {
    const items: readonly unknown[] = value;
    return items.map((entry) => cloneSafe(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const target: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (isBlockedKey(key)) {
        continue;
      }
      target[key] = cloneSafe(source[key], depth + 1);
    }
    return target;
  }
  return value;
}

/** Result of defensively parsing an untrusted JSON payload. */
export type SafeJsonResult = { ok: true; value: unknown } | { ok: false; reason: string };

/**
 * Parse a JSON payload defensively: size, nesting depth and prototype keys are
 * all checked before the value is handed back to the caller.
 */
export function parseJsonSafely(text: string): SafeJsonResult {
  if (text.length > MAX_JSON_LENGTH) {
    return { ok: false, reason: "JSON payload too large" };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: "Malformed JSON" };
  }
  try {
    checkDepth(parsed, 0, new Set<object>());
    return { ok: true, value: cloneSafe(parsed, 0) };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : "Unsafe JSON payload" };
  }
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const bounded = text.length > MAX_JSON_LENGTH ? text.slice(0, MAX_JSON_LENGTH) : text;
  const parsed = parseJsonSafely(bounded);
  if (parsed.ok) {
    return parsed.value;
  }
  if (ok) {
    throw new ApiError("Malformed JSON response", 200, bounded.slice(0, 200));
  }
  return bounded;
}

function assertQueryKey(key: string): string {
  if (isBlockedKey(key)) {
    throw new Error(`Invalid query parameter name: ${key}`);
  }
  if (!HEADER_NAME.test(key)) {
    throw new Error("Invalid query parameter name");
  }
  return key;
}

function assertQueryValue(value: string): string {
  if (/[\r\n\0]/.test(value)) {
    throw new Error("Invalid CRLF sequence in query value");
  }
  return value;
}

function mergeHeaders(
  defaults: Readonly<Record<string, string>>,
  accessToken: string | undefined
): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries(defaults)) {
    headers.set(assertHeaderName(key), sanitizeHeaderValue(value));
  }
  headers.set("Accept", "application/json");
  if (accessToken !== undefined) {
    headers.set("Authorization", `Bearer ${sanitizeHeaderValue(accessToken)}`);
  }
  return headers;
}

/**
 * Typed client for the Azure Server Management service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const gateways = await client.gatewayListForResourceGroup({ subscriptionId, resourceGroupName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    if (options.accessToken !== undefined) {
      sanitizeHeaderValue(options.accessToken);
    }
    this.accessToken = options.accessToken;
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      assertHeaderName(key);
      sanitizeHeaderValue(value);
    }
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (/[\r\n\0]/.test(path)) {
      throw new Error("Invalid CRLF sequence in request path");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL credentials are not allowed (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(assertQueryKey(key), assertQueryValue(String(value)));
      }
    }
    return url;
  }

  private version(apiVersion: string | undefined): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion };
  }

  private gatewaysPath(scope: ResourceGroupScope): string {
    return (
      `/subscriptions/${encodeSegment(scope.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(scope.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.ServerManagement/gateways"
    );
  }

  private gatewayPath(scope: GatewayScope): string {
    return `${this.gatewaysPath(scope)}/${encodeSegment(scope.gatewayName, "gatewayName")}`;
  }

  private nodesPath(scope: ResourceGroupScope): string {
    return (
      `/subscriptions/${encodeSegment(scope.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(scope.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.ServerManagement/nodes"
    );
  }

  private nodePath(scope: NodeScope): string {
    return `${this.nodesPath(scope)}/${encodeSegment(scope.nodeName, "nodeName")}`;
  }

  private sessionPath(scope: SessionScope): string {
    return `${this.nodePath(scope)}/sessions/${encodeSegment(scope.session, "session")}`;
  }

  private pssessionPath(scope: PowerShellScope): string {
    return `${this.sessionPath(scope)}/features/powerShellConsole/pssessions/${encodeSegment(
      scope.pssession,
      "pssession"
    )}`;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServerManagement/gateways` — list gateways in a subscription. */
  async gatewayList(params: SubscriptionScope, options: RequestOptions = {}): Promise<GatewayResources> {
    return this.request<GatewayResources>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.ServerManagement/gateways`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServerManagement/nodes` — list nodes in a subscription. */
  async nodeList(params: SubscriptionScope, options: RequestOptions = {}): Promise<NodeResources> {
    return this.request<NodeResources>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.ServerManagement/nodes`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways` — gateways in a resource group. */
  async gatewayListForResourceGroup(
    params: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<GatewayResources> {
    return this.request<GatewayResources>("GET", this.gatewaysPath(params), this.version(params.apiVersion), undefined, options);
  }

  /** `DELETE .../gateways/{gatewayName}` — delete a gateway. */
  async gatewayDelete(params: GatewayScope, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.gatewayPath(params), this.version(params.apiVersion), undefined, options);
  }

  /** `GET .../gateways/{gatewayName}` — get a gateway, optionally expanded with status. */
  async gatewayGet(params: GatewayGetParams, options: RequestOptions = {}): Promise<GatewayResource> {
    return this.request<GatewayResource>(
      "GET",
      this.gatewayPath(params),
      { ...this.version(params.apiVersion), $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PATCH .../gateways/{gatewayName}` — update a gateway. */
  async gatewayUpdate(
    params: GatewayScope & { body: GatewayParameters },
    options: RequestOptions = {}
  ): Promise<GatewayResource> {
    return this.request<GatewayResource>(
      "PATCH",
      this.gatewayPath(params),
      this.version(params.apiVersion),
      params.body,
      options
    );
  }

  /** `PUT .../gateways/{gatewayName}` — create or update a gateway. */
  async gatewayCreate(
    params: GatewayScope & { body: GatewayParameters },
    options: RequestOptions = {}
  ): Promise<GatewayResource> {
    return this.request<GatewayResource>(
      "PUT",
      this.gatewayPath(params),
      this.version(params.apiVersion),
      params.body,
      options
    );
  }

  /** `POST .../gateways/{gatewayName}/profile` — get a gateway profile. */
  async gatewayGetProfile(params: GatewayScope, options: RequestOptions = {}): Promise<GatewayProfile> {
    return this.request<GatewayProfile>(
      "POST",
      `${this.gatewayPath(params)}/profile`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../gateways/{gatewayName}/regenerateprofile` — regenerate a gateway profile. */
  async gatewayRegenerateProfile(params: GatewayScope, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.gatewayPath(params)}/regenerateprofile`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../gateways/{gatewayName}/upgradetolatest` — upgrade a gateway. */
  async gatewayUpgrade(params: GatewayScope, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.gatewayPath(params)}/upgradetolatest`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes` — nodes in a resource group. */
  async nodeListForResourceGroup(
    params: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<NodeResources> {
    return this.request<NodeResources>("GET", this.nodesPath(params), this.version(params.apiVersion), undefined, options);
  }

  /** `DELETE .../nodes/{nodeName}` — delete a node. */
  async nodeDelete(params: NodeScope, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.nodePath(params), this.version(params.apiVersion), undefined, options);
  }

  /** `GET .../nodes/{nodeName}` — get a node. */
  async nodeGet(params: NodeScope, options: RequestOptions = {}): Promise<NodeResource> {
    return this.request<NodeResource>("GET", this.nodePath(params), this.version(params.apiVersion), undefined, options);
  }

  /** `PATCH .../nodes/{nodeName}` — update a node. */
  async nodeUpdate(
    params: NodeScope & { body: NodeParameters },
    options: RequestOptions = {}
  ): Promise<NodeResource> {
    return this.request<NodeResource>(
      "PATCH",
      this.nodePath(params),
      this.version(params.apiVersion),
      params.body,
      options
    );
  }

  /** `PUT .../nodes/{nodeName}` — create or update a node. */
  async nodeCreate(
    params: NodeScope & { body: NodeParameters },
    options: RequestOptions = {}
  ): Promise<NodeResource> {
    return this.request<NodeResource>(
      "PUT",
      this.nodePath(params),
      this.version(params.apiVersion),
      params.body,
      options
    );
  }

  /** `DELETE .../nodes/{nodeName}/sessions/{session}` — delete a session. */
  async sessionDelete(params: SessionScope, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.sessionPath(params), this.version(params.apiVersion), undefined, options);
  }

  /** `GET .../nodes/{nodeName}/sessions/{session}` — get a session. */
  async sessionGet(params: SessionScope, options: RequestOptions = {}): Promise<SessionResource> {
    return this.request<SessionResource>(
      "GET",
      this.sessionPath(params),
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../nodes/{nodeName}/sessions/{session}` — create a session. */
  async sessionCreate(
    params: SessionScope & { body: SessionParameters },
    options: RequestOptions = {}
  ): Promise<SessionResource> {
    return this.request<SessionResource>(
      "PUT",
      this.sessionPath(params),
      this.version(params.apiVersion),
      params.body,
      options
    );
  }

  /** `GET .../pssessions` — list active PowerShell sessions. */
  async powerShellListSession(
    params: SessionScope,
    options: RequestOptions = {}
  ): Promise<PowerShellSessionResources> {
    return this.request<PowerShellSessionResources>(
      "GET",
      `${this.sessionPath(params)}/features/powerShellConsole/pssessions`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../pssessions/{pssession}` — get the status of a command, optionally with output. */
  async powerShellGetCommandStatus(
    params: PowerShellGetCommandStatusParams,
    options: RequestOptions = {}
  ): Promise<PowerShellCommandStatus> {
    return this.request<PowerShellCommandStatus>(
      "GET",
      this.pssessionPath(params),
      { ...this.version(params.apiVersion), $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PATCH .../pssessions/{pssession}` — update a running command with more data. */
  async powerShellUpdateCommand(
    params: PowerShellScope,
    options: RequestOptions = {}
  ): Promise<PowerShellCommandResults> {
    return this.request<PowerShellCommandResults>(
      "PATCH",
      this.pssessionPath(params),
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../pssessions/{pssession}` — create a PowerShell session. */
  async powerShellCreateSession(
    params: PowerShellScope,
    options: RequestOptions = {}
  ): Promise<PowerShellSessionResource> {
    return this.request<PowerShellSessionResource>(
      "PUT",
      this.pssessionPath(params),
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../pssessions/{pssession}/cancel` — cancel a PowerShell command. */
  async powerShellCancelCommand(
    params: PowerShellScope,
    options: RequestOptions = {}
  ): Promise<PowerShellCommandResults> {
    return this.request<PowerShellCommandResults>(
      "POST",
      `${this.pssessionPath(params)}/cancel`,
      this.version(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../pssessions/{pssession}/invokeCommand` — create and invoke a PowerShell script. */
  async powerShellInvokeCommand(
    params: PowerShellScope & { body: PowerShellCommandParameters },
    options: RequestOptions = {}
  ): Promise<PowerShellCommandResults> {
    return this.request<PowerShellCommandResults>(
      "POST",
      `${this.pssessionPath(params)}/invokeCommand`,
      this.version(params.apiVersion),
      params.body,
      options
    );
  }

  /** `POST .../pssessions/{pssession}/tab` — get tab completion values for a command. */
  async powerShellTabCompletion(
    params: PowerShellScope & { body: PowerShellTabCompletionParameters },
    options: RequestOptions = {}
  ): Promise<PowerShellTabCompletionResults> {
    return this.request<PowerShellTabCompletionResults>(
      "POST",
      `${this.pssessionPath(params)}/tab`,
      this.version(params.apiVersion),
      params.body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(cloneSafe(body, 0));
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = mergeHeaders(this.headers, this.accessToken);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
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
    const raw = response.headers.get("Retry-After") ?? "0";
    const retryAfter = Number(raw);
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
