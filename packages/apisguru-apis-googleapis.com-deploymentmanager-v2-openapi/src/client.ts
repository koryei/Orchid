/**
 * Zero-dependency TypeScript SDK for the Google Cloud Deployment Manager V2 API
 * (`apisguru-apis-googleapis.com-deploymentmanager-v2-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const GLOBAL = "/deploymentmanager/v2/projects/{project}/global";
const DEPLOYMENTS = `${GLOBAL}/deployments`;
const DEPLOYMENT = `${DEPLOYMENTS}/{deployment}`;
const DEPLOYMENT_IAM = `${DEPLOYMENTS}/{resource}`;
const OPERATIONS = `${GLOBAL}/operations`;
const OPERATION = `${OPERATIONS}/{operation}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: DEPLOYMENTS, operationId: "deploymentmanager.deployments.list" },
  { method: "POST", path: DEPLOYMENTS, operationId: "deploymentmanager.deployments.insert" },
  { method: "DELETE", path: DEPLOYMENT, operationId: "deploymentmanager.deployments.delete" },
  { method: "GET", path: DEPLOYMENT, operationId: "deploymentmanager.deployments.get" },
  { method: "PATCH", path: DEPLOYMENT, operationId: "deploymentmanager.deployments.patch" },
  { method: "PUT", path: DEPLOYMENT, operationId: "deploymentmanager.deployments.update" },
  { method: "POST", path: `${DEPLOYMENT}/cancelPreview`, operationId: "deploymentmanager.deployments.cancelPreview" },
  { method: "POST", path: `${DEPLOYMENT}/stop`, operationId: "deploymentmanager.deployments.stop" },
  { method: "GET", path: `${DEPLOYMENT}/manifests`, operationId: "deploymentmanager.manifests.list" },
  { method: "GET", path: `${DEPLOYMENT}/manifests/{manifest}`, operationId: "deploymentmanager.manifests.get" },
  { method: "GET", path: `${DEPLOYMENT}/resources`, operationId: "deploymentmanager.resources.list" },
  { method: "GET", path: `${DEPLOYMENT}/resources/{resource}`, operationId: "deploymentmanager.resources.get" },
  { method: "GET", path: `${DEPLOYMENT_IAM}/getIamPolicy`, operationId: "deploymentmanager.deployments.getIamPolicy" },
  { method: "POST", path: `${DEPLOYMENT_IAM}/setIamPolicy`, operationId: "deploymentmanager.deployments.setIamPolicy" },
  {
    method: "POST",
    path: `${DEPLOYMENT_IAM}/testIamPermissions`,
    operationId: "deploymentmanager.deployments.testIamPermissions",
  },
  { method: "GET", path: OPERATIONS, operationId: "deploymentmanager.operations.list" },
  { method: "GET", path: OPERATION, operationId: "deploymentmanager.operations.get" },
  { method: "GET", path: `${GLOBAL}/types`, operationId: "deploymentmanager.types.list" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A loosely typed JSON document returned by the API. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Label entry attached to a deployment. */
export interface DeploymentLabelEntry {
  readonly key?: string;
  readonly value?: string;
}

/** A file referenced by a deployment configuration. */
export interface ConfigFile {
  readonly content?: string;
}

/** A file imported by a deployment configuration. */
export interface ImportFile {
  readonly name?: string;
  readonly content?: string;
}

/** Target configuration of a deployment. */
export interface TargetConfiguration {
  readonly config?: ConfigFile;
  readonly imports?: readonly ImportFile[];
}

/** Update applied to an existing deployment. */
export interface DeploymentUpdate {
  readonly description?: string;
  readonly labels?: readonly DeploymentLabelEntry[];
  readonly manifest?: string;
}

/** A Deployment Manager deployment. */
export interface Deployment {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly fingerprint?: string;
  readonly insertTime?: string;
  readonly updateTime?: string;
  readonly manifest?: string;
  readonly labels?: readonly DeploymentLabelEntry[];
  readonly operation?: Operation;
  readonly target?: TargetConfiguration;
  readonly update?: DeploymentUpdate;
  readonly selfLink?: string;
}

/** A long-running operation returned by mutating calls. */
export interface Operation {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly operationType?: string;
  readonly status?: "PENDING" | "RUNNING" | "DONE";
  readonly statusMessage?: string;
  readonly progress?: number;
  readonly insertTime?: string;
  readonly startTime?: string;
  readonly endTime?: string;
  readonly targetLink?: string;
  readonly selfLink?: string;
}

/** A manifest of a deployment. */
export interface Manifest {
  readonly id?: string;
  readonly name?: string;
  readonly insertTime?: string;
  readonly layout?: string;
  readonly expandedConfig?: string;
  readonly manifestSizeBytes?: string;
  readonly manifestSizeLimitBytes?: string;
  readonly config?: ConfigFile;
  readonly imports?: readonly ImportFile[];
  readonly selfLink?: string;
}

