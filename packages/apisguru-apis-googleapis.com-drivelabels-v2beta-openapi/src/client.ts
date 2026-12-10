/**
 * Zero-dependency TypeScript SDK for the Drive Labels API (v2beta).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `URLSearchParams`,
 * `Headers` and `AbortController`.
 */
import type {
  BatchDeleteLabelPermissionsRequest,
  BatchUpdateLabelPermissionsRequest,
  BatchUpdateLabelPermissionsResponse,
  CommonParams,
  DeltaUpdateLabelRequest,
  DeltaUpdateLabelResponse,
  DisableLabelRequest,
  EmptyMessage,
  EnableLabelRequest,
  Label,
  LabelLimits,
  LabelPermission,
  LabelRole,
  LabelView,
  ListLabelLocksResponse,
  ListLabelPermissionsResponse,
  ListLabelsResponse,
  PublishLabelRequest,
  UpdateLabelCopyModeRequest,
  UserCapabilities,
} from "./types";

/** Default API origin for the Drive Labels API. */
export const DEFAULT_BASE_URL = "https://drivelabels.googleapis.com";

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A bearer token, or a (possibly async) provider for one. */
export type AuthToken = string | (() => string | Promise<string>);

/** Configuration for {@link DriveLabelsClient}. */
export interface ClientConfig {
  /** API origin, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** OAuth bearer token or a provider function invoked per request. */
  accessToken?: AuthToken;
  /** API key, sent as the `key` query parameter. */
  apiKey?: string;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds (default 15000). */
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

/** Parameters accepted by `labels.list`. */
export interface ListLabelsParams extends CommonParams {
  customer?: string;
  languageCode?: string;
  minimumRole?: LabelRole;
  pageSize?: number;
  pageToken?: string;
  publishedOnly?: boolean;
  useAdminAccess?: boolean;
  view?: LabelView;
}

/** Parameters accepted by `labels.create`. */
export interface CreateLabelParams extends CommonParams {
  languageCode?: string;
  useAdminAccess?: boolean;
}

/** Parameters accepted by `limits.getLabel`. */
export interface GetLabelLimitsParams extends CommonParams {
  name: string;
}

/** Parameters accepted by the single-label operations on `{name}`. */
export interface LabelNameParams extends CommonParams {
  name: string;
  useAdminAccess?: boolean;
  view?: LabelView;
  languageCode?: string;
}

/** Parameters accepted by `labels.revisions.permissions.delete`. */
export interface DeleteLabelPermissionParams extends CommonParams {
  name: string;
  useAdminAccess?: boolean;
  writeControlRequiredRevisionId?: string;
}

/** Parameters accepted by the `{parent}` collection operations. */
export interface ParentParams extends CommonParams {
  parent: string;
  pageSize?: number;
  pageToken?: string;
  useAdminAccess?: boolean;
}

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

const EP_LABELS_LIST: EndpointSpec = { method: "GET", path: "/v2beta/labels", operationId: "drivelabels.labels.list" };
const EP_LABELS_CREATE: EndpointSpec = {
  method: "POST",
  path: "/v2beta/labels",
  operationId: "drivelabels.labels.create",
};
const EP_LIMITS_GET_LABEL: EndpointSpec = {
  method: "GET",
  path: "/v2beta/limits/label",
  operationId: "drivelabels.limits.getLabel",
};
const EP_PERMISSION_DELETE: EndpointSpec = {
  method: "DELETE",
  path: "/v2beta/{name}",
  operationId: "drivelabels.labels.revisions.permissions.delete",
};
const EP_USER_CAPABILITIES: EndpointSpec = {
  method: "GET",
  path: "/v2beta/{name}",
  operationId: "drivelabels.users.getCapabilities",
};
const EP_LABEL_DELTA: EndpointSpec = {
  method: "POST",
  path: "/v2beta/{name}:delta",
  operationId: "drivelabels.labels.delta",
};
const EP_LABEL_DISABLE: EndpointSpec = {
  method: "POST",
  path: "/v2beta/{name}:disable",
  operationId: "drivelabels.labels.disable",
};
const EP_LABEL_ENABLE: EndpointSpec = {
  method: "POST",
  path: "/v2beta/{name}:enable",
  operationId: "drivelabels.labels.enable",
};
const EP_LABEL_PUBLISH: EndpointSpec = {
  method: "POST",
  path: "/v2beta/{name}:publish",
  operationId: "drivelabels.labels.publish",
};
const EP_LABEL_UPDATE_COPY_MODE: EndpointSpec = {
  method: "POST",
  path: "/v2beta/{name}:updateLabelCopyMode",
  operationId: "drivelabels.labels.updateLabelCopyMode",
};
const EP_LOCKS_LIST: EndpointSpec = {
  method: "GET",
  path: "/v2beta/{parent}/locks",
  operationId: "drivelabels.labels.revisions.locks.list",
};
const EP_PERMISSIONS_LIST: EndpointSpec = {
  method: "GET",
  path: "/v2beta/{parent}/permissions",
  operationId: "drivelabels.labels.revisions.permissions.list",
};
const EP_PERMISSIONS_UPDATE: EndpointSpec = {
  method: "PATCH",
  path: "/v2beta/{parent}/permissions",
  operationId: "drivelabels.labels.revisions.updatePermissions",
};
const EP_PERMISSIONS_CREATE: EndpointSpec = {
  method: "POST",
  path: "/v2beta/{parent}/permissions",
  operationId: "drivelabels.labels.revisions.permissions.create",
};
const EP_PERMISSIONS_BATCH_DELETE: EndpointSpec = {
  method: "POST",
  path: "/v2beta/{parent}/permissions:batchDelete",
  operationId: "drivelabels.labels.revisions.permissions.batchDelete",
};
const EP_PERMISSIONS_BATCH_UPDATE: EndpointSpec = {
  method: "POST",
  path: "/v2beta/{parent}/permissions:batchUpdate",
  operationId: "drivelabels.labels.revisions.permissions.batchUpdate",
};

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  EP_LABELS_LIST,
  EP_LABELS_CREATE,
  EP_LIMITS_GET_LABEL,
  EP_PERMISSION_DELETE,
  EP_USER_CAPABILITIES,
  EP_LABEL_DELTA,
  EP_LABEL_DISABLE,
  EP_LABEL_ENABLE,
  EP_LABEL_PUBLISH,
  EP_LABEL_UPDATE_COPY_MODE,
  EP_LOCKS_LIST,
  EP_PERMISSIONS_LIST,
  EP_PERMISSIONS_UPDATE,
  EP_PERMISSIONS_CREATE,
  EP_PERMISSIONS_BATCH_DELETE,
  EP_PERMISSIONS_BATCH_UPDATE,
];

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

