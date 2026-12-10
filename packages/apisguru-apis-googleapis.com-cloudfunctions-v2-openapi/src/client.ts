/**
 * Zero-dependency TypeScript SDK for the Google Cloud Functions v2 API
 * (`apisguru-apis-googleapis.com-cloudfunctions-v2-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `URLSearchParams` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% (18/18) of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v2/{name}", operationId: "cloudfunctions.projects.locations.functions.delete" },
  { method: "GET", path: "/v2/{name}", operationId: "cloudfunctions.projects.locations.operations.get" },
  { method: "PATCH", path: "/v2/{name}", operationId: "cloudfunctions.projects.locations.functions.patch" },
  { method: "GET", path: "/v2/{name}/locations", operationId: "cloudfunctions.projects.locations.list" },
  { method: "GET", path: "/v2/{name}/operations", operationId: "cloudfunctions.projects.locations.operations.list" },
  { method: "POST", path: "/v2/{name}:abortFunctionUpgrade", operationId: "cloudfunctions.projects.locations.functions.abortFunctionUpgrade" },
  { method: "POST", path: "/v2/{name}:commitFunctionUpgrade", operationId: "cloudfunctions.projects.locations.functions.commitFunctionUpgrade" },
  { method: "POST", path: "/v2/{name}:generateDownloadUrl", operationId: "cloudfunctions.projects.locations.functions.generateDownloadUrl" },
  { method: "POST", path: "/v2/{name}:redirectFunctionUpgradeTraffic", operationId: "cloudfunctions.projects.locations.functions.redirectFunctionUpgradeTraffic" },
  { method: "POST", path: "/v2/{name}:rollbackFunctionUpgradeTraffic", operationId: "cloudfunctions.projects.locations.functions.rollbackFunctionUpgradeTraffic" },
  { method: "POST", path: "/v2/{name}:setupFunctionUpgradeConfig", operationId: "cloudfunctions.projects.locations.functions.setupFunctionUpgradeConfig" },
  { method: "GET", path: "/v2/{parent}/functions", operationId: "cloudfunctions.projects.locations.functions.list" },
  { method: "POST", path: "/v2/{parent}/functions", operationId: "cloudfunctions.projects.locations.functions.create" },
  { method: "POST", path: "/v2/{parent}/functions:generateUploadUrl", operationId: "cloudfunctions.projects.locations.functions.generateUploadUrl" },
  { method: "GET", path: "/v2/{parent}/runtimes", operationId: "cloudfunctions.projects.locations.runtimes.list" },
  { method: "GET", path: "/v2/{resource}:getIamPolicy", operationId: "cloudfunctions.projects.locations.functions.getIamPolicy" },
  { method: "POST", path: "/v2/{resource}:setIamPolicy", operationId: "cloudfunctions.projects.locations.functions.setIamPolicy" },
  { method: "POST", path: "/v2/{resource}:testIamPermissions", operationId: "cloudfunctions.projects.locations.functions.testIamPermissions" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A query-string parameter map. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** Loose JSON object used for free-form Google API payloads. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** `google.rpc.Status` error detail. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly JsonObject[];
}

/** `google.longrunning.Operation` resource. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly metadata?: JsonObject;
  readonly response?: JsonObject;
  readonly error?: Status;
}

/** `google.iam.v1.Policy` resource. */
export interface Policy {
  readonly version?: number;
  readonly etag?: string;
  readonly bindings?: readonly JsonObject[];
  readonly auditConfigs?: readonly JsonObject[];
}

/** A Cloud Functions resource. */
export interface Function {
  readonly name?: string;
  readonly description?: string;
  readonly environment?: string;
  readonly state?: string;
  readonly updateTime?: string;
  readonly createTime?: string;
  readonly url?: string;
  readonly labels?: Readonly<Record<string, string>>;
  readonly buildConfig?: JsonObject;
  readonly serviceConfig?: JsonObject;
  readonly eventTrigger?: JsonObject;
  readonly upgradeInfo?: JsonObject;
}

