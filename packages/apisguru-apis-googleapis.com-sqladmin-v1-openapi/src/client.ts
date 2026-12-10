/**
 * Zero-dependency TypeScript SDK for the Cloud SQL Admin API
 * (`apisguru-apis-googleapis.com-sqladmin-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * All untrusted inputs (path parameters, query names, header values, JSON
 * bodies and base URLs) pass through hard guards before any request is made.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/flags", operationId: "sql.flags.list" },
  { method: "GET", path: "/v1/projects/{project}/instances", operationId: "sql.instances.list" },
  { method: "POST", path: "/v1/projects/{project}/instances", operationId: "sql.instances.insert" },
  { method: "DELETE", path: "/v1/projects/{project}/instances/{instance}", operationId: "sql.instances.delete" },
  { method: "GET", path: "/v1/projects/{project}/instances/{instance}", operationId: "sql.instances.get" },
  { method: "PATCH", path: "/v1/projects/{project}/instances/{instance}", operationId: "sql.instances.patch" },
  { method: "PUT", path: "/v1/projects/{project}/instances/{instance}", operationId: "sql.instances.update" },
  {
    method: "POST",
    path: "/v1/projects/{project}/instances/{instance}/addServerCa",
    operationId: "sql.instances.addServerCa",
  },
  {
    method: "GET",
    path: "/v1/projects/{project}/instances/{instance}/backupRuns",
    operationId: "sql.backupRuns.list",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/instances/{instance}/backupRuns",
    operationId: "sql.backupRuns.insert",
  },
  {
    method: "DELETE",
    path: "/v1/projects/{project}/instances/{instance}/backupRuns/{id}",
    operationId: "sql.backupRuns.delete",
  },
  {
    method: "GET",
    path: "/v1/projects/{project}/instances/{instance}/backupRuns/{id}",
    operationId: "sql.backupRuns.get",
  },
  { method: "POST", path: "/v1/projects/{project}/instances/{instance}/clone", operationId: "sql.instances.clone" },
  {
    method: "GET",
    path: "/v1/projects/{project}/instances/{instance}/connectSettings",
    operationId: "sql.connect.get",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/instances/{instance}/createEphemeral",
    operationId: "sql.sslCerts.createEphemeral",
  },
  {
    method: "GET",
    path: "/v1/projects/{project}/instances/{instance}/databases",
    operationId: "sql.databases.list",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/instances/{instance}/databases",
    operationId: "sql.databases.insert",
  },
  {
    method: "DELETE",
    path: "/v1/projects/{project}/instances/{instance}/databases/{database}",
    operationId: "sql.databases.delete",
  },
  {
    method: "GET",
    path: "/v1/projects/{project}/instances/{instance}/databases/{database}",
    operationId: "sql.databases.get",
  },
  {
    method: "PATCH",
    path: "/v1/projects/{project}/instances/{instance}/databases/{database}",
    operationId: "sql.databases.patch",
  },
  {
    method: "PUT",
    path: "/v1/projects/{project}/instances/{instance}/databases/{database}",
    operationId: "sql.databases.update",
  },
  { method: "POST", path: "/v1/projects/{project}/instances/{instance}/demote", operationId: "sql.instances.demote" },
  {
    method: "POST",
    path: "/v1/projects/{project}/instances/{instance}/demoteMaster",
    operationId: "sql.instances.demoteMaster",
  },
  { method: "POST", path: "/v1/projects/{project}/instances/{instance}/export", operationId: "sql.instances.export" },
  {
    method: "POST",
    path: "/v1/projects/{project}/instances/{instance}/failover",
    operationId: "sql.instances.failover",
  },
  {
    method: "GET",
    path: "/v1/projects/{project}/instances/{instance}/getDiskShrinkConfig",
    operationId: "sql.projects.instances.getDiskShrinkConfig",
  },
  {
    method: "GET",
    path: "/v1/projects/{project}/instances/{instance}/getLatestRecoveryTime",
    operationId: "sql.projects.instances.getLatestRecoveryTime",
  },
  { method: "POST", path: "/v1/projects/{project}/instances/{instance}/import", operationId: "sql.instances.import" },
  {
    method: "GET",
    path: "/v1/projects/{project}/instances/{instance}/listServerCas",
    operationId: "sql.instances.listServerCas",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/instances/{instance}/performDiskShrink",
    operationId: "sql.projects.instances.performDiskShrink",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/instances/{instance}/promoteReplica",
    operationId: "sql.instances.promoteReplica",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/instances/{instance}/reencrypt",
    operationId: "sql.instances.reencrypt",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/instances/{instance}/rescheduleMaintenance",
    operationId: "sql.projects.instances.rescheduleMaintenance",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/instances/{instance}/resetReplicaSize",
    operationId: "sql.projects.instances.resetReplicaSize",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/instances/{instance}/resetSslConfig",
    operationId: "sql.instances.resetSslConfig",
  },
  { method: "POST", path: "/v1/projects/{project}/instances/{instance}/restart", operationId: "sql.instances.restart" },
  {
    method: "POST",
    path: "/v1/projects/{project}/instances/{instance}/restoreBackup",
    operationId: "sql.instances.restoreBackup",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/instances/{instance}/rotateServerCa",
    operationId: "sql.instances.rotateServerCa",
  },
  {
    method: "GET",
    path: "/v1/projects/{project}/instances/{instance}/sslCerts",
    operationId: "sql.sslCerts.list",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/instances/{instance}/sslCerts",
    operationId: "sql.sslCerts.insert",
  },
  {
    method: "DELETE",
    path: "/v1/projects/{project}/instances/{instance}/sslCerts/{sha1Fingerprint}",
    operationId: "sql.sslCerts.delete",
  },
  {
    method: "GET",
    path: "/v1/projects/{project}/instances/{instance}/sslCerts/{sha1Fingerprint}",
    operationId: "sql.sslCerts.get",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/instances/{instance}/startExternalSync",
    operationId: "sql.projects.instances.startExternalSync",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/instances/{instance}/startReplica",
    operationId: "sql.instances.startReplica",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/instances/{instance}/stopReplica",
    operationId: "sql.instances.stopReplica",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/instances/{instance}/switchover",
    operationId: "sql.instances.switchover",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/instances/{instance}/truncateLog",
    operationId: "sql.instances.truncateLog",
  },
  {
    method: "DELETE",
    path: "/v1/projects/{project}/instances/{instance}/users",
    operationId: "sql.users.delete",
  },
  { method: "GET", path: "/v1/projects/{project}/instances/{instance}/users", operationId: "sql.users.list" },
  { method: "POST", path: "/v1/projects/{project}/instances/{instance}/users", operationId: "sql.users.insert" },
  { method: "PUT", path: "/v1/projects/{project}/instances/{instance}/users", operationId: "sql.users.update" },
  {
    method: "GET",
    path: "/v1/projects/{project}/instances/{instance}/users/{name}",
    operationId: "sql.users.get",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/instances/{instance}/verifyExternalSyncSettings",
    operationId: "sql.projects.instances.verifyExternalSyncSettings",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/instances/{instance}:generateEphemeralCert",
    operationId: "sql.connect.generateEphemeral",
  },
  { method: "GET", path: "/v1/projects/{project}/operations", operationId: "sql.operations.list" },
  {
    method: "GET",
    path: "/v1/projects/{project}/operations/{operation}",
    operationId: "sql.operations.get",
  },
  {
    method: "POST",
    path: "/v1/projects/{project}/operations/{operation}/cancel",
    operationId: "sql.operations.cancel",
  },
  { method: "GET", path: "/v1/projects/{project}/tiers", operationId: "sql.tiers.list" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON primitive. */