/** Access control of a resource. */
export interface ResourceAccessControl {
  readonly gcpIamPolicy?: string;
}

/** A single resource of a deployment. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly url?: string;
  readonly manifest?: string;
  readonly properties?: string;
  readonly finalProperties?: string;
  readonly insertTime?: string;
  readonly updateTime?: string;
  readonly accessControl?: ResourceAccessControl;
}

/** A resource type supported by Deployment Manager. */
export interface Type {
  readonly id?: string;
  readonly name?: string;
  readonly insertTime?: string;
  readonly operation?: Operation;
  readonly selfLink?: string;
}

/** An IAM policy document. */
export interface Policy {
  readonly version?: number;
  readonly etag?: string;
  readonly bindings?: readonly JsonObject[];
  readonly auditConfigs?: readonly JsonObject[];
}

/** Paginated deployment list. */
export interface DeploymentsListResponse {
  readonly deployments?: readonly Deployment[];
  readonly nextPageToken?: string;
}

/** Paginated manifest list. */
export interface ManifestsListResponse {
  readonly manifests?: readonly Manifest[];
  readonly nextPageToken?: string;
}

/** Paginated resource list. */
export interface ResourcesListResponse {
  readonly resources?: readonly Resource[];
  readonly nextPageToken?: string;
}

/** Paginated operation list. */
export interface OperationsListResponse {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** Paginated type list. */
export interface TypesListResponse {
  readonly types?: readonly Type[];
  readonly nextPageToken?: string;
}

/** Response of `deployments.testIamPermissions`. */
export interface TestPermissionsResponse {
  readonly permissions?: readonly string[];
}

/** Body of `deployments.setIamPolicy`. */
export interface GlobalSetPolicyRequest {
  readonly policy?: Policy;
  readonly bindings?: readonly JsonObject[];
  readonly etag?: string;
}

/** Body of `deployments.testIamPermissions`. */
export interface TestPermissionsRequest {
  readonly permissions?: readonly string[];
}

/** Body of `deployments.cancelPreview`. */
export interface DeploymentsCancelPreviewRequest {
  readonly fingerprint?: string;
}

/** Body of `deployments.stop`. */
export interface DeploymentsStopRequest {
  readonly fingerprint?: string;
}

/** Standard list query parameters shared by every collection endpoint. */
export interface ListParams {
  filter?: string;
  maxResults?: number;
  orderBy?: string;
  pageToken?: string;
}

/** Mutation modifiers accepted by insert/patch/update. */
export interface MutationParams {
  createPolicy?: "CREATE_OR_ACQUIRE" | "ACQUIRE";
  deletePolicy?: "DELETE" | "ABANDON";
  preview?: boolean;
}

/** Constructor options for {@link DeploymentManagerClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Sent as the `key` query parameter on every request. */
  apiKey?: string;
  /** Sent as `Authorization: Bearer <token>` on every request. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Extra query parameters merged into every request (e.g. `quotaUser`). */
  query?: Record<string, QueryValue>;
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

const DEFAULT_BASE_URL = "https://deploymentmanager.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function decodeBody(text: string, ok: boolean): unknown {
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

function compactQuery(query: Record<string, QueryValue>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = String(value);
    }
  }
  return out;
}

/**
 * Typed client for the Cloud Deployment Manager V2 API.
 *
 * @example
 * const client = new DeploymentManagerClient({ accessToken: token });
 * const deployments = await client.deploymentsList("my-project");
 */
