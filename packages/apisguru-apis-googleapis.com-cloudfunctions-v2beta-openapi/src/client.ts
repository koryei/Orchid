/**
 * Zero-dependency TypeScript SDK for the Google Cloud Functions API (v2beta).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */
import type {
  FunctionResource,
  GenerateDownloadUrlRequest,
  GenerateDownloadUrlResponse,
  GenerateUploadUrlRequest,
  GenerateUploadUrlResponse,
  ListFunctionsResponse,
  ListLocationsResponse,
  ListOperationsResponse,
  ListRuntimesResponse,
  Operation,
  Policy,
  SetIamPolicyRequest,
  TestIamPermissionsRequest,
  TestIamPermissionsResponse,
} from "./types";

/** Default API origin for Cloud Functions. */
export const DEFAULT_BASE_URL = "https://cloudfunctions.googleapis.com";

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A bearer token, or a (possibly async) provider for one. */
export type AuthToken = string | (() => string | Promise<string>);

/** Configuration for {@link CloudFunctionsClient}. */
export interface CloudFunctionsClientConfig {
  /** API origin, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** OAuth 2.0 access token or a provider function invoked per request. */
  token?: AuthToken;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/5xx/network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
}

/** Per-call overrides. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

/** Query parameters shared by every Google API method. */
export type StandardQuery = {
  /** V1 error format. */
  dollarXgafv?: "1" | "2";
  /** OAuth access token (alternative to the Authorization header). */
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
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Opaque quota identifier (max 40 characters). */
  quotaUser?: string;
  /** Upload protocol for media requests. */
  uploadProtocol?: string;
  /** Legacy upload protocol. */
  uploadType?: string;
};

/** Error thrown for non-2xx responses and malformed payloads. */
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

const EP_DELETE_FUNCTION: EndpointSpec = {
  method: "DELETE",
  path: "/v2beta/{name}",
  operationId: "cloudfunctions.projects.locations.functions.delete",
};

const EP_GET_OPERATION: EndpointSpec = {
  method: "GET",
  path: "/v2beta/{name}",
  operationId: "cloudfunctions.projects.locations.operations.get",
};

const EP_PATCH_FUNCTION: EndpointSpec = {
  method: "PATCH",
  path: "/v2beta/{name}",
  operationId: "cloudfunctions.projects.locations.functions.patch",
};

const EP_LIST_LOCATIONS: EndpointSpec = {
  method: "GET",
  path: "/v2beta/{name}/locations",
  operationId: "cloudfunctions.projects.locations.list",
};

const EP_LIST_OPERATIONS: EndpointSpec = {
  method: "GET",
  path: "/v2beta/{name}/operations",
  operationId: "cloudfunctions.projects.locations.operations.list",
};

const EP_ABORT_UPGRADE: EndpointSpec = {
  method: "POST",
  path: "/v2beta/{name}:abortFunctionUpgrade",
  operationId: "cloudfunctions.projects.locations.functions.abortFunctionUpgrade",
};

const EP_COMMIT_UPGRADE: EndpointSpec = {
  method: "POST",
  path: "/v2beta/{name}:commitFunctionUpgrade",
  operationId: "cloudfunctions.projects.locations.functions.commitFunctionUpgrade",
};

const EP_GENERATE_DOWNLOAD_URL: EndpointSpec = {
  method: "POST",
  path: "/v2beta/{name}:generateDownloadUrl",
  operationId: "cloudfunctions.projects.locations.functions.generateDownloadUrl",
};

const EP_REDIRECT_UPGRADE_TRAFFIC: EndpointSpec = {
  method: "POST",
  path: "/v2beta/{name}:redirectFunctionUpgradeTraffic",
  operationId: "cloudfunctions.projects.locations.functions.redirectFunctionUpgradeTraffic",
};

const EP_ROLLBACK_UPGRADE_TRAFFIC: EndpointSpec = {
  method: "POST",
  path: "/v2beta/{name}:rollbackFunctionUpgradeTraffic",
  operationId: "cloudfunctions.projects.locations.functions.rollbackFunctionUpgradeTraffic",
};

const EP_SETUP_UPGRADE_CONFIG: EndpointSpec = {
  method: "POST",
  path: "/v2beta/{name}:setupFunctionUpgradeConfig",
  operationId: "cloudfunctions.projects.locations.functions.setupFunctionUpgradeConfig",
};