const QUERY_ALIASES: Record<string, string> = { dollarXgafv: "$.xgafv" };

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
 * Encodes a Google-style resource name into a URL path.
 * Each segment is percent-encoded and traversal segments are rejected.
 */
function encodeResourceName(value: string): string {
  const segments = value.split("/").filter((segment) => segment.length > 0);
  if (segments.length === 0) {
    throw new Error("Empty path parameter");
  }
  return segments
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error(`Unsafe path parameter: ${value}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function serializeQuery(source: object | undefined): URLSearchParams {
  const search = new URLSearchParams();
  if (!source) return search;
  for (const [key, value] of Object.entries(source as Record<string, unknown>)) {
    if (value === undefined || value === null) continue;
    search.append(QUERY_ALIASES[key] ?? key, String(value));
  }
  return search;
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

/** Client for the Drive Labels API (v2beta). */
export class DriveLabelsClient {
  readonly baseUrl: string;
  private readonly config: ClientConfig;

  constructor(config: ClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  private async authHeader(): Promise<string | undefined> {
    const token = this.config.accessToken;
    if (!token) return undefined;
    const value = typeof token === "function" ? await token() : token;
    return value.length > 0 ? `Bearer ${value}` : undefined;
  }

  private buildUrl(
    endpoint: EndpointSpec,
    pathParams?: Record<string, string | number | boolean>,
    query?: object,
  ): string {
    const origin = new URL(this.baseUrl);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const resolved = endpoint.path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeResourceName(String(value));
    });
    const url = new URL(`${this.baseUrl}${resolved}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const search = serializeQuery(query);
    if (this.config.apiKey) {
      search.set("key", this.config.apiKey);
    }
    const queryString = search.toString();
    if (queryString.length > 0) {
      url.search = queryString;
    }
    return url.toString();
  }

  /** Executes a single OpenAPI operation with retry, timeout and JSON handling. */
  async request<T>(
    endpoint: EndpointSpec,
    options: RequestOptions & {
      query?: object;
      body?: unknown;
      pathParams?: Record<string, string | number | boolean>;
    } = {},
  ): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 50;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 15000;
    const url = this.buildUrl(endpoint, options.pathParams, options.query);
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
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        const message = extractErrorMessage(parsed) ?? `HTTP ${response.status}`;
        throw new ApiError(message, response.status, parsed);
      } catch (error) {
        const retryable = !(error instanceof ApiError) || RETRYABLE_STATUS.has(error.status) || error.status >= 500;
        if (!retryable || attempt >= maxRetries) {
          throw error;
        }
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
  }

  /** Lists Labels within a customer. */
  listLabels(params: ListLabelsParams = {}, options: RequestOptions = {}): Promise<ListLabelsResponse> {
    return this.request<ListLabelsResponse>(EP_LABELS_LIST, { ...options, query: params });
  }

  /** Creates a new Label. */
  createLabel(body: Label, params: CreateLabelParams = {}, options: RequestOptions = {}): Promise<Label> {
    return this.request<Label>(EP_LABELS_CREATE, { ...options, query: params, body });
  }

  /** Gets the constraints on the structure of a Label. */
  getLabelLimits(params: GetLabelLimitsParams, options: RequestOptions = {}): Promise<LabelLimits> {
    return this.request<LabelLimits>(EP_LIMITS_GET_LABEL, { ...options, query: params });
  }

  /** Deletes a Label's permission. */
  deleteLabelPermission(params: DeleteLabelPermissionParams, options: RequestOptions = {}): Promise<EmptyMessage> {
    const { name, writeControlRequiredRevisionId, ...query } = params;
    return this.request<EmptyMessage>(EP_PERMISSION_DELETE, {
      ...options,
      pathParams: { name },
      query: writeControlRequiredRevisionId
        ? { ...query, "writeControl.requiredRevisionId": writeControlRequiredRevisionId }
        : query,
    });
  }

  /** Gets the user capabilities. */
  getUserCapabilities(params: LabelNameParams, options: RequestOptions = {}): Promise<UserCapabilities> {
    const { name, ...query } = params;
    return this.request<UserCapabilities>(EP_USER_CAPABILITIES, {
      ...options,
      pathParams: { name },
      query,
    });
  }

  /** Applies a set of updates to a Label, producing a new draft revision. */
  deltaUpdateLabel(
    params: LabelNameParams,
    body: DeltaUpdateLabelRequest,
    options: RequestOptions = {},
  ): Promise<DeltaUpdateLabelResponse> {
    const { name, ...query } = params;
    return this.request<DeltaUpdateLabelResponse>(EP_LABEL_DELTA, {
      ...options,
      pathParams: { name },
      query,
      body,
    });
  }

  /** Disables a published Label. */
  disableLabel(params: LabelNameParams, body: DisableLabelRequest = {}, options: RequestOptions = {}): Promise<Label> {
    const { name, ...query } = params;
    return this.request<Label>(EP_LABEL_DISABLE, { ...options, pathParams: { name }, query, body });
  }

  /** Enables a disabled Label and restores its published state. */
  enableLabel(params: LabelNameParams, body: EnableLabelRequest = {}, options: RequestOptions = {}): Promise<Label> {
    const { name, ...query } = params;
    return this.request<Label>(EP_LABEL_ENABLE, { ...options, pathParams: { name }, query, body });
  }

  /** Publishes all draft changes to the Label. */
  publishLabel(params: LabelNameParams, body: PublishLabelRequest = {}, options: RequestOptions = {}): Promise<Label> {
    const { name, ...query } = params;
    return this.request<Label>(EP_LABEL_PUBLISH, { ...options, pathParams: { name }, query, body });
  }

  /** Updates a Label's copy mode. */
  updateLabelCopyMode(
    params: LabelNameParams,
    body: UpdateLabelCopyModeRequest,
    options: RequestOptions = {},
  ): Promise<Label> {
    const { name, ...query } = params;
    return this.request<Label>(EP_LABEL_UPDATE_COPY_MODE, {
      ...options,
      pathParams: { name },
      query,
      body,
    });
  }

  /** Lists the Label locks on a Label. */
  listLabelLocks(params: ParentParams, options: RequestOptions = {}): Promise<ListLabelLocksResponse> {
    const { parent, ...query } = params;
    return this.request<ListLabelLocksResponse>(EP_LOCKS_LIST, {
      ...options,
      pathParams: { parent },
      query,
    });
  }

  /** Lists a Label's permissions. */
  listLabelPermissions(params: ParentParams, options: RequestOptions = {}): Promise<ListLabelPermissionsResponse> {
    const { parent, ...query } = params;
    return this.request<ListLabelPermissionsResponse>(EP_PERMISSIONS_LIST, {
      ...options,
      pathParams: { parent },
      query,
    });
  }

  /** Updates a Label's permissions (PATCH). */
  updateLabelPermissions(
    params: ParentParams,
    body: LabelPermission,
    options: RequestOptions = {},
  ): Promise<LabelPermission> {
    const { parent, ...query } = params;
    return this.request<LabelPermission>(EP_PERMISSIONS_UPDATE, {
      ...options,
      pathParams: { parent },
      query,
      body,
    });
  }

  /** Creates or updates a Label permission (POST). */
  createLabelPermission(
    params: ParentParams,
    body: LabelPermission,
    options: RequestOptions = {},
  ): Promise<LabelPermission> {
    const { parent, ...query } = params;
    return this.request<LabelPermission>(EP_PERMISSIONS_CREATE, {
      ...options,
      pathParams: { parent },
      query,
      body,
    });
  }

  /** Deletes one or more Label permissions. */
  batchDeleteLabelPermissions(
    params: ParentParams,
    body: BatchDeleteLabelPermissionsRequest,
    options: RequestOptions = {},
  ): Promise<EmptyMessage> {
    const { parent, ...query } = params;
    return this.request<EmptyMessage>(EP_PERMISSIONS_BATCH_DELETE, {
      ...options,
      pathParams: { parent },
      query,
      body,
    });
  }

  /** Updates one or more Label permissions. */
  batchUpdateLabelPermissions(
    params: ParentParams,
    body: BatchUpdateLabelPermissionsRequest,
    options: RequestOptions = {},
  ): Promise<BatchUpdateLabelPermissionsResponse> {
    const { parent, ...query } = params;
    return this.request<BatchUpdateLabelPermissionsResponse>(EP_PERMISSIONS_BATCH_UPDATE, {
      ...options,
      pathParams: { parent },
      query,
      body,
    });
  }
}

/** Create a {@link DriveLabelsClient}. */
export function createClient(config: ClientConfig = {}): DriveLabelsClient {
  return new DriveLabelsClient(config);
}
