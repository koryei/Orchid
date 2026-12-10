/**
 * Zero-dependency TypeScript SDK for the Azure SubscriptionDefinitions API
 * (2017-11-01-preview). Uses only Web Standards: fetch, URL, Headers,
 * AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ErrorResponse {
  code?: string;
  message?: string;
}

export interface OperationDisplay {
  operation?: string;
  provider?: string;
  resource?: string;
}

export interface Operation {
  display?: OperationDisplay;
  name?: string;
}

export interface OperationListResult {
  nextLink?: string;
  value?: Operation[];
}

export interface SubscriptionDefinitionProperties {
  etag?: string;
  offerType?: string;
  subscriptionDisplayName?: string;
  subscriptionId?: string;
}

export interface SubscriptionDefinition {
  id?: string;
  name?: string;
  properties?: SubscriptionDefinitionProperties;
  type?: string;
}

export interface SubscriptionDefinitionList {
  nextLink?: string;
  value?: SubscriptionDefinition[];
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface ListOperationsParams {
  nextLink?: string;
}

export interface GetSubscriptionDefinitionParams {
  subscriptionDefinitionName: string;
}

export interface CreateSubscriptionDefinitionParams {
  subscriptionDefinitionName: string;
  body: SubscriptionDefinition;
}

export interface GetOperationStatusParams {
  operationId: string;
}

export interface AsyncOperationResult {
  accepted: boolean;
  status: number;
  location?: string;
  retryAfter?: string;
  body?: SubscriptionDefinition;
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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/providers/Microsoft.Subscription/operations",
    operationId: "SubscriptionDefinitionsOperationMetadata_list",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Subscription/subscriptionDefinitions",
    operationId: "SubscriptionDefinitions_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Subscription/subscriptionDefinitions/{subscriptionDefinitionName}",
    operationId: "SubscriptionDefinitions_Get",
  },
  {
    method: "PUT",
    path: "/providers/Microsoft.Subscription/subscriptionDefinitions/{subscriptionDefinitionName}",
    operationId: "SubscriptionDefinitions_Create",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Subscription/subscriptionOperations/{operationId}",
    operationId: "SubscriptionDefinitions_GetOperationStatus",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-11-01-preview";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RawResponse<T> {
  status: number;
  parsed: T;
  location: string | undefined;
  retryAfter: string | undefined;
}

export class SubscriptionDefinitionsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async send<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    body?: unknown
  ): Promise<RawResponse<T>> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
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
          return {
            status: response.status,
            parsed: parsed as T,
            location: response.headers.get("Location") ?? undefined,
            retryAfter: response.headers.get("Retry-After") ?? undefined,
          };
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    body?: unknown
  ): Promise<T> {
    const result = await this.send<T>(method, path, query, body);
    return result.parsed;
  }

  /** Lists all of the available Microsoft.Subscription API operations. */
  async listOperations(params: ListOperationsParams = {}): Promise<OperationListResult | undefined> {
    return this.request<OperationListResult | undefined>(
      "GET",
      "/providers/Microsoft.Subscription/operations",
      { nextLink: params.nextLink }
    );
  }

  /** Lists Azure subscription definitions. */
  async listSubscriptionDefinitions(): Promise<SubscriptionDefinitionList | undefined> {
    return this.request<SubscriptionDefinitionList | undefined>(
      "GET",
      "/providers/Microsoft.Subscription/subscriptionDefinitions",
      {}
    );
  }

  /** Gets one Azure subscription definition by name. */
  async getSubscriptionDefinition(
    params: GetSubscriptionDefinitionParams
  ): Promise<SubscriptionDefinition | undefined> {
    const subscriptionDefinitionName = requireValue(
      "subscriptionDefinitionName",
      params.subscriptionDefinitionName
    );
    return this.request<SubscriptionDefinition | undefined>(
      "GET",
      buildPath("/providers/Microsoft.Subscription/subscriptionDefinitions/{subscriptionDefinitionName}", {
        subscriptionDefinitionName,
      }),
      {}
    );
  }

  /** Creates an Azure subscription definition (long-running operation). */
  async createSubscriptionDefinition(
    params: CreateSubscriptionDefinitionParams
  ): Promise<AsyncOperationResult> {
    const subscriptionDefinitionName = requireValue(
      "subscriptionDefinitionName",
      params.subscriptionDefinitionName
    );
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    const result = await this.send<SubscriptionDefinition | undefined>(
      "PUT",
      buildPath("/providers/Microsoft.Subscription/subscriptionDefinitions/{subscriptionDefinitionName}", {
        subscriptionDefinitionName,
      }),
      {},
      params.body
    );
    return {
      accepted: result.status === 202,
      status: result.status,
      location: result.location,
      retryAfter: result.retryAfter,
      body: result.parsed,
    };
  }

  /** Retrieves the status of a subscription definition PUT operation. */
  async getOperationStatus(params: GetOperationStatusParams): Promise<AsyncOperationResult> {
    const operationId = requireValue("operationId", params.operationId);
    const result = await this.send<SubscriptionDefinition | undefined>(
      "GET",
      buildPath("/providers/Microsoft.Subscription/subscriptionOperations/{operationId}", { operationId }),
      {}
    );
    return {
      accepted: result.status === 202,
      status: result.status,
      location: result.location,
      retryAfter: result.retryAfter,
      body: result.parsed,
    };
  }
}

export function createClient(options: ClientOptions = {}): SubscriptionDefinitionsClient {
  return new SubscriptionDefinitionsClient(options);
}
