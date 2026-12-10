/**
 * Zero-dependency TypeScript SDK for the Azure Machine Learning Services
 * Artifact data-plane API (`2019-09-30`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** The artifact route prefix shared by every operation. */
const BASE = "/artifact/v2.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/artifacts";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: `${BASE}/batch/metadata`, operationId: "Artifacts_BatchGetById" },
  { method: "POST", path: `${BASE}/metadata`, operationId: "Artifacts_Create" },
  { method: "POST", path: `${BASE}/register`, operationId: "Artifacts_Register" },
  { method: "POST", path: `${BASE}/storageuri/batch/metadata`, operationId: "Artifacts_BatchGetStorageById" },
  { method: "GET", path: `${BASE}/{origin}/{container}`, operationId: "Artifacts_ListInContainer" },
  { method: "DELETE", path: `${BASE}/{origin}/{container}/batch`, operationId: "Artifacts_DeleteMetaDataInContainer" },
  { method: "POST", path: `${BASE}/{origin}/{container}/batch/ingest/containersas`, operationId: "Artifacts_BatchIngestFromSas" },
  { method: "POST", path: `${BASE}/{origin}/{container}/batch/metadata`, operationId: "Artifacts_BatchCreateEmptyArtifacts" },
  { method: "POST", path: `${BASE}/{origin}/{container}/batch/metadata:delete`, operationId: "Artifacts_DeleteBatchMetaData" },
  { method: "GET", path: `${BASE}/{origin}/{container}/content`, operationId: "Artifacts_Download" },
  { method: "POST", path: `${BASE}/{origin}/{container}/content`, operationId: "Artifacts_Upload" },
  { method: "GET", path: `${BASE}/{origin}/{container}/contentinfo`, operationId: "Artifacts_GetContentInformation" },
  { method: "GET", path: `${BASE}/{origin}/{container}/contentinfo/storageuri`, operationId: "Artifacts_GetStorageContentInformation" },
  { method: "DELETE", path: `${BASE}/{origin}/{container}/metadata`, operationId: "Artifacts_DeleteMetaData" },
  { method: "GET", path: `${BASE}/{origin}/{container}/metadata`, operationId: "Artifacts_Get" },
  { method: "GET", path: `${BASE}/{origin}/{container}/prefix/contentinfo`, operationId: "Artifacts_ListSasByPrefix" },
  { method: "GET", path: `${BASE}/{origin}/{container}/prefix/contentinfo/storageuri`, operationId: "Artifacts_ListStorageUriByPrefix" },
  { method: "GET", path: `${BASE}/{origin}/{container}/write`, operationId: "Artifacts_GetSas" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Details of a stored procedure argument. */
export interface StoredProcedureParameter {
  name?: string;
  type?: "String" | "Int" | "Decimal" | "Guid" | "Boolean" | "Date";
  value?: string;
}

/** SQL backed data path description. */
export interface SqlDataPath {
  sqlQuery?: string;
  sqlStoredProcedureName?: string;
  sqlStoredProcedureParams?: StoredProcedureParameter[];
  sqlTableName?: string;
}

/** Location of the bytes behind an artifact. */
export interface DataPath {
  dataStoreName?: string;
  relativePath?: string;
  sqlDataPath?: SqlDataPath;
}

/** Details of an Artifact. */
export interface Artifact {
  artifactId?: string;
  container: string;
  createdTime?: string;
  dataPath?: DataPath;
  etag?: string;
  origin: string;
  path: string;
}

/** Details of the Artifact Container's shared access signature. */
export interface ArtifactContainerSas {
  artifactPrefix?: string;
  containerSas: string;
  containerUri: string;
  prefix?: string;
}

/** Details of an Artifact Content Information. */
export interface ArtifactContentInformation {
  container?: string;
  contentUri?: string;
  origin?: string;
  path?: string;
}

/** Contains list of Artifact Ids. */
export interface ArtifactIdList {
  artifactIds: string[];
}

/** Details of an Artifact Path. */
export interface ArtifactPath {
  path: string;
}

/** Contains list of Artifact Paths. */
export interface ArtifactPathList {
  paths: ArtifactPath[];
}

/** The error details. */
export interface ErrorDetails {
  code?: string;
  message?: string;
  target?: string;
}

/** A nested structure of errors. */
export interface InnerErrorResponse {
  code?: string;
  innerError?: InnerErrorResponse;
}

/** The root error. */
export interface RootError {
  code?: string;
  details?: ErrorDetails[];
  innerError?: InnerErrorResponse;
  message?: string;
  target?: string;
}

/** The error response. */
export interface ErrorResponse {
  correlation?: Record<string, string>;
  environment?: string;
  error?: RootError;
  location?: string;
  time?: string;
}

/** Results of the Batch Artifact Content Information request. */
export interface BatchArtifactContentInformationResult {
  artifactContentInformation?: Record<string, ArtifactContentInformation>;
  artifacts?: Record<string, Artifact>;
  errors?: Record<string, ErrorResponse>;
}

/** A paginated list of Artifacts. */
export interface PaginatedArtifactList {
  continuationToken?: string;
  nextLink?: string;
  value?: Artifact[];
}

/** A paginated list of ArtifactContentInformations. */
export interface PaginatedArtifactContentInformationList {
  continuationToken?: string;
  nextLink?: string;
  value?: ArtifactContentInformation[];
}

/** Path parameters identifying a workspace. */
export interface WorkspaceScope {
  subscriptionId: string;
  resourceGroupName: string;
  workspaceName: string;
}

/** Path parameters identifying a container inside a workspace. */
export interface ContainerScope extends WorkspaceScope {
  origin: string;
  container: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

interface CallOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  rawBody?: BodyInit;
  contentType?: string;
  accept?: string;
  binary?: boolean;
  signal?: AbortSignal;
}

const DEFAULT_BASE_URL = "https://azure.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function workspaceParams(scope: WorkspaceScope): Record<string, string> {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    workspaceName: scope.workspaceName,
  };
}

