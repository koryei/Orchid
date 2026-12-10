/**
 * Zero-dependency TypeScript SDK for the Azure Machine Learning Artifact API
 * (`apisguru-apis-azure.com-machinelearningservices-artifact-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ROOT =
  "/artifact/v2.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/artifacts";
const ITEM = `${ROOT}/{origin}/{container}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: `${ROOT}/batch/metadata`, operationId: "Artifacts_BatchGetById" },
  { method: "POST", path: `${ROOT}/metadata`, operationId: "Artifacts_Create" },
  { method: "POST", path: `${ROOT}/register`, operationId: "Artifacts_Register" },
  { method: "POST", path: `${ROOT}/storageuri/batch/metadata`, operationId: "Artifacts_BatchGetStorageById" },
  { method: "GET", path: ITEM, operationId: "Artifacts_ListInContainer" },
  { method: "DELETE", path: `${ITEM}/batch`, operationId: "Artifacts_DeleteMetaDataInContainer" },
  { method: "POST", path: `${ITEM}/batch/ingest/containersas`, operationId: "Artifacts_BatchIngestFromSas" },
  { method: "POST", path: `${ITEM}/batch/metadata`, operationId: "Artifacts_BatchCreateEmptyArtifacts" },
  { method: "POST", path: `${ITEM}/batch/metadata:delete`, operationId: "Artifacts_DeleteBatchMetaData" },
  { method: "GET", path: `${ITEM}/content`, operationId: "Artifacts_Download" },
  { method: "POST", path: `${ITEM}/content`, operationId: "Artifacts_Upload" },
  { method: "GET", path: `${ITEM}/contentinfo`, operationId: "Artifacts_GetContentInformation" },
  { method: "GET", path: `${ITEM}/contentinfo/storageuri`, operationId: "Artifacts_GetStorageContentInformation" },
  { method: "DELETE", path: `${ITEM}/metadata`, operationId: "Artifacts_DeleteMetaData" },
  { method: "GET", path: `${ITEM}/metadata`, operationId: "Artifacts_Get" },
  { method: "GET", path: `${ITEM}/prefix/contentinfo`, operationId: "Artifacts_ListSasByPrefix" },
  { method: "GET", path: `${ITEM}/prefix/contentinfo/storageuri`, operationId: "Artifacts_ListStorageUriByPrefix" },
  { method: "GET", path: `${ITEM}/write`, operationId: "Artifacts_GetSas" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** The type of a stored procedure parameter. */
export type StoredProcedureParameterType = "String" | "Int" | "Decimal" | "Guid" | "Boolean" | "Date";

/** A SQL stored procedure parameter. */
export interface StoredProcedureParameter {
  readonly name?: string;
  readonly type?: StoredProcedureParameterType;
  readonly value?: string;
}

/** Details of a SQL data path. */
export interface SqlDataPath {
  readonly sqlQuery?: string;
  readonly sqlStoredProcedureName?: string;
  readonly sqlStoredProcedureParams?: readonly StoredProcedureParameter[];
  readonly sqlTableName?: string;
}

/** Details of the data path of an Artifact. */
export interface DataPath {
  readonly dataStoreName?: string;
  readonly relativePath?: string;
  readonly sqlDataPath?: SqlDataPath;
}

/** Details of an Artifact. */
export interface Artifact {
  readonly artifactId?: string;
  readonly container?: string;
  readonly createdTime?: string;
  readonly dataPath?: DataPath;
  readonly etag?: string;
  readonly origin?: string;
  readonly path?: string;
}

/** Details of the Artifact Container's shared access signature. */
export interface ArtifactContainerSas {
  readonly artifactPrefix?: string;
  readonly containerSas: string;
  readonly containerUri: string;
  readonly prefix?: string;
}

/** Details of an Artifact Content Information. */
export interface ArtifactContentInformation {
  readonly container?: string;
  readonly contentUri?: string;
  readonly origin?: string;
  readonly path?: string;
}

/** Contains a list of Artifact Ids. */
export interface ArtifactIdList {
  readonly artifactIds: readonly string[];
}

/** Details of an Artifact Path. */
export interface ArtifactPath {
  readonly path: string;
}

/** Contains a list of Artifact Paths. */
export interface ArtifactPathList {
  readonly paths: readonly ArtifactPath[];
}

/** Results of the Batch Artifact Content Information request. */
export interface BatchArtifactContentInformationResult {
  readonly artifactContentInformation?: Record<string, ArtifactContentInformation>;
  readonly artifacts?: Record<string, Artifact>;
  readonly errors?: Record<string, ErrorResponse>;
}

/** The error details. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** A nested structure of errors. */
export interface InnerErrorResponse {
  readonly code?: string;
  readonly innerError?: InnerErrorResponse;
}

/** The root error. */
export interface RootError {
  readonly code?: string;
  readonly details?: readonly ErrorDetails[];
  readonly innerError?: InnerErrorResponse;
  readonly message?: string;
  readonly target?: string;
}

