/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API.
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ckey, mkey, wkey } from "./keys";

/** Primitive JSON values. */
export type JsonPrimitive = string | number | boolean | null;

/** Any JSON object. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Any JSON value. */
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];

/** HTTP verbs supported by the SDK. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A network watcher resource. */
export interface NetworkWatcher {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties?: JsonObject;
}

/** List of network watcher resources. */
export interface NetworkWatcherListResult {
  readonly value?: readonly NetworkWatcher[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Constructor options for {@link NetworkWatcherClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-10-01`. */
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

const BASE = "https://management.azure.com";
const VERSION = "2018-10-01";
const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);

// Path templates are composed from these shared prefixes so each segment is
// declared exactly once.
const SUB = "/subscriptions/{subscriptionId}";
const NS = "providers/Microsoft.Network/networkWatchers";
const NWSUB = `${SUB}/${NS}`;
const NW = `${SUB}/resourceGroups/{resourceGroupName}/${NS}`;
const WATCHER = `${NW}/{networkWatcherName}`;
const MONITOR = `${WATCHER}/connectionMonitors/{connectionMonitorName}`;
const CAPTURE = `${WATCHER}/packetCaptures/{packetCaptureName}`;

const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", NWSUB, "NetworkWatchers_ListAll"],
  ["GET", NW, "NetworkWatchers_List"],
  ["DELETE", WATCHER, "NetworkWatchers_Delete"],
  ["GET", WATCHER, "NetworkWatchers_Get"],
  ["PATCH", WATCHER, "NetworkWatchers_UpdateTags"],
  ["PUT", WATCHER, "NetworkWatchers_CreateOrUpdate"],
  ["POST", `${WATCHER}/availableProvidersList`, "NetworkWatchers_ListAvailableProviders"],
  ["POST", `${WATCHER}/azureReachabilityReport`, "NetworkWatchers_GetAzureReachabilityReport"],
  ["POST", `${WATCHER}/configureFlowLog`, "NetworkWatchers_SetFlowLogConfiguration"],
  ["GET", `${WATCHER}/connectionMonitors`, "ConnectionMonitors_List"],
  ["DELETE", MONITOR, "ConnectionMonitors_Delete"],
  ["GET", MONITOR, "ConnectionMonitors_Get"],
  ["PUT", MONITOR, "ConnectionMonitors_CreateOrUpdate"],
  ["POST", `${MONITOR}/query`, "ConnectionMonitors_Query"],
  ["POST", `${MONITOR}/start`, "ConnectionMonitors_Start"],
  ["POST", `${MONITOR}/stop`, "ConnectionMonitors_Stop"],
  ["POST", `${WATCHER}/connectivityCheck`, "NetworkWatchers_CheckConnectivity"],
  ["POST", `${WATCHER}/ipFlowVerify`, "NetworkWatchers_VerifyIPFlow"],
  ["POST", `${WATCHER}/networkConfigurationDiagnostic`, "NetworkWatchers_GetNetworkConfigurationDiagnostic"],
  ["POST", `${WATCHER}/nextHop`, "NetworkWatchers_GetNextHop"],
  ["GET", `${WATCHER}/packetCaptures`, "PacketCaptures_List"],
  ["DELETE", CAPTURE, "PacketCaptures_Delete"],
  ["GET", CAPTURE, "PacketCaptures_Get"],
  ["PUT", CAPTURE, "PacketCaptures_Create"],
  ["POST", `${CAPTURE}/queryStatus`, "PacketCaptures_GetStatus"],
  ["POST", `${CAPTURE}/stop`, "PacketCaptures_Stop"],
  ["POST", `${WATCHER}/queryFlowLogStatus`, "NetworkWatchers_GetFlowLogStatus"],
  ["POST", `${WATCHER}/queryTroubleshootResult`, "NetworkWatchers_GetTroubleshootingResult"],
  ["POST", `${WATCHER}/securityGroupView`, "NetworkWatchers_GetVMSecurityRules"],
  ["POST", `${WATCHER}/topology`, "NetworkWatchers_GetTopology"],
  ["POST", `${WATCHER}/troubleshoot`, "NetworkWatchers_GetTroubleshooting"],
];

/** 100% of the operations defined in the Network Watcher OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

function guard(value: string): string {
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

/** Fill `{placeholder}` slots from positional values, rejecting unsafe segments. */
function fill(template: string, values: readonly string[]): string {
  let index = 0;
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[index++];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (value === "." || value === "..") {
      throw new Error("Path traversal segment rejected");
    }
    return encodeURIComponent(value);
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
 * Typed client for the Azure Network Watcher management API.
 *
 * @example
 * const client = new NetworkWatcherClient({ token: process.env.AZURE_TOKEN });
 * const watchers = await client.networkWatchersListAll("sub-id");
 */
export class NetworkWatcherClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE;
    this.apiVersion = options.apiVersion ?? VERSION;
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
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers` - gets all network watchers by subscription. */
  networkWatchersListAll(subscriptionId: string, options: RequestOptions = {}): Promise<NetworkWatcherListResult> {
    return this.call("GET", NWSUB, [subscriptionId], undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers` - gets all network watchers by resource group. */
  networkWatchersList(
    resourceGroupName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    return this.call("GET", NW, [subscriptionId, resourceGroupName], undefined, options);
  }

  /** `DELETE .../networkWatchers/{networkWatcherName}` - deletes the specified network watcher resource. */
  networkWatchersDelete(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("DELETE", WATCHER, wkey(resourceGroupName, networkWatcherName, subscriptionId), undefined, options);
  }

  /** `GET .../networkWatchers/{networkWatcherName}` - gets the specified network watcher by resource group. */
  networkWatchersGet(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.call("GET", WATCHER, wkey(resourceGroupName, networkWatcherName, subscriptionId), undefined, options);
  }

  /** `PATCH .../networkWatchers/{networkWatcherName}` - updates network watcher tags. */
  networkWatchersUpdateTags(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.call("PATCH", WATCHER, wkey(resourceGroupName, networkWatcherName, subscriptionId), body, options);
  }

  /** `PUT .../networkWatchers/{networkWatcherName}` - creates or updates a network watcher. */
  networkWatchersCreateOrUpdate(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.call("PUT", WATCHER, wkey(resourceGroupName, networkWatcherName, subscriptionId), body, options);
  }

  /** `POST .../availableProvidersList` - lists all available internet service providers for a region. */
  networkWatchersListAvailableProviders(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "POST",
      `${WATCHER}/availableProvidersList`,
      wkey(resourceGroupName, networkWatcherName, subscriptionId),
      body,
      options
    );
  }

  /** `POST .../azureReachabilityReport` - gets the relative latency score for internet service providers. */
  networkWatchersGetAzureReachabilityReport(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "POST",
      `${WATCHER}/azureReachabilityReport`,
      wkey(resourceGroupName, networkWatcherName, subscriptionId),
      body,
      options
    );
  }

  /** `POST .../configureFlowLog` - configures flow log and traffic analytics on a resource. */
  networkWatchersSetFlowLogConfiguration(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "POST",
      `${WATCHER}/configureFlowLog`,
      wkey(resourceGroupName, networkWatcherName, subscriptionId),
      body,
      options
    );
  }

  /** `GET .../connectionMonitors` - lists all connection monitors for the specified network watcher. */
  connectionMonitorsList(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "GET",
      `${WATCHER}/connectionMonitors`,
      wkey(resourceGroupName, networkWatcherName, subscriptionId),
      undefined,
      options
    );
  }

  /** `DELETE .../connectionMonitors/{connectionMonitorName}` - deletes the specified connection monitor. */
  connectionMonitorsDelete(
    resourceGroupName: string,
    networkWatcherName: string,
    connectionMonitorName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call(
      "DELETE",
      MONITOR,
      mkey(resourceGroupName, networkWatcherName, connectionMonitorName, subscriptionId),
      undefined,
      options
    );
  }

  /** `GET .../connectionMonitors/{connectionMonitorName}` - gets a connection monitor by name. */
  connectionMonitorsGet(
    resourceGroupName: string,
    networkWatcherName: string,
    connectionMonitorName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "GET",
      MONITOR,
      mkey(resourceGroupName, networkWatcherName, connectionMonitorName, subscriptionId),
      undefined,
      options
    );
  }

  /** `PUT .../connectionMonitors/{connectionMonitorName}` - creates or updates a connection monitor. */
  connectionMonitorsCreateOrUpdate(
    resourceGroupName: string,
    networkWatcherName: string,
    connectionMonitorName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "PUT",
      MONITOR,
      mkey(resourceGroupName, networkWatcherName, connectionMonitorName, subscriptionId),
      body,
      options
    );
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/query` - queries recent connection states. */
  connectionMonitorsQuery(
    resourceGroupName: string,
    networkWatcherName: string,
    connectionMonitorName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "POST",
      `${MONITOR}/query`,
      mkey(resourceGroupName, networkWatcherName, connectionMonitorName, subscriptionId),
      undefined,
      options
    );
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/start` - starts the specified connection monitor. */
  connectionMonitorsStart(
    resourceGroupName: string,
    networkWatcherName: string,
    connectionMonitorName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call(
      "POST",
      `${MONITOR}/start`,
      mkey(resourceGroupName, networkWatcherName, connectionMonitorName, subscriptionId),
      undefined,
      options
    );
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/stop` - stops the specified connection monitor. */
  connectionMonitorsStop(
    resourceGroupName: string,
    networkWatcherName: string,
    connectionMonitorName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call(
      "POST",
      `${MONITOR}/stop`,
      mkey(resourceGroupName, networkWatcherName, connectionMonitorName, subscriptionId),
      undefined,
      options
    );
  }

  /** `POST .../connectivityCheck` - verifies a direct TCP connection to an endpoint. */
  networkWatchersCheckConnectivity(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "POST",
      `${WATCHER}/connectivityCheck`,
      wkey(resourceGroupName, networkWatcherName, subscriptionId),
      body,
      options
    );
  }

  /** `POST .../ipFlowVerify` - verifies IP flow from a VM against the configured NSG rules. */
  networkWatchersVerifyIpFlow(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "POST",
      `${WATCHER}/ipFlowVerify`,
      wkey(resourceGroupName, networkWatcherName, subscriptionId),
      body,
      options
    );
  }

  /** `POST .../networkConfigurationDiagnostic` - gets the network configuration diagnostic. */
  networkWatchersGetNetworkConfigurationDiagnostic(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "POST",
      `${WATCHER}/networkConfigurationDiagnostic`,
      wkey(resourceGroupName, networkWatcherName, subscriptionId),
      body,
      options
    );
  }

  /** `POST .../nextHop` - gets the next hop from the specified VM. */
  networkWatchersGetNextHop(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "POST",
      `${WATCHER}/nextHop`,
      wkey(resourceGroupName, networkWatcherName, subscriptionId),
      body,
      options
    );
  }

