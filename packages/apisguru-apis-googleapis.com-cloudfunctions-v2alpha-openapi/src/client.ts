/**
 * Zero-dependency TypeScript SDK for the Cloud Functions API (v2alpha).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 */

export const DEFAULT_BASE_URL = "https://cloudfunctions.googleapis.com";

export type Json = Record<string, unknown>;

export interface Query {
  [key: string]: string | number | boolean | undefined;
}

export interface CallOptions {
  query?: Query;
  body?: Json;
  signal?: AbortSignal;
}

export interface RequestParams extends CallOptions {
  path?: Record<string, string>;
}

export interface Status {
  code?: number;
  message?: string;
  details?: Json[];
}

export interface Operation {
  name?: string;
  done?: boolean;
  error?: Status;
  metadata?: Json;
  response?: Json;
}

export interface FunctionResource {
  name?: string;
  description?: string;
  state?: string;
  environment?: string;
  url?: string;
  labels?: Record<string, string>;
  buildConfig?: Json;
  serviceConfig?: Json;
  eventTrigger?: Json;
  upgradeInfo?: Json;
  stateMessages?: Json[];
  createTime?: string;
  updateTime?: string;
}

export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: Json;
}

export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

export interface ListOperationsResponse {
  operations?: Operation[];
  nextPageToken?: string;
}

export interface ListFunctionsResponse {
  functions?: FunctionResource[];
  nextPageToken?: string;
  unreachable?: string[];
}

export interface Runtime {
  name?: string;
  displayName?: string;
  environment?: string;
  stage?: string;
  warnings?: string[];
  deprecationDate?: Json;
  decommissionDate?: Json;
}

export interface ListRuntimesResponse {
  runtimes?: Runtime[];
}

export interface Binding {
  role?: string;
  members?: string[];
  condition?: Json;
}

export interface Policy {
  version?: number;
  bindings?: Binding[];
  auditConfigs?: Json[];
  etag?: string;
}

export interface TestIamPermissionsResponse {
  permissions?: string[];
}

export interface GenerateDownloadUrlResponse {
  downloadUrl?: string;
}

export interface GenerateUploadUrlResponse {
  uploadUrl?: string;
  storageSource?: Json;
}

export interface CloudFunctionsClientOptions {
  baseUrl?: string;
  accessToken?: string;
  headers?: Record<string, string>;
  fetchImpl?: typeof fetch;
}

/** Raised for any non-2xx HTTP response returned by the API. */
export class CloudFunctionsApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, body: string) {
    super(`Cloud Functions API request failed with HTTP ${status}`);
    this.name = "CloudFunctionsApiError";
    this.status = status;
    this.body = body;
  }
}

function encodeResource(value: string): string {
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodeResource(value);
  });
}

function buildQuery(query?: Query): string {
  if (!query) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    search.set(key, String(value));
  }
  const serialized = search.toString();
  return serialized ? `?${serialized}` : "";
}

/**
 * Every (METHOD, path) pair declared in the Cloud Functions v2alpha OpenAPI
 * document. Exported so tooling can assert 100% endpoint parity.
 */
