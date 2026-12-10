/**
 * Zero-dependency TypeScript SDK for the Azure API Management Global Policy REST API
 * (api-version 2021-01-01-preview).
 *
 * Built exclusively on Web Standards: fetch, URL, Headers and AbortController.
 */

export const DEFAULT_BASE_URL = "https://management.azure.com";
export const DEFAULT_API_VERSION = "2021-01-01-preview";

export interface PolicyProperties {
  value?: string;
  format?: string;
}

export interface PolicyContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: PolicyProperties;
}

export interface PolicyCollection {
  value?: PolicyContract[];
  count?: number;
  nextLink?: string;
}

export interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
  };
}

export interface EndpointDescriptor {
  method: string;
  path: string;
  operationId: string;
}

export interface PolicyScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

export interface PolicyTarget extends PolicyScope {
  policyId: string;
}

export interface RequestOptions {
  signal?: AbortSignal;
  ifMatch?: string;
  ifNoneMatch?: string;
  exportFormat?: string;
}

export interface ClientConfig {
  token?: string;
  baseUrl?: string;
  apiVersion?: string;
  fetchImpl?: typeof fetch;
  maxRetries?: number;
  retryBaseDelayMs?: number;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
}

const POLICIES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies";
const POLICY_PATH = `${POLICIES_PATH}/{policyId}`;

export const SDK_ENDPOINTS: EndpointDescriptor[] = [
  { method: "GET", path: POLICIES_PATH, operationId: "Policy_ListByService" },
  { method: "HEAD", path: POLICY_PATH, operationId: "Policy_GetEntityTag" },
  { method: "GET", path: POLICY_PATH, operationId: "Policy_Get" },
  { method: "PUT", path: POLICY_PATH, operationId: "Policy_CreateOrUpdate" },
  { method: "DELETE", path: POLICY_PATH, operationId: "Policy_Delete" },
];

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

export class ApiManagementError extends Error {
  readonly status: number;
  readonly code: string;
  readonly retryAfterMs: number | null;

