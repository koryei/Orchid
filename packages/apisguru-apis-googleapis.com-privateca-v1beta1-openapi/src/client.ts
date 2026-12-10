/**
 * Zero-dependency TypeScript SDK for the Google Cloud Certificate Authority
 * Service API (privateca v1beta1).
 *
 * Transport is built only on Web Standards: fetch, URL, URLSearchParams,
 * Headers and AbortController.
 */

/** Loose JSON object shape used for free-form Google payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Query parameters accepted by the resource endpoints. */
export type QueryParams = Record<string, string | number | boolean | undefined>;

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link PrivateCaClient}. */
export interface PrivateCaClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  accessToken?: string;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Google Cloud "Empty" message. */
export interface Empty extends JsonObject {
  [key: string]: unknown;
}

/** Google Cloud "Status" message. */
export interface Status extends JsonObject {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

/** Google Cloud long-running operation. */
export interface Operation extends JsonObject {
  name?: string;
  metadata?: JsonObject;
  done?: boolean;
  error?: Status;
  response?: JsonObject;
}

/** Google Cloud location resource. */
export interface Location extends JsonObject {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: JsonObject;
}

/** Response message for Locations.ListLocations. */
export interface ListLocationsResponse extends JsonObject {
  locations?: Location[];
  nextPageToken?: string;
}

/** Response message for Operations.ListOperations. */
export interface ListOperationsResponse extends JsonObject {
  operations?: Operation[];
  nextPageToken?: string;
}

/** Represents a textual expression in CEL syntax. */
export interface Expr extends JsonObject {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

/** Associates members with a role. */
export interface Binding extends JsonObject {
  role?: string;
  members?: string[];
  condition?: Expr;
}

/** Provides the configuration for logging a type of permissions. */
export interface AuditLogConfig extends JsonObject {
  logType?: "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ";
  exemptedMembers?: string[];
}

/** Specifies the audit configuration for a service. */
export interface AuditConfig extends JsonObject {
  service?: string;
  auditLogConfigs?: AuditLogConfig[];
}

/** An Identity and Access Management policy. */
export interface Policy extends JsonObject {
  version?: number;
  bindings?: Binding[];
  auditConfigs?: AuditConfig[];
  etag?: string;
}

/** The request message for Operations.CancelOperation. */
export interface CancelOperationRequest extends JsonObject {
  [key: string]: unknown;
}

/** Request message for `SetIamPolicy` method. */
export interface SetIamPolicyRequest extends JsonObject {
  policy?: Policy;
  updateMask?: string;
}

/** Request message for `TestIamPermissions` method. */
export interface TestIamPermissionsRequest extends JsonObject {
  permissions?: string[];
}

/** Response message for `TestIamPermissions` method. */
export interface TestIamPermissionsResponse extends JsonObject {
  permissions?: string[];
}

/** Query parameters for the list endpoints. */
export interface ListParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters for `getIamPolicy`. */
export interface GetIamPolicyParams {
  requestedPolicyVersion?: number;
}

/** Error thrown for every non-2xx response. */
export class PrivateCaApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "PrivateCaApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default API origin taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://privateca.googleapis.com";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const FORBIDDEN_SEGMENTS = new Set([".", ".."]);

function encodePathValue(value: string): string {
  const segments = value.split("/");
  for (const segment of segments) {
    if (FORBIDDEN_SEGMENTS.has(segment)) {
      throw new Error("Refusing to build a URL containing path traversal segments");
    }
    if (/[\r\n]/.test(segment)) {
      throw new Error("Refusing to build a URL containing control characters");
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 25 * 2 ** attempt;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "privateca.projects.locations.operations.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "privateca.projects.locations.operations.get" },
  { method: "GET", path: "/v1beta1/{name}/locations", operationId: "privateca.projects.locations.list" },
  { method: "GET", path: "/v1beta1/{name}/operations", operationId: "privateca.projects.locations.operations.list" },
  { method: "POST", path: "/v1beta1/{name}:cancel", operationId: "privateca.projects.locations.operations.cancel" },
  {
    method: "GET",
    path: "/v1beta1/{resource}:getIamPolicy",
    operationId: "privateca.projects.locations.reusableConfigs.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta1/{resource}:setIamPolicy",
    operationId: "privateca.projects.locations.reusableConfigs.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta1/{resource}:testIamPermissions",
    operationId: "privateca.projects.locations.reusableConfigs.testIamPermissions",
  },
] as const;

/** Union of the endpoint descriptors above. */
export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

interface RequestInit {
  body?: unknown;
  query?: QueryParams;
  options?: RequestOptions;
}

/**
 * Client for the Certificate Authority Service API v1beta1.
 *
 * All transport concerns (timeouts, abort signals, retry with backoff) live in
 * one place so each endpoint method stays a one-liner.
 */
export class PrivateCaClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: PrivateCaClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = {
      Accept: "application/json",
      ...(config.accessToken === undefined
        ? {}
        : { Authorization: `Bearer ${config.accessToken}` }),
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(method: string, path: string, init: RequestInit = {}): Promise<T> {
    const url = this.buildUrl(path, init.query);
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    const external = init.options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(init.options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          ...(payload === undefined ? {} : { body: payload }),
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new PrivateCaApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof PrivateCaApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  deleteOperation(name: string, options?: RequestOptions): Promise<Empty> {
    return this.request<Empty>("DELETE", `/v1beta1/${encodePathValue(name)}`, { options });
  }

  getOperation(name: string, options?: RequestOptions): Promise<Operation> {
    return this.request<Operation>("GET", `/v1beta1/${encodePathValue(name)}`, { options });
  }

  listLocations(
    name: string,
    params: ListParams = {},
    options?: RequestOptions
  ): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>(
      "GET",
      `/v1beta1/${encodePathValue(name)}/locations`,
      {
        query: { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
        options,
      }
    );
  }

  listOperations(
    name: string,
    params: ListParams = {},
    options?: RequestOptions
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      `/v1beta1/${encodePathValue(name)}/operations`,
      {
        query: { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
        options,
      }
    );
  }

  cancelOperation(
    name: string,
    body?: CancelOperationRequest,
    options?: RequestOptions
  ): Promise<Empty> {
    return this.request<Empty>("POST", `/v1beta1/${encodePathValue(name)}:cancel`, {
      body: body ?? {},
      options,
    });
  }

  getIamPolicy(
    resource: string,
    params: GetIamPolicyParams = {},
    options?: RequestOptions
  ): Promise<Policy> {
    return this.request<Policy>("GET", `/v1beta1/${encodePathValue(resource)}:getIamPolicy`, {
      query: { "options.requestedPolicyVersion": params.requestedPolicyVersion },
      options,
    });
  }

  setIamPolicy(
    resource: string,
    body: SetIamPolicyRequest,
    options?: RequestOptions
  ): Promise<Policy> {
    return this.request<Policy>("POST", `/v1beta1/${encodePathValue(resource)}:setIamPolicy`, {
      body,
      options,
    });
  }

  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    options?: RequestOptions
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>(
      "POST",
      `/v1beta1/${encodePathValue(resource)}:testIamPermissions`,
      { body, options }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: PrivateCaClientConfig = {}): PrivateCaClient {
  return new PrivateCaClient(config);
}
