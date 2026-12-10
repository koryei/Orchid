/**
 * Zero-dependency TypeScript SDK for the AWS Amplify UI Builder API
 * (2021-08-11).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation of
 * `specs/valid/apisguru-apis-amazonaws.com-amplifyuibuilder-2021-08-11-openapi.json`
 * is covered by one method and one entry of {@link SDK_ENDPOINTS}.
 */
import { appendQuery, resolveSameOrigin, type ParamValue } from "./url";

/** Free-form JSON object used for request and response payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link AmplifyUiBuilderClient}. */
export interface AmplifyUiBuilderClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Path parameters shared by the app-scoped operations. */
export interface AppEnvironmentParams {
  appId: string;
  environmentName: string;
}

/** Path parameters for operations addressing a single resource. */
export interface ResourceParams extends AppEnvironmentParams {
  id: string;
}

/** Path parameters for the third-party token operations. */
export interface TokenParams {
  provider: "figma" | string;
}

/** Query parameters accepted by the paginated list operations. */
export interface ListParams {
  nextToken?: string;
  maxResults?: number;
}

/** Query parameters accepted by the create and update operations. */
export interface ClientTokenParams {
  clientToken?: string;
}

/** Error thrown for every non-2xx response. */
export class AmplifyUiBuilderApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AmplifyUiBuilderApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://amplifyuibuilder.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const PATH_PARAM = /\{([^}]+)\}/g;