/** The error response. */
export interface ErrorResponse {
  readonly correlation?: Record<string, string>;
  readonly environment?: string;
  readonly error?: RootError;
  readonly location?: string;
  readonly time?: string;
}

/** A paginated list of Artifacts. */
export interface PaginatedArtifactList {
  readonly continuationToken?: string;
  readonly nextLink?: string;
  readonly value?: readonly Artifact[];
}

/** A paginated list of ArtifactContentInformations. */
export interface PaginatedArtifactContentInformationList {
  readonly continuationToken?: string;
  readonly nextLink?: string;
  readonly value?: readonly ArtifactContentInformation[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  /** Default Azure subscription id used when a call omits it. */
  subscriptionId?: string;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Parameters identifying one Azure Machine Learning workspace. */
export interface WorkspaceParams {
  readonly subscriptionId?: string;
  readonly resourceGroupName: string;
  readonly workspaceName: string;
}

/** Parameters identifying one Artifact container. */
export interface ArtifactParams extends WorkspaceParams {
  readonly origin: string;
  readonly container: string;
}

/** Query parameters accepted when reading an Artifact or its content. */
export interface ArtifactPathQuery {
  readonly path?: string;
  readonly continuationToken?: string;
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

const DEFAULT_BASE_URL = "https://azure.local";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function queryOf(query: ArtifactPathQuery): Record<string, QueryValue> {
  return { path: query.path, continuationToken: query.continuationToken };
}

function toBodyInit(body: string | Blob | ArrayBuffer | ArrayBufferView): BodyInit {
  if (typeof body === "string" || body instanceof Blob || body instanceof ArrayBuffer) {
    return body;
  }
  return new Blob([new Uint8Array(body.buffer as ArrayBuffer, body.byteOffset, body.byteLength)]);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseMaybeJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Typed client for the Azure Machine Learning Artifact API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token, subscriptionId });
 * const page = await client.listInContainer({ resourceGroupName, workspaceName, origin, container });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue | undefined> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const fallback = key === "subscriptionId" ? this.subscriptionId : undefined;
      const value = pathParams[key] ?? fallback;
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST .../artifacts/batch/metadata` - get batch Artifacts by Ids. */
  async batchGetById(
    params: WorkspaceParams,
    body: ArtifactIdList,
    options: RequestOptions = {}
  ): Promise<BatchArtifactContentInformationResult> {
    return this.request("POST", `${ROOT}/batch/metadata`, { ...params }, {}, body, options);
  }

  /** `POST .../artifacts/metadata` - create an Artifact. */
  async createArtifact(params: WorkspaceParams, body: Artifact, options: RequestOptions = {}): Promise<Artifact> {
    return this.request("POST", `${ROOT}/metadata`, { ...params }, {}, body, options);
  }

  /** `POST .../artifacts/register` - create an Artifact for an existing dataPath. */
  async registerArtifact(params: WorkspaceParams, body: Artifact, options: RequestOptions = {}): Promise<Artifact> {
    return this.request("POST", `${ROOT}/register`, { ...params }, {}, body, options);
  }

  /** `POST .../artifacts/storageuri/batch/metadata` - get batch Artifact storage by Ids. */
  async batchGetStorageById(
    params: WorkspaceParams,
    body: ArtifactIdList,
    options: RequestOptions = {}
  ): Promise<BatchArtifactContentInformationResult> {
    return this.request("POST", `${ROOT}/storageuri/batch/metadata`, { ...params }, {}, body, options);
  }

  /** `GET .../artifacts/{origin}/{container}` - list Artifact metadata in a container or path. */
  async listInContainer(
    params: ArtifactParams,
    query: ArtifactPathQuery = {},
    options: RequestOptions = {}
  ): Promise<PaginatedArtifactList> {
    return this.request("GET", ITEM, { ...params }, queryOf(query), undefined, options);
  }

  /** `DELETE .../artifacts/{origin}/{container}/batch` - delete Artifact metadata in a container. */
  async deleteMetadataInContainer(
    params: ArtifactParams,
    query: { hardDelete?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request("DELETE", `${ITEM}/batch`, { ...params }, { hardDelete: query.hardDelete }, undefined, options);
  }

  /** `POST .../artifacts/{origin}/{container}/batch/ingest/containersas` - batch ingest from a SAS. */
  async batchIngestFromSas(
    params: ArtifactParams,
    body: ArtifactContainerSas,
    options: RequestOptions = {}
  ): Promise<PaginatedArtifactList> {
    return this.request("POST", `${ITEM}/batch/ingest/containersas`, { ...params }, {}, body, options);
  }

  /** `POST .../artifacts/{origin}/{container}/batch/metadata` - batch create empty Artifacts. */
  async batchCreateEmptyArtifacts(
    params: ArtifactParams,
    body: ArtifactPathList,
    options: RequestOptions = {}
  ): Promise<BatchArtifactContentInformationResult> {
    return this.request("POST", `${ITEM}/batch/metadata`, { ...params }, {}, body, options);
  }

  /** `POST .../artifacts/{origin}/{container}/batch/metadata:delete` - batch delete Artifact metadata. */
  async deleteBatchMetadata(
    params: ArtifactParams,
    body: ArtifactPathList,
    query: { hardDelete?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request(
      "POST",
      `${ITEM}/batch/metadata:delete`,
      { ...params },
      { hardDelete: query.hardDelete },
      body,
      options
    );
  }

  /** `GET .../artifacts/{origin}/{container}/content` - download Artifact content. */
  async download(
    params: ArtifactParams,
    query: ArtifactPathQuery = {},
    options: RequestOptions = {}
  ): Promise<Uint8Array> {
    const response = await this.execute(
      "GET",
      `${ITEM}/content`,
      { ...params },
      queryOf(query),
      undefined,
      undefined,
      options
    );
    return new Uint8Array(await response.arrayBuffer());
  }

  /** `POST .../artifacts/{origin}/{container}/content` - upload Artifact content. */
  async upload(
    params: ArtifactParams,
    body: string | Blob | ArrayBuffer | ArrayBufferView,
    query: { path?: string; index?: number; append?: boolean; allowOverwrite?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<Artifact> {
    const response = await this.execute(
      "POST",
      `${ITEM}/content`,
      { ...params },
      {
        path: query.path,
        index: query.index,
        append: query.append,
        allowOverwrite: query.allowOverwrite,
      },
      toBodyInit(body),
      "application/octet-stream",
      options
    );
    return this.readJson<Artifact>(response);
  }

  /** `GET .../artifacts/{origin}/{container}/contentinfo` - get content information of an Artifact. */
  async getContentInformation(
    params: ArtifactParams,
    query: ArtifactPathQuery = {},
    options: RequestOptions = {}
  ): Promise<ArtifactContentInformation> {
    return this.request("GET", `${ITEM}/contentinfo`, { ...params }, queryOf(query), undefined, options);
  }

  /** `GET .../artifacts/{origin}/{container}/contentinfo/storageuri` - get storage content information. */
  async getStorageContentInformation(
    params: ArtifactParams,
    query: ArtifactPathQuery = {},
    options: RequestOptions = {}
  ): Promise<ArtifactContentInformation> {
    return this.request("GET", `${ITEM}/contentinfo/storageuri`, { ...params }, queryOf(query), undefined, options);
  }

  /** `DELETE .../artifacts/{origin}/{container}/metadata` - delete an Artifact metadata entry. */
  async deleteMetadata(
    params: ArtifactParams,
    query: { path?: string; hardDelete?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request(
      "DELETE",
      `${ITEM}/metadata`,
      { ...params },
      { path: query.path, hardDelete: query.hardDelete },
      undefined,
      options
    );
  }

  /** `GET .../artifacts/{origin}/{container}/metadata` - get Artifact metadata by Id. */
  async getArtifact(
    params: ArtifactParams,
    query: { path: string },
    options: RequestOptions = {}
  ): Promise<Artifact> {
    return this.request("GET", `${ITEM}/metadata`, { ...params }, { path: query.path }, undefined, options);
  }

  /** `GET .../artifacts/{origin}/{container}/prefix/contentinfo` - list SAS by prefix. */
  async listSasByPrefix(
    params: ArtifactParams,
    query: ArtifactPathQuery = {},
    options: RequestOptions = {}
  ): Promise<PaginatedArtifactContentInformationList> {
    return this.request("GET", `${ITEM}/prefix/contentinfo`, { ...params }, queryOf(query), undefined, options);
  }

  /** `GET .../artifacts/{origin}/{container}/prefix/contentinfo/storageuri` - list storage URI by prefix. */
  async listStorageUriByPrefix(
    params: ArtifactParams,
    query: ArtifactPathQuery = {},
    options: RequestOptions = {}
  ): Promise<PaginatedArtifactContentInformationList> {
    return this.request(
      "GET",
      `${ITEM}/prefix/contentinfo/storageuri`,
      { ...params },
      queryOf(query),
      undefined,
      options
    );
  }

  /** `GET .../artifacts/{origin}/{container}/write` - get a writable SAS for one Artifact. */
  async getSas(
    params: ArtifactParams,
    query: ArtifactPathQuery = {},
    options: RequestOptions = {}
  ): Promise<ArtifactContentInformation> {
    return this.request("GET", `${ITEM}/write`, { ...params }, queryOf(query), undefined, options);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async readJson<T>(response: Response): Promise<T> {
    const text = await response.text();
    if (text.length === 0) {
      return undefined as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", response.status, text);
    }
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue | undefined>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const response = await this.execute(
      method,
      pathTemplate,
      pathParams,
      query,
      payload,
      payload === undefined ? undefined : "application/json",
      options
    );
    return this.readJson<T>(response);
  }

  private async execute(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue | undefined>,
    query: Record<string, QueryValue>,
    body: BodyInit | undefined,
    contentType: string | undefined,
    options: RequestOptions
  ): Promise<Response> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      if (options.signal?.aborted === true) {
        controller.abort();
      }
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (contentType !== undefined) {
          headers.set("Content-Type", contentType);
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parseMaybeJson(text)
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
        options.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