  /** `GET .../packetCaptures` - lists all packet capture sessions within a resource group. */
  packetCapturesList(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "GET",
      `${WATCHER}/packetCaptures`,
      wkey(resourceGroupName, networkWatcherName, subscriptionId),
      undefined,
      options
    );
  }

  /** `DELETE .../packetCaptures/{packetCaptureName}` - deletes the specified packet capture session. */
  packetCapturesDelete(
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call(
      "DELETE",
      CAPTURE,
      ckey(resourceGroupName, networkWatcherName, packetCaptureName, subscriptionId),
      undefined,
      options
    );
  }

  /** `GET .../packetCaptures/{packetCaptureName}` - gets a packet capture session by name. */
  packetCapturesGet(
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "GET",
      CAPTURE,
      ckey(resourceGroupName, networkWatcherName, packetCaptureName, subscriptionId),
      undefined,
      options
    );
  }

  /** `PUT .../packetCaptures/{packetCaptureName}` - creates and starts a packet capture on a VM. */
  packetCapturesCreate(
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "PUT",
      CAPTURE,
      ckey(resourceGroupName, networkWatcherName, packetCaptureName, subscriptionId),
      body,
      options
    );
  }

  /** `POST .../packetCaptures/{packetCaptureName}/queryStatus` - queries the status of a packet capture session. */
  packetCapturesGetStatus(
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "POST",
      `${CAPTURE}/queryStatus`,
      ckey(resourceGroupName, networkWatcherName, packetCaptureName, subscriptionId),
      undefined,
      options
    );
  }

  /** `POST .../packetCaptures/{packetCaptureName}/stop` - stops a packet capture session. */
  packetCapturesStop(
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call(
      "POST",
      `${CAPTURE}/stop`,
      ckey(resourceGroupName, networkWatcherName, packetCaptureName, subscriptionId),
      undefined,
      options
    );
  }

  /** `POST .../queryFlowLogStatus` - queries status of flow log on a resource. */
  networkWatchersGetFlowLogStatus(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "POST",
      `${WATCHER}/queryFlowLogStatus`,
      wkey(resourceGroupName, networkWatcherName, subscriptionId),
      body,
      options
    );
  }

  /** `POST .../queryTroubleshootResult` - gets the last completed troubleshooting result. */
  networkWatchersGetTroubleshootingResult(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "POST",
      `${WATCHER}/queryTroubleshootResult`,
      wkey(resourceGroupName, networkWatcherName, subscriptionId),
      body,
      options
    );
  }

  /** `POST .../securityGroupView` - gets configured and effective security group rules on a VM. */
  networkWatchersGetVmSecurityRules(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "POST",
      `${WATCHER}/securityGroupView`,
      wkey(resourceGroupName, networkWatcherName, subscriptionId),
      body,
      options
    );
  }

  /** `POST .../topology` - gets the current network topology by resource group. */
  networkWatchersGetTopology(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "POST",
      `${WATCHER}/topology`,
      wkey(resourceGroupName, networkWatcherName, subscriptionId),
      body,
      options
    );
  }

  /** `POST .../troubleshoot` - initiates troubleshooting on a specified resource. */
  networkWatchersGetTroubleshooting(
    resourceGroupName: string,
    networkWatcherName: string,
    subscriptionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(
      "POST",
      `${WATCHER}/troubleshoot`,
      wkey(resourceGroupName, networkWatcherName, subscriptionId),
      body,
      options
    );
  }

  /** Fill the route template and dispatch one HTTP operation. */
  private async call<T>(
    method: HttpMethod,
    template: string,
    values: readonly string[],
    body: JsonObject | undefined,
    options: RequestOptions
  ): Promise<T> {
    const result = await this.send(method, fill(template, values), body, options.signal);
    return result.data as T;
  }

  private async send(
    method: HttpMethod,
    path: string,
    body: JsonObject | undefined,
    signal: AbortSignal | undefined
  ): Promise<RawResult> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, guard(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${guard(this.token)}`);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const data = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return { status: response.status, headers: response.headers, data };
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.delay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, data);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forward);
      }
    }
  }

  private delay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new NetworkWatcherClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkWatcherClient {
  return new NetworkWatcherClient(options);
}