function containerParams(scope: ContainerScope): Record<string, string> {
  return { ...workspaceParams(scope), origin: scope.origin, container: scope.container };
}

/**
 * Typed client for the Azure ML Artifact data-plane API.
 *
 * @example
 * const client = new OrchidClient();
 * const page = await client.listInContainer({
 *   subscriptionId, resourceGroupName, workspaceName, origin: "ExperimentRun", container: "model",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams?: Record<string, string | number | boolean>,
    query?: Record<string, QueryValue>
  ): URL {
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /artifacts/batch/metadata` — get batch artifacts by the specific ids. */
  batchGetById(
    params: WorkspaceScope & { artifactIds: string[] },
    options: RequestOptions = {}
  ): Promise<BatchArtifactContentInformationResult> {
    return this.call("POST", `${BASE}/batch/metadata`, {
      pathParams: workspaceParams(params),
      body: { artifactIds: params.artifactIds },
      signal: options.signal,
    });
  }

  /** `POST /artifacts/metadata` — create an artifact. */
  create(
    params: WorkspaceScope & { artifact: Artifact },
    options: RequestOptions = {}
  ): Promise<Artifact> {
    return this.call("POST", `${BASE}/metadata`, {
      pathParams: workspaceParams(params),
      body: params.artifact,
      signal: options.signal,
    });
  }

  /** `POST /artifacts/register` — create an artifact for an existing dataPath. */
  register(
    params: WorkspaceScope & { artifact: Artifact },
    options: RequestOptions = {}
  ): Promise<Artifact> {
    return this.call("POST", `${BASE}/register`, {
      pathParams: workspaceParams(params),
      body: params.artifact,
      signal: options.signal,
    });
  }

  /** `POST /artifacts/storageuri/batch/metadata` — batch storage details by ids. */
  batchGetStorageById(
    params: WorkspaceScope & { artifactIds: string[] },
    options: RequestOptions = {}
  ): Promise<BatchArtifactContentInformationResult> {
    return this.call("POST", `${BASE}/storageuri/batch/metadata`, {
      pathParams: workspaceParams(params),
      body: { artifactIds: params.artifactIds },
      signal: options.signal,
    });
  }

  /** `GET /artifacts/{origin}/{container}` — list artifact metadata in a container. */
  listInContainer(
    params: ContainerScope & { path?: string; continuationToken?: string },
    options: RequestOptions = {}
  ): Promise<PaginatedArtifactList> {
    return this.call("GET", `${BASE}/{origin}/{container}`, {
      pathParams: containerParams(params),
      query: { path: params.path, continuationToken: params.continuationToken },
      signal: options.signal,
    });
  }

  /** `DELETE /artifacts/{origin}/{container}/batch` — delete metadata in a container. */
  deleteMetaDataInContainer(
    params: ContainerScope & { hardDelete?: boolean },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("DELETE", `${BASE}/{origin}/{container}/batch`, {
      pathParams: containerParams(params),
      query: { hardDelete: params.hardDelete },
      signal: options.signal,
    });
  }

  /** `POST /artifacts/{origin}/{container}/batch/ingest/containersas` — batch ingest from SAS. */
  batchIngestFromSas(
    params: ContainerScope & { containerSas: ArtifactContainerSas },
    options: RequestOptions = {}
  ): Promise<PaginatedArtifactList> {
    return this.call("POST", `${BASE}/{origin}/{container}/batch/ingest/containersas`, {
      pathParams: containerParams(params),
      body: params.containerSas,
      signal: options.signal,
    });
  }

  /** `POST /artifacts/{origin}/{container}/batch/metadata` — create empty artifacts. */
  batchCreateEmptyArtifacts(
    params: ContainerScope & { paths: ArtifactPath[] },
    options: RequestOptions = {}
  ): Promise<BatchArtifactContentInformationResult> {
    return this.call("POST", `${BASE}/{origin}/{container}/batch/metadata`, {
      pathParams: containerParams(params),
      body: { paths: params.paths },
      signal: options.signal,
    });
  }

  /** `POST /artifacts/{origin}/{container}/batch/metadata:delete` — batch metadata delete. */
  deleteBatchMetaData(
    params: ContainerScope & { paths: ArtifactPath[]; hardDelete?: boolean },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("POST", `${BASE}/{origin}/{container}/batch/metadata:delete`, {
      pathParams: containerParams(params),
      query: { hardDelete: params.hardDelete },
      body: { paths: params.paths },
      signal: options.signal,
    });
  }

  /** `GET /artifacts/{origin}/{container}/content` — download artifact content. */
  download(
    params: ContainerScope & { path?: string },
    options: RequestOptions = {}
  ): Promise<ArrayBuffer> {
    return this.call("GET", `${BASE}/{origin}/{container}/content`, {
      pathParams: containerParams(params),
      query: { path: params.path },
      accept: "application/octet-stream",
      binary: true,
      signal: options.signal,
    });
  }

  /** `POST /artifacts/{origin}/{container}/content` — upload artifact content. */
  upload(
    params: ContainerScope & {
      content: BodyInit;
      path?: string;
      index?: number;
      append?: boolean;
      allowOverwrite?: boolean;
    },
    options: RequestOptions = {}
  ): Promise<Artifact> {
    return this.call("POST", `${BASE}/{origin}/{container}/content`, {
      pathParams: containerParams(params),
      query: {
        path: params.path,
        index: params.index,
        append: params.append,
        allowOverwrite: params.allowOverwrite,
      },
      rawBody: params.content,
      contentType: "application/octet-stream",
      signal: options.signal,
    });
  }

  /** `GET /artifacts/{origin}/{container}/contentinfo` — content information. */
  getContentInformation(
    params: ContainerScope & { path?: string },
    options: RequestOptions = {}
  ): Promise<ArtifactContentInformation> {
    return this.call("GET", `${BASE}/{origin}/{container}/contentinfo`, {
      pathParams: containerParams(params),
      query: { path: params.path },
      signal: options.signal,
    });
  }

  /** `GET /artifacts/{origin}/{container}/contentinfo/storageuri` — storage content information. */
  getStorageContentInformation(
    params: ContainerScope & { path?: string },
    options: RequestOptions = {}
  ): Promise<ArtifactContentInformation> {
    return this.call("GET", `${BASE}/{origin}/{container}/contentinfo/storageuri`, {
      pathParams: containerParams(params),
      query: { path: params.path },
      signal: options.signal,
    });
  }

  /** `DELETE /artifacts/{origin}/{container}/metadata` — delete one artifact metadata. */
  deleteMetaData(
    params: ContainerScope & { path?: string; hardDelete?: boolean },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("DELETE", `${BASE}/{origin}/{container}/metadata`, {
      pathParams: containerParams(params),
      query: { path: params.path, hardDelete: params.hardDelete },
      signal: options.signal,
    });
  }

  /** `GET /artifacts/{origin}/{container}/metadata` — get artifact metadata by id. */
  get(
    params: ContainerScope & { path: string },
    options: RequestOptions = {}
  ): Promise<Artifact> {
    return this.call("GET", `${BASE}/{origin}/{container}/metadata`, {
      pathParams: containerParams(params),
      query: { path: params.path },
      signal: options.signal,
    });
  }

  /** `GET /artifacts/{origin}/{container}/prefix/contentinfo` — SAS by prefix. */
  listSasByPrefix(
    params: ContainerScope & { path?: string; continuationToken?: string },
    options: RequestOptions = {}
  ): Promise<PaginatedArtifactContentInformationList> {
    return this.call("GET", `${BASE}/{origin}/{container}/prefix/contentinfo`, {
      pathParams: containerParams(params),
      query: { path: params.path, continuationToken: params.continuationToken },
      signal: options.signal,
    });
  }

  /** `GET /artifacts/{origin}/{container}/prefix/contentinfo/storageuri` — storage uri by prefix. */
  listStorageUriByPrefix(
    params: ContainerScope & { path?: string; continuationToken?: string },
    options: RequestOptions = {}
  ): Promise<PaginatedArtifactContentInformationList> {
    return this.call("GET", `${BASE}/{origin}/{container}/prefix/contentinfo/storageuri`, {
      pathParams: containerParams(params),
      query: { path: params.path, continuationToken: params.continuationToken },
      signal: options.signal,
    });
  }

  /** `GET /artifacts/{origin}/{container}/write` — writable SAS for one artifact. */
  getSas(
    params: ContainerScope & { path?: string },
    options: RequestOptions = {}
  ): Promise<ArtifactContentInformation> {
    return this.call("GET", `${BASE}/{origin}/{container}/write`, {
      pathParams: containerParams(params),
      query: { path: params.path },
      signal: options.signal,
    });
  }

  private async call<T>(method: string, pathTemplate: string, opts: CallOptions): Promise<T> {
    const url = this.buildUrl(pathTemplate, opts.pathParams, opts.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      opts.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", opts.accept ?? "application/json");
        let body: BodyInit | undefined;
        if (opts.rawBody !== undefined) {
          body = opts.rawBody;
          headers.set("Content-Type", opts.contentType ?? "application/octet-stream");
        } else if (opts.body !== undefined) {
          body = JSON.stringify(opts.body);
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });

        if (response.ok && opts.binary) {
          return (await response.arrayBuffer()) as T;
        }

        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
        opts.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
