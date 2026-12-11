/**
 * Zero-dependency TypeScript SDK for the Azure Resource Management API
 * (`apisguru-apis-azure.com-resources-2019-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL` and `AbortController`.
 * Operations live in the table of {@link GROUPS}; one generic request function
 * does the HTTP work and the typed methods are generated from that table.
 */
import { linkAbort } from "./abort";
import { GROUPS } from "./endpoints";
import { fillPath } from "./path";
import type {
  ClientOptions,
  Deployment,
  DeploymentExtended,
  DeploymentExportResult,
  DeploymentListResult,
  DeploymentOperation,
  DeploymentOperationOptions,
  DeploymentOperationsListResult,
  DeploymentOptions,
  DeploymentValidateResult,
  ExportTemplateRequest,
  FetchLike,
  GenericResource,
  JsonObject,
  ListOptions,
  MoveResourcesOptions,
  NestedResourceOptions,
  OperationListResult,
  ProviderListResult,
  ProviderOptions,
  QueryValue,
  RequestOptions,
  ResourceGroup,
  ResourceGroupDeploymentOperationOptions,
  ResourceGroupDeploymentOptions,
  ResourceGroupExportResult,
  ResourceGroupListResult,
  ResourceGroupOptions,
  ResourceGroupPatchable,
  ResourceIdOptions,
  ResourceListResult,
  ResourcesMoveInfo,
  SubscriptionOptions,
  TagDetails,
  TagOptions,
  TagValue,
  TagValueOptions,
  TagsListResult,
  TemplateHashResult,
} from "./types";

export type * from "./types";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** One flattened table entry: an operation plus its body flag. */
interface Row {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly body: boolean;
}

const ROWS: readonly Row[] = GROUPS.flatMap(([path, ops]) =>
  ops.map(([method, operationId, body]) => ({ method, path, operationId, body: body === 1 }))
);

/** Public method name of an operation id (`ResourceGroups_Get` -> `resourceGroupsGet`). */
const methodName = (operationId: string): string =>
  operationId.charAt(0).toLowerCase() + operationId.slice(1).replace(/_/g, "");

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map((row) => ({
  method: row.method,
  path: row.path,
  operationId: row.operationId,
}));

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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-03-01";
const RETRYABLE = new Set([429, 502, 503, 504]);
/** Keys that can pollute object prototypes when merged. */
const BAD_KEYS = new Set(["__proto__", "constructor", "prototype"]);
/** Query fields a row forwards, sent as OData `$`-prefixed parameters. */
const QUERY_FIELDS = ["filter", "expand", "top"];
const CONTROL = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,128}$/;
const MAX_HEADER_LENGTH = 8192;
const MAX_PAYLOAD_DEPTH = 64;

function noControls(value: string, label: string): void {
  if (CONTROL.test(value)) {
    throw new Error(`Invalid control character in ${label}`);
  }
}

function headerName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function headerValue(value: string): string {
  noControls(value, "header value");
  if (value.length > MAX_HEADER_LENGTH) {
    throw new Error("Header value too long");
  }
  return value;
}

function safeQuery(name: string, value: string): void {
  if (BAD_KEYS.has(name)) {
    throw new Error(`Unsafe query parameter: ${name}`);
  }
  noControls(name, "query parameter name");
  noControls(value, `query parameter ${name}`);
}

/** Reject prototype-polluting keys and unbounded nesting before serialisation. */
function safePayload(value: unknown, depth: number): void {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      safePayload(item, depth + 1);
    }
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (BAD_KEYS.has(key)) {
      throw new Error(`Unsafe object key: ${key}`);
    }
    safePayload(record[key], depth + 1);
  }
}

