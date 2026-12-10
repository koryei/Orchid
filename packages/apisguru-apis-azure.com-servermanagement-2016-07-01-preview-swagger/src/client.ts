/**
 * Zero-dependency TypeScript SDK for the Azure Server Management API
 * (`apisguru-apis-azure.com-servermanagement-2016-07-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.ServerManagement";
const RG =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement";
const GW = `${RG}/gateways/{gatewayName}`;
const NODE = `${RG}/nodes/{nodeName}`;
const SESSION = `${NODE}/sessions/{session}`;
const PS = `${SESSION}/features/powerShellConsole/pssessions/{pssession}`;

/** 100% of the operations defined in the Server Management OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SUB}/gateways`, operationId: "Gateway_List" },
  { method: "GET", path: `${SUB}/nodes`, operationId: "Node_List" },
  { method: "GET", path: `${RG}/gateways`, operationId: "Gateway_ListForResourceGroup" },
  { method: "DELETE", path: GW, operationId: "Gateway_Delete" },
  { method: "GET", path: GW, operationId: "Gateway_Get" },
  { method: "PATCH", path: GW, operationId: "Gateway_Update" },
  { method: "PUT", path: GW, operationId: "Gateway_Create" },
  { method: "POST", path: `${GW}/profile`, operationId: "Gateway_GetProfile" },
  { method: "POST", path: `${GW}/regenerateprofile`, operationId: "Gateway_RegenerateProfile" },
  { method: "POST", path: `${GW}/upgradetolatest`, operationId: "Gateway_Upgrade" },
  { method: "GET", path: `${RG}/nodes`, operationId: "Node_ListForResourceGroup" },
  { method: "DELETE", path: NODE, operationId: "Node_Delete" },
  { method: "GET", path: NODE, operationId: "Node_Get" },
  { method: "PATCH", path: NODE, operationId: "Node_Update" },
  { method: "PUT", path: NODE, operationId: "Node_Create" },
  { method: "DELETE", path: SESSION, operationId: "Session_Delete" },
  { method: "GET", path: SESSION, operationId: "Session_Get" },
  { method: "PUT", path: SESSION, operationId: "Session_Create" },
  {
    method: "GET",
    path: `${SESSION}/features/powerShellConsole/pssessions`,
    operationId: "PowerShell_ListSession",
  },
  { method: "GET", path: PS, operationId: "PowerShell_GetCommandStatus" },
  { method: "PATCH", path: PS, operationId: "PowerShell_UpdateCommand" },
  { method: "PUT", path: PS, operationId: "PowerShell_CreateSession" },
  { method: "POST", path: `${PS}/cancel`, operationId: "PowerShell_CancelCommand" },
  { method: "POST", path: `${PS}/invokeCommand`, operationId: "PowerShell_InvokeCommand" },
  { method: "POST", path: `${PS}/tab`, operationId: "PowerShell_TabCompletion" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common Azure Resource Manager envelope. */
