/**
 * Zero-dependency TypeScript SDK for the Azure API Management Global Schema
 * resource manager API (2022-09-01-preview).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface SchemaProperties {
  description?: string;
  schemaType?: string;
  value?: string;
  provisioningState?: string;
  document?: Record<string, unknown>;
}

export interface GlobalSchemaContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: SchemaProperties;
}

export interface GlobalSchemaCollection {
  value?: GlobalSchemaContract[];
  count?: number;
  nextLink?: string;
}

export interface ServicePath {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

export interface SchemaPath extends ServicePath {
  schemaId: string;
}

export interface ListSchemasParams extends ServicePath {
  filter?: string;
  top?: number;
  skip?: number;
}

export interface CreateSchemaParams extends SchemaPath {
  body: GlobalSchemaContract;
  ifMatch?: string;
}

export interface DeleteSchemaParams extends SchemaPath {
  ifMatch: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiVersion?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export interface EntityTagResult {
  readonly etag: string | null;
  readonly status: number;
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

const SCHEMAS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/schemas";
const SCHEMA_BY_ID = `${SCHEMAS}/{schemaId}`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: SCHEMAS, operationId: "GlobalSchema_ListByService" },
  { method: "HEAD", path: SCHEMA_BY_ID, operationId: "GlobalSchema_GetEntityTag" },
  { method: "GET", path: SCHEMA_BY_ID, operationId: "GlobalSchema_Get" },
  { method: "PUT", path: SCHEMA_BY_ID, operationId: "GlobalSchema_CreateOrUpdate" },
  { method: "DELETE", path: SCHEMA_BY_ID, operationId: "GlobalSchema_Delete" },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2022-09-01-preview";

function assertBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const raw = values[key];
    if (raw === undefined || raw === null || raw === "") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    const text = String(raw);
    if (text.includes("/") || text.includes("\\") || /[\r\n]/.test(text)) {
      throw new Error(`Invalid path parameter: ${key}`);
    }
    return encodeURIComponent(text);
  });
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | number | undefined>,
): string {
  const base = assertBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function safeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RequestOptions {
  body?: unknown;
  headers?: Record<string, string>;
  raw?: boolean;
}

export class ApiManagementClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async send(
    method: string,
    url: string,
    options: RequestOptions,
  ): Promise<Response> {
    const headers = new Headers();
    headers.set("Accept", "application/json");
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, safeHeader(value));
    }
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      headers.set(key, safeHeader(value));
    }
    let payload: string | undefined;
    if (options.body !== undefined) {
      payload = JSON.stringify(options.body);
      headers.set("Content-Type", "application/json");
    }

    let lastError: unknown = new Error("Request failed");
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        if (response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504) {
          if (attempt < this.maxRetries) {
            const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
            const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
            await sleep(wait);
            continue;
          }
        }
        return response;
      } catch (error) {
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private async parseJson(response: Response): Promise<unknown> {
    const text = await response.text();
    if (text.length === 0) return undefined;
    try {
      return JSON.parse(text);
    } catch {
      throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
    }
  }

  private async request<T>(method: string, path: string, query: Record<string, string | number | undefined>, options: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, { "api-version": this.apiVersion, ...query });
    const response = await this.send(method, url, options);
    if (!response.ok) {
      const body = await this.parseJson(response).catch(() => undefined);
      throw new ApiError(`HTTP ${response.status}`, response.status, body);
    }
    if (options.raw) {
      return undefined as T;
    }
    return (await this.parseJson(response)) as T;
  }

  /** Lists a collection of schemas registered with the service instance (GET schemas). */
  async listSchemas(params: ListSchemasParams): Promise<GlobalSchemaCollection> {
    const path = fillPath(SCHEMAS, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    return this.request<GlobalSchemaCollection>("GET", path, {
      $filter: params.filter,
      $top: params.top,
      $skip: params.skip,
    });
  }

  /** Gets the entity state (Etag) version of the schema (HEAD schemas/{schemaId}). */
  async getSchemaEntityTag(params: SchemaPath): Promise<EntityTagResult> {
    const path = fillPath(SCHEMA_BY_ID, { ...params });
    const url = buildUrl(this.baseUrl, path, { "api-version": this.apiVersion });
    const response = await this.send("HEAD", url, { raw: true });
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status}`, response.status, undefined);
    }
    return { etag: response.headers.get("ETag") ?? response.headers.get("etag"), status: response.status };
  }

  /** Gets the details of the schema specified by its identifier (GET schemas/{schemaId}). */
  async getSchema(params: SchemaPath): Promise<GlobalSchemaContract> {
    const path = fillPath(SCHEMA_BY_ID, { ...params });
    return this.request<GlobalSchemaContract>("GET", path, {});
  }

  /** Creates or updates the schema of the service instance (PUT schemas/{schemaId}). */
  async createOrUpdateSchema(params: CreateSchemaParams): Promise<GlobalSchemaContract> {
    const path = fillPath(SCHEMA_BY_ID, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      schemaId: params.schemaId,
    });
    return this.request<GlobalSchemaContract>(
      "PUT",
      path,
      {},
      {
        body: params.body,
        headers: params.ifMatch ? { "If-Match": params.ifMatch } : {},
      },
    );
  }

  /** Deletes the specified schema (DELETE schemas/{schemaId}). */
  async deleteSchema(params: DeleteSchemaParams): Promise<void> {
    const path = fillPath(SCHEMA_BY_ID, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      schemaId: params.schemaId,
    });
    await this.request<void>(
      "DELETE",
      path,
      {},
      { headers: { "If-Match": params.ifMatch }, raw: true },
    );
  }
}

export function createClient(options: ClientOptions = {}): ApiManagementClient {
  return new ApiManagementClient(options);
}