export type JsonPrimitive = string | number | boolean | null;

/** A JSON object returned by or sent to the Cloud SQL Admin API. */
export interface JsonObject {
  [key: string]: JsonValue | undefined;
}

/** Any JSON value. */
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];

/** Common Google API query parameters shared by every operation. */
export interface CommonQuery {
  /** V1 error format (`1` or `2`). */
  xgafv?: "1" | "2";
  /** OAuth access token as a query parameter. */
  accessToken?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota user, an arbitrary string of at most 40 characters. */
  quotaUser?: string;
  /** Upload protocol (`raw` or `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media. */
  uploadType?: string;
}

/** Per-call options merged into every request. */
export interface RequestOptions extends CommonQuery {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /**
   * Single-flight OAuth token provider. Concurrent requests share exactly one
   * in-flight refresh so a token race can never fan out into N refreshes.
   */
  accessTokenProvider?: () => Promise<string>;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Project-scoped path parameters. */
export interface ProjectRef {
  project: string;
}

/** Instance-scoped path parameters. */
export interface InstanceRef extends ProjectRef {
  instance: string;
}

/** Backup-run-scoped path parameters. */
export interface BackupRunRef extends InstanceRef {
  id: string;
}

/** Database-scoped path parameters. */
export interface DatabaseRef extends InstanceRef {
  database: string;
}

/** SSL-certificate-scoped path parameters. */
export interface SslCertRef extends InstanceRef {
  sha1Fingerprint: string;
}

/** User-scoped path parameters. */
export interface UserRef extends InstanceRef {
  name: string;
}

/** Operation-scoped path parameters. */
export interface OperationRef extends ProjectRef {
  operation: string;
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

const DEFAULT_BASE_URL = "https://sqladmin.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Characters that must never appear in a URL, header or path parameter. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** RFC 7230 token grammar for header names. */
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** Dot-segment, encoded dot, backslash and percent-encoded traversal forms. */
const TRAVERSAL = /(?:^|[\/\\])\.\.?(?:[\/\\]|$)|%2e|\\/i;

/** Object keys that can rewrite a prototype chain. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const MAX_PATH_PARAM_LENGTH = 1024;
const MAX_JSON_DEPTH = 32;
const MAX_JSON_NODES = 20_000;

/** True when `key` is safe to use as an own property name. */
function isSafeKey(key: string): boolean {
  return !FORBIDDEN_KEYS.has(key);
}

/** Validate a header name, rejecting CRLF and separator injection. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validate a header value, rejecting CRLF response/request splitting. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value) || CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Return a human readable problem for an unsafe path parameter value, or
 * `null` when the value is safe to percent-encode into a URL path.
 */
export function pathParamProblem(name: string, value: string): string | null {
  if (value.length === 0) {
    return `Empty path parameter: ${name}`;
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    return `Path parameter too long: ${name}`;
  }
  if (CONTROL_CHARS.test(value)) {
    return `Invalid control character in path parameter: ${name}`;
  }
  if (TRAVERSAL.test(value)) {
    return `Path traversal blocked in path parameter: ${name}`;
  }
  return null;
}

/** Percent-encode a path parameter after validating it. */
function encodePathParam(name: string, value: string): string {
  const problem = pathParamProblem(name, value);
  if (problem !== null) {
    throw new Error(problem);
  }
  return encodeURIComponent(value);
}

/** Strip secrets and token-shaped fragments from a message before it escapes. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[] = []): string {
  let out = message;
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  out = out.replace(/\b(Bearer)\s+[^\s,;]+/gi, "$1 [REDACTED]");
  out = out.replace(/\b(access_token|oauth_token|api_key|key)=([^&\s"']+)/gi, "$1=[REDACTED]");
  return out;
}

/** Re-throw an error with secrets removed while preserving its name. */
function redactError(error: unknown, secrets: readonly (string | undefined)[]): Error {
  const message = error instanceof Error ? error.message : String(error);
  const safe = redactSecrets(message, secrets);
  if (error instanceof Error && safe === message) {
    return error;
  }
  const replacement = new Error(safe);
  replacement.name = error instanceof Error ? error.name : "Error";
  return replacement;
}

/**
 * Inspect an untrusted JSON payload for prototype-pollution keys, excessive
 * nesting and oversized node counts. Returns a problem description or `null`.
 * Iterative so hostile deep nesting can never overflow the call stack.
 */
export function inspectJsonPayload(
  value: unknown,
  limits: { maxDepth?: number; maxNodes?: number } = {}
): string | null {
  const maxDepth = limits.maxDepth ?? MAX_JSON_DEPTH;
  const maxNodes = limits.maxNodes ?? MAX_JSON_NODES;
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const node = entry.node;
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (entry.depth > maxDepth) {
      return `Maximum JSON depth of ${maxDepth} exceeded`;
    }
    nodes += 1;
    if (nodes > maxNodes) {
      return `Maximum JSON node count of ${maxNodes} exceeded`;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: entry.depth + 1 });
      }
      continue;
    }
    const record = node as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (!isSafeKey(key)) {
        return `Prototype pollution blocked: forbidden key "${key}"`;
      }
      stack.push({ node: record[key], depth: entry.depth + 1 });
    }
  }
  return null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): JsonValue | undefined {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Cloud SQL Admin API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const instances = await client.listInstances({ project: "my-project" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly fetchFn: FetchLike;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      headers[sanitizeHeaderName(name)] = sanitizeHeaderValue(value);
    }
    this.headers = Object.freeze(headers);
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.tokenProvider = options.accessTokenProvider;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    if (CONTROL_CHARS.test(base)) {
      throw new Error("Invalid base URL: control characters are not allowed");
    }
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username !== "" || baseUrl.password !== "") {
      throw new Error("Credentials in base URL are not allowed");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new Error("Protocol-relative paths are not allowed");
    }
    if (CONTROL_CHARS.test(relative)) {
      throw new Error("Invalid endpoint path");
    }
    if (TRAVERSAL.test(relative)) {
      throw new Error("Path traversal blocked in endpoint path");
    }
    const url = new URL(`${base}${relative}`);
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (!isSafeKey(key)) {
        throw new Error(`Invalid query parameter name: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1/flags` — lists all available database flags. */
  listFlags(params: { databaseVersion?: string } & RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/v1/flags", {}, { databaseVersion: params.databaseVersion }, undefined, params);
  }

  /** `GET /v1/projects/{project}/instances` — lists instances under a project. */
  listInstances(
    params: ProjectRef & { filter?: string; maxResults?: number; pageToken?: string } & RequestOptions
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1/projects/{project}/instances",
      { project: params.project },
      { filter: params.filter, maxResults: params.maxResults, pageToken: params.pageToken },
      undefined,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances` — creates a new Cloud SQL instance. */
  insertInstance(params: ProjectRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances",
      { project: params.project },
      {},
      params.body,
      params
    );
  }

  /** `DELETE /v1/projects/{project}/instances/{instance}` — deletes an instance. */
  deleteInstance(params: InstanceRef & RequestOptions): Promise<JsonObject> {
    return this.request(
      "DELETE",
      "/v1/projects/{project}/instances/{instance}",
      { project: params.project, instance: params.instance },
      {},
      undefined,
      params
    );
  }

  /** `GET /v1/projects/{project}/instances/{instance}` — retrieves an instance. */
  getInstance(params: InstanceRef & RequestOptions): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1/projects/{project}/instances/{instance}",
      { project: params.project, instance: params.instance },
      {},
      undefined,
      params
    );
  }

  /** `PATCH /v1/projects/{project}/instances/{instance}` — partially updates settings. */
  patchInstance(params: InstanceRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "PATCH",
      "/v1/projects/{project}/instances/{instance}",
      { project: params.project, instance: params.instance },
      {},
      params.body,
      params
    );
  }

  /** `PUT /v1/projects/{project}/instances/{instance}` — updates instance settings. */
  updateInstance(params: InstanceRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "PUT",
      "/v1/projects/{project}/instances/{instance}",
      { project: params.project, instance: params.instance },
      {},
      params.body,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/addServerCa` — adds a trusted CA version. */
  addServerCa(params: InstanceRef & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/addServerCa",
      { project: params.project, instance: params.instance },
      {},
      undefined,
      params
    );
  }

  /** `GET /v1/projects/{project}/instances/{instance}/backupRuns` — lists backup runs. */
  listBackupRuns(
    params: InstanceRef & { maxResults?: number; pageToken?: string } & RequestOptions
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1/projects/{project}/instances/{instance}/backupRuns",
      { project: params.project, instance: params.instance },
      { maxResults: params.maxResults, pageToken: params.pageToken },
      undefined,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/backupRuns` — creates an on-demand backup. */
  insertBackupRun(params: InstanceRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/backupRuns",
      { project: params.project, instance: params.instance },
      {},
      params.body,
      params
    );
  }

  /** `DELETE /v1/projects/{project}/instances/{instance}/backupRuns/{id}` — deletes a backup run. */
  deleteBackupRun(params: BackupRunRef & RequestOptions): Promise<JsonObject> {
    return this.request(
      "DELETE",
      "/v1/projects/{project}/instances/{instance}/backupRuns/{id}",
      { project: params.project, instance: params.instance, id: params.id },
      {},
      undefined,
      params
    );
  }

  /** `GET /v1/projects/{project}/instances/{instance}/backupRuns/{id}` — retrieves a backup run. */
  getBackupRun(params: BackupRunRef & RequestOptions): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1/projects/{project}/instances/{instance}/backupRuns/{id}",
      { project: params.project, instance: params.instance, id: params.id },
      {},
      undefined,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/clone` — clones an instance. */
  cloneInstance(params: InstanceRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/clone",
      { project: params.project, instance: params.instance },
      {},
      params.body,
      params
    );
  }

  /** `GET /v1/projects/{project}/instances/{instance}/connectSettings` — retrieves connect settings. */
  getConnectSettings(params: InstanceRef & { readTime?: string } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1/projects/{project}/instances/{instance}/connectSettings",
      { project: params.project, instance: params.instance },
      { readTime: params.readTime },
      undefined,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/createEphemeral` — creates an ephemeral certificate. */
  createEphemeral(params: InstanceRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/createEphemeral",
      { project: params.project, instance: params.instance },
      {},
      params.body,
      params
    );
  }

  /** `GET /v1/projects/{project}/instances/{instance}/databases` — lists databases. */
  listDatabases(params: InstanceRef & RequestOptions): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1/projects/{project}/instances/{instance}/databases",
      { project: params.project, instance: params.instance },
      {},
      undefined,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/databases` — inserts a database. */
  insertDatabase(params: InstanceRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/databases",
      { project: params.project, instance: params.instance },
      {},
      params.body,
      params
    );
  }

  /** `DELETE /v1/projects/{project}/instances/{instance}/databases/{database}` — deletes a database. */
  deleteDatabase(params: DatabaseRef & RequestOptions): Promise<JsonObject> {
    return this.request(
      "DELETE",
      "/v1/projects/{project}/instances/{instance}/databases/{database}",
      { project: params.project, instance: params.instance, database: params.database },
      {},
      undefined,
      params
    );
  }

  /** `GET /v1/projects/{project}/instances/{instance}/databases/{database}` — retrieves a database. */
  getDatabase(params: DatabaseRef & RequestOptions): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1/projects/{project}/instances/{instance}/databases/{database}",
      { project: params.project, instance: params.instance, database: params.database },
      {},
      undefined,
      params
    );
  }

  /** `PATCH /v1/projects/{project}/instances/{instance}/databases/{database}` — partially updates a database. */
  patchDatabase(params: DatabaseRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "PATCH",
      "/v1/projects/{project}/instances/{instance}/databases/{database}",
      { project: params.project, instance: params.instance, database: params.database },
      {},
      params.body,
      params
    );
  }

  /** `PUT /v1/projects/{project}/instances/{instance}/databases/{database}` — updates a database. */
  updateDatabase(params: DatabaseRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "PUT",
      "/v1/projects/{project}/instances/{instance}/databases/{database}",
      { project: params.project, instance: params.instance, database: params.database },
      {},
      params.body,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/demote` — demotes an instance to a read replica. */
  demoteInstance(params: InstanceRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/demote",
      { project: params.project, instance: params.instance },
      {},
      params.body,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/demoteMaster` — demotes a primary instance. */
  demoteMaster(params: InstanceRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/demoteMaster",
      { project: params.project, instance: params.instance },
      {},
      params.body,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/export` — exports instance data. */
  exportInstance(params: InstanceRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/export",
      { project: params.project, instance: params.instance },
      {},
      params.body,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/failover` — initiates a manual failover. */
  failoverInstance(params: InstanceRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/failover",
      { project: params.project, instance: params.instance },
      {},
      params.body,
      params
    );
  }

  /** `GET /v1/projects/{project}/instances/{instance}/getDiskShrinkConfig` — gets disk shrink config. */
  getDiskShrinkConfig(params: InstanceRef & RequestOptions): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1/projects/{project}/instances/{instance}/getDiskShrinkConfig",
      { project: params.project, instance: params.instance },
      {},
      undefined,
      params
    );
  }

  /** `GET /v1/projects/{project}/instances/{instance}/getLatestRecoveryTime` — gets the latest recovery time. */
  getLatestRecoveryTime(params: InstanceRef & RequestOptions): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1/projects/{project}/instances/{instance}/getLatestRecoveryTime",
      { project: params.project, instance: params.instance },
      {},
      undefined,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/import` — imports data into an instance. */
  importInstance(params: InstanceRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/import",
      { project: params.project, instance: params.instance },
      {},
      params.body,
      params
    );
  }

  /** `GET /v1/projects/{project}/instances/{instance}/listServerCas` — lists trusted server CAs. */
  listServerCas(params: InstanceRef & RequestOptions): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1/projects/{project}/instances/{instance}/listServerCas",
      { project: params.project, instance: params.instance },
      {},
      undefined,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/performDiskShrink` — performs a disk shrink. */
  performDiskShrink(params: InstanceRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/performDiskShrink",
      { project: params.project, instance: params.instance },
      {},
      params.body,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/promoteReplica` — promotes a read replica. */
  promoteReplica(params: InstanceRef & { failover?: boolean } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/promoteReplica",
      { project: params.project, instance: params.instance },
      { failover: params.failover },
      undefined,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/reencrypt` — re-encrypts a CMEK instance. */
  reencryptInstance(params: InstanceRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/reencrypt",
      { project: params.project, instance: params.instance },
      {},
      params.body,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/rescheduleMaintenance` — reschedules maintenance. */
  rescheduleMaintenance(params: InstanceRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/rescheduleMaintenance",
      { project: params.project, instance: params.instance },
      {},
      params.body,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/resetReplicaSize` — resets replica size. */
  resetReplicaSize(params: InstanceRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/resetReplicaSize",
      { project: params.project, instance: params.instance },
      {},
      params.body,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/resetSslConfig` — resets the SSL configuration. */
  resetSslConfig(params: InstanceRef & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/resetSslConfig",
      { project: params.project, instance: params.instance },
      {},
      undefined,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/restart` — restarts an instance. */
  restartInstance(params: InstanceRef & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/restart",
      { project: params.project, instance: params.instance },
      {},
      undefined,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/restoreBackup` — restores a backup. */
  restoreBackup(params: InstanceRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/restoreBackup",
      { project: params.project, instance: params.instance },
      {},
      params.body,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/rotateServerCa` — rotates the server certificate. */
  rotateServerCa(params: InstanceRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/rotateServerCa",
      { project: params.project, instance: params.instance },
      {},
      params.body,
      params
    );
  }

  /** `GET /v1/projects/{project}/instances/{instance}/sslCerts` — lists SSL certificates. */
  listSslCerts(params: InstanceRef & RequestOptions): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1/projects/{project}/instances/{instance}/sslCerts",
      { project: params.project, instance: params.instance },
      {},
      undefined,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/sslCerts` — creates an SSL certificate. */
  insertSslCert(params: InstanceRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/sslCerts",
      { project: params.project, instance: params.instance },
      {},
      params.body,
      params
    );
  }

  /** `DELETE /v1/projects/{project}/instances/{instance}/sslCerts/{sha1Fingerprint}` — deletes an SSL cert. */
  deleteSslCert(params: SslCertRef & RequestOptions): Promise<JsonObject> {
    return this.request(
      "DELETE",
      "/v1/projects/{project}/instances/{instance}/sslCerts/{sha1Fingerprint}",
      { project: params.project, instance: params.instance, sha1Fingerprint: params.sha1Fingerprint },
      {},
      undefined,
      params
    );
  }

  /** `GET /v1/projects/{project}/instances/{instance}/sslCerts/{sha1Fingerprint}` — retrieves an SSL cert. */
  getSslCert(params: SslCertRef & RequestOptions): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1/projects/{project}/instances/{instance}/sslCerts/{sha1Fingerprint}",
      { project: params.project, instance: params.instance, sha1Fingerprint: params.sha1Fingerprint },
      {},
      undefined,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/startExternalSync` — starts external sync. */
  startExternalSync(params: InstanceRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/startExternalSync",
      { project: params.project, instance: params.instance },
      {},
      params.body,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/startReplica` — starts replica replication. */
  startReplica(params: InstanceRef & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/startReplica",
      { project: params.project, instance: params.instance },
      {},
      undefined,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/stopReplica` — stops replica replication. */
  stopReplica(params: InstanceRef & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/stopReplica",
      { project: params.project, instance: params.instance },
      {},
      undefined,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/switchover` — switches over to the replica. */
  switchover(params: InstanceRef & { dbTimeout?: string } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/switchover",
      { project: params.project, instance: params.instance },
      { dbTimeout: params.dbTimeout },
      undefined,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/truncateLog` — truncates the query logs. */
  truncateLog(params: InstanceRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/truncateLog",
      { project: params.project, instance: params.instance },
      {},
      params.body,
      params
    );
  }

  /** `DELETE /v1/projects/{project}/instances/{instance}/users` — deletes a user. */
  deleteUser(params: InstanceRef & { host?: string; name?: string } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "DELETE",
      "/v1/projects/{project}/instances/{instance}/users",
      { project: params.project, instance: params.instance },
      { host: params.host, name: params.name },
      undefined,
      params
    );
  }

  /** `GET /v1/projects/{project}/instances/{instance}/users` — lists users. */
  listUsers(params: InstanceRef & RequestOptions): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1/projects/{project}/instances/{instance}/users",
      { project: params.project, instance: params.instance },
      {},
      undefined,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/users` — creates a user. */
  insertUser(params: InstanceRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/users",
      { project: params.project, instance: params.instance },
      {},
      params.body,
      params
    );
  }

  /** `PUT /v1/projects/{project}/instances/{instance}/users` — updates a user. */
  updateUser(params: InstanceRef & { host?: string; name?: string; body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "PUT",
      "/v1/projects/{project}/instances/{instance}/users",
      { project: params.project, instance: params.instance },
      { host: params.host, name: params.name },
      params.body,
      params
    );
  }

  /** `GET /v1/projects/{project}/instances/{instance}/users/{name}` — retrieves a user. */
  getUser(params: UserRef & { host?: string } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1/projects/{project}/instances/{instance}/users/{name}",
      { project: params.project, instance: params.instance, name: params.name },
      { host: params.host },
      undefined,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}/verifyExternalSyncSettings` — verifies sync settings. */
  verifyExternalSyncSettings(params: InstanceRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}/verifyExternalSyncSettings",
      { project: params.project, instance: params.instance },
      {},
      params.body,
      params
    );
  }

  /** `POST /v1/projects/{project}/instances/{instance}:generateEphemeralCert` — generates an ephemeral cert. */
  generateEphemeralCert(params: InstanceRef & { body?: JsonObject } & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/instances/{instance}:generateEphemeralCert",
      { project: params.project, instance: params.instance },
      {},
      params.body,
      params
    );
  }

  /** `GET /v1/projects/{project}/operations` — lists instance operations. */
  listOperations(
    params: ProjectRef & { instance?: string; maxResults?: number; pageToken?: string } & RequestOptions
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1/projects/{project}/operations",
      { project: params.project },
      { instance: params.instance, maxResults: params.maxResults, pageToken: params.pageToken },
      undefined,
      params
    );
  }

  /** `GET /v1/projects/{project}/operations/{operation}` — retrieves an operation. */
  getOperation(params: OperationRef & RequestOptions): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1/projects/{project}/operations/{operation}",
      { project: params.project, operation: params.operation },
      {},
      undefined,
      params
    );
  }

  /** `POST /v1/projects/{project}/operations/{operation}/cancel` — cancels an operation. */
  cancelOperation(params: OperationRef & RequestOptions): Promise<JsonObject> {
    return this.request(
      "POST",
      "/v1/projects/{project}/operations/{operation}/cancel",
      { project: params.project, operation: params.operation },
      {},
      undefined,
      params
    );
  }

  /** `GET /v1/projects/{project}/tiers` — lists available machine types (tiers). */
  listTiers(params: ProjectRef & RequestOptions): Promise<JsonObject> {
    return this.request(
      "GET",
      "/v1/projects/{project}/tiers",
      { project: params.project },
      {},
      undefined,
      params
    );
  }

  private async request<T extends JsonValue | undefined = JsonObject>(
    method: string,
    template: string,
    pathParams: Record<string, string | number>,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
    options: RequestOptions
  ): Promise<T> {
    const path = template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodePathParam(name, String(value));
    });
    const merged: Record<string, QueryValue> = {
      "$.xgafv": options.xgafv,
      access_token: options.accessToken,
      alt: options.alt,
      callback: options.callback,
      fields: options.fields,
      key: options.key ?? this.apiKey,
      oauth_token: options.oauthToken,
      prettyPrint: options.prettyPrint,
      quotaUser: options.quotaUser,
      upload_protocol: options.uploadProtocol,
      uploadType: options.uploadType,
    };
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        merged[key] = value;
      }
    }
    const url = this.buildUrl(path, merged);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    if (payload !== undefined) {
      const problem = inspectJsonPayload(JSON.parse(payload));
      if (problem !== null) {
        throw new Error(problem);
      }
    }
    const secrets = (): (string | undefined)[] => [
      this.accessToken,
      options.accessToken,
      options.oauthToken,
      this.apiKey,
      options.key,
    ];
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const token = await this.resolveToken();
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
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
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`, secrets()),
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
        throw redactError(error, secrets());
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw redactError(lastError, secrets());
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  /**
   * Resolve the bearer token exactly once per concurrent burst: every caller
   * awaits the same in-flight promise, so a refresh race cannot leak or
   * duplicate tokens.
   */
  private resolveToken(): Promise<string> {
    if (!this.tokenProvider) {
      return Promise.resolve(this.accessToken ?? "");
    }
    if (this.pendingToken === null) {
      const provider = this.tokenProvider;
      this.pendingToken = provider()
        .then((token) => {
          this.accessToken = token;
          return token;
        })
        .finally(() => {
          this.pendingToken = null;
        });
    }
    return this.pendingToken;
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
