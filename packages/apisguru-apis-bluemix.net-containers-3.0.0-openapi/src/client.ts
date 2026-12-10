/**
 * Zero-dependency TypeScript SDK for the IBM Containers API
 * (`apisguru-apis-bluemix.net-containers-3.0.0-openapi`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/build", operationId: "buildImage" },
  { method: "POST", path: "/containers/create", operationId: "createContainer" },
  { method: "GET", path: "/containers/floating-ips", operationId: "listFloatingIps" },
  { method: "POST", path: "/containers/floating-ips/request", operationId: "requestFloatingIp" },
  { method: "POST", path: "/containers/floating-ips/{ip}/release", operationId: "releaseFloatingIp" },
  { method: "GET", path: "/containers/groups", operationId: "listContainerGroups" },
  { method: "POST", path: "/containers/groups", operationId: "createContainerGroup" },
  { method: "DELETE", path: "/containers/groups/{name_or_id}", operationId: "deleteContainerGroup" },
  { method: "GET", path: "/containers/groups/{name_or_id}", operationId: "getContainerGroup" },
  { method: "PATCH", path: "/containers/groups/{name_or_id}", operationId: "updateContainerGroup" },
  { method: "POST", path: "/containers/groups/{name_or_id}/maproute", operationId: "mapContainerGroupRoute" },
  { method: "POST", path: "/containers/groups/{name_or_id}/unmaproute", operationId: "unmapContainerGroupRoute" },
  { method: "GET", path: "/containers/json", operationId: "listContainers" },
  { method: "GET", path: "/containers/messages", operationId: "listMessages" },
  { method: "GET", path: "/containers/quota", operationId: "getQuota" },
  { method: "PUT", path: "/containers/quota", operationId: "updateQuota" },
  { method: "GET", path: "/containers/usage", operationId: "getUsage" },
  { method: "GET", path: "/containers/version", operationId: "getVersion" },
  { method: "GET", path: "/containers/{id}/status", operationId: "getContainerStatus" },
  { method: "DELETE", path: "/containers/{name_or_id}", operationId: "deleteContainer" },
  { method: "POST", path: "/containers/{name_or_id}/floating-ips/{ip}/bind", operationId: "bindFloatingIp" },
  { method: "POST", path: "/containers/{name_or_id}/floating-ips/{ip}/unbind", operationId: "unbindFloatingIp" },
  { method: "GET", path: "/containers/{name_or_id}/json", operationId: "inspectContainer" },
  { method: "POST", path: "/containers/{name_or_id}/pause", operationId: "pauseContainer" },
  { method: "POST", path: "/containers/{name_or_id}/rename", operationId: "renameContainer" },
  { method: "POST", path: "/containers/{name_or_id}/restart", operationId: "restartContainer" },
  { method: "POST", path: "/containers/{name_or_id}/start", operationId: "startContainer" },
  { method: "POST", path: "/containers/{name_or_id}/stop", operationId: "stopContainer" },
  { method: "POST", path: "/containers/{name_or_id}/unpause", operationId: "unpauseContainer" },
  { method: "GET", path: "/images/json", operationId: "listImages" },
  { method: "DELETE", path: "/images/{id}", operationId: "deleteImage" },
  { method: "GET", path: "/images/{name_or_id}/json", operationId: "inspectImage" },
  { method: "GET", path: "/registry/namespaces", operationId: "getNamespace" },
  { method: "GET", path: "/registry/namespaces/{namespace}", operationId: "checkNamespace" },
  { method: "PUT", path: "/registry/namespaces/{namespace}", operationId: "setNamespace" },
  { method: "GET", path: "/tlskey", operationId: "getTlsKey" },
  { method: "PUT", path: "/tlskey/refresh", operationId: "refreshTlsKey" },
  { method: "POST", path: "/volumes/create", operationId: "createVolume" },
  { method: "POST", path: "/volumes/fs/create", operationId: "createFileShare" },
  { method: "GET", path: "/volumes/fs/flavors/json", operationId: "listFileShareFlavors" },
  { method: "GET", path: "/volumes/fs/json", operationId: "listFileShares" },
  { method: "DELETE", path: "/volumes/fs/{name}", operationId: "deleteFileShare" },
  { method: "GET", path: "/volumes/fs/{name}/json", operationId: "inspectFileShare" },
  { method: "GET", path: "/volumes/json", operationId: "listVolumes" },
  { method: "DELETE", path: "/volumes/{name}", operationId: "deleteVolume" },
  { method: "POST", path: "/volumes/{name}", operationId: "shareVolume" },
  { method: "GET", path: "/volumes/{name}/json", operationId: "inspectVolume" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object returned by the API. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Anything the API can return in a JSON payload. */