export const SDK_ENDPOINTS: Array<{ method: string; path: string; operationId: string }> = [
  { method: "DELETE", path: "/v2alpha/{name}", operationId: "cloudfunctions.projects.locations.functions.delete" },
  { method: "GET", path: "/v2alpha/{name}", operationId: "cloudfunctions.projects.locations.operations.get" },
  { method: "PATCH", path: "/v2alpha/{name}", operationId: "cloudfunctions.projects.locations.functions.patch" },
  { method: "GET", path: "/v2alpha/{name}/locations", operationId: "cloudfunctions.projects.locations.list" },
  { method: "GET", path: "/v2alpha/{name}/operations", operationId: "cloudfunctions.projects.locations.operations.list" },
  { method: "POST", path: "/v2alpha/{name}:abortFunctionUpgrade", operationId: "cloudfunctions.projects.locations.functions.abortFunctionUpgrade" },
  { method: "POST", path: "/v2alpha/{name}:commitFunctionUpgrade", operationId: "cloudfunctions.projects.locations.functions.commitFunctionUpgrade" },
  { method: "POST", path: "/v2alpha/{name}:generateDownloadUrl", operationId: "cloudfunctions.projects.locations.functions.generateDownloadUrl" },
  { method: "POST", path: "/v2alpha/{name}:redirectFunctionUpgradeTraffic", operationId: "cloudfunctions.projects.locations.functions.redirectFunctionUpgradeTraffic" },
  { method: "POST", path: "/v2alpha/{name}:rollbackFunctionUpgradeTraffic", operationId: "cloudfunctions.projects.locations.functions.rollbackFunctionUpgradeTraffic" },
  { method: "POST", path: "/v2alpha/{name}:setupFunctionUpgradeConfig", operationId: "cloudfunctions.projects.locations.functions.setupFunctionUpgradeConfig" },
  { method: "GET", path: "/v2alpha/{parent}/functions", operationId: "cloudfunctions.projects.locations.functions.list" },
  { method: "POST", path: "/v2alpha/{parent}/functions", operationId: "cloudfunctions.projects.locations.functions.create" },
  { method: "POST", path: "/v2alpha/{parent}/functions:generateUploadUrl", operationId: "cloudfunctions.projects.locations.functions.generateUploadUrl" },
  { method: "GET", path: "/v2alpha/{parent}/runtimes", operationId: "cloudfunctions.projects.locations.runtimes.list" },
  { method: "GET", path: "/v2alpha/{resource}:getIamPolicy", operationId: "cloudfunctions.projects.locations.functions.getIamPolicy" },
  { method: "POST", path: "/v2alpha/{resource}:setIamPolicy", operationId: "cloudfunctions.projects.locations.functions.setIamPolicy" },
  { method: "POST", path: "/v2alpha/{resource}:testIamPermissions", operationId: "cloudfunctions.projects.locations.functions.testIamPermissions" },
];

export class CloudFunctionsClient {
  private readonly baseUrl: string;
  private readonly accessToken?: string;
  private readonly extraHeaders: Record<string, string>;
  private readonly fetchImpl: typeof fetch;

  constructor(options: CloudFunctionsClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.accessToken = options.accessToken;
    this.extraHeaders = options.headers ?? {};
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  /** Low-level JSON request used by every typed method. */
  async request<T = Json>(method: string, pathTemplate: string, params: RequestParams = {}): Promise<T> {
    const url = new URL(this.baseUrl + fillPath(pathTemplate, params.path ?? {}) + buildQuery(params.query));
    const headers = new Headers({ Accept: "application/json" });
    for (const [key, value] of Object.entries(this.extraHeaders)) headers.set(key, value);
    if (this.accessToken) headers.set("Authorization", `Bearer ${this.accessToken}`);

    let payload: string | undefined;
    if (params.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(params.body);
    }

    const controller = new AbortController();
    const outer = params.signal;
    if (outer) {
      if (outer.aborted) controller.abort();
      else outer.addEventListener("abort", () => controller.abort(), { once: true });
    }

    const response = await this.fetchImpl(url.toString(), {
      method,
      headers,
      body: payload,
      signal: controller.signal,
    });
    const text = await response.text();
    if (!response.ok) throw new CloudFunctionsApiError(response.status, text);
    if (!text) return undefined as T;
    return JSON.parse(text) as T;
  }

  /** DELETE /v2alpha/{name} */
  deleteFunction(name: string, options: CallOptions = {}): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v2alpha/{name}", { path: { name }, ...options });
  }

  /** GET /v2alpha/{name} */
  getOperation(name: string, options: CallOptions = {}): Promise<Operation> {
    return this.request<Operation>("GET", "/v2alpha/{name}", { path: { name }, ...options });
  }