function redact(message: string, secret: string | undefined): string {
  return secret === undefined || secret.length === 0 ? message : message.split(secret).join("[redacted]");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for the Azure Resource Management API.
 *
 * Every method is generated from {@link ROWS}: the row supplies the HTTP
 * method, the path template and the body flag, while {@link request} does the
 * actual work.
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.tokenProvider = options.tokenProvider;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const self = this as unknown as Record<string, unknown>;
    for (const row of ROWS) {
      self[methodName(row.operationId)] = async (...args: unknown[]): Promise<unknown> => {
        const given = (row.body ? args[1] : args[0]) as Record<string, unknown> | undefined;
        const result = await this.dispatch(row, row.body ? args[0] : undefined, given ?? {});
        return row.method === "HEAD" ? true : result;
      };
    }
  }

  /** Build a same-origin URL for an endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username.length > 0 || baseUrl.password.length > 0) {
      throw new Error("Credentials in base URL are not allowed");
    }
    const url = new URL(`${base}/${path.replace(/^\/+/, "")}`);
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        safeQuery(key, String(value));
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Resolve the bearer token, sharing one in-flight refresh across callers. */
  private resolveToken(): Promise<string | undefined> {
    if (this.token !== undefined) {
      return Promise.resolve(this.token);
    }
    if (this.tokenProvider === undefined) {
      return Promise.resolve(undefined);
    }
    if (this.pendingToken === null) {
      this.pendingToken = this.tokenProvider().then(
        (fresh) => {
          this.pendingToken = null;
          return fresh;
        },
        (error: unknown) => {
          this.pendingToken = null;
          throw error;
        }
      );
    }
    return this.pendingToken;
  }

  /** Execute one row: path parameters, forwarded query values and body. */
  private dispatch(row: Row, body: unknown, options: Record<string, unknown>): Promise<unknown> {
    const query: Record<string, QueryValue> = {};
    for (const field of QUERY_FIELDS) {
      const value = options[field];
      if (typeof value === "string" || typeof value === "number") {
        query[`$${field}`] = value;
      }
    }
    const apiVersion = options["apiVersion"];
    return this.request(row.method, row.path, {
      path: { ...options, subscriptionId: options["subscriptionId"] ?? this.subscriptionId },
      query,
      body,
      signal: options["signal"] as AbortSignal | undefined,
      apiVersion: typeof apiVersion === "string" ? apiVersion : undefined,
    });
  }

  /** One generic request: path filling, query, auth, retries and timeouts. */
  async request<T>(
    method: string,
    template: string,
    options: {
      path?: Record<string, unknown>;
      query?: Record<string, QueryValue>;
      body?: unknown;
      signal?: AbortSignal;
      apiVersion?: string;
    } = {}
  ): Promise<T> {
    const path = fillPath(template, options.path ?? {});
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion, ...(options.query ?? {}) });
    const hasBody = options.body !== undefined;
    if (hasBody) {
      safePayload(options.body, 0);
    }
    const token = await this.resolveToken();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const detach = linkAbort(options.signal, controller);
      try {
        const headers: Record<string, string> = {};
        for (const [key, value] of Object.entries(this.headers)) {
          headers[headerName(key)] = headerValue(value);
        }
        headers["Accept"] = "application/json";
        if (token !== undefined) {
          headers["Authorization"] = `Bearer ${headerValue(token)}`;
        }
        if (hasBody) {
          headers["Content-Type"] = "application/json";
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (hasBody) {
          init.body = JSON.stringify(options.body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown;
        try {
          parsed = text.length === 0 ? undefined : JSON.parse(text);
        } catch {
          if (response.ok) {
            throw new ApiError("Malformed JSON response", 200, text);
          }
          parsed = text;
        }

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(
            Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * (attempt + 1)
          );
          continue;
        }
        throw new ApiError(redact(`HTTP ${response.status} for ${method} ${path}`, token), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error && token !== undefined) {
          throw new Error(redact(error.message, token));
        }
        throw error;
      } finally {
        clearTimeout(timer);
        detach();
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Typed signatures of every generated method, merged into {@link OrchidClient}. */
export interface OrchidClient {
  deploymentsCalculateTemplateHash(template: JsonObject, options?: RequestOptions): Promise<TemplateHashResult>;
  operationsList(options?: RequestOptions): Promise<OperationListResult>;
  providersList(options?: ListOptions): Promise<ProviderListResult>;
  deploymentsListAtSubscriptionScope(options?: ListOptions): Promise<DeploymentListResult>;
  deploymentsDeleteAtSubscriptionScope(options: DeploymentOptions): Promise<void>;
  deploymentsGetAtSubscriptionScope(options: DeploymentOptions): Promise<DeploymentExtended>;
  deploymentsCheckExistenceAtSubscriptionScope(options: DeploymentOptions): Promise<boolean>;
  deploymentsCreateOrUpdateAtSubscriptionScope(parameters: Deployment, options: DeploymentOptions): Promise<DeploymentExtended>;
  deploymentsCancelAtSubscriptionScope(options: DeploymentOptions): Promise<void>;
  deploymentsExportTemplateAtSubscriptionScope(options: DeploymentOptions): Promise<DeploymentExportResult>;
  deploymentOperationsListAtSubscriptionScope(options: DeploymentOptions & { top?: number }): Promise<DeploymentOperationsListResult>;
  deploymentOperationsGetAtSubscriptionScope(options: DeploymentOperationOptions): Promise<DeploymentOperation>;
  deploymentsValidateAtSubscriptionScope(parameters: Deployment, options: DeploymentOptions): Promise<DeploymentValidateResult>;
  providersGet(options: ProviderOptions): Promise<JsonObject>;
  providersRegister(options: ProviderOptions): Promise<JsonObject>;
  providersUnregister(options: ProviderOptions): Promise<JsonObject>;
  resourcesListByResourceGroup(options: ResourceGroupOptions & { filter?: string; expand?: string; top?: number }): Promise<ResourceListResult>;
  resourcesMoveResources(parameters: ResourcesMoveInfo, options: MoveResourcesOptions): Promise<void>;
  resourcesValidateMoveResources(parameters: ResourcesMoveInfo, options: MoveResourcesOptions): Promise<void>;
  resourceGroupsList(options?: ListOptions): Promise<ResourceGroupListResult>;
  resourceGroupsDelete(options: ResourceGroupOptions): Promise<void>;
  resourceGroupsGet(options: ResourceGroupOptions): Promise<ResourceGroup>;
  resourceGroupsCheckExistence(options: ResourceGroupOptions): Promise<boolean>;
  resourceGroupsUpdate(parameters: ResourceGroupPatchable, options: ResourceGroupOptions): Promise<ResourceGroup>;
  resourceGroupsCreateOrUpdate(parameters: ResourceGroup, options: ResourceGroupOptions): Promise<ResourceGroup>;
  deploymentOperationsList(options: ResourceGroupDeploymentOptions & { top?: number }): Promise<DeploymentOperationsListResult>;
  deploymentOperationsGet(options: ResourceGroupDeploymentOperationOptions): Promise<DeploymentOperation>;
  resourceGroupsExportTemplate(parameters: ExportTemplateRequest, options: ResourceGroupOptions): Promise<ResourceGroupExportResult>;
  deploymentsListByResourceGroup(options: ResourceGroupOptions & { filter?: string; top?: number }): Promise<DeploymentListResult>;
  deploymentsDelete(options: ResourceGroupDeploymentOptions): Promise<void>;
  deploymentsGet(options: ResourceGroupDeploymentOptions): Promise<DeploymentExtended>;
  deploymentsCheckExistence(options: ResourceGroupDeploymentOptions): Promise<boolean>;
  deploymentsCreateOrUpdate(parameters: Deployment, options: ResourceGroupDeploymentOptions): Promise<DeploymentExtended>;
  deploymentsCancel(options: ResourceGroupDeploymentOptions): Promise<void>;
  deploymentsExportTemplate(options: ResourceGroupDeploymentOptions): Promise<DeploymentExportResult>;
  deploymentsValidate(parameters: Deployment, options: ResourceGroupDeploymentOptions): Promise<DeploymentValidateResult>;
  resourcesDelete(options: NestedResourceOptions): Promise<void>;
  resourcesGet(options: NestedResourceOptions): Promise<GenericResource>;
  resourcesCheckExistence(options: NestedResourceOptions): Promise<boolean>;
  resourcesUpdate(parameters: GenericResource, options: NestedResourceOptions): Promise<GenericResource>;
  resourcesCreateOrUpdate(parameters: GenericResource, options: NestedResourceOptions): Promise<GenericResource>;
  resourcesList(options?: ListOptions): Promise<ResourceListResult>;
  tagsList(options?: SubscriptionOptions): Promise<TagsListResult>;
  tagsDelete(options: TagOptions): Promise<void>;
  tagsCreateOrUpdate(options: TagOptions): Promise<TagDetails>;
  tagsDeleteValue(options: TagValueOptions): Promise<void>;
  tagsCreateOrUpdateValue(options: TagValueOptions): Promise<TagValue>;
  resourcesDeleteById(options: ResourceIdOptions): Promise<void>;
  resourcesGetById(options: ResourceIdOptions): Promise<GenericResource>;
  resourcesCheckExistenceById(options: ResourceIdOptions): Promise<boolean>;
  resourcesUpdateById(parameters: GenericResource, options: ResourceIdOptions): Promise<GenericResource>;
  resourcesCreateOrUpdateById(parameters: GenericResource, options: ResourceIdOptions): Promise<GenericResource>;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