export class DeploymentManagerClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly globalQuery: Readonly<Record<string, QueryValue>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.globalQuery = options.query ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand an OpenAPI path template and attach query parameters. */
  buildUrl(
    path: string,
    vars: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const filled = path.replace(/\{(\w+)\}/g, (_match: string, name: string) => {
      const value = vars[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${filled}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const merged = compactQuery({ ...this.globalQuery, ...(this.apiKey ? { key: this.apiKey } : {}), ...query });
    for (const [key, value] of Object.entries(merged)) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /** `GET /projects/{project}/global/deployments` — list deployments. */
  deploymentsList(
    project: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<DeploymentsListResponse> {
    return this.send("GET", DEPLOYMENTS, { project }, { ...params }, undefined, options);
  }

  /** `POST /projects/{project}/global/deployments` — create a deployment. */
  deploymentsInsert(
    project: string,
    body: Deployment,
    params: MutationParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send("POST", DEPLOYMENTS, { project }, { ...params }, body, options);
  }

  /** `DELETE /projects/{project}/global/deployments/{deployment}`. */
  deploymentsDelete(
    project: string,
    deployment: string,
    params: MutationParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send("DELETE", DEPLOYMENT, { project, deployment }, { deletePolicy: params.deletePolicy }, undefined, options);
  }

  /** `GET /projects/{project}/global/deployments/{deployment}`. */
  deploymentsGet(project: string, deployment: string, options: RequestOptions = {}): Promise<Deployment> {
    return this.send("GET", DEPLOYMENT, { project, deployment }, {}, undefined, options);
  }

  /** `PATCH /projects/{project}/global/deployments/{deployment}`. */
  deploymentsPatch(
    project: string,
    deployment: string,
    body: Deployment,
    params: MutationParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send("PATCH", DEPLOYMENT, { project, deployment }, { ...params }, body, options);
  }

  /** `PUT /projects/{project}/global/deployments/{deployment}`. */
  deploymentsUpdate(
    project: string,
    deployment: string,
    body: Deployment,
    params: MutationParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send("PUT", DEPLOYMENT, { project, deployment }, { ...params }, body, options);
  }

  /** `POST /projects/{project}/global/deployments/{deployment}/cancelPreview`. */
  deploymentsCancelPreview(
    project: string,
    deployment: string,
    body: DeploymentsCancelPreviewRequest = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send("POST", `${DEPLOYMENT}/cancelPreview`, { project, deployment }, {}, body, options);
  }

  /** `POST /projects/{project}/global/deployments/{deployment}/stop`. */
  deploymentsStop(
    project: string,
    deployment: string,
    body: DeploymentsStopRequest = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send("POST", `${DEPLOYMENT}/stop`, { project, deployment }, {}, body, options);
  }

  /** `GET /projects/{project}/global/deployments/{deployment}/manifests`. */
  manifestsList(
    project: string,
    deployment: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ManifestsListResponse> {
    return this.send("GET", `${DEPLOYMENT}/manifests`, { project, deployment }, { ...params }, undefined, options);
  }

  /** `GET /projects/{project}/global/deployments/{deployment}/manifests/{manifest}`. */
  manifestsGet(
    project: string,
    deployment: string,
    manifest: string,
    options: RequestOptions = {}
  ): Promise<Manifest> {
    return this.send(
      "GET",
      `${DEPLOYMENT}/manifests/{manifest}`,
      { project, deployment, manifest },
      {},
      undefined,
      options
    );
  }

  /** `GET /projects/{project}/global/deployments/{deployment}/resources`. */
  resourcesList(
    project: string,
    deployment: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ResourcesListResponse> {
    return this.send("GET", `${DEPLOYMENT}/resources`, { project, deployment }, { ...params }, undefined, options);
  }

  /** `GET /projects/{project}/global/deployments/{deployment}/resources/{resource}`. */
  resourcesGet(
    project: string,
    deployment: string,
    resource: string,
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.send(
      "GET",
      `${DEPLOYMENT}/resources/{resource}`,
      { project, deployment, resource },
      {},
      undefined,
      options
    );
  }

  /** `GET /projects/{project}/global/deployments/{resource}/getIamPolicy`. */
  deploymentsGetIamPolicy(
    project: string,
    resource: string,
    params: { optionsRequestedPolicyVersion?: number } = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.send("GET", `${DEPLOYMENT_IAM}/getIamPolicy`, { project, resource }, { ...params }, undefined, options);
  }

  /** `POST /projects/{project}/global/deployments/{resource}/setIamPolicy`. */
  deploymentsSetIamPolicy(
    project: string,
    resource: string,
    body: GlobalSetPolicyRequest,
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.send("POST", `${DEPLOYMENT_IAM}/setIamPolicy`, { project, resource }, {}, body, options);
  }

  /** `POST /projects/{project}/global/deployments/{resource}/testIamPermissions`. */
  deploymentsTestIamPermissions(
    project: string,
    resource: string,
    body: TestPermissionsRequest,
    options: RequestOptions = {}
  ): Promise<TestPermissionsResponse> {
    return this.send("POST", `${DEPLOYMENT_IAM}/testIamPermissions`, { project, resource }, {}, body, options);
  }

  /** `GET /projects/{project}/global/operations` — list operations. */
  operationsList(
    project: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationsListResponse> {
    return this.send("GET", OPERATIONS, { project }, { ...params }, undefined, options);
  }

  /** `GET /projects/{project}/global/operations/{operation}`. */
  operationsGet(project: string, operation: string, options: RequestOptions = {}): Promise<Operation> {
    return this.send("GET", OPERATION, { project, operation }, {}, undefined, options);
  }

  /** `GET /projects/{project}/global/types` — list resource types. */
  typesList(project: string, params: ListParams = {}, options: RequestOptions = {}): Promise<TypesListResponse> {
    return this.send("GET", `${GLOBAL}/types`, { project }, { ...params }, undefined, options);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async send<T>(
    method: string,
    path: string,
    vars: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, vars, query);
    let lastError: unknown = null;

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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = decodeBody(await response.text(), response.ok);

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
}

/** Convenience factory mirroring `new DeploymentManagerClient(options)`. */
export function createClient(options: ClientOptions = {}): DeploymentManagerClient {
  return new DeploymentManagerClient(options);
}