  /** PATCH /v2alpha/{name} */
  updateFunction(name: string, options: CallOptions = {}): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v2alpha/{name}", { path: { name }, ...options });
  }

  /** GET /v2alpha/{name}/locations */
  listLocations(name: string, options: CallOptions = {}): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", "/v2alpha/{name}/locations", { path: { name }, ...options });
  }

  /** GET /v2alpha/{name}/operations */
  listOperations(name: string, options: CallOptions = {}): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>("GET", "/v2alpha/{name}/operations", { path: { name }, ...options });
  }

  /** POST /v2alpha/{name}:abortFunctionUpgrade */
  abortFunctionUpgrade(name: string, options: CallOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v2alpha/{name}:abortFunctionUpgrade", { path: { name }, ...options });
  }

  /** POST /v2alpha/{name}:commitFunctionUpgrade */
  commitFunctionUpgrade(name: string, options: CallOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v2alpha/{name}:commitFunctionUpgrade", { path: { name }, ...options });
  }

  /** POST /v2alpha/{name}:generateDownloadUrl */
  generateDownloadUrl(name: string, options: CallOptions = {}): Promise<GenerateDownloadUrlResponse> {
    return this.request<GenerateDownloadUrlResponse>("POST", "/v2alpha/{name}:generateDownloadUrl", {
      path: { name },
      ...options,
    });
  }

  /** POST /v2alpha/{name}:redirectFunctionUpgradeTraffic */
  redirectFunctionUpgradeTraffic(name: string, options: CallOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v2alpha/{name}:redirectFunctionUpgradeTraffic", {
      path: { name },
      ...options,
    });
  }

  /** POST /v2alpha/{name}:rollbackFunctionUpgradeTraffic */
  rollbackFunctionUpgradeTraffic(name: string, options: CallOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v2alpha/{name}:rollbackFunctionUpgradeTraffic", {
      path: { name },
      ...options,
    });
  }

  /** POST /v2alpha/{name}:setupFunctionUpgradeConfig */
  setupFunctionUpgradeConfig(name: string, options: CallOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v2alpha/{name}:setupFunctionUpgradeConfig", {
      path: { name },
      ...options,
    });
  }

  /** GET /v2alpha/{parent}/functions */
  listFunctions(parent: string, options: CallOptions = {}): Promise<ListFunctionsResponse> {
    return this.request<ListFunctionsResponse>("GET", "/v2alpha/{parent}/functions", { path: { parent }, ...options });
  }

  /** POST /v2alpha/{parent}/functions */
  createFunction(parent: string, options: CallOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v2alpha/{parent}/functions", { path: { parent }, ...options });
  }

  /** POST /v2alpha/{parent}/functions:generateUploadUrl */
  generateUploadUrl(parent: string, options: CallOptions = {}): Promise<GenerateUploadUrlResponse> {
    return this.request<GenerateUploadUrlResponse>("POST", "/v2alpha/{parent}/functions:generateUploadUrl", {
      path: { parent },
      ...options,
    });
  }

  /** GET /v2alpha/{parent}/runtimes */
  listRuntimes(parent: string, options: CallOptions = {}): Promise<ListRuntimesResponse> {
    return this.request<ListRuntimesResponse>("GET", "/v2alpha/{parent}/runtimes", { path: { parent }, ...options });
  }

  /** GET /v2alpha/{resource}:getIamPolicy */
  getIamPolicy(resource: string, options: CallOptions = {}): Promise<Policy> {
    return this.request<Policy>("GET", "/v2alpha/{resource}:getIamPolicy", { path: { resource }, ...options });
  }

  /** POST /v2alpha/{resource}:setIamPolicy */
  setIamPolicy(resource: string, options: CallOptions = {}): Promise<Policy> {
    return this.request<Policy>("POST", "/v2alpha/{resource}:setIamPolicy", { path: { resource }, ...options });
  }

  /** POST /v2alpha/{resource}:testIamPermissions */
  testIamPermissions(resource: string, options: CallOptions = {}): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>("POST", "/v2alpha/{resource}:testIamPermissions", {
      path: { resource },
      ...options,
    });
  }
}

/** Convenience factory mirroring the constructor. */
export function createClient(options: CloudFunctionsClientOptions = {}): CloudFunctionsClient {
  return new CloudFunctionsClient(options);
}
