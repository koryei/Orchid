/**
 * Zero-dependency TypeScript SDK for the Google Cloud Database Migration API v1beta1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-googleapis.com-datamigration-v1beta1-openapi.json`.
 */
import type {
  CancelOperationRequest,
  ConnectionProfile,
  Empty,
  GenerateSshScriptRequest,
  ListConnectionProfilesResponse,
  ListLocationsResponse,
  ListMigrationJobsResponse,
  ListOperationsResponse,
  MigrationJob,
  Operation,
  Policy,
  PromoteMigrationJobRequest,
  RestartMigrationJobRequest,
  ResumeMigrationJobRequest,
  SetIamPolicyRequest,
  SshScript,
  StartMigrationJobRequest,
  StopMigrationJobRequest,
  TestIamPermissionsRequest,
  TestIamPermissionsResponse,
  VerifyMigrationJobRequest,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Query parameters shared by every Database Migration API request. */
export interface GlobalQuery {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** Configuration for {@link DataMigrationClient}. */
export interface DataMigrationClientOptions {
  /** API root, defaults to `https://datamigration.googleapis.com/`. */
  baseUrl?: string;
  /** Static OAuth 2.0 access token. */
  token?: string;
  /** Async access token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Global query parameters appended to every request. */
  query?: GlobalQuery;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class DataMigrationApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "DataMigrationApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://datamigration.googleapis.com/";

function assertSafeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes a single path segment, rejecting traversal, scheme smuggling and
 * control characters so a caller cannot escape the configured origin.
 */
function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("\\") || raw.includes("?") || raw.includes("#")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof DataMigrationApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error && err.name !== "AbortError";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Database Migration API v1beta1. */
export class DataMigrationClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly globalQuery: GlobalQuery;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: DataMigrationClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.globalQuery = options.query ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const query: Record<string, string | number | boolean | undefined> = { ...flattenQuery(this.globalQuery), ...opts.query };
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof DataMigrationApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, assertSafeHeader(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, assertSafeHeader(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", assertSafeHeader(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new DataMigrationApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- projects.locations -------------------------------------------------

  /** `GET /v1beta1/{name}/locations` - Lists information about the supported locations. */
  listLocations(
    name: string,
    params: { filter?: string; pageSize?: number; pageToken?: string } = {}
  ): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", "/v1beta1/{name}/locations", {
      pathParams: { name },
      query: params,
    });
  }

  // ---- projects.locations.operations --------------------------------------

  /** `GET /v1beta1/{name}/operations` - Lists operations matching a filter. */
  listOperations(
    name: string,
    params: { filter?: string; pageSize?: number; pageToken?: string } = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>("GET", "/v1beta1/{name}/operations", {
      pathParams: { name },
      query: params,
    });
  }

  /** `GET /v1beta1/{name}` - Gets the latest state of a long-running operation. */
  getOperation(name: string): Promise<Operation> {
    return this.request<Operation>("GET", "/v1beta1/{name}", { pathParams: { name } });
  }

  /** `DELETE /v1beta1/{name}` - Deletes a long-running operation handle. */
  deleteOperation(name: string, params: { force?: boolean; requestId?: string } = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1beta1/{name}", { pathParams: { name }, query: params });
  }

  /** `PATCH /v1beta1/{name}` - Updates the parameters of a single migration job. */
  patchMigrationJob(
    name: string,
    body: MigrationJob,
    params: { requestId?: string; updateMask?: string } = {}
  ): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1beta1/{name}", { pathParams: { name }, query: params, body });
  }

  /** `POST /v1beta1/{name}:cancel` - Starts asynchronous cancellation of an operation. */
  cancelOperation(name: string, body: CancelOperationRequest = {}): Promise<Empty> {
    return this.request<Empty>("POST", "/v1beta1/{name}:cancel", { pathParams: { name }, body });
  }

  // ---- projects.locations.connectionProfiles ------------------------------

  /** `GET /v1beta1/{parent}/connectionProfiles` - Lists connection profiles. */
  listConnectionProfiles(
    parent: string,
    params: { filter?: string; orderBy?: string; pageSize?: number; pageToken?: string } = {}
  ): Promise<ListConnectionProfilesResponse> {
    return this.request<ListConnectionProfilesResponse>("GET", "/v1beta1/{parent}/connectionProfiles", {
      pathParams: { parent },
      query: params,
    });
  }

  /** `POST /v1beta1/{parent}/connectionProfiles` - Creates a connection profile. */
  createConnectionProfile(
    parent: string,
    body: ConnectionProfile,
    params: { connectionProfileId?: string; requestId?: string } = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta1/{parent}/connectionProfiles", {
      pathParams: { parent },
      query: params,
      body,
    });
  }

  // ---- projects.locations.migrationJobs -----------------------------------

  /** `GET /v1beta1/{parent}/migrationJobs` - Lists migration jobs. */
  listMigrationJobs(
    parent: string,
    params: { filter?: string; orderBy?: string; pageSize?: number; pageToken?: string } = {}
  ): Promise<ListMigrationJobsResponse> {
    return this.request<ListMigrationJobsResponse>("GET", "/v1beta1/{parent}/migrationJobs", {
      pathParams: { parent },
      query: params,
    });
  }

  /** `POST /v1beta1/{parent}/migrationJobs` - Creates a migration job. */
  createMigrationJob(
    parent: string,
    body: MigrationJob,
    params: { migrationJobId?: string; requestId?: string } = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta1/{parent}/migrationJobs", {
      pathParams: { parent },
      query: params,
      body,
    });
  }

  /** `POST /v1beta1/{migrationJob}:generateSshScript` - Generates a reverse SSH configuration script. */
  generateSshScript(migrationJob: string, body: GenerateSshScriptRequest): Promise<SshScript> {
    return this.request<SshScript>("POST", "/v1beta1/{migrationJob}:generateSshScript", {
      pathParams: { migrationJob },
      body,
    });
  }

  /** `POST /v1beta1/{name}:promote` - Promotes a migration job to a standalone database. */
  promoteMigrationJob(name: string, body: PromoteMigrationJobRequest = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta1/{name}:promote", { pathParams: { name }, body });
  }

  /** `POST /v1beta1/{name}:restart` - Restarts a stopped or failed migration job. */
  restartMigrationJob(name: string, body: RestartMigrationJobRequest = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta1/{name}:restart", { pathParams: { name }, body });
  }

  /** `POST /v1beta1/{name}:resume` - Resumes a stopped migration job during CDC. */
  resumeMigrationJob(name: string, body: ResumeMigrationJobRequest = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta1/{name}:resume", { pathParams: { name }, body });
  }

  /** `POST /v1beta1/{name}:start` - Starts an already created migration job. */
  startMigrationJob(name: string, body: StartMigrationJobRequest = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta1/{name}:start", { pathParams: { name }, body });
  }

  /** `POST /v1beta1/{name}:stop` - Stops a running migration job. */
  stopMigrationJob(name: string, body: StopMigrationJobRequest = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta1/{name}:stop", { pathParams: { name }, body });
  }

  /** `POST /v1beta1/{name}:verify` - Verifies the configuration of a migration job. */
  verifyMigrationJob(name: string, body: VerifyMigrationJobRequest = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta1/{name}:verify", { pathParams: { name }, body });
  }

  // ---- IAM ----------------------------------------------------------------

  /** `GET /v1beta1/{resource}:getIamPolicy` - Gets the IAM policy of a resource. */
  getIamPolicy(resource: string, params: { "options.requestedPolicyVersion"?: number } = {}): Promise<Policy> {
    return this.request<Policy>("GET", "/v1beta1/{resource}:getIamPolicy", {
      pathParams: { resource },
      query: params,
    });
  }

  /** `POST /v1beta1/{resource}:setIamPolicy` - Replaces the IAM policy of a resource. */
  setIamPolicy(resource: string, body: SetIamPolicyRequest): Promise<Policy> {
    return this.request<Policy>("POST", "/v1beta1/{resource}:setIamPolicy", { pathParams: { resource }, body });
  }

  /** `POST /v1beta1/{resource}:testIamPermissions` - Returns the caller's permissions on a resource. */
  testIamPermissions(resource: string, body: TestIamPermissionsRequest): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>("POST", "/v1beta1/{resource}:testIamPermissions", {
      pathParams: { resource },
      body,
    });
  }
}

