/**
 * Zero-dependency TypeScript SDK for the Azure Service Map ARM API.
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers, AbortController.
 */

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

export type ParamValue = string | number | boolean | null | undefined;

/** Minimal fetch signature so any compatible implementation can be injected. */
export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export interface RequestOptions {
  /** Path and query parameters, keyed by their OpenAPI names. */
  params?: Record<string, ParamValue>;
  /** JSON request body for write operations. */
  body?: unknown;
  /** Extra request headers merged over the client defaults. */
  headers?: Record<string, string>;
  /** Cancellation signal forwarded to fetch. */
  signal?: AbortSignal;
  /** Overrides the client-level api-version query value. */
  apiVersion?: string;
}

export interface ClientOptions {
  /** ARM endpoint, defaults to https://management.azure.com */
  baseUrl?: string;
  /** api-version query value applied to every request. */
  apiVersion?: string;
  /** Bearer token for the azure_auth security scheme. */
  token?: string;
  /** Dynamic header provider, useful for rotating tokens. */
  headers?: () => Record<string, string>;
  /** Custom fetch implementation (defaults to globalThis.fetch). */
  fetch?: FetchLike;
  /** Retries for 429/503 responses. Defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds when Retry-After is absent. Defaults to 100. */
  retryDelayMs?: number;
}

export interface EndpointDescriptor {
  method: HttpMethod;
  path: string;
  operationId: string;
  tags: string[];
}

const PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/features/serviceMap";

/** Full operation table for the spec, one short row per (METHOD, path). */
export const SDK_ENDPOINTS: EndpointDescriptor[] = [
  { method: "GET", path: `${PREFIX}/clientGroups/{clientGroupName}`, operationId: "ClientGroups_Get", tags: ["Client Groups"] },
  { method: "GET", path: `${PREFIX}/clientGroups/{clientGroupName}/members`, operationId: "ClientGroups_ListMembers", tags: ["Client Groups"] },
  { method: "GET", path: `${PREFIX}/clientGroups/{clientGroupName}/membersCount`, operationId: "ClientGroups_GetMembersCount", tags: ["Client Groups"] },
  { method: "POST", path: `${PREFIX}/generateMap`, operationId: "Maps_Generate", tags: ["Maps"] },
  { method: "GET", path: `${PREFIX}/machineGroups`, operationId: "MachineGroups_ListByWorkspace", tags: ["MachineGroups"] },
  { method: "POST", path: `${PREFIX}/machineGroups`, operationId: "MachineGroups_Create", tags: ["MachineGroups"] },
  { method: "DELETE", path: `${PREFIX}/machineGroups/{machineGroupName}`, operationId: "MachineGroups_Delete", tags: ["MachineGroups"] },
  { method: "GET", path: `${PREFIX}/machineGroups/{machineGroupName}`, operationId: "MachineGroups_Get", tags: ["MachineGroups"] },
  { method: "PUT", path: `${PREFIX}/machineGroups/{machineGroupName}`, operationId: "MachineGroups_Update", tags: ["MachineGroups"] },
  { method: "GET", path: `${PREFIX}/machines`, operationId: "Machines_ListByWorkspace", tags: ["Machines"] },
  { method: "GET", path: `${PREFIX}/machines/{machineName}`, operationId: "Machines_Get", tags: ["Machines"] },
  { method: "GET", path: `${PREFIX}/machines/{machineName}/connections`, operationId: "Machines_ListConnections", tags: ["Machines"] },
  { method: "GET", path: `${PREFIX}/machines/{machineName}/liveness`, operationId: "Machines_GetLiveness", tags: ["Machines"] },
  { method: "GET", path: `${PREFIX}/machines/{machineName}/machineGroups`, operationId: "Machines_ListMachineGroupMembership", tags: ["Machines", "MachineGroups"] },
  { method: "GET", path: `${PREFIX}/machines/{machineName}/ports`, operationId: "Machines_ListPorts", tags: ["Machines", "Ports"] },
  { method: "GET", path: `${PREFIX}/machines/{machineName}/ports/{portName}`, operationId: "Ports_Get", tags: ["Ports"] },
  { method: "GET", path: `${PREFIX}/machines/{machineName}/ports/{portName}/acceptingProcesses`, operationId: "Ports_ListAcceptingProcesses", tags: ["Ports", "Processes"] },
  { method: "GET", path: `${PREFIX}/machines/{machineName}/ports/{portName}/connections`, operationId: "Ports_ListConnections", tags: ["Ports"] },
  { method: "GET", path: `${PREFIX}/machines/{machineName}/ports/{portName}/liveness`, operationId: "Ports_GetLiveness", tags: ["Ports"] },
  { method: "GET", path: `${PREFIX}/machines/{machineName}/processes`, operationId: "Machines_ListProcesses", tags: ["Processes", "Machines"] },
  { method: "GET", path: `${PREFIX}/machines/{machineName}/processes/{processName}`, operationId: "Processes_Get", tags: ["Processes"] },
  { method: "GET", path: `${PREFIX}/machines/{machineName}/processes/{processName}/acceptingPorts`, operationId: "Processes_ListAcceptingPorts", tags: ["Processes"] },
  { method: "GET", path: `${PREFIX}/machines/{machineName}/processes/{processName}/connections`, operationId: "Processes_ListConnections", tags: ["Processes"] },
  { method: "GET", path: `${PREFIX}/machines/{machineName}/processes/{processName}/liveness`, operationId: "Processes_GetLiveness", tags: ["Processes"] },
  { method: "GET", path: `${PREFIX}/summaries/machines`, operationId: "Summaries_GetMachines", tags: ["Summaries"] },
];

