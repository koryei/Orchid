/**
 * Zero-dependency TypeScript SDK for the Azure Policy Insights Remediations API.
 *
 * Every operation is one row of a compact table; methods, the endpoint manifest
 * and the MCP tool catalogue are all derived from it. Only Web Standards are
 * used: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  assertPlainJson,
  assertSafeBaseUrl,
  assertSafeHeaderValue,
  assertSafePath,
  assertSafePathParam,
  assertSafeQueryValue,
  redactSecrets,
} from "./guard";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Scenario specific error details. */
export interface TypedErrorInfo {
  readonly info?: unknown;
  readonly type?: string;
}

/** Error definition. */
export interface ErrorDefinition {
  readonly additionalInfo?: readonly TypedErrorInfo[];
  readonly code?: string;
  readonly details?: readonly ErrorDefinition[];
  readonly message?: string;
  readonly target?: string;
}

/** Error response. */
export interface ErrorResponse {
  readonly error?: ErrorDefinition;
}

/** The filters that will be applied to determine which resources to remediate. */
export interface RemediationFilters {
  readonly locations?: readonly string[];
}

/** The deployment status summary for all deployments created by the remediation. */
export interface RemediationDeploymentSummary {
  readonly failedDeployments?: number;
  readonly successfulDeployments?: number;
  readonly totalDeployments?: number;
}

/** The remediation properties. */
export interface RemediationProperties {
  readonly createdOn?: string;
  readonly deploymentStatus?: RemediationDeploymentSummary;
  readonly filters?: RemediationFilters;
  readonly lastUpdatedOn?: string;
  readonly policyAssignmentId?: string;
  readonly policyDefinitionReferenceId?: string;
  readonly provisioningState?: string;
}

/** The remediation definition. */
export interface Remediation {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: RemediationProperties;
  readonly type?: string;
}

/** List of remediations. */
export interface RemediationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Remediation[];
}

/** Details of a single deployment created by the remediation. */
export interface RemediationDeployment {
  readonly createdOn?: string;
  readonly deploymentId?: string;
  readonly error?: ErrorDefinition;
  readonly lastUpdatedOn?: string;
  readonly remediatedResourceId?: string;
  readonly resourceLocation?: string;
  readonly status?: string;
}

/** List of deployments for a remediation. */
export interface RemediationDeploymentsListResult {
  readonly nextLink?: string;
  readonly value?: readonly RemediationDeployment[];
}

/** Paging and filtering options shared by the list operations. */
export interface ListParams {
  /** Maximum number of records to return. */
  readonly top?: number;
  /** OData filter expression. */
  readonly filter?: string;
}

/** Constructor options for {@link RemediationsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-07-01-preview`. */
  apiVersion?: string;
  /** Namespace segment for management group paths (default `Microsoft.Management`). */
  managementGroupsNamespace?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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

const BASE = "/providers/Microsoft.PolicyInsights/remediations";
const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-07-01-preview";
const DEFAULT_MANAGEMENT_GROUPS_NAMESPACE = "Microsoft.Management";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const PATH_LIKE_PARAMS: ReadonlySet<string> = new Set(["resourceId"]);

/** One scope prefix and the PascalCase scope name used by its operation ids. */
const SCOPES: readonly (readonly [string, string])[] = [
  ["/providers/{managementGroupsNamespace}/managementGroups/{managementGroupId}", "ManagementGroup"],
  ["/subscriptions/{subscriptionId}", "Subscription"],
  ["/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", "ResourceGroup"],
  ["/{resourceId}", "Resource"],
];

/** One operation shape shared by every scope: method, path suffix and verb. */
const OPS: readonly (readonly [string, string, string])[] = [
  ["GET", "", "ListFor"],
  ["DELETE", "/{remediationName}", "Delete"],
  ["GET", "/{remediationName}", "Get"],
  ["PUT", "/{remediationName}", "CreateOrUpdate"],
  ["POST", "/{remediationName}/cancel", "Cancel"],
  ["POST", "/{remediationName}/listDeployments", "ListDeployments"],
];

function joinName(verb: string, scope: string): string {
  return `${verb}${verb === "ListFor" ? "" : "At"}${scope}`;
}