function flattenQuery(query: GlobalQuery): Record<string, string | number | boolean | undefined> {
  return { ...query };
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/v1beta1/{migrationJob}:generateSshScript", operationId: "datamigration.projects.locations.migrationJobs.generateSshScript" },
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "datamigration.projects.locations.operations.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "datamigration.projects.locations.operations.get" },
  { method: "PATCH", path: "/v1beta1/{name}", operationId: "datamigration.projects.locations.migrationJobs.patch" },
  { method: "GET", path: "/v1beta1/{name}/locations", operationId: "datamigration.projects.locations.list" },
  { method: "GET", path: "/v1beta1/{name}/operations", operationId: "datamigration.projects.locations.operations.list" },
  { method: "POST", path: "/v1beta1/{name}:cancel", operationId: "datamigration.projects.locations.operations.cancel" },
  { method: "POST", path: "/v1beta1/{name}:promote", operationId: "datamigration.projects.locations.migrationJobs.promote" },
  { method: "POST", path: "/v1beta1/{name}:restart", operationId: "datamigration.projects.locations.migrationJobs.restart" },
  { method: "POST", path: "/v1beta1/{name}:resume", operationId: "datamigration.projects.locations.migrationJobs.resume" },
  { method: "POST", path: "/v1beta1/{name}:start", operationId: "datamigration.projects.locations.migrationJobs.start" },
  { method: "POST", path: "/v1beta1/{name}:stop", operationId: "datamigration.projects.locations.migrationJobs.stop" },
  { method: "POST", path: "/v1beta1/{name}:verify", operationId: "datamigration.projects.locations.migrationJobs.verify" },
  { method: "GET", path: "/v1beta1/{parent}/connectionProfiles", operationId: "datamigration.projects.locations.connectionProfiles.list" },
  { method: "POST", path: "/v1beta1/{parent}/connectionProfiles", operationId: "datamigration.projects.locations.connectionProfiles.create" },
  { method: "GET", path: "/v1beta1/{parent}/migrationJobs", operationId: "datamigration.projects.locations.migrationJobs.list" },
  { method: "POST", path: "/v1beta1/{parent}/migrationJobs", operationId: "datamigration.projects.locations.migrationJobs.create" },
  { method: "GET", path: "/v1beta1/{resource}:getIamPolicy", operationId: "datamigration.projects.locations.migrationJobs.getIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:setIamPolicy", operationId: "datamigration.projects.locations.migrationJobs.setIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:testIamPermissions", operationId: "datamigration.projects.locations.migrationJobs.testIamPermissions" },
];
