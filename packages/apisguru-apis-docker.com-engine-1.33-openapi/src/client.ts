/**
 * Zero-dependency TypeScript SDK for the Docker Engine API v1.33
 * (`apisguru-apis-docker.com-engine-1.33-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every operation of the Docker Engine API v1.33, keyed by OpenAPI operationId. */
const OPS = {
  SystemPing: { method: "GET", path: "/_ping" },
  SystemAuth: { method: "POST", path: "/auth" },
  ImageBuild: { method: "POST", path: "/build" },
  BuildPrune: { method: "POST", path: "/build/prune" },
  ImageCommit: { method: "POST", path: "/commit" },
  ConfigList: { method: "GET", path: "/configs" },
  ConfigCreate: { method: "POST", path: "/configs/create" },
  ConfigDelete: { method: "DELETE", path: "/configs/{id}" },
  ConfigInspect: { method: "GET", path: "/configs/{id}" },
  ConfigUpdate: { method: "POST", path: "/configs/{id}/update" },
  ContainerCreate: { method: "POST", path: "/containers/create" },
  ContainerList: { method: "GET", path: "/containers/json" },
  ContainerPrune: { method: "POST", path: "/containers/prune" },
  ContainerDelete: { method: "DELETE", path: "/containers/{id}" },
  ContainerArchive: { method: "GET", path: "/containers/{id}/archive" },
  ContainerArchiveInfo: { method: "HEAD", path: "/containers/{id}/archive" },
  PutContainerArchive: { method: "PUT", path: "/containers/{id}/archive" },
  ContainerAttach: { method: "POST", path: "/containers/{id}/attach" },
  ContainerAttachWebsocket: { method: "GET", path: "/containers/{id}/attach/ws" },
  ContainerChanges: { method: "GET", path: "/containers/{id}/changes" },
  ContainerExec: { method: "POST", path: "/containers/{id}/exec" },
  ContainerExport: { method: "GET", path: "/containers/{id}/export" },
  ContainerInspect: { method: "GET", path: "/containers/{id}/json" },
  ContainerKill: { method: "POST", path: "/containers/{id}/kill" },
  ContainerLogs: { method: "GET", path: "/containers/{id}/logs" },
  ContainerPause: { method: "POST", path: "/containers/{id}/pause" },
  ContainerRename: { method: "POST", path: "/containers/{id}/rename" },
  ContainerResize: { method: "POST", path: "/containers/{id}/resize" },
  ContainerRestart: { method: "POST", path: "/containers/{id}/restart" },
  ContainerStart: { method: "POST", path: "/containers/{id}/start" },
  ContainerStats: { method: "GET", path: "/containers/{id}/stats" },
  ContainerStop: { method: "POST", path: "/containers/{id}/stop" },
  ContainerTop: { method: "GET", path: "/containers/{id}/top" },
  ContainerUnpause: { method: "POST", path: "/containers/{id}/unpause" },
  ContainerUpdate: { method: "POST", path: "/containers/{id}/update" },
  ContainerWait: { method: "POST", path: "/containers/{id}/wait" },
  DistributionInspect: { method: "GET", path: "/distribution/{name}/json" },
  SystemEvents: { method: "GET", path: "/events" },
  ExecInspect: { method: "GET", path: "/exec/{id}/json" },
  ExecResize: { method: "POST", path: "/exec/{id}/resize" },
  ExecStart: { method: "POST", path: "/exec/{id}/start" },
  ImageCreate: { method: "POST", path: "/images/create" },
  ImageGetAll: { method: "GET", path: "/images/get" },
  ImageList: { method: "GET", path: "/images/json" },
  ImageLoad: { method: "POST", path: "/images/load" },
  ImagePrune: { method: "POST", path: "/images/prune" },
  ImageSearch: { method: "GET", path: "/images/search" },
  ImageDelete: { method: "DELETE", path: "/images/{name}" },
  ImageGet: { method: "GET", path: "/images/{name}/get" },
  ImageHistory: { method: "GET", path: "/images/{name}/history" },
  ImageInspect: { method: "GET", path: "/images/{name}/json" },
  ImagePush: { method: "POST", path: "/images/{name}/push" },
  ImageTag: { method: "POST", path: "/images/{name}/tag" },
  SystemInfo: { method: "GET", path: "/info" },
  NetworkList: { method: "GET", path: "/networks" },
  NetworkCreate: { method: "POST", path: "/networks/create" },
  NetworkPrune: { method: "POST", path: "/networks/prune" },
  NetworkDelete: { method: "DELETE", path: "/networks/{id}" },
  NetworkInspect: { method: "GET", path: "/networks/{id}" },
  NetworkConnect: { method: "POST", path: "/networks/{id}/connect" },
  NetworkDisconnect: { method: "POST", path: "/networks/{id}/disconnect" },
  NodeList: { method: "GET", path: "/nodes" },
  NodeDelete: { method: "DELETE", path: "/nodes/{id}" },
  NodeInspect: { method: "GET", path: "/nodes/{id}" },
  NodeUpdate: { method: "POST", path: "/nodes/{id}/update" },
  PluginList: { method: "GET", path: "/plugins" },
  PluginCreate: { method: "POST", path: "/plugins/create" },
  GetPluginPrivileges: { method: "GET", path: "/plugins/privileges" },
  PluginPull: { method: "POST", path: "/plugins/pull" },
  PluginDelete: { method: "DELETE", path: "/plugins/{name}" },
  PluginDisable: { method: "POST", path: "/plugins/{name}/disable" },
  PluginEnable: { method: "POST", path: "/plugins/{name}/enable" },
  PluginInspect: { method: "GET", path: "/plugins/{name}/json" },
  PluginPush: { method: "POST", path: "/plugins/{name}/push" },
  PluginSet: { method: "POST", path: "/plugins/{name}/set" },
  PluginUpgrade: { method: "POST", path: "/plugins/{name}/upgrade" },
  SecretList: { method: "GET", path: "/secrets" },
  SecretCreate: { method: "POST", path: "/secrets/create" },
  SecretDelete: { method: "DELETE", path: "/secrets/{id}" },
  SecretInspect: { method: "GET", path: "/secrets/{id}" },
  SecretUpdate: { method: "POST", path: "/secrets/{id}/update" },
  ServiceList: { method: "GET", path: "/services" },
  ServiceCreate: { method: "POST", path: "/services/create" },
  ServiceDelete: { method: "DELETE", path: "/services/{id}" },
  ServiceInspect: { method: "GET", path: "/services/{id}" },
  ServiceLogs: { method: "GET", path: "/services/{id}/logs" },
  ServiceUpdate: { method: "POST", path: "/services/{id}/update" },
  Session: { method: "POST", path: "/session" },
  SwarmInspect: { method: "GET", path: "/swarm" },
  SwarmInit: { method: "POST", path: "/swarm/init" },
  SwarmJoin: { method: "POST", path: "/swarm/join" },
  SwarmLeave: { method: "POST", path: "/swarm/leave" },
  SwarmUnlock: { method: "POST", path: "/swarm/unlock" },
  SwarmUnlockkey: { method: "GET", path: "/swarm/unlockkey" },
  SwarmUpdate: { method: "POST", path: "/swarm/update" },
  SystemDataUsage: { method: "GET", path: "/system/df" },
  TaskList: { method: "GET", path: "/tasks" },
  TaskInspect: { method: "GET", path: "/tasks/{id}" },
  TaskLogs: { method: "GET", path: "/tasks/{id}/logs" },
  SystemVersion: { method: "GET", path: "/version" },
  VolumeList: { method: "GET", path: "/volumes" },
  VolumeCreate: { method: "POST", path: "/volumes/create" },
  VolumePrune: { method: "POST", path: "/volumes/prune" },
  VolumeDelete: { method: "DELETE", path: "/volumes/{name}" },
  VolumeInspect: { method: "GET", path: "/volumes/{name}" },
} as const;