const EP_LIST_FUNCTIONS: EndpointSpec = {
  method: "GET",
  path: "/v2beta/{parent}/functions",
  operationId: "cloudfunctions.projects.locations.functions.list",
};

const EP_CREATE_FUNCTION: EndpointSpec = {
  method: "POST",
  path: "/v2beta/{parent}/functions",
  operationId: "cloudfunctions.projects.locations.functions.create",
};

const EP_GENERATE_UPLOAD_URL: EndpointSpec = {
  method: "POST",
  path: "/v2beta/{parent}/functions:generateUploadUrl",
  operationId: "cloudfunctions.projects.locations.functions.generateUploadUrl",
};

const EP_LIST_RUNTIMES: EndpointSpec = {
  method: "GET",
  path: "/v2beta/{parent}/runtimes",
  operationId: "cloudfunctions.projects.locations.runtimes.list",
};

const EP_GET_IAM_POLICY: EndpointSpec = {
  method: "GET",
  path: "/v2beta/{resource}:getIamPolicy",
  operationId: "cloudfunctions.projects.locations.functions.getIamPolicy",
};

const EP_SET_IAM_POLICY: EndpointSpec = {
  method: "POST",
  path: "/v2beta/{resource}:setIamPolicy",
  operationId: "cloudfunctions.projects.locations.functions.setIamPolicy",
};

const EP_TEST_IAM_PERMISSIONS: EndpointSpec = {
  method: "POST",
  path: "/v2beta/{resource}:testIamPermissions",
  operationId: "cloudfunctions.projects.locations.functions.testIamPermissions",
};

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  EP_DELETE_FUNCTION,
  EP_GET_OPERATION,
  EP_PATCH_FUNCTION,
  EP_LIST_LOCATIONS,
  EP_LIST_OPERATIONS,
  EP_ABORT_UPGRADE,
  EP_COMMIT_UPGRADE,
  EP_GENERATE_DOWNLOAD_URL,
  EP_REDIRECT_UPGRADE_TRAFFIC,
  EP_ROLLBACK_UPGRADE_TRAFFIC,
  EP_SETUP_UPGRADE_CONFIG,
  EP_LIST_FUNCTIONS,
  EP_CREATE_FUNCTION,
  EP_GENERATE_UPLOAD_URL,
  EP_LIST_RUNTIMES,
  EP_GET_IAM_POLICY,
  EP_SET_IAM_POLICY,
  EP_TEST_IAM_PERMISSIONS,
];

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

const STANDARD_QUERY_KEYS: ReadonlyArray<readonly [keyof StandardQuery, string]> = [
  ["dollarXgafv", "$.xgafv"],
  ["accessToken", "access_token"],
  ["alt", "alt"],
  ["callback", "callback"],
  ["fields", "fields"],
  ["key", "key"],
  ["oauthToken", "oauth_token"],
  ["prettyPrint", "prettyPrint"],
  ["quotaUser", "quotaUser"],
  ["uploadProtocol", "upload_protocol"],
  ["uploadType", "uploadType"],
];

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Encodes a Google resource name for use as a path parameter.
 *
 * Resource names are slash-separated identifiers (`projects/p/locations/l/functions/f`),
 * so each segment is encoded individually while the separators are preserved.
 * Traversal, backslashes, control characters and protocol-relative values are rejected.
 */