/** 100% of the operations defined in the Remediations OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = SCOPES.flatMap(
  ([scope, scopeName]): EndpointSpec[] =>
    OPS.map(([method, suffix, verb]) => ({
      method,
      path: `${scope}${BASE}${suffix}`,
      operationId: `Remediations_${joinName(verb, scopeName)}`,
    }))
);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function encodeResourcePath(value: string): string {
  const checked = assertSafePathParam("resourceId", value);
  const segments: string[] = [];
  for (const part of checked.split("/")) {
    if (part.length > 0) {
      segments.push(encodeURIComponent(part));
    }
  }
  if (segments.length === 0) {
    throw new Error("Missing path parameter: resourceId");
  }
  return `/${segments.join("/")}`;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return PATH_LIKE_PARAMS.has(key)
      ? encodeResourcePath(value)
      : encodeURIComponent(assertSafePathParam(key, value));
  });
  return assertSafePath(filled.replace(/\/{2,}/g, "/"));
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

function pathParamNames(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.match(/\{([^}]+)\}/g) ?? []) {
    const name = match.slice(1, -1).trim();
    if (name !== "managementGroupsNamespace") {
      names.push(name);
    }
  }
  return names;
}

/**
 * Typed client for the Azure Policy Insights Remediations management API.
 *
 * @example
 * const client = new RemediationsClient({ token: process.env.AZURE_TOKEN });
 * const remediations = await client.listForSubscription(subscriptionId);
 */
