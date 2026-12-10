/**
 * Zero-dependency TypeScript SDK for the Game Services API (v1beta).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface JsonObject {
  [key: string]: unknown;
}

export interface Empty {
  [key: string]: unknown;
}

export interface Status {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

export interface Operation {
  name?: string;
  metadata?: JsonObject;
  done?: boolean;
  error?: Status;
  response?: JsonObject;
}

export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: JsonObject;
}

export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

export interface ListOperationsResponse {
  operations?: Operation[];
  nextPageToken?: string;
}

export interface Expr {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

export interface Binding {
  role?: string;
  members?: string[];
  condition?: Expr;
  bindingId?: string;
}

export interface AuditLogConfig {
  logType?: string;
  exemptedMembers?: string[];
  ignoreChildExemptions?: boolean;
}

export interface AuditConfig {
  service?: string;
  auditLogConfigs?: AuditLogConfig[];
}

export interface AuthorizationLoggingOptions {
  permissionType?: string;
}

export interface CloudAuditOptions {
  logName?: string;
  authorizationLoggingOptions?: AuthorizationLoggingOptions;
}

export interface CustomField {
  name?: string;
  value?: string;
}

export interface CounterOptions {
  metric?: string;
  field?: string;
  customFields?: CustomField[];
}

export interface DataAccessOptions {
  logMode?: string;
}

export interface LogConfig {
  counter?: CounterOptions;
  dataAccess?: DataAccessOptions;
  cloudAudit?: CloudAuditOptions;
}

export interface Condition {
  op?: string;
  iam?: string;
  sys?: string;
  svc?: string;
  values?: string[];
}

export interface Rule {
  action?: string;
  conditions?: Condition[];
  permissions?: string[];
  in?: string[];
  notIn?: string[];
  logConfig?: LogConfig[];
  description?: string;
}

export interface Policy {
  version?: number;
  bindings?: Binding[];
  auditConfigs?: AuditConfig[];
  rules?: Rule[];
  etag?: string;
}

export type CancelOperationRequest = Record<string, never>;

export interface SetIamPolicyRequest {
  policy?: Policy;
  updateMask?: string;
}

export interface TestIamPermissionsRequest {
  permissions?: string[];
}

export interface TestIamPermissionsResponse {
  permissions?: string[];
}

/** Common Google JSON API system query parameters honoured by every endpoint. */
export interface SystemQueryParams {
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

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  accessToken?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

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

/** 100% manifest of every (METHOD, path) operation in the v1beta OpenAPI document. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: "/v1beta/{name}", operationId: "gameservices.projects.locations.operations.delete" },
  { method: "GET", path: "/v1beta/{name}", operationId: "gameservices.projects.locations.operations.get" },
  { method: "GET", path: "/v1beta/{name}/locations", operationId: "gameservices.projects.locations.list" },
  { method: "GET", path: "/v1beta/{name}/operations", operationId: "gameservices.projects.locations.operations.list" },
  { method: "POST", path: "/v1beta/{name}:cancel", operationId: "gameservices.projects.locations.operations.cancel" },
  { method: "GET", path: "/v1beta/{resource}:getIamPolicy", operationId: "gameservices.projects.locations.gameServerDeployments.getIamPolicy" },
  { method: "POST", path: "/v1beta/{resource}:setIamPolicy", operationId: "gameservices.projects.locations.gameServerDeployments.setIamPolicy" },
  { method: "POST", path: "/v1beta/{resource}:testIamPermissions", operationId: "gameservices.projects.locations.gameServerDeployments.testIamPermissions" },
];

export const DEFAULT_BASE_URL = "https://gameservices.googleapis.com";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodePathSegment(value: string): string {
  if (value.includes("\r") || value.includes("\n")) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (value.split("/").some((part) => part === "..")) {
    throw new Error("Path traversal segment rejected");
  }
  return value
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

type QueryValue = string | number | boolean | undefined | null;

function toQueryValue(value: QueryValue): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  return String(value);
}

function buildUrl(baseUrl: string, path: string, query: Record<string, QueryValue>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    const encoded = toQueryValue(value);
    if (encoded !== undefined) {
      url.searchParams.set(key, encoded);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function systemQuery(params: SystemQueryParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params["$.xgafv"],
    access_token: params.access_token,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauth_token,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.upload_protocol,
    uploadType: params.uploadType,
  };
}

export interface RequestOptions {
  system?: SystemQueryParams;
  signal?: AbortSignal;
}

export interface DeleteOperationParams extends RequestOptions {
  name: string;
}

export interface GetOperationParams extends RequestOptions {
  name: string;
}

export interface ListLocationsParams extends RequestOptions {
  name: string;
  filter?: string;
  includeUnrevealedLocations?: boolean;
  pageSize?: number;
  pageToken?: string;
}

export interface ListOperationsParams extends RequestOptions {
  name: string;
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

export interface CancelOperationParams extends RequestOptions {
  name: string;
  body?: CancelOperationRequest;
}

export interface GetIamPolicyParams extends RequestOptions {
  resource: string;
  requestedPolicyVersion?: number;
}

export interface SetIamPolicyParams extends RequestOptions {
  resource: string;
  body: SetIamPolicyRequest;
}

export interface TestIamPermissionsParams extends RequestOptions {
  resource: string;
  body: TestIamPermissionsRequest;
}

interface RequestDescriptor {
  method: string;
  path: string;
  query: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
}

export class GameServicesClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly accessToken: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.accessToken = options.accessToken;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private async request<T>(descriptor: RequestDescriptor): Promise<T> {
    const url = buildUrl(this.baseUrl, descriptor.path, descriptor.query);
    const serialized = descriptor.body === undefined ? undefined : JSON.stringify(descriptor.body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Accept", "application/json");
      if (serialized !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      if (this.accessToken) {
        headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
      }
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const outerSignal = descriptor.signal;
      const onAbort = (): void => controller.abort();
      if (outerSignal?.aborted) {
        controller.abort();
      } else {
        outerSignal?.addEventListener("abort", onAbort);
      }
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method: descriptor.method,
          headers,
          body: serialized,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        outerSignal?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Deletes a long-running operation (DELETE /v1beta/{name}). */
  async deleteOperation(params: DeleteOperationParams): Promise<Empty> {
    return this.request<Empty>({
      method: "DELETE",
      path: `/v1beta/${encodePathSegment(params.name)}`,
      query: systemQuery(params.system ?? {}),
      signal: params.signal,
    });
  }