export type JsonResult = JsonObject | readonly unknown[] | string | number | boolean | null;

/** Request payload accepted by mutating operations. */
export type RequestBody = string | Blob | JsonObject | readonly unknown[] | number | boolean;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bluemix JSON web token sent as `X-Auth-Token`. */
  authToken?: string;
  /** Organization space id sent as `X-Auth-Project-Id`. */
  projectId?: string;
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

/** TLS certificate bundle returned by `GET /tlskey`. */
export interface Certificate {
  ca_cert?: string;
  server_cert?: string;
  user_cert?: string;
  user_key?: string;
}

/** Namespace of the private Bluemix registry. */
export interface Namespace {
  namespace?: string;
}

/** Container volume descriptor. */
export interface Volume {
  volName?: string;
  fsID?: string;
  hostPath?: string;
  spaceGuid?: string;
  otherSpaceVisibility?: readonly string[];
}

/** Current state of a single container. */
export interface ContainerStatus {
  NameOrId: string;
  Status?: string;
  Transient?: boolean;
}

/** API and microservice version information. */
export interface ContainersVersion {
  Version?: string;
  ApiVersion?: string;
  Os?: string;
  Arch?: string;
  BuildTime?: string;
  GoVersion?: string;
  KernelVersion?: string;
}

/** Organization and space quota information. */
export interface ContainersQuota {
  account_type?: string;
  country_code?: string;
  org_quota?: JsonObject;
  space_quota?: JsonObject;
}

/** Container sizes plus quota limit and usage. */
export interface ContainersUsage {
  Environment?: string;
  AvailableSizes?: readonly JsonObject[];
  Limits?: JsonObject;
  Usage?: JsonObject;
}

const DEFAULT_BASE_URL = "https://containers-api.ng.bluemix.net/v3";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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

