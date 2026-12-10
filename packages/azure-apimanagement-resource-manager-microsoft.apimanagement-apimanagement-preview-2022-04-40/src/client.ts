/**
 * Zero-dependency TypeScript SDK for the Azure API Management global Schema
 * resource (api-version 2022-04-01-preview).
 *
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export const API_VERSION = "2022-04-01-preview";
export const DEFAULT_BASE_URL = "https://management.azure.com";

const SERVICE_SCOPE = "/providers/Microsoft.ApiManagement/service";
const SCHEMAS_SEGMENT = "/schemas";

export interface GlobalSchemaProperties {
  description?: string;
  schemaType?: string;
  value?: string;
  document?: unknown;
  provisioningState?: string;
}

export interface GlobalSchemaContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: GlobalSchemaProperties;
}

export interface GlobalSchemaCollection {
  value?: GlobalSchemaContract[];
  count?: number;
  nextLink?: string;
}

export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

export interface OrchidClientOptions {
  subscriptionId: string;
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string | (() => string | Promise<string>);
  fetch?: typeof fetch;
}

export interface ServiceScope {
  resourceGroupName: string;
  serviceName: string;
}

export interface SchemaScope extends ServiceScope {
  schemaId: string;
}

export interface ListSchemasParams extends ServiceScope {
  filter?: string;
  top?: number;
  skip?: number;
}

export interface CreateOrUpdateSchemaParams extends SchemaScope {
  body: GlobalSchemaContract;
  ifMatch?: string;
}

export interface DeleteSchemaParams extends SchemaScope {
  ifMatch: string;
}

export interface EntityTag {
  etag: string | null;
}

export interface SdkEndpoint {
  method: string;
  path: string;
  operationId: string;
}

export const SCHEMAS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  SERVICE_SCOPE +
  "/{serviceName}" +
  SCHEMAS_SEGMENT;

export const SCHEMA_PATH = `${SCHEMAS_PATH}/{schemaId}`;

export const SDK_ENDPOINTS: SdkEndpoint[] = [
  { method: "GET", path: SCHEMAS_PATH, operationId: "GlobalSchema_ListByService" },
  { method: "HEAD", path: SCHEMA_PATH, operationId: "GlobalSchema_GetEntityTag" },
  { method: "GET", path: SCHEMA_PATH, operationId: "GlobalSchema_Get" },
  { method: "PUT", path: SCHEMA_PATH, operationId: "GlobalSchema_CreateOrUpdate" },
  { method: "DELETE", path: SCHEMA_PATH, operationId: "GlobalSchema_Delete" },
];

export class OrchidApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly body: unknown;

  constructor(status: number, code: string, body: unknown) {
    super(`Orchid API request failed with status ${status}${code ? ` (${code})` : ""}`);
    this.name = "OrchidApiError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

function encodeSegment(value: string): string {
  return encodeURIComponent(value);
}

async function readJson<T>(response: Response, fallback: T): Promise<T> {
  const text = await response.text();
  if (!text) return fallback;
  return JSON.parse(text) as T;
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown, status: number): string {
  if (body && typeof body === "object" && "error" in body) {
    const error = (body as { error?: unknown }).error;
    if (error && typeof error === "object" && "code" in error) {
      const code = (error as { code?: unknown }).code;
      if (typeof code === "string" && code.length > 0) return code;
    }
  }
  return `HTTP_${status}`;
}

export class OrchidClient {
  private readonly subscriptionId: string;
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly fetchImpl: typeof fetch;
  private readonly accessToken: string | (() => string | Promise<string>) | undefined;

  constructor(options: OrchidClientOptions) {
    this.subscriptionId = options.subscriptionId;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    this.accessToken = options.accessToken;
  }

  private async authHeaders(): Promise<Record<string, string>> {
    const token =
      typeof this.accessToken === "function" ? await this.accessToken() : this.accessToken;
    return token ? { authorization: `Bearer ${token}` } : {};
  }

  private servicePath(scope: ServiceScope): string {
    return (
      `/subscriptions/${encodeSegment(this.subscriptionId)}` +
      `/resourceGroups/${encodeSegment(scope.resourceGroupName)}` +
      SERVICE_SCOPE +
      `/${encodeSegment(scope.serviceName)}` +
      SCHEMAS_SEGMENT
    );
  }

  private schemaPath(scope: SchemaScope): string {
    return `${this.servicePath(scope)}/${encodeSegment(scope.schemaId)}`;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    init: { body?: unknown; options?: RequestOptions } = {},
  ): Promise<Response> {
    const url = new URL(`${this.baseUrl}${path}`);
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === "") continue;
      url.searchParams.set(key, String(value));
    }
    const headers: Record<string, string> = {
      accept: "application/json",
      ...(await this.authHeaders()),
    };
    if (init.options?.headers) Object.assign(headers, init.options.headers);
    let payload: string | undefined;
    if (init.body !== undefined) {
      headers["content-type"] = "application/json";
      payload = JSON.stringify(init.body);
    }
    const response = await this.fetchImpl(url.toString(), {
      method,
      headers,
      body: payload,
      signal: init.options?.signal,
    });
    if (!response.ok) {
      const body = await readBody(response);
      throw new OrchidApiError(response.status, errorCode(body, response.status), body);
    }
    return response;
  }

  async listSchemas(
    params: ListSchemasParams,
    options?: RequestOptions,
  ): Promise<GlobalSchemaCollection> {
    const response = await this.send(
      "GET",
      this.servicePath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      { options },
    );
    return readJson<GlobalSchemaCollection>(response, { value: [] });
  }

  async getSchemaEntityTag(params: SchemaScope, options?: RequestOptions): Promise<EntityTag> {
    const response = await this.send("HEAD", this.schemaPath(params), {}, { options });
    return { etag: response.headers.get("etag") };
  }

  async getSchema(params: SchemaScope, options?: RequestOptions): Promise<GlobalSchemaContract> {
    const response = await this.send("GET", this.schemaPath(params), {}, { options });
    return readJson<GlobalSchemaContract>(response, {});
  }

  async createOrUpdateSchema(
    params: CreateOrUpdateSchemaParams,
    options?: RequestOptions,
  ): Promise<GlobalSchemaContract> {
    const headers: Record<string, string> = {};
    if (params.ifMatch) headers["if-match"] = params.ifMatch;
    const response = await this.send(
      "PUT",
      this.schemaPath(params),
      {},
      { body: params.body, options: { ...options, headers: { ...headers, ...options?.headers } } },
    );
    return readJson<GlobalSchemaContract>(response, params.body);
  }

  async deleteSchema(params: DeleteSchemaParams, options?: RequestOptions): Promise<void> {
    await this.send(
      "DELETE",
      this.schemaPath(params),
      {},
      { options: { ...options, headers: { "if-match": params.ifMatch, ...options?.headers } } },
    );
  }
}

export function createClient(options: OrchidClientOptions): OrchidClient {
  return new OrchidClient(options);
}