function encodeResourceName(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.startsWith("/") || raw.includes("\\") || raw.includes("..") || /[\u0000-\u001f]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => {
      if (segment.length === 0) {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function buildQuery(query?: Record<string, unknown>): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [prop, name] of STANDARD_QUERY_KEYS) {
    const value = query[prop];
    if (value !== undefined) params.set(name, String(value));
  }
  for (const [prop, value] of Object.entries(query)) {
    if (STANDARD_QUERY_KEYS.some(([key]) => key === prop)) continue;
    if (value !== undefined && value !== null) params.set(prop, String(value));
  }
  const encoded = params.toString();
  return encoded.length > 0 ? `?${encoded}` : "";
}

function extractErrorMessage(body: unknown): string | undefined {
  if (body && typeof body === "object" && "error" in body) {
    const error = (body as { error?: { message?: unknown } }).error;
    if (error && typeof error.message === "string" && error.message.length > 0) {
      return error.message;
    }
  }
  return undefined;
}

/** Client for the Google Cloud Functions API (v2beta). */
export class CloudFunctionsClient {
  readonly baseUrl: string;
  private readonly config: CloudFunctionsClientConfig;

  constructor(config: CloudFunctionsClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  private async authHeader(): Promise<string | undefined> {
    const token = this.config.token;
    if (!token) return undefined;
    const value = typeof token === "function" ? await token() : token;
    return value.length > 0 ? `Bearer ${value}` : undefined;
  }

  private buildUrl(endpoint: EndpointSpec, pathParams?: Record<string, string | number | boolean>): string {
    const origin = new URL(this.baseUrl);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const resolved = endpoint.path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeResourceName(value);
    });
    const url = new URL(`${this.baseUrl}${resolved}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url.toString();
  }

  /** Execute a single OpenAPI operation with retry, timeout and JSON handling. */
  async request<T>(
    endpoint: EndpointSpec,
    options: RequestOptions & {
      body?: unknown;
      pathParams?: Record<string, string | number | boolean>;
      query?: Record<string, unknown>;
    } = {},
  ): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 50;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 30_000;
    const url = `${this.buildUrl(endpoint, options.pathParams)}${buildQuery(options.query)}`;
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.config.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const auth = await this.authHeader();
      if (auth) headers.set("Authorization", sanitizeHeaderValue(auth));
      if (payload !== undefined) headers.set("Content-Type", "application/json");

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });

      try {
        const response = await fetchFn(url, {
          method: endpoint.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown;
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
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        const message = extractErrorMessage(parsed) ?? `HTTP ${response.status}`;
        throw new ApiError(message, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status) && error.status < 500) {
          throw error;
        }
        if (attempt >= maxRetries) {
          throw error;
        }
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
  }

  /** Deletes a function with the given name from the specified project. */
  deleteFunction(name: string, options?: RequestOptions & { query?: StandardQuery }): Promise<Operation> {
    return this.request<Operation>(EP_DELETE_FUNCTION, { ...options, pathParams: { name } });
  }

  /** Gets the latest state of a long-running operation. */
  getOperation(name: string, options?: RequestOptions & { query?: StandardQuery }): Promise<Operation> {
    return this.request<Operation>(EP_GET_OPERATION, { ...options, pathParams: { name } });
  }

  /** Updates an existing function. */
  patchFunction(
    name: string,
    body: FunctionResource,
    options?: RequestOptions & { query?: StandardQuery & { updateMask?: string } },
  ): Promise<Operation> {
    return this.request<Operation>(EP_PATCH_FUNCTION, { ...options, pathParams: { name }, body });
  }

  /** Lists information about the supported locations for this service. */
  listLocations(
    name: string,
    options?: RequestOptions & {
      query?: StandardQuery & { filter?: string; pageSize?: number; pageToken?: string };
    },
  ): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>(EP_LIST_LOCATIONS, { ...options, pathParams: { name } });
  }

  /** Lists operations that match the specified filter in the request. */
  listOperations(
    name: string,
    options?: RequestOptions & {
      query?: StandardQuery & { filter?: string; pageSize?: number; pageToken?: string };
    },
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(EP_LIST_OPERATIONS, { ...options, pathParams: { name } });
  }

  /** Aborts the generation upgrade process for a function. */
  abortFunctionUpgrade(
    name: string,
    body: Record<string, unknown> = {},
    options?: RequestOptions & { query?: StandardQuery },
  ): Promise<Operation> {
    return this.request<Operation>(EP_ABORT_UPGRADE, { ...options, pathParams: { name }, body });
  }

  /** Finalizes the upgrade after which the function upgrade cannot be rolled back. */
  commitFunctionUpgrade(
    name: string,
    body: Record<string, unknown> = {},
    options?: RequestOptions & { query?: StandardQuery },
  ): Promise<Operation> {
    return this.request<Operation>(EP_COMMIT_UPGRADE, { ...options, pathParams: { name }, body });
  }

  /** Returns a signed URL for downloading deployed function source code. */
  generateDownloadUrl(
    name: string,
    body: GenerateDownloadUrlRequest = {},
    options?: RequestOptions & { query?: StandardQuery },
  ): Promise<GenerateDownloadUrlResponse> {
    return this.request<GenerateDownloadUrlResponse>(EP_GENERATE_DOWNLOAD_URL, {
      ...options,
      pathParams: { name },
      body,
    });
  }

  /** Redirects the traffic target of a function to the 2nd Gen copy. */
  redirectFunctionUpgradeTraffic(
    name: string,
    body: Record<string, unknown> = {},
    options?: RequestOptions & { query?: StandardQuery },
  ): Promise<Operation> {
    return this.request<Operation>(EP_REDIRECT_UPGRADE_TRAFFIC, { ...options, pathParams: { name }, body });
  }

  /** Reverts the traffic target of a function to the original 1st Gen function. */
  rollbackFunctionUpgradeTraffic(
    name: string,
    body: Record<string, unknown> = {},
    options?: RequestOptions & { query?: StandardQuery },
  ): Promise<Operation> {
    return this.request<Operation>(EP_ROLLBACK_UPGRADE_TRAFFIC, { ...options, pathParams: { name }, body });
  }

  /** Creates a 2nd Gen copy of the function configuration. */
  setupFunctionUpgradeConfig(
    name: string,
    body: Record<string, unknown> = {},
    options?: RequestOptions & { query?: StandardQuery },
  ): Promise<Operation> {
    return this.request<Operation>(EP_SETUP_UPGRADE_CONFIG, { ...options, pathParams: { name }, body });
  }

  /** Returns a list of functions that belong to the requested project. */
  listFunctions(
    parent: string,
    options?: RequestOptions & {
      query?: StandardQuery & {
        filter?: string;
        orderBy?: string;
        pageSize?: number;
        pageToken?: string;
      };
    },
  ): Promise<ListFunctionsResponse> {
    return this.request<ListFunctionsResponse>(EP_LIST_FUNCTIONS, { ...options, pathParams: { parent } });
  }

  /** Creates a new function. */
  createFunction(
    parent: string,
    body: FunctionResource,
    options?: RequestOptions & { query?: StandardQuery & { functionId?: string } },
  ): Promise<Operation> {
    return this.request<Operation>(EP_CREATE_FUNCTION, { ...options, pathParams: { parent }, body });
  }

  /** Returns a signed URL for uploading function source code. */
  generateUploadUrl(
    parent: string,
    body: GenerateUploadUrlRequest = {},
    options?: RequestOptions & { query?: StandardQuery },
  ): Promise<GenerateUploadUrlResponse> {
    return this.request<GenerateUploadUrlResponse>(EP_GENERATE_UPLOAD_URL, {
      ...options,
      pathParams: { parent },
      body,
    });
  }

  /** Returns a list of runtimes that are supported for the requested project. */
  listRuntimes(
    parent: string,
    options?: RequestOptions & { query?: StandardQuery & { filter?: string } },
  ): Promise<ListRuntimesResponse> {
    return this.request<ListRuntimesResponse>(EP_LIST_RUNTIMES, { ...options, pathParams: { parent } });
  }

  /** Gets the access control policy for a resource. */
  getIamPolicy(
    resource: string,
    options?: RequestOptions & {
      query?: StandardQuery & { "options.requestedPolicyVersion"?: number };
    },
  ): Promise<Policy> {
    return this.request<Policy>(EP_GET_IAM_POLICY, { ...options, pathParams: { resource } });
  }

  /** Sets the access control policy on the specified resource. */
  setIamPolicy(
    resource: string,
    body: SetIamPolicyRequest,
    options?: RequestOptions & { query?: StandardQuery },
  ): Promise<Policy> {
    return this.request<Policy>(EP_SET_IAM_POLICY, { ...options, pathParams: { resource }, body });
  }

  /** Returns permissions that a caller has on the specified resource. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    options?: RequestOptions & { query?: StandardQuery },
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>(EP_TEST_IAM_PERMISSIONS, {
      ...options,
      pathParams: { resource },
      body,
    });
  }
}

/** Create a {@link CloudFunctionsClient}. */
export function createClient(config: CloudFunctionsClientConfig = {}): CloudFunctionsClient {
  return new CloudFunctionsClient(config);
}