  /** Gets the latest state of a long-running operation (GET /v1beta/{name}). */
  async getOperation(params: GetOperationParams): Promise<Operation> {
    return this.request<Operation>({
      method: "GET",
      path: `/v1beta/${encodePathSegment(params.name)}`,
      query: systemQuery(params.system ?? {}),
      signal: params.signal,
    });
  }

  /** Lists information about the supported locations for this service (GET /v1beta/{name}/locations). */
  async listLocations(params: ListLocationsParams): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>({
      method: "GET",
      path: `/v1beta/${encodePathSegment(params.name)}/locations`,
      query: {
        ...systemQuery(params.system ?? {}),
        filter: params.filter,
        includeUnrevealedLocations: params.includeUnrevealedLocations,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      signal: params.signal,
    });
  }

  /** Lists operations that match the specified filter (GET /v1beta/{name}/operations). */
  async listOperations(params: ListOperationsParams): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>({
      method: "GET",
      path: `/v1beta/${encodePathSegment(params.name)}/operations`,
      query: {
        ...systemQuery(params.system ?? {}),
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      signal: params.signal,
    });
  }

  /** Starts asynchronous cancellation on a long-running operation (POST /v1beta/{name}:cancel). */
  async cancelOperation(params: CancelOperationParams): Promise<Empty> {
    return this.request<Empty>({
      method: "POST",
      path: `/v1beta/${encodePathSegment(params.name)}:cancel`,
      query: systemQuery(params.system ?? {}),
      body: params.body ?? {},
      signal: params.signal,
    });
  }

  /** Gets the access control policy for a resource (GET /v1beta/{resource}:getIamPolicy). */
  async getIamPolicy(params: GetIamPolicyParams): Promise<Policy> {
    return this.request<Policy>({
      method: "GET",
      path: `/v1beta/${encodePathSegment(params.resource)}:getIamPolicy`,
      query: {
        ...systemQuery(params.system ?? {}),
        "options.requestedPolicyVersion": params.requestedPolicyVersion,
      },
      signal: params.signal,
    });
  }

  /** Sets the access control policy on the specified resource (POST /v1beta/{resource}:setIamPolicy). */
  async setIamPolicy(params: SetIamPolicyParams): Promise<Policy> {
    return this.request<Policy>({
      method: "POST",
      path: `/v1beta/${encodePathSegment(params.resource)}:setIamPolicy`,
      query: systemQuery(params.system ?? {}),
      body: params.body,
      signal: params.signal,
    });
  }

  /** Returns permissions that a caller has on the specified resource (POST /v1beta/{resource}:testIamPermissions). */
  async testIamPermissions(params: TestIamPermissionsParams): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>({
      method: "POST",
      path: `/v1beta/${encodePathSegment(params.resource)}:testIamPermissions`,
      query: systemQuery(params.system ?? {}),
      body: params.body,
      signal: params.signal,
    });
  }
}

export function createClient(options: ClientOptions = {}): GameServicesClient {
  return new GameServicesClient(options);
}