const ENDPOINT_BY_ID: Map<string, EndpointDescriptor> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Extracts the `{name}` path parameters of a path template, in order. */
export function pathParameters(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name) names.push(name);
  }
  return names;
}

/** Looks up an endpoint descriptor by operationId. */
export function findEndpoint(operationId: string): EndpointDescriptor | undefined {
  return ENDPOINT_BY_ID.get(operationId);
}

export class ServiceMapError extends Error {
  readonly status: number;
  readonly code: string | undefined;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ServiceMapError";
    this.status = status;
    this.code = code;
  }
}

export class ServiceMapClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headerProvider: (() => Record<string, string>) | undefined;
  private readonly fetchImpl: FetchLike;
  private readonly maxRetries: number;
  private readonly retryDelayMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? "https://management.azure.com").replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? "2015-11-01-preview";
    this.token = options.token;
    this.headerProvider = options.headers;
    this.fetchImpl = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.maxRetries = options.maxRetries ?? 2;
    this.retryDelayMs = options.retryDelayMs ?? 100;
  }

  private buildPath(path: string, params: Record<string, ParamValue>): string {
    return path.replace(/\{([^}]+)\}/g, (_whole, name: string) => {
      const value = params[name];
      if (value === undefined || value === null || value === "") {
        throw new ServiceMapError(`missing path parameter: ${name}`, 0);
      }
      return encodeURIComponent(String(value));
    });
  }

  private buildQuery(params: Record<string, ParamValue>, apiVersion: string): URLSearchParams {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null) continue;
      search.append(key, String(value));
    }
    if (!search.has("api-version")) search.set("api-version", apiVersion);
    return search;
  }

  private async sleep(ms: number): Promise<void> {
    await new Promise<void>((resolve) => setTimeout(resolve, ms));
  }

  /** Performs one raw request for a (method, path) pair and returns the Response. */
  async request(method: HttpMethod, path: string, options: RequestOptions = {}): Promise<Response> {
    const params = options.params ?? {};
    const pathname = this.buildPath(path, params);
    const search = this.buildQuery(params, options.apiVersion ?? this.apiVersion);
    const url = `${this.baseUrl}${pathname}?${search.toString()}`;

    const headers = new Headers({ "content-type": "application/json" });
    if (this.token) headers.set("authorization", `Bearer ${this.token}`);
    if (this.headerProvider) {
      for (const [key, value] of Object.entries(this.headerProvider())) headers.set(key, value);
    }
    for (const [key, value] of Object.entries(options.headers ?? {})) headers.set(key, value);

    const init: RequestInit = { method, headers };
    if (options.body !== undefined) init.body = JSON.stringify(options.body);
    if (options.signal) init.signal = options.signal;

    let attempt = 0;
    for (;;) {
      const response = await this.fetchImpl(url, init);
      const retryable = response.status === 429 || response.status === 503;
      if (!retryable || attempt >= this.maxRetries) return response;
      const retryAfter = response.headers.get("retry-after");
      const waitMs = retryAfter ? Number(retryAfter) * 1000 : this.retryDelayMs * 2 ** attempt;
      await this.sleep(Number.isFinite(waitMs) && waitMs > 0 ? waitMs : this.retryDelayMs);
      attempt += 1;
    }
  }

  /** Performs a request and decodes the JSON body, throwing on non-2xx. */
  async requestJson<T = unknown>(method: HttpMethod, path: string, options: RequestOptions = {}): Promise<T> {
    const response = await this.request(method, path, options);
    if (!response.ok) {
      const text = await response.text();
      let code: string | undefined;
      try {
        const parsed = JSON.parse(text) as { error?: { code?: string } };
        code = parsed.error?.code;
      } catch {
        code = undefined;
      }
      throw new ServiceMapError(text || `HTTP ${response.status}`, response.status, code);
    }
    if (response.status === 204) return undefined as T;
    const text = await response.text();
    if (!text) return undefined as T;
    return JSON.parse(text) as T;
  }

  /** Dispatches by operationId, the table-driven entry point used by the MCP server. */
  async call<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<T> {
    const endpoint = ENDPOINT_BY_ID.get(operationId);
    if (!endpoint) throw new ServiceMapError(`unknown operationId: ${operationId}`, 0);
    return this.requestJson<T>(endpoint.method, endpoint.path, options);
  }
}

export function createClient(options: ClientOptions = {}): ServiceMapClient {
  return new ServiceMapClient(options);
}