export interface ArmResource {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Paged ARM collection envelope. */
export interface ArmCollection<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** The upgrade behaviour of a gateway. */
export type UpgradeMode = "Manual" | "Automatic";

/** Public key of a gateway. */
export interface EncryptionJwkResource {
  readonly alg?: string;
  readonly e?: string;
  readonly kty?: string;
  readonly n?: string;
}

/** Expanded gateway status information. */
export interface GatewayStatus {
  readonly activeMessageCount?: number;
  readonly allowGatewayGroupPolicyStatus?: boolean;
  readonly availableMemoryMByte?: number;
  readonly encryptionCertificateThumbprint?: string;
  readonly encryptionJwk?: EncryptionJwkResource;
  readonly friendlyOsName?: string;
  readonly gatewayCpuUtilizationPercent?: number;
  readonly gatewayId?: string;
  readonly gatewayVersion?: string;
  readonly gatewayWorkingSetMByte?: number;
  readonly groupPolicyError?: string;
  readonly installedDate?: string;
  readonly latestPublishedMsiVersion?: string;
  readonly logicalProcessorCount?: number;
  readonly name?: string;
  readonly publishedTimeUtc?: string;
  readonly requireMfaGroupPolicyStatus?: boolean;
  readonly secondaryEncryptionCertificateThumbprint?: string;
  readonly secondaryEncryptionJwk?: EncryptionJwkResource;
  readonly statusUpdated?: string;
  readonly totalCpuUtilizationPercent?: number;
}

/** Properties of a gateway resource. */
export interface GatewayProperties {
  readonly activeMessageCount?: number;
  readonly created?: string;
  readonly desiredVersion?: string;
  readonly installerDownload?: string;
  readonly instances?: readonly GatewayStatus[];
  readonly latestPublishedMsiVersion?: string;
  readonly minimumVersion?: string;
  readonly publishedTimeUtc?: string;
  readonly updated?: string;
  readonly upgradeMode?: UpgradeMode;
}

/** Data model for an ARM gateway resource. */
export interface GatewayResource extends ArmResource {
  readonly properties?: GatewayProperties;
}

/** Data plane profile of a gateway. */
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

/** Properties of a node resource. */
export interface NodeProperties {
  readonly connectionName?: string;
  readonly created?: string;
  readonly gatewayId?: string;
  readonly updated?: string;
}

/** A node resource. */
export interface NodeResource extends ArmResource {
  readonly properties?: NodeProperties;
}

/** Properties of a session resource. */
export interface SessionProperties {
  readonly created?: string;
  readonly updated?: string;
  readonly userName?: string;
}

/** The session object. */
export interface SessionResource extends ArmResource {
  readonly properties?: SessionProperties;
}

/** Multipart numeric version number. */
export interface Version {
  readonly build?: number;
  readonly major?: number;
  readonly majorRevision?: number;
  readonly minor?: number;
  readonly minorRevision?: number;
  readonly revision?: number;
}

/** Properties of a PowerShell session resource. */
export interface PowerShellSessionProperties {
  readonly disconnectedOn?: string;
  readonly expiresOn?: string;
  readonly name?: string;
  readonly runspaceAvailability?: string;
  readonly sessionId?: string;
  readonly state?: string;
  readonly version?: Version;
}

/** A PowerShell session resource (a runspace instance). */
export interface PowerShellSessionResource extends ArmResource {
  readonly properties?: PowerShellSessionProperties;
}

/** One result emitted by a PowerShell command. */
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

/** Field description used by interactive PowerShell prompts. */
export interface PromptFieldDescription {
  readonly helpMessage?: string;
  readonly label?: string;
  readonly name?: string;
  readonly promptFieldType?: "String" | "SecureString" | "Credential";
  readonly promptFieldTypeIsList?: boolean;
}

/** A collection of results from a PowerShell command. */
export interface PowerShellCommandResults {
  readonly command?: string;
  readonly completed?: boolean;
  readonly pssession?: string;
  readonly results?: readonly PowerShellCommandResult[];
}

/** Result status from invoking a PowerShell command. */
export interface PowerShellCommandStatus extends ArmResource {
  readonly properties?: PowerShellCommandResults;
}

/** Tab completion values for a command. */
export interface PowerShellTabCompletionResults {
  readonly results?: readonly string[];
}

/** Parameters supplied to a gateway create/update operation. */
export interface GatewayParameters {
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: { readonly upgradeMode?: UpgradeMode };
}

/** Parameters supplied to a node create/update operation. */
export interface NodeParameters {
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: {
    readonly connectionName?: string;
    readonly gatewayId?: string;
    readonly password?: string;
    readonly userName?: string;
  };
}

/** Parameters supplied to a session create operation. */
export interface SessionParameters {
  readonly properties?: {
    readonly EncryptionCertificateThumbprint?: string;
    readonly credentialDataFormat?: "RsaEncrypted";
    readonly password?: string;
    readonly retentionPeriod?: "Session" | "Persistent";
    readonly userName?: string;
  };
}

/** Parameters supplied to the invoke command operation. */
export interface PowerShellCommandParameters {
  readonly properties?: { readonly command?: string };
}

/** Parameters supplied to the tab completion call. */
export interface PowerShellTabCompletionParameters {
  readonly command?: string;
}

/** Constructor options for {@link ServerManagementClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2016-07-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
const DEFAULT_API_VERSION = "2016-07-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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

/**
 * Typed client for the Azure Server Management API.
 *
 * @example
 * const client = new ServerManagementClient({ token: process.env.AZURE_TOKEN });
 * const gateways = await client.listGateways("00000000-0000-0000-0000-000000000000");
 */
export class ServerManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServerManagement/gateways`. */
  listGateways(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ArmCollection<GatewayResource>> {
    return this.call("GET", `${SUB}/gateways`, { subscriptionId }, undefined, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServerManagement/nodes`. */
  listNodes(subscriptionId: string, options: RequestOptions = {}): Promise<ArmCollection<NodeResource>> {
    return this.call("GET", `${SUB}/nodes`, { subscriptionId }, undefined, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways`. */
  listGatewaysInResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ArmCollection<GatewayResource>> {
    return this.call("GET", `${RG}/gateways`, { subscriptionId, resourceGroupName }, undefined, undefined, options);
  }

  /** `DELETE .../gateways/{gatewayName}`. */
  async deleteGateway(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call<void>(
      "DELETE",
      GW,
      { subscriptionId, resourceGroupName, gatewayName },
      undefined,
      undefined,
      options
    );
  }

  /** `GET .../gateways/{gatewayName}`. */
  getGateway(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    expand?: "status" | "download",
    options: RequestOptions = {}
  ): Promise<GatewayResource> {
    return this.call(
      "GET",
      GW,
      { subscriptionId, resourceGroupName, gatewayName },
      { "$expand": expand },
      undefined,
      options
    );
  }

  /** `PATCH .../gateways/{gatewayName}`. */
  updateGateway(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    body: GatewayParameters,
    options: RequestOptions = {}
  ): Promise<GatewayResource | undefined> {
    return this.call("PATCH", GW, { subscriptionId, resourceGroupName, gatewayName }, undefined, body, options);
  }

  /** `PUT .../gateways/{gatewayName}`. */
  createGateway(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    body: GatewayParameters,
    options: RequestOptions = {}
  ): Promise<GatewayResource | undefined> {
    return this.call("PUT", GW, { subscriptionId, resourceGroupName, gatewayName }, undefined, body, options);
  }

  /** `POST .../gateways/{gatewayName}/profile`. */
  getGatewayProfile(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    options: RequestOptions = {}
  ): Promise<GatewayProfile | undefined> {
    return this.call(
      "POST",
      `${GW}/profile`,
      { subscriptionId, resourceGroupName, gatewayName },
      undefined,
      undefined,
      options
    );
  }

  /** `POST .../gateways/{gatewayName}/regenerateprofile`. */
  regenerateGatewayProfile(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call(
      "POST",
      `${GW}/regenerateprofile`,
      { subscriptionId, resourceGroupName, gatewayName },
      undefined,
      undefined,
      options
    );
  }

  /** `POST .../gateways/{gatewayName}/upgradetolatest`. */
  upgradeGateway(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call(
      "POST",
      `${GW}/upgradetolatest`,
      { subscriptionId, resourceGroupName, gatewayName },
      undefined,
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes`. */
  listNodesInResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ArmCollection<NodeResource>> {
    return this.call("GET", `${RG}/nodes`, { subscriptionId, resourceGroupName }, undefined, undefined, options);
  }

  /** `DELETE .../nodes/{nodeName}`. */
  async deleteNode(
    subscriptionId: string,
    resourceGroupName: string,
    nodeName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call<void>(
      "DELETE",
      NODE,
      { subscriptionId, resourceGroupName, nodeName },
      undefined,
      undefined,
      options
    );
  }

  /** `GET .../nodes/{nodeName}`. */
  getNode(
    subscriptionId: string,
    resourceGroupName: string,
    nodeName: string,
    options: RequestOptions = {}
  ): Promise<NodeResource> {
    return this.call("GET", NODE, { subscriptionId, resourceGroupName, nodeName }, undefined, undefined, options);
  }

  /** `PATCH .../nodes/{nodeName}`. */
  updateNode(
    subscriptionId: string,
    resourceGroupName: string,
    nodeName: string,
    body: NodeParameters,
    options: RequestOptions = {}
  ): Promise<NodeResource | undefined> {
    return this.call("PATCH", NODE, { subscriptionId, resourceGroupName, nodeName }, undefined, body, options);
  }

  /** `PUT .../nodes/{nodeName}`. */
  createNode(
    subscriptionId: string,
    resourceGroupName: string,
    nodeName: string,
    body: NodeParameters,
    options: RequestOptions = {}
  ): Promise<NodeResource | undefined> {
    return this.call("PUT", NODE, { subscriptionId, resourceGroupName, nodeName }, undefined, body, options);
  }

  /** `DELETE .../sessions/{session}`. */
  async deleteSession(
    subscriptionId: string,
    resourceGroupName: string,
    nodeName: string,
    session: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call<void>(
      "DELETE",
      SESSION,
      { subscriptionId, resourceGroupName, nodeName, session },
      undefined,
      undefined,
      options
    );
  }

  /** `GET .../sessions/{session}`. */
  getSession(
    subscriptionId: string,
    resourceGroupName: string,
    nodeName: string,
    session: string,
    options: RequestOptions = {}
  ): Promise<SessionResource> {
    return this.call(
      "GET",
      SESSION,
      { subscriptionId, resourceGroupName, nodeName, session },
      undefined,
      undefined,
      options
    );
  }

  /** `PUT .../sessions/{session}`. */
  createSession(
    subscriptionId: string,
    resourceGroupName: string,
    nodeName: string,
    session: string,
    body: SessionParameters,
    options: RequestOptions = {}
  ): Promise<SessionResource | undefined> {
    return this.call(
      "PUT",
      SESSION,
      { subscriptionId, resourceGroupName, nodeName, session },
      undefined,
      body,
      options
    );
  }

  /** `GET .../features/powerShellConsole/pssessions`. */
  listPowerShellSessions(
    subscriptionId: string,
    resourceGroupName: string,
    nodeName: string,
    session: string,
    options: RequestOptions = {}
  ): Promise<ArmCollection<PowerShellSessionResource>> {
    return this.call(
      "GET",
      `${SESSION}/features/powerShellConsole/pssessions`,
      { subscriptionId, resourceGroupName, nodeName, session },
      undefined,
      undefined,
      options
    );
  }

  /** `GET .../pssessions/{pssession}`. */
  getPowerShellCommandStatus(
    subscriptionId: string,
    resourceGroupName: string,
    nodeName: string,
    session: string,
    pssession: string,
    expand?: "output",
    options: RequestOptions = {}
  ): Promise<PowerShellCommandStatus> {
    return this.call(
      "GET",
      PS,
      { subscriptionId, resourceGroupName, nodeName, session, pssession },
      { "$expand": expand },
      undefined,
      options
    );
  }

  /** `PATCH .../pssessions/{pssession}`. */
  updatePowerShellCommand(
    subscriptionId: string,
    resourceGroupName: string,
    nodeName: string,
    session: string,
    pssession: string,
    options: RequestOptions = {}
  ): Promise<PowerShellCommandResults | undefined> {
    return this.call(
      "PATCH",
      PS,
      { subscriptionId, resourceGroupName, nodeName, session, pssession },
      undefined,
      undefined,
      options
    );
  }

  /** `PUT .../pssessions/{pssession}`. */
  createPowerShellSession(
    subscriptionId: string,
    resourceGroupName: string,
    nodeName: string,
    session: string,
    pssession: string,
    options: RequestOptions = {}
  ): Promise<PowerShellSessionResource | undefined> {
    return this.call(
      "PUT",
      PS,
      { subscriptionId, resourceGroupName, nodeName, session, pssession },
      undefined,
      undefined,
      options
    );
  }

  /** `POST .../pssessions/{pssession}/cancel`. */
  cancelPowerShellCommand(
    subscriptionId: string,
    resourceGroupName: string,
    nodeName: string,
    session: string,
    pssession: string,
    options: RequestOptions = {}
  ): Promise<PowerShellCommandResults | undefined> {
    return this.call(
      "POST",
      `${PS}/cancel`,
      { subscriptionId, resourceGroupName, nodeName, session, pssession },
      undefined,
      undefined,
      options
    );
  }

  /** `POST .../pssessions/{pssession}/invokeCommand`. */
  invokePowerShellCommand(
    subscriptionId: string,
    resourceGroupName: string,
    nodeName: string,
    session: string,
    pssession: string,
    body: PowerShellCommandParameters,
    options: RequestOptions = {}
  ): Promise<PowerShellCommandResults | undefined> {
    return this.call(
      "POST",
      `${PS}/invokeCommand`,
      { subscriptionId, resourceGroupName, nodeName, session, pssession },
      undefined,
      body,
      options
    );
  }

  /** `POST .../pssessions/{pssession}/tab`. */
  powerShellTabCompletion(
    subscriptionId: string,
    resourceGroupName: string,
    nodeName: string,
    session: string,
    pssession: string,
    body: PowerShellTabCompletionParameters,
    options: RequestOptions = {}
  ): Promise<PowerShellTabCompletionResults> {
    return this.call(
      "POST",
      `${PS}/tab`,
      { subscriptionId, resourceGroupName, nodeName, session, pssession },
      undefined,
      body,
      options
    );
  }

  private async call<T>(
    method: string,
    template: string,
    params: Readonly<Record<string, string>>,
    query?: Record<string, QueryValue>,
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const path = fillPath(template, params);
    return this.send<T>(method, path, { query, body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);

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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new ServerManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): ServerManagementClient {
  return new ServerManagementClient(options);
}