/** Substitutes `{name}` placeholders with URL-encoded parameter values. */
export function fillPath(template: string, params: Record<string, ParamValue>): string {
  return template.replace(PATH_PARAM, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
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

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function definedQuery(params: Record<string, ParamValue>): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/app/{appId}/environment/{environmentName}/components", operationId: "CreateComponent" },
  { method: "GET", path: "/app/{appId}/environment/{environmentName}/components", operationId: "ListComponents" },
  { method: "POST", path: "/app/{appId}/environment/{environmentName}/forms", operationId: "CreateForm" },
  { method: "GET", path: "/app/{appId}/environment/{environmentName}/forms", operationId: "ListForms" },
  { method: "POST", path: "/app/{appId}/environment/{environmentName}/themes", operationId: "CreateTheme" },
  { method: "GET", path: "/app/{appId}/environment/{environmentName}/themes", operationId: "ListThemes" },
  { method: "DELETE", path: "/app/{appId}/environment/{environmentName}/components/{id}", operationId: "DeleteComponent" },
  { method: "GET", path: "/app/{appId}/environment/{environmentName}/components/{id}", operationId: "GetComponent" },
  { method: "PATCH", path: "/app/{appId}/environment/{environmentName}/components/{id}", operationId: "UpdateComponent" },
  { method: "DELETE", path: "/app/{appId}/environment/{environmentName}/forms/{id}", operationId: "DeleteForm" },
  { method: "GET", path: "/app/{appId}/environment/{environmentName}/forms/{id}", operationId: "GetForm" },
  { method: "PATCH", path: "/app/{appId}/environment/{environmentName}/forms/{id}", operationId: "UpdateForm" },
  { method: "DELETE", path: "/app/{appId}/environment/{environmentName}/themes/{id}", operationId: "DeleteTheme" },
  { method: "GET", path: "/app/{appId}/environment/{environmentName}/themes/{id}", operationId: "GetTheme" },
  { method: "PATCH", path: "/app/{appId}/environment/{environmentName}/themes/{id}", operationId: "UpdateTheme" },
  { method: "POST", path: "/tokens/{provider}", operationId: "ExchangeCodeForToken" },
  { method: "GET", path: "/export/app/{appId}/environment/{environmentName}/components", operationId: "ExportComponents" },
  { method: "GET", path: "/export/app/{appId}/environment/{environmentName}/forms", operationId: "ExportForms" },
  { method: "GET", path: "/export/app/{appId}/environment/{environmentName}/themes", operationId: "ExportThemes" },
  { method: "GET", path: "/app/{appId}/environment/{environmentName}/codegen-jobs/{id}", operationId: "GetCodegenJob" },
  { method: "GET", path: "/app/{appId}/environment/{environmentName}/metadata", operationId: "GetMetadata" },
  { method: "GET", path: "/app/{appId}/environment/{environmentName}/codegen-jobs", operationId: "ListCodegenJobs" },
  { method: "POST", path: "/app/{appId}/environment/{environmentName}/codegen-jobs", operationId: "StartCodegenJob" },
  { method: "PUT", path: "/app/{appId}/environment/{environmentName}/metadata/features/{featureName}", operationId: "PutMetadataFlag" },
  { method: "POST", path: "/tokens/{provider}/refresh", operationId: "RefreshToken" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Client for the AWS Amplify UI Builder API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class AmplifyUiBuilderClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AmplifyUiBuilderClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://amplifyuibuilder.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new AmplifyUiBuilderApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof AmplifyUiBuilderApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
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

  /** Creates a new component for an Amplify app. */
  createComponent(
    params: AppEnvironmentParams & ClientTokenParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = appendQuery(
      fillPath("/app/{appId}/environment/{environmentName}/components", { ...params }),
      definedQuery({ clientToken: params.clientToken })
    );
    return this.request<JsonObject>("CreateComponent", "POST", path, body, options);
  }

  /** Retrieves a list of components for an Amplify app and backend environment. */
  listComponents(params: AppEnvironmentParams & ListParams, options?: RequestOptions): Promise<JsonObject> {
    const path = appendQuery(
      fillPath("/app/{appId}/environment/{environmentName}/components", { ...params }),
      definedQuery({ nextToken: params.nextToken, maxResults: params.maxResults })
    );
    return this.request<JsonObject>("ListComponents", "GET", path, undefined, options);
  }

  /** Creates a new form for an Amplify app. */
  createForm(
    params: AppEnvironmentParams & ClientTokenParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = appendQuery(
      fillPath("/app/{appId}/environment/{environmentName}/forms", { ...params }),
      definedQuery({ clientToken: params.clientToken })
    );
    return this.request<JsonObject>("CreateForm", "POST", path, body, options);
  }

  /** Retrieves a list of forms for an Amplify app and backend environment. */
  listForms(params: AppEnvironmentParams & ListParams, options?: RequestOptions): Promise<JsonObject> {
    const path = appendQuery(
      fillPath("/app/{appId}/environment/{environmentName}/forms", { ...params }),
      definedQuery({ nextToken: params.nextToken, maxResults: params.maxResults })
    );
    return this.request<JsonObject>("ListForms", "GET", path, undefined, options);
  }

  /** Creates a theme to apply to the components in an Amplify app. */
  createTheme(
    params: AppEnvironmentParams & ClientTokenParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = appendQuery(
      fillPath("/app/{appId}/environment/{environmentName}/themes", { ...params }),
      definedQuery({ clientToken: params.clientToken })
    );
    return this.request<JsonObject>("CreateTheme", "POST", path, body, options);
  }

  /** Retrieves a list of themes for an Amplify app and backend environment. */
  listThemes(params: AppEnvironmentParams & ListParams, options?: RequestOptions): Promise<JsonObject> {
    const path = appendQuery(
      fillPath("/app/{appId}/environment/{environmentName}/themes", { ...params }),
      definedQuery({ nextToken: params.nextToken, maxResults: params.maxResults })
    );
    return this.request<JsonObject>("ListThemes", "GET", path, undefined, options);
  }

  /** Deletes a component from an Amplify app. */
  deleteComponent(params: ResourceParams, options?: RequestOptions): Promise<JsonObject> {
    const path = fillPath("/app/{appId}/environment/{environmentName}/components/{id}", { ...params });
    return this.request<JsonObject>("DeleteComponent", "DELETE", path, undefined, options);
  }

  /** Returns an existing component for an Amplify app. */
  getComponent(params: ResourceParams, options?: RequestOptions): Promise<JsonObject> {
    const path = fillPath("/app/{appId}/environment/{environmentName}/components/{id}", { ...params });
    return this.request<JsonObject>("GetComponent", "GET", path, undefined, options);
  }

  /** Updates an existing component. */
  updateComponent(
    params: ResourceParams & ClientTokenParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = appendQuery(
      fillPath("/app/{appId}/environment/{environmentName}/components/{id}", { ...params }),
      definedQuery({ clientToken: params.clientToken })
    );
    return this.request<JsonObject>("UpdateComponent", "PATCH", path, body, options);
  }

  /** Deletes a form from an Amplify app. */
  deleteForm(params: ResourceParams, options?: RequestOptions): Promise<JsonObject> {
    const path = fillPath("/app/{appId}/environment/{environmentName}/forms/{id}", { ...params });
    return this.request<JsonObject>("DeleteForm", "DELETE", path, undefined, options);
  }

  /** Returns an existing form for an Amplify app. */
  getForm(params: ResourceParams, options?: RequestOptions): Promise<JsonObject> {
    const path = fillPath("/app/{appId}/environment/{environmentName}/forms/{id}", { ...params });
    return this.request<JsonObject>("GetForm", "GET", path, undefined, options);
  }

  /** Updates an existing form. */
  updateForm(
    params: ResourceParams & ClientTokenParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = appendQuery(
      fillPath("/app/{appId}/environment/{environmentName}/forms/{id}", { ...params }),
      definedQuery({ clientToken: params.clientToken })
    );
    return this.request<JsonObject>("UpdateForm", "PATCH", path, body, options);
  }

  /** Deletes a theme from an Amplify app. */
  deleteTheme(params: ResourceParams, options?: RequestOptions): Promise<JsonObject> {
    const path = fillPath("/app/{appId}/environment/{environmentName}/themes/{id}", { ...params });
    return this.request<JsonObject>("DeleteTheme", "DELETE", path, undefined, options);
  }

  /** Returns an existing theme for an Amplify app. */
  getTheme(params: ResourceParams, options?: RequestOptions): Promise<JsonObject> {
    const path = fillPath("/app/{appId}/environment/{environmentName}/themes/{id}", { ...params });
    return this.request<JsonObject>("GetTheme", "GET", path, undefined, options);
  }

  /** Updates an existing theme. */
  updateTheme(
    params: ResourceParams & ClientTokenParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = appendQuery(
      fillPath("/app/{appId}/environment/{environmentName}/themes/{id}", { ...params }),
      definedQuery({ clientToken: params.clientToken })
    );
    return this.request<JsonObject>("UpdateTheme", "PATCH", path, body, options);
  }

  /** Exchanges an access code for a third-party token. */
  exchangeCodeForToken(
    params: TokenParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = fillPath("/tokens/{provider}", { provider: params.provider });
    return this.request<JsonObject>("ExchangeCodeForToken", "POST", path, body, options);
  }

  /** Exports component configurations as ready-to-integrate code. */
  exportComponents(params: AppEnvironmentParams & ListParams, options?: RequestOptions): Promise<JsonObject> {
    const path = appendQuery(
      fillPath("/export/app/{appId}/environment/{environmentName}/components", { ...params }),
      definedQuery({ nextToken: params.nextToken })
    );
    return this.request<JsonObject>("ExportComponents", "GET", path, undefined, options);
  }

  /** Exports form configurations as ready-to-integrate code. */
  exportForms(params: AppEnvironmentParams & ListParams, options?: RequestOptions): Promise<JsonObject> {
    const path = appendQuery(
      fillPath("/export/app/{appId}/environment/{environmentName}/forms", { ...params }),
      definedQuery({ nextToken: params.nextToken })
    );
    return this.request<JsonObject>("ExportForms", "GET", path, undefined, options);
  }

  /** Exports theme configurations as ready-to-integrate code. */
  exportThemes(params: AppEnvironmentParams & ListParams, options?: RequestOptions): Promise<JsonObject> {
    const path = appendQuery(
      fillPath("/export/app/{appId}/environment/{environmentName}/themes", { ...params }),
      definedQuery({ nextToken: params.nextToken })
    );
    return this.request<JsonObject>("ExportThemes", "GET", path, undefined, options);
  }

  /** Returns an existing code generation job. */
  getCodegenJob(params: ResourceParams, options?: RequestOptions): Promise<JsonObject> {
    const path = fillPath("/app/{appId}/environment/{environmentName}/codegen-jobs/{id}", { ...params });
    return this.request<JsonObject>("GetCodegenJob", "GET", path, undefined, options);
  }

  /** Returns existing metadata for an Amplify app. */
  getMetadata(params: AppEnvironmentParams, options?: RequestOptions): Promise<JsonObject> {
    const path = fillPath("/app/{appId}/environment/{environmentName}/metadata", { ...params });
    return this.request<JsonObject>("GetMetadata", "GET", path, undefined, options);
  }

  /** Retrieves a list of code generation jobs for an Amplify app. */
  listCodegenJobs(params: AppEnvironmentParams & ListParams, options?: RequestOptions): Promise<JsonObject> {
    const path = appendQuery(
      fillPath("/app/{appId}/environment/{environmentName}/codegen-jobs", { ...params }),
      definedQuery({ nextToken: params.nextToken, maxResults: params.maxResults })
    );
    return this.request<JsonObject>("ListCodegenJobs", "GET", path, undefined, options);
  }

  /** Starts a code generation job for an Amplify app and backend environment. */
  startCodegenJob(
    params: AppEnvironmentParams & ClientTokenParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = appendQuery(
      fillPath("/app/{appId}/environment/{environmentName}/codegen-jobs", { ...params }),
      definedQuery({ clientToken: params.clientToken })
    );
    return this.request<JsonObject>("StartCodegenJob", "POST", path, body, options);
  }

  /** Stores the metadata information about a feature on a form. */
  putMetadataFlag(
    params: AppEnvironmentParams & { featureName: string },
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = fillPath("/app/{appId}/environment/{environmentName}/metadata/features/{featureName}", {
      ...params,
    });
    return this.request<JsonObject>("PutMetadataFlag", "PUT", path, body, options);
  }

  /** Refreshes a previously issued access token that might have expired. */
  refreshToken(params: TokenParams, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    const path = fillPath("/tokens/{provider}/refresh", { provider: params.provider });
    return this.request<JsonObject>("RefreshToken", "POST", path, body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: AmplifyUiBuilderClientConfig = {}
): AmplifyUiBuilderClient {
  return new AmplifyUiBuilderClient(config);
}
