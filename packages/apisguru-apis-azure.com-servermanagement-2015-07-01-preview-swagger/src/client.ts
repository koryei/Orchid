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

const MSM = "Microsoft.ServerManagement";
const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const PROVIDER = `${RESOURCE_GROUP}/providers/${MSM}`;
const GATEWAYS = `${PROVIDER}/gateways`;
const GATEWAY = `${GATEWAYS}/{gatewayName}`;
const NODES = `${PROVIDER}/nodes`;
const NODE = `${NODES}/{nodeName}`;
const SESSION = `${NODE}/sessions/{session}`;
const PSSESSIONS = `${SESSION}/features/powerShellConsole/pssessions`;
const PSSESSION = `${PSSESSIONS}/{pssession}`;
const SUBSCRIPTION_GATEWAYS = `${SUBSCRIPTION}/providers/${MSM}/gateways`;
const SUBSCRIPTION_NODES = `${SUBSCRIPTION}/providers/${MSM}/nodes`;

function endpoint(method: string, path: string, operationId: string): EndpointSpec {
  return { method, path, operationId };
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  endpoint("GET", SUBSCRIPTION_GATEWAYS, "Gateway_List"),
  endpoint("GET", SUBSCRIPTION_NODES, "Node_List"),
  endpoint("GET", GATEWAYS, "Gateway_ListForResourceGroup"),
  endpoint("DELETE", GATEWAY, "Gateway_Delete"),
  endpoint("GET", GATEWAY, "Gateway_Get"),
  endpoint("PATCH", GATEWAY, "Gateway_Update"),
  endpoint("PUT", GATEWAY, "Gateway_Create"),
  endpoint("POST", `${GATEWAY}/profile`, "Gateway_GetProfile"),
  endpoint("POST", `${GATEWAY}/regenerateprofile`, "Gateway_RegenerateProfile"),
  endpoint("POST", `${GATEWAY}/upgradetolatest`, "Gateway_Upgrade"),
  endpoint("GET", NODES, "Node_ListForResourceGroup"),
  endpoint("DELETE", NODE, "Node_Delete"),
  endpoint("GET", NODE, "Node_Get"),
  endpoint("PATCH", NODE, "Node_Update"),
  endpoint("PUT", NODE, "Node_Create"),
  endpoint("DELETE", SESSION, "Session_Delete"),
  endpoint("GET", SESSION, "Session_Get"),
  endpoint("PUT", SESSION, "Session_Create"),
  endpoint("GET", PSSESSIONS, "PowerShell_ListSession"),
  endpoint("GET", PSSESSION, "PowerShell_GetCommandStatus"),
  endpoint("PATCH", PSSESSION, "PowerShell_UpdateCommand"),
  endpoint("PUT", PSSESSION, "PowerShell_CreateSession"),
  endpoint("POST", `${PSSESSION}/cancel`, "PowerShell_CancelCommand"),
  endpoint("POST", `${PSSESSION}/invokeCommand`, "PowerShell_InvokeCommand"),
  endpoint("POST", `${PSSESSION}/tab`, "PowerShell_TabCompletion"),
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

const TOKEN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const UNSAFE = /[\r\n\0]/;
const FORBIDDEN_HEADERS = new Set(["host", "content-length", "connection", "transfer-encoding"]);

function blockedKey(key: string): boolean {
  const lowered = key.toLowerCase();
  return lowered === "__proto__" || lowered === "constructor" || lowered === "prototype";
}

function sanitizeHeaderValue(value: string): string {
  if (UNSAFE.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_HEADER_LENGTH) {
    throw new Error("Header value too long");
  }
  return value;
}

function assertHeaderName(name: string): string {
  if (!TOKEN.test(name)) {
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
  if (UNSAFE.test(value)) {
    throw new Error(`Invalid path parameter ${label}: CRLF rejected`);
  }
  return encodeURIComponent(value);
}

/** Fill `{name}` placeholders of a spec path with encoded, validated values. */
function fillPath(template: string, params: object): string {
  const values = params as Record<string, unknown>;
  return template.replace(/\{(\w+)\}/g, (_match, name: string) =>
    encodeSegment(typeof values[name] === "string" ? (values[name] as string) : "", name)
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Copy JSON data while dropping prototype-pollution keys and enforcing depth. */
function cloneSafe(value: unknown, depth: number, seen: Set<object>): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (seen.has(value)) {
    throw new Error("JSON payload contains a cycle");
  }
  seen.add(value);
  if (Array.isArray(value)) {
    const items: readonly unknown[] = value;
    return items.map((entry) => cloneSafe(entry, depth + 1, seen));
  }
  const source = value as Record<string, unknown>;
  const target: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (!blockedKey(key)) {
      target[key] = cloneSafe(source[key], depth + 1, seen);
    }
  }
  return target;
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
    return { ok: true, value: cloneSafe(parsed, 0, new Set<object>()) };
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
  if (blockedKey(key)) {
    throw new Error(`Invalid query parameter name: ${key}`);
  }
  if (!TOKEN.test(key)) {
    throw new Error("Invalid query parameter name");
  }
  return key;
}

function assertQueryValue(value: string): string {
  if (UNSAFE.test(value)) {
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
    if (UNSAFE.test(path)) {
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

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(cloneSafe(body, 0, new Set<object>()));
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
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * (attempt + 1));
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

  private send<T>(
    method: string,
    template: string,
    params: object,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    return this.request<T>(method, fillPath(template, params), query, body, options);
  }

  private ver(apiVersion: string | undefined): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion };
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServerManagement/gateways` — list gateways in a subscription. */
  gatewayList(params: SubscriptionScope, options: RequestOptions = {}): Promise<GatewayResources> {
    return this.send("GET", SUBSCRIPTION_GATEWAYS, params, this.ver(params.apiVersion), undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServerManagement/nodes` — list nodes in a subscription. */
  nodeList(params: SubscriptionScope, options: RequestOptions = {}): Promise<NodeResources> {
    return this.send("GET", SUBSCRIPTION_NODES, params, this.ver(params.apiVersion), undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways` — gateways in a resource group. */
  gatewayListForResourceGroup(
    params: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<GatewayResources> {
    return this.send("GET", GATEWAYS, params, this.ver(params.apiVersion), undefined, options);
  }

  /** `DELETE .../gateways/{gatewayName}` — delete a gateway. */
  gatewayDelete(params: GatewayScope, options: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", GATEWAY, params, this.ver(params.apiVersion), undefined, options);
  }

  /** `GET .../gateways/{gatewayName}` — get a gateway, optionally expanded with status. */
  gatewayGet(params: GatewayGetParams, options: RequestOptions = {}): Promise<GatewayResource> {
    return this.send(
      "GET",
      GATEWAY,
      params,
      { ...this.ver(params.apiVersion), $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PATCH .../gateways/{gatewayName}` — update a gateway. */
  gatewayUpdate(
    params: GatewayScope & { body: GatewayParameters },
    options: RequestOptions = {}
  ): Promise<GatewayResource> {
    return this.send("PATCH", GATEWAY, params, this.ver(params.apiVersion), params.body, options);
  }

  /** `PUT .../gateways/{gatewayName}` — create or update a gateway. */
  gatewayCreate(
    params: GatewayScope & { body: GatewayParameters },
    options: RequestOptions = {}
  ): Promise<GatewayResource> {
    return this.send("PUT", GATEWAY, params, this.ver(params.apiVersion), params.body, options);
  }

  /** `POST .../gateways/{gatewayName}/profile` — get a gateway profile. */
  gatewayGetProfile(params: GatewayScope, options: RequestOptions = {}): Promise<GatewayProfile> {
    return this.send("POST", `${GATEWAY}/profile`, params, this.ver(params.apiVersion), undefined, options);
  }

  /** `POST .../gateways/{gatewayName}/regenerateprofile` — regenerate a gateway profile. */
  gatewayRegenerateProfile(params: GatewayScope, options: RequestOptions = {}): Promise<void> {
    return this.send(
      "POST",
      `${GATEWAY}/regenerateprofile`,
      params,
      this.ver(params.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../gateways/{gatewayName}/upgradetolatest` — upgrade a gateway. */
  gatewayUpgrade(params: GatewayScope, options: RequestOptions = {}): Promise<void> {
    return this.send(
      "POST",
      `${GATEWAY}/upgradetolatest`,
      params,
      this.ver(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes` — nodes in a resource group. */
  nodeListForResourceGroup(
    params: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<NodeResources> {
    return this.send("GET", NODES, params, this.ver(params.apiVersion), undefined, options);
  }

  /** `DELETE .../nodes/{nodeName}` — delete a node. */
  nodeDelete(params: NodeScope, options: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", NODE, params, this.ver(params.apiVersion), undefined, options);
  }

  /** `GET .../nodes/{nodeName}` — get a node. */
  nodeGet(params: NodeScope, options: RequestOptions = {}): Promise<NodeResource> {
    return this.send("GET", NODE, params, this.ver(params.apiVersion), undefined, options);
  }

  /** `PATCH .../nodes/{nodeName}` — update a node. */
  nodeUpdate(
    params: NodeScope & { body: NodeParameters },
    options: RequestOptions = {}
  ): Promise<NodeResource> {
    return this.send("PATCH", NODE, params, this.ver(params.apiVersion), params.body, options);
  }

  /** `PUT .../nodes/{nodeName}` — create or update a node. */
  nodeCreate(
    params: NodeScope & { body: NodeParameters },
    options: RequestOptions = {}
  ): Promise<NodeResource> {
    return this.send("PUT", NODE, params, this.ver(params.apiVersion), params.body, options);
  }

  /** `DELETE .../nodes/{nodeName}/sessions/{session}` — delete a session. */
  sessionDelete(params: SessionScope, options: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", SESSION, params, this.ver(params.apiVersion), undefined, options);
  }

  /** `GET .../nodes/{nodeName}/sessions/{session}` — get a session. */
  sessionGet(params: SessionScope, options: RequestOptions = {}): Promise<SessionResource> {
    return this.send("GET", SESSION, params, this.ver(params.apiVersion), undefined, options);
  }

  /** `PUT .../nodes/{nodeName}/sessions/{session}` — create a session. */
  sessionCreate(
    params: SessionScope & { body: SessionParameters },
    options: RequestOptions = {}
  ): Promise<SessionResource> {
    return this.send("PUT", SESSION, params, this.ver(params.apiVersion), params.body, options);
  }

  /** `GET .../pssessions` — list active PowerShell sessions. */
  powerShellListSession(
    params: SessionScope,
    options: RequestOptions = {}
  ): Promise<PowerShellSessionResources> {
    return this.send("GET", PSSESSIONS, params, this.ver(params.apiVersion), undefined, options);
  }

  /** `GET .../pssessions/{pssession}` — get the status of a command, optionally with output. */
  powerShellGetCommandStatus(
    params: PowerShellGetCommandStatusParams,
    options: RequestOptions = {}
  ): Promise<PowerShellCommandStatus> {
    return this.send(
      "GET",
      PSSESSION,
      params,
      { ...this.ver(params.apiVersion), $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PATCH .../pssessions/{pssession}` — update a running command with more data. */
  powerShellUpdateCommand(
    params: PowerShellScope,
    options: RequestOptions = {}
  ): Promise<PowerShellCommandResults> {
    return this.send("PATCH", PSSESSION, params, this.ver(params.apiVersion), undefined, options);
  }

  /** `PUT .../pssessions/{pssession}` — create a PowerShell session. */
  powerShellCreateSession(
    params: PowerShellScope,
    options: RequestOptions = {}
  ): Promise<PowerShellSessionResource> {
    return this.send("PUT", PSSESSION, params, this.ver(params.apiVersion), undefined, options);
  }

  /** `POST .../pssessions/{pssession}/cancel` — cancel a PowerShell command. */
  powerShellCancelCommand(
    params: PowerShellScope,
    options: RequestOptions = {}
  ): Promise<PowerShellCommandResults> {
    return this.send("POST", `${PSSESSION}/cancel`, params, this.ver(params.apiVersion), undefined, options);
  }

  /** `POST .../pssessions/{pssession}/invokeCommand` — create and invoke a PowerShell script. */
  powerShellInvokeCommand(
    params: PowerShellScope & { body: PowerShellCommandParameters },
    options: RequestOptions = {}
  ): Promise<PowerShellCommandResults> {
    return this.send(
      "POST",
      `${PSSESSION}/invokeCommand`,
      params,
      this.ver(params.apiVersion),
      params.body,
      options
    );
  }

  /** `POST .../pssessions/{pssession}/tab` — get tab completion values for a command. */
  powerShellTabCompletion(
    params: PowerShellScope & { body: PowerShellTabCompletionParameters },
    options: RequestOptions = {}
  ): Promise<PowerShellTabCompletionResults> {
    return this.send(
      "POST",
      `${PSSESSION}/tab`,
      params,
      this.ver(params.apiVersion),
      params.body,
      options
    );
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