function parseBody(text: string, ok: boolean): JsonResult {
  if (text.length === 0) {
    return null;
  }
  try {
    return JSON.parse(text) as JsonResult;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function serializeBody(body: RequestBody, contentType: string | undefined): { value: BodyInit; type: string } {
  if (typeof body === "string" || body instanceof Blob) {
    return { value: body, type: contentType ?? "application/json" };
  }
  return { value: JSON.stringify(body), type: contentType ?? "application/json" };
}

interface RequestConfig {
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: RequestBody;
  contentType?: string;
  options?: RequestOptions;
}

/**
 * Typed client for the IBM Containers API.
 *
 * @example
 * const client = new OrchidClient({ authToken, projectId });
 * const version = await client.getVersion();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly authToken: string | undefined;
  private readonly projectId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.authToken = options.authToken;
    this.projectId = options.projectId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    template: string,
    pathParams?: Record<string, string>,
    query?: Record<string, QueryValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
      const value = pathParams?.[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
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

  // --- Images ---------------------------------------------------------------

  /** `POST /build` — build a Docker image from a gzipped tar Dockerfile context. */
  async buildImage(params: {
    t: string;
    q?: boolean;
    nocache?: boolean;
    pull?: boolean;
    body: string | Blob;
  }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("POST", "/build", {
      query: { t: params.t, q: params.q, nocache: params.nocache, pull: params.pull },
      body: params.body,
      contentType: "application/tar",
      options,
    });
  }

  /** `GET /images/json` — list Docker images in the private registry. */
  async listImages(options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("GET", "/images/json", { options });
  }

  /** `DELETE /images/{id}` — remove a Docker image. */
  async deleteImage(params: { id: string }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("DELETE", "/images/{id}", { pathParams: { id: params.id }, options });
  }

  /** `GET /images/{name_or_id}/json` — inspect a Docker image. */
  async inspectImage(params: { name_or_id: string }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("GET", "/images/{name_or_id}/json", {
      pathParams: { name_or_id: params.name_or_id },
      options,
    });
  }

  // --- Single containers ----------------------------------------------------

  /** `POST /containers/create` — create and start a single container. */
  async createContainer(params: { body: JsonObject; name?: string }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("POST", "/containers/create", {
      query: { name: params.name },
      body: params.body,
      options,
    });
  }

  /** `GET /containers/json` — list single containers in a space. */
  async listContainers(params: { all?: string; filters?: string } = {}, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("GET", "/containers/json", {
      query: { all: params.all, filters: params.filters },
      options,
    });
  }

  /** `GET /containers/{id}/status` — current state of a container. */
  async getContainerStatus(params: { id: string }, options: RequestOptions = {}): Promise<ContainerStatus> {
    return this.request<ContainerStatus>("GET", "/containers/{id}/status", {
      pathParams: { id: params.id },
      options,
    });
  }

  /** `DELETE /containers/{name_or_id}` — remove a single container. */
  async deleteContainer(params: { name_or_id: string; force?: boolean }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("DELETE", "/containers/{name_or_id}", {
      pathParams: { name_or_id: params.name_or_id },
      query: { force: params.force },
      options,
    });
  }

  /** `GET /containers/{name_or_id}/json` — inspect a single container. */
  async inspectContainer(params: { name_or_id: string }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("GET", "/containers/{name_or_id}/json", {
      pathParams: { name_or_id: params.name_or_id },
      options,
    });
  }

  /** `POST /containers/{name_or_id}/pause` — pause all container processes. */
  async pauseContainer(params: { name_or_id: string }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("POST", "/containers/{name_or_id}/pause", {
      pathParams: { name_or_id: params.name_or_id },
      options,
    });
  }

  /** `POST /containers/{name_or_id}/unpause` — unpause all container processes. */
  async unpauseContainer(params: { name_or_id: string }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("POST", "/containers/{name_or_id}/unpause", {
      pathParams: { name_or_id: params.name_or_id },
      options,
    });
  }

  /** `POST /containers/{name_or_id}/rename` — rename a container. */
  async renameContainer(params: { name_or_id: string; name: string }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("POST", "/containers/{name_or_id}/rename", {
      pathParams: { name_or_id: params.name_or_id },
      query: { name: params.name },
      options,
    });
  }

  /** `POST /containers/{name_or_id}/restart` — restart a container. */
  async restartContainer(params: { name_or_id: string; t?: number }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("POST", "/containers/{name_or_id}/restart", {
      pathParams: { name_or_id: params.name_or_id },
      query: { t: params.t },
      options,
    });
  }

  /** `POST /containers/{name_or_id}/start` — start a container. */
  async startContainer(params: { name_or_id: string }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("POST", "/containers/{name_or_id}/start", {
      pathParams: { name_or_id: params.name_or_id },
      options,
    });
  }

  /** `POST /containers/{name_or_id}/stop` — stop a container. */
  async stopContainer(params: { name_or_id: string; t?: number }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("POST", "/containers/{name_or_id}/stop", {
      pathParams: { name_or_id: params.name_or_id },
      query: { t: params.t },
      options,
    });
  }

  // --- Public IP addresses --------------------------------------------------

  /** `GET /containers/floating-ips` — list public IP addresses in a space. */
  async listFloatingIps(params: { all?: boolean } = {}, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("GET", "/containers/floating-ips", { query: { all: params.all }, options });
  }

  /** `POST /containers/floating-ips/request` — request a public IP address. */
  async requestFloatingIp(options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("POST", "/containers/floating-ips/request", { options });
  }

  /** `POST /containers/floating-ips/{ip}/release` — release a public IP address. */
  async releaseFloatingIp(params: { ip: string }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("POST", "/containers/floating-ips/{ip}/release", {
      pathParams: { ip: params.ip },
      options,
    });
  }

  /** `POST /containers/{name_or_id}/floating-ips/{ip}/bind` — bind an IP to a container. */
  async bindFloatingIp(params: { name_or_id: string; ip: string }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("POST", "/containers/{name_or_id}/floating-ips/{ip}/bind", {
      pathParams: { name_or_id: params.name_or_id, ip: params.ip },
      options,
    });
  }

  /** `POST /containers/{name_or_id}/floating-ips/{ip}/unbind` — unbind an IP from a container. */
  async unbindFloatingIp(params: { name_or_id: string; ip: string }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("POST", "/containers/{name_or_id}/floating-ips/{ip}/unbind", {
      pathParams: { name_or_id: params.name_or_id, ip: params.ip },
      options,
    });
  }

  // --- Container groups -----------------------------------------------------

  /** `GET /containers/groups` — list all container groups in a space. */
  async listContainerGroups(options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("GET", "/containers/groups", { options });
  }

  /** `POST /containers/groups` — create and start a container group. */
  async createContainerGroup(params: { body: JsonObject }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("POST", "/containers/groups", { body: params.body, options });
  }

  /** `GET /containers/groups/{name_or_id}` — inspect a container group. */
  async getContainerGroup(params: { name_or_id: string }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("GET", "/containers/groups/{name_or_id}", {
      pathParams: { name_or_id: params.name_or_id },
      options,
    });
  }

  /** `PATCH /containers/groups/{name_or_id}` — update a container group. */
  async updateContainerGroup(params: { name_or_id: string; body: JsonObject }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("PATCH", "/containers/groups/{name_or_id}", {
      pathParams: { name_or_id: params.name_or_id },
      body: params.body,
      options,
    });
  }

  /** `DELETE /containers/groups/{name_or_id}` — delete a container group. */
  async deleteContainerGroup(params: { name_or_id: string; force?: string }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("DELETE", "/containers/groups/{name_or_id}", {
      pathParams: { name_or_id: params.name_or_id },
      query: { force: params.force },
      options,
    });
  }

  /** `POST /containers/groups/{name_or_id}/maproute` — map a public route. */
  async mapContainerGroupRoute(params: { name_or_id: string; body: JsonObject }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("POST", "/containers/groups/{name_or_id}/maproute", {
      pathParams: { name_or_id: params.name_or_id },
      body: params.body,
      options,
    });
  }

  /** `POST /containers/groups/{name_or_id}/unmaproute` — unmap a public route. */
  async unmapContainerGroupRoute(params: { name_or_id: string; body: JsonObject }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("POST", "/containers/groups/{name_or_id}/unmaproute", {
      pathParams: { name_or_id: params.name_or_id },
      body: params.body,
      options,
    });
  }

  // --- API info, quota and authentication -----------------------------------

  /** `GET /containers/messages` — system messages for the user. */
  async listMessages(options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("GET", "/containers/messages", { options });
  }

  /** `GET /containers/quota` — organization and space quota. */
  async getQuota(options: RequestOptions = {}): Promise<ContainersQuota> {
    return this.request<ContainersQuota>("GET", "/containers/quota", { options });
  }

  /** `PUT /containers/quota` — update the space quota. */
  async updateQuota(params: { body: JsonObject }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("PUT", "/containers/quota", { body: params.body, options });
  }

  /** `GET /containers/usage` — container sizes, quota limit and usage. */
  async getUsage(options: RequestOptions = {}): Promise<ContainersUsage> {
    return this.request<ContainersUsage>("GET", "/containers/usage", { options });
  }

  /** `GET /containers/version` — latest API and microservice versions. */
  async getVersion(options: RequestOptions = {}): Promise<ContainersVersion> {
    return this.request<ContainersVersion>("GET", "/containers/version", { options });
  }

  /** `GET /tlskey` — retrieve the TLS certificate. */
  async getTlsKey(options: RequestOptions = {}): Promise<Certificate> {
    return this.request<Certificate>("GET", "/tlskey", { options });
  }

  /** `PUT /tlskey/refresh` — refresh the TLS certificate. */
  async refreshTlsKey(options: RequestOptions = {}): Promise<Certificate> {
    return this.request<Certificate>("PUT", "/tlskey/refresh", { options });
  }

  // --- Private registry namespaces ------------------------------------------

  /** `GET /registry/namespaces` — namespace of the organization. */
  async getNamespace(options: RequestOptions = {}): Promise<Namespace> {
    return this.request<Namespace>("GET", "/registry/namespaces", { options });
  }

  /** `GET /registry/namespaces/{namespace}` — check namespace availability. */
  async checkNamespace(params: { namespace: string }, options: RequestOptions = {}): Promise<Namespace> {
    return this.request<Namespace>("GET", "/registry/namespaces/{namespace}", {
      pathParams: { namespace: params.namespace },
      options,
    });
  }

  /** `PUT /registry/namespaces/{namespace}` — set the namespace. */
  async setNamespace(params: { namespace: string }, options: RequestOptions = {}): Promise<Namespace> {
    return this.request<Namespace>("PUT", "/registry/namespaces/{namespace}", {
      pathParams: { namespace: params.namespace },
      options,
    });
  }

  // --- Volumes and file shares ----------------------------------------------

  /** `POST /volumes/create` — create a volume in a space. */
  async createVolume(params: { name: string; fsName?: string }, options: RequestOptions = {}): Promise<Volume> {
    return this.request<Volume>("POST", "/volumes/create", {
      query: { name: params.name, fsName: params.fsName },
      options,
    });
  }

  /** `GET /volumes/json` — list all volumes of a space. */
  async listVolumes(options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("GET", "/volumes/json", { options });
  }

  /** `GET /volumes/{name}/json` — inspect a volume. */
  async inspectVolume(params: { name: string }, options: RequestOptions = {}): Promise<Volume> {
    return this.request<Volume>("GET", "/volumes/{name}/json", {
      pathParams: { name: params.name },
      options,
    });
  }

  /** `DELETE /volumes/{name}` — delete a volume. */
  async deleteVolume(params: { name: string }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("DELETE", "/volumes/{name}", { pathParams: { name: params.name }, options });
  }

  /** `POST /volumes/{name}` — share a volume with another space. */
  async shareVolume(params: { name: string; body: JsonObject }, options: RequestOptions = {}): Promise<Volume> {
    return this.request<Volume>("POST", "/volumes/{name}", {
      pathParams: { name: params.name },
      body: params.body,
      options,
    });
  }

  /** `POST /volumes/fs/create` — create a file share in a space. */
  async createFileShare(params: { body: JsonObject }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("POST", "/volumes/fs/create", { body: params.body, options });
  }

  /** `GET /volumes/fs/json` — list file shares in a space. */
  async listFileShares(options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("GET", "/volumes/fs/json", { options });
  }

  /** `GET /volumes/fs/flavors/json` — list available file share sizes. */
  async listFileShareFlavors(options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("GET", "/volumes/fs/flavors/json", { options });
  }

  /** `GET /volumes/fs/{name}/json` — inspect a file share. */
  async inspectFileShare(params: { name: string }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("GET", "/volumes/fs/{name}/json", {
      pathParams: { name: params.name },
      options,
    });
  }

  /** `DELETE /volumes/fs/{name}` — delete a file share. */
  async deleteFileShare(params: { name: string }, options: RequestOptions = {}): Promise<JsonResult> {
    return this.request("DELETE", "/volumes/fs/{name}", { pathParams: { name: params.name }, options });
  }

  private buildHeaders(config: RequestConfig): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.authToken !== undefined) {
      headers.set("X-Auth-Token", sanitizeHeaderValue(this.authToken));
    }
    if (this.projectId !== undefined) {
      headers.set("X-Auth-Project-Id", sanitizeHeaderValue(this.projectId));
    }
    headers.set("Accept", "application/json");
    if (config.body !== undefined) {
      headers.set("Content-Type", serializeBody(config.body, config.contentType).type);
    }
    return headers;
  }

  private async request<T = JsonResult>(
    method: string,
    template: string,
    config: RequestConfig = {}
  ): Promise<T> {
    const url = this.buildUrl(template, config.pathParams, config.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      config.options?.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const init: RequestInit = {
          method,
          headers: this.buildHeaders(config),
          signal: controller.signal,
        };
        if (config.body !== undefined) {
          init.body = serializeBody(config.body, config.contentType).value;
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || config.options?.signal?.aborted) {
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
        config.options?.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method} ${template}`);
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