  constructor(status: number, code: string, message: string, retryAfterMs: number | null = null) {
    super(message);
    this.name = "ApiManagementError";
    this.status = status;
    this.code = code;
    this.retryAfterMs = retryAfterMs;
  }
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("The operation was aborted.", "AbortError"));
      return;
    }
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, ms);
    const onAbort = () => {
      cleanup();
      reject(new DOMException("The operation was aborted.", "AbortError"));
    };
    function cleanup() {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function parseRetryAfter(value: string | null): number | null {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(value);
  if (Number.isNaN(date)) return null;
  return Math.max(0, date - Date.now());
}

async function toApiError(response: Response, retryAfterMs: number | null): Promise<ApiManagementError> {
  let code = `HTTP_${response.status}`;
  let message = response.statusText || `Request failed with status ${response.status}`;
  try {
    const text = await response.text();
    if (text) {
      const body = JSON.parse(text) as ApiErrorBody;
      if (body.error?.code) code = body.error.code;
      if (body.error?.message) message = body.error.message;
    }
  } catch {
    // The error body was not JSON; fall back to the HTTP status description.
  }
  return new ApiManagementError(response.status, code, message, retryAfterMs);
}

interface InternalOptions extends RequestOptions {
  body?: unknown;
}

function encodeSegment(value: string): string {
  return encodeURIComponent(value);
}

export class ApiManagementClient {
  private readonly token: string;
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly fetchImpl: typeof fetch;
  private readonly maxRetries: number;
  private readonly retryBaseDelayMs: number;
  private readonly sleep: (ms: number, signal?: AbortSignal) => Promise<void>;

  constructor(config: ClientConfig = {}) {
    this.token = config.token ?? "";
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = config.apiVersion ?? DEFAULT_API_VERSION;
    this.fetchImpl = config.fetchImpl ?? fetch;
    this.maxRetries = config.maxRetries ?? 3;
    this.retryBaseDelayMs = config.retryBaseDelayMs ?? 50;
    this.sleep = config.sleep ?? delay;
  }

  private policiesPath(scope: PolicyScope): string {
    return `/subscriptions/${encodeSegment(scope.subscriptionId)}/resourceGroups/${encodeSegment(
      scope.resourceGroupName
    )}/providers/Microsoft.ApiManagement/service/${encodeSegment(scope.serviceName)}/policies`;
  }

  private policyPath(target: PolicyTarget): string {
    return `${this.policiesPath(target)}/${encodeSegment(target.policyId)}`;
  }

  private backoff(attempt: number): number {
    return this.retryBaseDelayMs * 2 ** attempt;
  }

  private async sendRaw(method: string, path: string, options: InternalOptions = {}): Promise<Response> {
    const url = new URL(path, this.baseUrl);
    url.searchParams.set("api-version", this.apiVersion);
    if (options.exportFormat) url.searchParams.set("format", options.exportFormat);

    const headers = new Headers({ Accept: "application/json" });
    if (this.token) headers.set("Authorization", `Bearer ${this.token}`);
    if (options.ifMatch) headers.set("If-Match", options.ifMatch);
    if (options.ifNoneMatch) headers.set("If-None-Match", options.ifNoneMatch);
    if (options.body !== undefined) headers.set("Content-Type", "application/json");

    const init: RequestInit = { method, headers };
    if (options.signal) init.signal = options.signal;
    if (options.body !== undefined) init.body = JSON.stringify(options.body);

    let attempt = 0;
    for (;;) {
      let response: Response;
      try {
        response = await this.fetchImpl(url.toString(), init);
      } catch (error) {
        if (isAbortError(error) || attempt >= this.maxRetries) throw error;
        await this.sleep(this.backoff(attempt), options.signal);
        attempt += 1;
        continue;
      }

      if (response.ok) return response;

      const retryAfterMs = parseRetryAfter(response.headers.get("retry-after"));
      if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
        await this.sleep(retryAfterMs ?? this.backoff(attempt), options.signal);
        attempt += 1;
        continue;
      }
      throw await toApiError(response, retryAfterMs);
    }
  }

  private async send<T>(method: string, path: string, options: InternalOptions = {}): Promise<T> {
    const response = await this.sendRaw(method, path, options);
    if (response.status === 204) return undefined as T;
    const text = await response.text();
    if (!text) return undefined as T;
    return JSON.parse(text) as T;
  }

  /** Policy_ListByService: lists every global policy definition of the service. */
  async listPolicies(scope: PolicyScope, options: RequestOptions = {}): Promise<PolicyCollection> {
    return this.send<PolicyCollection>("GET", this.policiesPath(scope), options);
  }

  /** Policy_GetEntityTag: returns the current ETag of the global policy. */
  async getPolicyEntityTag(target: PolicyTarget, options: RequestOptions = {}): Promise<string | null> {
    const response = await this.sendRaw("HEAD", this.policyPath(target), options);
    return response.headers.get("etag");
  }

  /** Policy_Get: gets the global policy definition of the service. */
  async getPolicy(target: PolicyTarget, options: RequestOptions = {}): Promise<PolicyContract> {
    return this.send<PolicyContract>("GET", this.policyPath(target), options);
  }

  /** Policy_CreateOrUpdate: creates or updates the global policy configuration. */
  async createOrUpdatePolicy(
    target: PolicyTarget,
    body: PolicyContract,
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    return this.send<PolicyContract>("PUT", this.policyPath(target), { ...options, body });
  }

  /** Policy_Delete: deletes the global policy configuration. */
  async deletePolicy(target: PolicyTarget, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("DELETE", this.policyPath(target), options);
  }
}

export function createClient(config: ClientConfig = {}): ApiManagementClient {
  return new ApiManagementClient(config);
}