/** Union of every supported OpenAPI operationId. */
export type OperationId = keyof typeof OPS;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.entries(OPS).map(
  ([operationId, endpoint]) => ({ method: endpoint.method, path: endpoint.path, operationId })
);

/** Look up the endpoint manifest entry of an operation. */
export function operationEndpoint(operationId: string): EndpointSpec | undefined {
  return SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string or path parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string and path parameters of one call. */
export type Query = Record<string, QueryValue>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Per-call options plus an optional request body and extra headers. */
export interface MethodOptions extends RequestOptions {
  body?: unknown;
  headers?: Record<string, string>;
}

/** Fully resolved request description used by the transport. */
export interface RequestSpec {
  method: string;
  path: string;
  query?: Query;
  headers?: Record<string, string>;
  body?: unknown;
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `http://localhost:2375/v1.33`. */
  baseUrl?: string;
  /** Optional credential sent as `X-Registry-Auth`. */
  registryAuth?: string;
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

const DEFAULT_BASE_URL = "http://localhost:2375/v1.33";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PLACEHOLDER = /\{([^}]+)\}/g;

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
  const first = text.trimStart().charAt(0);
  if (first !== "{" && first !== "[" && first !== '"') {
    return text;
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

/** Split call parameters into path placeholders and query-string values. */
export function resolveParams(template: string, params: Query): { path: string; query: Query } {
  const remaining: Query = { ...params };
  const path = template.replace(PLACEHOLDER, (_match, key: string) => {
    const value = remaining[key];
    delete remaining[key];
    if (value === undefined || value === null || String(value).length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
  return { path, query: remaining };
}

/**
 * Typed client for the Docker Engine API v1.33.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "http://127.0.0.1:2375/v1.33" });
 * const version = await client.systemVersion();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly registryAuth: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.registryAuth = options.registryAuth;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, params: Query = {}): URL {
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
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute one OpenAPI operation by operationId. */
  async call(
    operationId: OperationId,
    spec: Omit<RequestSpec, "method" | "path"> = {}
  ): Promise<unknown> {
    const endpoint = OPS[operationId];
    return this.request({ ...spec, method: endpoint.method, path: endpoint.path });
  }

  /** Execute a fully described request against the daemon. */
  async request(spec: RequestSpec): Promise<unknown> {
    const { path, query: search } = resolveParams(spec.path, spec.query ?? {});
    const url = this.buildUrl(path, search);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(spec.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.registryAuth !== undefined && !headers.has("X-Registry-Auth")) {
          headers.set("X-Registry-Auth", sanitizeHeaderValue(this.registryAuth));
        }
        let body: string | undefined;
        if (spec.body !== undefined) {
          body = typeof spec.body === "string" ? spec.body : JSON.stringify(spec.body);
          if (!headers.has("Content-Type")) {
            headers.set("Content-Type", "application/json");
          }
        }
        if (!headers.has("Accept")) {
          headers.set("Accept", "application/json");
        }

        const response = await this.fetchFn(url, {
          method: spec.method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${spec.method} ${spec.path}`,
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
        spec.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${spec.method} ${spec.path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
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

/** A response carrying just an object id, e.g. `{ Id: "e90e34656806" }`. */
export interface IdResponse {
  Id?: string;
  ID?: string;
  Warnings?: string[];
}

/** `GET /version` payload. */
export interface VersionInfo {
  Version?: string;
  ApiVersion?: string;
  MinAPIVersion?: string;
  GitCommit?: string;
  GoVersion?: string;
  Os?: string;
  Arch?: string;
  KernelVersion?: string;
  Experimental?: boolean;
  BuildTime?: string;
}

/** Typed surface: one method per OpenAPI operation. */
export interface OrchidClientMethods {
  systemPing(params?: Query, options?: RequestOptions): Promise<string>;
  systemAuth(
    params?: Query,
    options?: MethodOptions
  ): Promise<{ Status?: string; IdentityToken?: string }>;
  systemEvents(params?: Query, options?: RequestOptions): Promise<unknown>;
  systemInfo(params?: Query, options?: RequestOptions): Promise<unknown>;
  systemDataUsage(params?: Query, options?: RequestOptions): Promise<unknown>;
  systemVersion(params?: Query, options?: RequestOptions): Promise<VersionInfo>;
  containerCreate(params?: Query, options?: MethodOptions): Promise<IdResponse>;
  containerList(params?: Query, options?: RequestOptions): Promise<unknown[]>;
  containerPrune(params?: Query, options?: RequestOptions): Promise<unknown>;
  containerDelete(params?: Query, options?: RequestOptions): Promise<unknown>;
  containerArchive(params?: Query, options?: RequestOptions): Promise<unknown>;
  containerArchiveInfo(params?: Query, options?: RequestOptions): Promise<unknown>;
  putContainerArchive(params?: Query, options?: MethodOptions): Promise<unknown>;
  containerAttach(params?: Query, options?: RequestOptions): Promise<unknown>;
  containerAttachWebsocket(params?: Query, options?: RequestOptions): Promise<unknown>;
  containerChanges(params?: Query, options?: RequestOptions): Promise<unknown[]>;
  containerExec(params?: Query, options?: MethodOptions): Promise<IdResponse>;
  containerExport(params?: Query, options?: RequestOptions): Promise<unknown>;
  containerInspect(params?: Query, options?: RequestOptions): Promise<unknown>;
  containerKill(params?: Query, options?: RequestOptions): Promise<unknown>;
  containerLogs(params?: Query, options?: RequestOptions): Promise<string>;
  containerPause(params?: Query, options?: RequestOptions): Promise<unknown>;
  containerRename(params?: Query, options?: RequestOptions): Promise<unknown>;
  containerResize(params?: Query, options?: RequestOptions): Promise<unknown>;
  containerRestart(params?: Query, options?: RequestOptions): Promise<unknown>;
  containerStart(params?: Query, options?: RequestOptions): Promise<unknown>;
  containerStats(params?: Query, options?: RequestOptions): Promise<unknown>;
  containerStop(params?: Query, options?: RequestOptions): Promise<unknown>;
  containerTop(params?: Query, options?: RequestOptions): Promise<unknown>;
  containerUnpause(params?: Query, options?: RequestOptions): Promise<unknown>;
  containerUpdate(params?: Query, options?: MethodOptions): Promise<unknown>;
  containerWait(params?: Query, options?: RequestOptions): Promise<{ StatusCode: number }>;
  execInspect(params?: Query, options?: RequestOptions): Promise<unknown>;
  execResize(params?: Query, options?: RequestOptions): Promise<unknown>;
  execStart(params?: Query, options?: MethodOptions): Promise<unknown>;
  imageBuild(params?: Query, options?: MethodOptions): Promise<unknown>;
  buildPrune(params?: Query, options?: RequestOptions): Promise<unknown>;
  imageCommit(params?: Query, options?: MethodOptions): Promise<IdResponse>;
  imageCreate(params?: Query, options?: MethodOptions): Promise<unknown>;
  imageGetAll(params?: Query, options?: RequestOptions): Promise<unknown>;
  imageList(params?: Query, options?: RequestOptions): Promise<unknown[]>;
  imageLoad(params?: Query, options?: MethodOptions): Promise<unknown>;
  imagePrune(params?: Query, options?: RequestOptions): Promise<unknown>;
  imageSearch(params?: Query, options?: RequestOptions): Promise<unknown[]>;
  imageDelete(params?: Query, options?: RequestOptions): Promise<unknown[]>;
  imageGet(params?: Query, options?: RequestOptions): Promise<unknown>;
  imageHistory(params?: Query, options?: RequestOptions): Promise<unknown[]>;
  imageInspect(params?: Query, options?: RequestOptions): Promise<unknown>;
  imagePush(params?: Query, options?: RequestOptions): Promise<unknown>;
  imageTag(params?: Query, options?: RequestOptions): Promise<unknown>;
  networkList(params?: Query, options?: RequestOptions): Promise<unknown[]>;
  networkCreate(params?: Query, options?: MethodOptions): Promise<{ Id?: string; Warning?: string }>;
  networkPrune(params?: Query, options?: RequestOptions): Promise<unknown>;
  networkDelete(params?: Query, options?: RequestOptions): Promise<unknown>;
  networkInspect(params?: Query, options?: RequestOptions): Promise<unknown>;
  networkConnect(params?: Query, options?: MethodOptions): Promise<unknown>;
  networkDisconnect(params?: Query, options?: MethodOptions): Promise<unknown>;
  nodeList(params?: Query, options?: RequestOptions): Promise<unknown[]>;
  nodeDelete(params?: Query, options?: RequestOptions): Promise<unknown>;
  nodeInspect(params?: Query, options?: RequestOptions): Promise<unknown>;
  nodeUpdate(params?: Query, options?: MethodOptions): Promise<unknown>;
  pluginList(params?: Query, options?: RequestOptions): Promise<unknown[]>;
  pluginCreate(params?: Query, options?: MethodOptions): Promise<unknown>;
  getPluginPrivileges(params?: Query, options?: RequestOptions): Promise<unknown[]>;
  pluginPull(params?: Query, options?: MethodOptions): Promise<unknown>;
  pluginDelete(params?: Query, options?: RequestOptions): Promise<unknown>;
  pluginDisable(params?: Query, options?: RequestOptions): Promise<unknown>;
  pluginEnable(params?: Query, options?: RequestOptions): Promise<unknown>;
  pluginInspect(params?: Query, options?: RequestOptions): Promise<unknown>;
  pluginPush(params?: Query, options?: RequestOptions): Promise<unknown>;
  pluginSet(params?: Query, options?: MethodOptions): Promise<unknown>;
  pluginUpgrade(params?: Query, options?: MethodOptions): Promise<unknown>;
  secretList(params?: Query, options?: RequestOptions): Promise<unknown[]>;
  secretCreate(params?: Query, options?: MethodOptions): Promise<IdResponse>;
  secretDelete(params?: Query, options?: RequestOptions): Promise<unknown>;
  secretInspect(params?: Query, options?: RequestOptions): Promise<unknown>;
  secretUpdate(params?: Query, options?: MethodOptions): Promise<unknown>;
  serviceList(params?: Query, options?: RequestOptions): Promise<unknown[]>;
  serviceCreate(params?: Query, options?: MethodOptions): Promise<IdResponse>;
  serviceDelete(params?: Query, options?: RequestOptions): Promise<unknown>;
  serviceInspect(params?: Query, options?: RequestOptions): Promise<unknown>;
  serviceLogs(params?: Query, options?: RequestOptions): Promise<string>;
  serviceUpdate(params?: Query, options?: MethodOptions): Promise<unknown>;
  swarmInspect(params?: Query, options?: RequestOptions): Promise<unknown>;
  swarmInit(params?: Query, options?: MethodOptions): Promise<string>;
  swarmJoin(params?: Query, options?: MethodOptions): Promise<unknown>;
  swarmLeave(params?: Query, options?: RequestOptions): Promise<unknown>;
  swarmUnlock(params?: Query, options?: MethodOptions): Promise<unknown>;
  swarmUnlockkey(params?: Query, options?: RequestOptions): Promise<{ UnlockKey?: string }>;
  swarmUpdate(params?: Query, options?: MethodOptions): Promise<unknown>;
  taskList(params?: Query, options?: RequestOptions): Promise<unknown[]>;
  taskInspect(params?: Query, options?: RequestOptions): Promise<unknown>;
  taskLogs(params?: Query, options?: RequestOptions): Promise<string>;
  configList(params?: Query, options?: RequestOptions): Promise<unknown[]>;
  configCreate(params?: Query, options?: MethodOptions): Promise<IdResponse>;
  configDelete(params?: Query, options?: RequestOptions): Promise<unknown>;
  configInspect(params?: Query, options?: RequestOptions): Promise<unknown>;
  configUpdate(params?: Query, options?: MethodOptions): Promise<unknown>;
  volumeList(params?: Query, options?: RequestOptions): Promise<unknown>;
  volumeCreate(params?: Query, options?: MethodOptions): Promise<unknown>;
  volumePrune(params?: Query, options?: RequestOptions): Promise<unknown>;
  volumeDelete(params?: Query, options?: RequestOptions): Promise<unknown>;
  volumeInspect(params?: Query, options?: RequestOptions): Promise<unknown>;
  distributionInspect(params?: Query, options?: RequestOptions): Promise<unknown>;
  session(params?: Query, options?: RequestOptions): Promise<unknown>;
}

/** The client surface: transport plus one typed method per operation. */
export interface OrchidClient extends OrchidClientMethods {}

function methodName(operationId: string): keyof OrchidClientMethods {
  return (operationId.charAt(0).toLowerCase() + operationId.slice(1)) as keyof OrchidClientMethods;
}

/**
 * Attach one typed method per OpenAPI operation to the client prototype.
 *
 * Each method forwards its parameter record (path placeholders and query
 * values alike) plus an optional body and headers to {@link OrchidClient.request}.
 */
export function installMethods(proto: object): void {
  const target = proto as Record<string, unknown>;
  for (const operationId of Object.keys(OPS) as OperationId[]) {
    const endpoint = OPS[operationId];
    target[methodName(operationId)] = function method(
      this: OrchidClient,
      params: Query = {},
      options: MethodOptions = {}
    ): Promise<unknown> {
      return this.request({
        method: endpoint.method,
        path: endpoint.path,
        query: params,
        body: options.body,
        headers: options.headers,
        signal: options.signal,
      });
    };
  }
}

installMethods(OrchidClient.prototype);