/** A Google Cloud location resource. */
export interface Location {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
  readonly labels?: Readonly<Record<string, string>>;
  readonly metadata?: JsonObject;
}

/** A Cloud Functions runtime description. */
export interface Runtime {
  readonly name?: string;
  readonly displayName?: string;
  readonly environment?: string;
  readonly stage?: string;
  readonly warnings?: readonly string[];
  readonly deprecationDate?: JsonObject;
  readonly decommissionDate?: JsonObject;
}

/** `ListLocationsResponse`. */
export interface ListLocationsResponse {
  readonly locations?: readonly Location[];
  readonly nextPageToken?: string;
}

/** `ListOperationsResponse`. */
export interface ListOperationsResponse {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** `ListFunctionsResponse`. */
export interface ListFunctionsResponse {
  readonly functions?: readonly Function[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** `ListRuntimesResponse`. */
export interface ListRuntimesResponse {
  readonly runtimes?: readonly Runtime[];
}

/** `GenerateDownloadUrlResponse`. */
export interface GenerateDownloadUrlResponse {
  readonly downloadUrl?: string;
}

/** `GenerateUploadUrlResponse`. */
export interface GenerateUploadUrlResponse {
  readonly uploadUrl?: string;
  readonly storageSource?: JsonObject;
}

/** `TestIamPermissionsResponse`. */
export interface TestIamPermissionsResponse {
  readonly permissions?: readonly string[];
}

/** The common Google API query parameters present on every operation. */
export type StandardQuery = QueryParams & {
  readonly "$.xgafv"?: "1" | "2";
  readonly access_token?: string;
  readonly alt?: "json" | "media" | "proto";
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauth_token?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly upload_protocol?: string;
  readonly uploadType?: string;
};

/** Per-call options for every SDK method. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link CloudFunctionsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter when the caller passes none. */
  apiKey?: string;
  /** OAuth bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Random source used for retry jitter (default `Math.random`). */
  random?: () => number;
}

/** Generic operation invocation used by {@link CloudFunctionsClient.invoke}. */
export interface InvokeInput {
  readonly method: string;
  readonly path: string;
  readonly pathParams?: Readonly<Record<string, string>>;
  readonly query?: QueryParams;
  readonly body?: unknown;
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

const DEFAULT_BASE_URL = "https://cloudfunctions.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([^}]+)\}/g;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Percent-encode each path segment while preserving the `/` separators. */
function encodePathValue(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function fillPath(template: string, params: Readonly<Record<string, string>> | undefined): string {
  return template.replace(PATH_PARAM, (_match, rawKey: string) => {
    const value = params?.[rawKey];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${rawKey}`);
    }
    return encodePathValue(value);
  });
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
 * Typed client for the Google Cloud Functions v2 API.
 *
 * @example
 * const client = new CloudFunctionsClient({ accessToken: token });
 * const page = await client.listFunctions("projects/demo/locations/us-central1");
 */
export class CloudFunctionsClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly random: () => number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.random = options.random ?? Math.random;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryParams): URL {
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.split("/").some((segment) => segment === "..")) {
      throw new Error("Path traversal segment rejected");
    }
    const baseUrl = new URL(this.baseUrl);
    const url = new URL(`${this.baseUrl}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** Invoke any OpenAPI operation by method and templated path. */
  async invoke<T = unknown>(input: InvokeInput): Promise<T> {
    const path = fillPath(input.path, input.pathParams);
    const query: Record<string, QueryValue> = { ...(input.query ?? {}) };
    if (query.key === undefined && this.apiKey !== undefined) {
      query.key = this.apiKey;
    }
    const url = this.buildUrl(path, query);
    const hasBody = input.body !== undefined;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      input.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method: input.method,
          headers,
          body: hasBody ? JSON.stringify(input.body) : undefined,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${input.method} ${input.path}`,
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
        input.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${input.method} ${input.path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    const backoff = this.baseDelayMs * 2 ** attempt;
    return Math.round(backoff * (0.5 + this.random() * 0.5));
  }

  /** `DELETE /v2/{name}` — deletes a function. */
  deleteFunction(name: string, query: StandardQuery = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.invoke<Operation>({
      method: "DELETE",
      path: "/v2/{name}",
      pathParams: { name },
      query,
      signal: options.signal,
    });
  }

  /** `GET /v2/{name}` — gets the latest state of a long-running operation. */
  getOperation(name: string, query: StandardQuery = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.invoke<Operation>({
      method: "GET",
      path: "/v2/{name}",
      pathParams: { name },
      query,
      signal: options.signal,
    });
  }

  /** `PATCH /v2/{name}` — updates an existing function. */
  updateFunction(
    name: string,
    body: Function = {},
    query: StandardQuery & { readonly updateMask?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.invoke<Operation>({
      method: "PATCH",
      path: "/v2/{name}",
      pathParams: { name },
      query,
      body,
      signal: options.signal,
    });
  }

  /** `GET /v2/{name}/locations` — lists supported locations. */
  listLocations(
    name: string,
    query: StandardQuery & {
      readonly filter?: string;
      readonly pageSize?: number;
      readonly pageToken?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<ListLocationsResponse> {
    return this.invoke<ListLocationsResponse>({
      method: "GET",
      path: "/v2/{name}/locations",
      pathParams: { name },
      query,
      signal: options.signal,
    });
  }

  /** `GET /v2/{name}/operations` — lists operations for a parent resource. */
  listOperations(
    name: string,
    query: StandardQuery & {
      readonly filter?: string;
      readonly pageSize?: number;
      readonly pageToken?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.invoke<ListOperationsResponse>({
      method: "GET",
      path: "/v2/{name}/operations",
      pathParams: { name },
      query,
      signal: options.signal,
    });
  }

  /** `POST /v2/{name}:abortFunctionUpgrade` — aborts a generation upgrade. */
  abortFunctionUpgrade(
    name: string,
    body: JsonObject = {},
    query: StandardQuery = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.invoke<Operation>({
      method: "POST",
      path: "/v2/{name}:abortFunctionUpgrade",
      pathParams: { name },
      query,
      body,
      signal: options.signal,
    });
  }

  /** `POST /v2/{name}:commitFunctionUpgrade` — finalizes a generation upgrade. */
  commitFunctionUpgrade(
    name: string,
    body: JsonObject = {},
    query: StandardQuery = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.invoke<Operation>({
      method: "POST",
      path: "/v2/{name}:commitFunctionUpgrade",
      pathParams: { name },
      query,
      body,
      signal: options.signal,
    });
  }

  /** `POST /v2/{name}:generateDownloadUrl` — signs a source download URL. */
  generateDownloadUrl(
    name: string,
    body: JsonObject = {},
    query: StandardQuery = {},
    options: RequestOptions = {}
  ): Promise<GenerateDownloadUrlResponse> {
    return this.invoke<GenerateDownloadUrlResponse>({
      method: "POST",
      path: "/v2/{name}:generateDownloadUrl",
      pathParams: { name },
      query,
      body,
      signal: options.signal,
    });
  }

  /** `POST /v2/{name}:redirectFunctionUpgradeTraffic` — moves traffic to the 2nd Gen copy. */
  redirectFunctionUpgradeTraffic(
    name: string,
    body: JsonObject = {},
    query: StandardQuery = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.invoke<Operation>({
      method: "POST",
      path: "/v2/{name}:redirectFunctionUpgradeTraffic",
      pathParams: { name },
      query,
      body,
      signal: options.signal,
    });
  }

  /** `POST /v2/{name}:rollbackFunctionUpgradeTraffic` — moves traffic back to 1st Gen. */
  rollbackFunctionUpgradeTraffic(
    name: string,
    body: JsonObject = {},
    query: StandardQuery = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.invoke<Operation>({
      method: "POST",
      path: "/v2/{name}:rollbackFunctionUpgradeTraffic",
      pathParams: { name },
      query,
      body,
      signal: options.signal,
    });
  }

  /** `POST /v2/{name}:setupFunctionUpgradeConfig` — creates the 2nd Gen copy config. */
  setupFunctionUpgradeConfig(
    name: string,
    body: JsonObject = {},
    query: StandardQuery = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.invoke<Operation>({
      method: "POST",
      path: "/v2/{name}:setupFunctionUpgradeConfig",
      pathParams: { name },
      query,
      body,
      signal: options.signal,
    });
  }

  /** `GET /v2/{parent}/functions` — lists functions under a project/location. */
  listFunctions(
    parent: string,
    query: StandardQuery & {
      readonly filter?: string;
      readonly orderBy?: string;
      readonly pageSize?: number;
      readonly pageToken?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<ListFunctionsResponse> {
    return this.invoke<ListFunctionsResponse>({
      method: "GET",
      path: "/v2/{parent}/functions",
      pathParams: { parent },
      query,
      signal: options.signal,
    });
  }

  /** `POST /v2/{parent}/functions` — creates a function. */
  createFunction(
    parent: string,
    body: Function = {},
    query: StandardQuery & { readonly functionId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.invoke<Operation>({
      method: "POST",
      path: "/v2/{parent}/functions",
      pathParams: { parent },
      query,
      body,
      signal: options.signal,
    });
  }

  /** `POST /v2/{parent}/functions:generateUploadUrl` — signs a source upload URL. */
  generateUploadUrl(
    parent: string,
    body: JsonObject = {},
    query: StandardQuery = {},
    options: RequestOptions = {}
  ): Promise<GenerateUploadUrlResponse> {
    return this.invoke<GenerateUploadUrlResponse>({
      method: "POST",
      path: "/v2/{parent}/functions:generateUploadUrl",
      pathParams: { parent },
      query,
      body,
      signal: options.signal,
    });
  }

  /** `GET /v2/{parent}/runtimes` — lists supported runtimes. */
  listRuntimes(
    parent: string,
    query: StandardQuery & { readonly filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListRuntimesResponse> {
    return this.invoke<ListRuntimesResponse>({
      method: "GET",
      path: "/v2/{parent}/runtimes",
      pathParams: { parent },
      query,
      signal: options.signal,
    });
  }

  /** `GET /v2/{resource}:getIamPolicy` — reads a resource IAM policy. */
  getIamPolicy(
    resource: string,
    query: StandardQuery & { readonly "options.requestedPolicyVersion"?: number } = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.invoke<Policy>({
      method: "GET",
      path: "/v2/{resource}:getIamPolicy",
      pathParams: { resource },
      query,
      signal: options.signal,
    });
  }

  /** `POST /v2/{resource}:setIamPolicy` — replaces a resource IAM policy. */
  setIamPolicy(
    resource: string,
    body: { readonly policy?: Policy; readonly updateMask?: string } = {},
    query: StandardQuery = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.invoke<Policy>({
      method: "POST",
      path: "/v2/{resource}:setIamPolicy",
      pathParams: { resource },
      query,
      body,
      signal: options.signal,
    });
  }

  /** `POST /v2/{resource}:testIamPermissions` — checks caller permissions. */
  testIamPermissions(
    resource: string,
    body: { readonly permissions?: readonly string[] } = {},
    query: StandardQuery = {},
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.invoke<TestIamPermissionsResponse>({
      method: "POST",
      path: "/v2/{resource}:testIamPermissions",
      pathParams: { resource },
      query,
      body,
      signal: options.signal,
    });
  }
}

/** Convenience factory mirroring `new CloudFunctionsClient(options)`. */
export function createClient(options: ClientOptions = {}): CloudFunctionsClient {
  return new CloudFunctionsClient(options);
}