export class RemediationsClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly managementGroupsNamespace: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = assertSafeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.managementGroupsNamespace = options.managementGroupsNamespace ?? DEFAULT_MANAGEMENT_GROUPS_NAMESPACE;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = assertSafePath(path.startsWith("/") ? path : `/${path}`);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, assertSafeQueryValue(key, String(value)));
      }
    }
    return url;
  }

  /** Run one SDK operation by its OpenAPI `operationId`, using a flat parameter bag. */
  async call(operationId: string, params: Record<string, unknown> = {}): Promise<unknown> {
    const entry = SDK_ENDPOINTS.find((spec) => spec.operationId === operationId);
    if (!entry) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const pathParams: Record<string, string> = {};
    for (const key of entry.path.match(/\{([^}]+)\}/g) ?? []) {
      const name = key.slice(1, -1).trim();
      const raw = name === "managementGroupsNamespace" ? this.managementGroupsNamespace : params[name];
      if (raw === undefined || raw === null || String(raw).length === 0) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      pathParams[name] = String(raw);
    }
    const query: Record<string, QueryValue> = {};
    for (const [key, value] of Object.entries(params)) {
      if (key !== "body" && !(key in pathParams) && typeof value !== "object") {
        query[key] = value as QueryValue;
      }
    }
    const result = await this.sendRaw(entry.method, fillPath(entry.path, pathParams), {
      query,
      body: params.body,
    });
    return result.data;
  }

  /** Perform one request, retrying transient failures. */
  async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    if (options.body !== undefined) {
      assertPlainJson(options.body);
    }
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertSafeHeaderValue(key, key), assertSafeHeaderValue(key, value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${assertSafeHeaderValue("Authorization", this.token)}`);
        }

        const response = await this.fetchFn(url, { method, headers, body: bodyText, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(this.scrub(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(error instanceof Error ? this.scrub(error.message) : "Request failed");
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(this.scrub(lastError.message));
    }
    throw new Error(this.scrub(`Request failed: ${method} ${path}`));
  }

  /** Strip every credential this client knows about from an outgoing message. */
  private scrub(message: string): string {
    return redactSecrets(message, [this.token, ...Object.values(this.headers)]);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Typed façade over the generated operations. */
export interface RemediationsClient {
  listForManagementGroup(
    managementGroupId: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<RemediationListResult>;
  deleteAtManagementGroup(
    managementGroupId: string,
    remediationName: string,
    options?: RequestOptions
  ): Promise<Remediation | undefined>;
  getAtManagementGroup(
    managementGroupId: string,
    remediationName: string,
    options?: RequestOptions
  ): Promise<Remediation>;
  createOrUpdateAtManagementGroup(
    managementGroupId: string,
    remediationName: string,
    body: Remediation,
    options?: RequestOptions
  ): Promise<Remediation>;
  cancelAtManagementGroup(
    managementGroupId: string,
    remediationName: string,
    options?: RequestOptions
  ): Promise<Remediation>;
  listDeploymentsAtManagementGroup(
    managementGroupId: string,
    remediationName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<RemediationDeploymentsListResult>;
  listForSubscription(
    subscriptionId: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<RemediationListResult>;
  deleteAtSubscription(
    subscriptionId: string,
    remediationName: string,
    options?: RequestOptions
  ): Promise<Remediation | undefined>;
  getAtSubscription(
    subscriptionId: string,
    remediationName: string,
    options?: RequestOptions
  ): Promise<Remediation>;
  createOrUpdateAtSubscription(
    subscriptionId: string,
    remediationName: string,
    body: Remediation,
    options?: RequestOptions
  ): Promise<Remediation>;
  cancelAtSubscription(
    subscriptionId: string,
    remediationName: string,
    options?: RequestOptions
  ): Promise<Remediation>;
  listDeploymentsAtSubscription(
    subscriptionId: string,
    remediationName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<RemediationDeploymentsListResult>;
  listForResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<RemediationListResult>;
  deleteAtResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    remediationName: string,
    options?: RequestOptions
  ): Promise<Remediation | undefined>;
  getAtResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    remediationName: string,
    options?: RequestOptions
  ): Promise<Remediation>;
  createOrUpdateAtResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    remediationName: string,
    body: Remediation,
    options?: RequestOptions
  ): Promise<Remediation>;
  cancelAtResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    remediationName: string,
    options?: RequestOptions
  ): Promise<Remediation>;
  listDeploymentsAtResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    remediationName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<RemediationDeploymentsListResult>;
  listForResource(resourceId: string, params?: ListParams, options?: RequestOptions): Promise<RemediationListResult>;
  deleteAtResource(
    resourceId: string,
    remediationName: string,
    options?: RequestOptions
  ): Promise<Remediation | undefined>;
  getAtResource(resourceId: string, remediationName: string, options?: RequestOptions): Promise<Remediation>;
  createOrUpdateAtResource(
    resourceId: string,
    remediationName: string,
    body: Remediation,
    options?: RequestOptions
  ): Promise<Remediation>;
  cancelAtResource(resourceId: string, remediationName: string, options?: RequestOptions): Promise<Remediation>;
  listDeploymentsAtResource(
    resourceId: string,
    remediationName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<RemediationDeploymentsListResult>;
}

/** Build the runtime implementation of one generated operation. */
function buildMethod(entry: EndpointSpec): (this: RemediationsClient, ...args: unknown[]) => Promise<unknown> {
  const names = pathParamNames(entry.path);
  const isList = entry.operationId.includes("List");
  const isPut = entry.method === "PUT";
  const hasFilter = !entry.path.endsWith("listDeployments");
  return async function generated(this: RemediationsClient, ...args: unknown[]): Promise<unknown> {
    const pathParams: Record<string, string> = { managementGroupsNamespace: this.managementGroupsNamespace };
    let index = 0;
    for (const name of names) {
      const value = args[index];
      index += 1;
      if (value === undefined || value === null || String(value).length === 0) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      pathParams[name] = String(value);
    }
    const query: Record<string, QueryValue> = {};
    if (isList) {
      const params = (args[index] ?? {}) as ListParams;
      index += 1;
      query["$top"] = params.top;
      if (hasFilter) {
        query["$filter"] = params.filter;
      }
    }
    const body = isPut ? args[index] : undefined;
    if (isPut) {
      index += 1;
    }
    const options = (args[index] ?? {}) as RequestOptions;
    const result = await this.sendRaw(entry.method, fillPath(entry.path, pathParams), {
      query,
      body,
      signal: options.signal,
    });
    return result.data;
  };
}

const PROTOTYPE = RemediationsClient.prototype as unknown as Record<string, unknown>;
for (const entry of SDK_ENDPOINTS) {
  const verb = entry.operationId.slice("Remediations_".length);
  const name = verb.charAt(0).toLowerCase() + verb.slice(1);
  PROTOTYPE[name] = buildMethod(entry);
}

/** Convenience factory mirroring `new RemediationsClient(options)`. */
export function createClient(options: ClientOptions = {}): RemediationsClient {
  return new RemediationsClient(options);
}
