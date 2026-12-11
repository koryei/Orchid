/**
 * Zero-dependency TypeScript SDK for the AWS Lambda OpenAPI 3.0 description.
 * Every operation is described by one row of the ENDPOINT_ROWS table and served
 * by a single generic request function built on Web Standards.
 */

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

export type EndpointRow = readonly [method: HttpMethod, path: string, operationId: string];

export interface SdkEndpoint {
  method: HttpMethod;
  path: string;
  operationId: string;
}

export const ENDPOINT_ROWS: readonly EndpointRow[] = [
  ["POST", "/2018-10-31/layers/{LayerName}/versions/{VersionNumber}/policy", "AddLayerVersionPermission"],
  ["GET", "/2018-10-31/layers/{LayerName}/versions/{VersionNumber}/policy", "GetLayerVersionPolicy"],
  ["POST", "/2015-03-31/functions/{FunctionName}/policy", "AddPermission"],
  ["GET", "/2015-03-31/functions/{FunctionName}/policy", "GetPolicy"],
  ["POST", "/2015-03-31/functions/{FunctionName}/aliases", "CreateAlias"],
  ["GET", "/2015-03-31/functions/{FunctionName}/aliases", "ListAliases"],
  ["POST", "/2020-04-22/code-signing-configs/", "CreateCodeSigningConfig"],
  ["GET", "/2020-04-22/code-signing-configs/", "ListCodeSigningConfigs"],
  ["POST", "/2015-03-31/event-source-mappings/", "CreateEventSourceMapping"],
  ["GET", "/2015-03-31/event-source-mappings/", "ListEventSourceMappings"],
  ["POST", "/2015-03-31/functions", "CreateFunction"],
  ["POST", "/2021-10-31/functions/{FunctionName}/url", "CreateFunctionUrlConfig"],
  ["DELETE", "/2021-10-31/functions/{FunctionName}/url", "DeleteFunctionUrlConfig"],
  ["GET", "/2021-10-31/functions/{FunctionName}/url", "GetFunctionUrlConfig"],
  ["PUT", "/2021-10-31/functions/{FunctionName}/url", "UpdateFunctionUrlConfig"],
  ["DELETE", "/2015-03-31/functions/{FunctionName}/aliases/{Name}", "DeleteAlias"],
  ["GET", "/2015-03-31/functions/{FunctionName}/aliases/{Name}", "GetAlias"],
  ["PUT", "/2015-03-31/functions/{FunctionName}/aliases/{Name}", "UpdateAlias"],
  ["DELETE", "/2020-04-22/code-signing-configs/{CodeSigningConfigArn}", "DeleteCodeSigningConfig"],
  ["GET", "/2020-04-22/code-signing-configs/{CodeSigningConfigArn}", "GetCodeSigningConfig"],
  ["PUT", "/2020-04-22/code-signing-configs/{CodeSigningConfigArn}", "UpdateCodeSigningConfig"],
  ["DELETE", "/2015-03-31/event-source-mappings/{UUID}", "DeleteEventSourceMapping"],
  ["GET", "/2015-03-31/event-source-mappings/{UUID}", "GetEventSourceMapping"],
  ["PUT", "/2015-03-31/event-source-mappings/{UUID}", "UpdateEventSourceMapping"],
  ["DELETE", "/2015-03-31/functions/{FunctionName}", "DeleteFunction"],
  ["GET", "/2015-03-31/functions/{FunctionName}", "GetFunction"],
  ["DELETE", "/2020-06-30/functions/{FunctionName}/code-signing-config", "DeleteFunctionCodeSigningConfig"],
  ["GET", "/2020-06-30/functions/{FunctionName}/code-signing-config", "GetFunctionCodeSigningConfig"],
  ["PUT", "/2020-06-30/functions/{FunctionName}/code-signing-config", "PutFunctionCodeSigningConfig"],
  ["DELETE", "/2017-10-31/functions/{FunctionName}/concurrency", "DeleteFunctionConcurrency"],
  ["PUT", "/2017-10-31/functions/{FunctionName}/concurrency", "PutFunctionConcurrency"],
  ["DELETE", "/2019-09-25/functions/{FunctionName}/event-invoke-config", "DeleteFunctionEventInvokeConfig"],
  ["GET", "/2019-09-25/functions/{FunctionName}/event-invoke-config", "GetFunctionEventInvokeConfig"],
  ["PUT", "/2019-09-25/functions/{FunctionName}/event-invoke-config", "PutFunctionEventInvokeConfig"],
  ["POST", "/2019-09-25/functions/{FunctionName}/event-invoke-config", "UpdateFunctionEventInvokeConfig"],
  ["DELETE", "/2018-10-31/layers/{LayerName}/versions/{VersionNumber}", "DeleteLayerVersion"],
  ["GET", "/2018-10-31/layers/{LayerName}/versions/{VersionNumber}", "GetLayerVersion"],
  ["DELETE", "/2019-09-30/functions/{FunctionName}/provisioned-concurrency#Qualifier", "DeleteProvisionedConcurrencyConfig"],
  ["GET", "/2019-09-30/functions/{FunctionName}/provisioned-concurrency#Qualifier", "GetProvisionedConcurrencyConfig"],
  ["PUT", "/2019-09-30/functions/{FunctionName}/provisioned-concurrency#Qualifier", "PutProvisionedConcurrencyConfig"],
  ["GET", "/2016-08-19/account-settings/", "GetAccountSettings"],
  ["GET", "/2019-09-30/functions/{FunctionName}/concurrency", "GetFunctionConcurrency"],
  ["GET", "/2015-03-31/functions/{FunctionName}/configuration", "GetFunctionConfiguration"],
  ["PUT", "/2015-03-31/functions/{FunctionName}/configuration", "UpdateFunctionConfiguration"],
  ["GET", "/2018-10-31/layers#find=LayerVersion&Arn", "GetLayerVersionByArn"],
  ["GET", "/2021-07-20/functions/{FunctionName}/runtime-management-config", "GetRuntimeManagementConfig"],
  ["PUT", "/2021-07-20/functions/{FunctionName}/runtime-management-config", "PutRuntimeManagementConfig"],
  ["POST", "/2015-03-31/functions/{FunctionName}/invocations", "Invoke"],
  ["POST", "/2014-11-13/functions/{FunctionName}/invoke-async/", "InvokeAsync"],
  ["POST", "/2021-11-15/functions/{FunctionName}/response-streaming-invocations", "InvokeWithResponseStream"],
  ["GET", "/2019-09-25/functions/{FunctionName}/event-invoke-config/list", "ListFunctionEventInvokeConfigs"],
  ["GET", "/2021-10-31/functions/{FunctionName}/urls", "ListFunctionUrlConfigs"],
  ["GET", "/2015-03-31/functions/", "ListFunctions"],
  ["GET", "/2020-04-22/code-signing-configs/{CodeSigningConfigArn}/functions", "ListFunctionsByCodeSigningConfig"],
  ["GET", "/2018-10-31/layers/{LayerName}/versions", "ListLayerVersions"],
  ["POST", "/2018-10-31/layers/{LayerName}/versions", "PublishLayerVersion"],
  ["GET", "/2018-10-31/layers", "ListLayers"],
  ["GET", "/2019-09-30/functions/{FunctionName}/provisioned-concurrency#List=ALL", "ListProvisionedConcurrencyConfigs"],
  ["GET", "/2017-03-31/tags/{ARN}", "ListTags"],
  ["POST", "/2017-03-31/tags/{ARN}", "TagResource"],
  ["GET", "/2015-03-31/functions/{FunctionName}/versions", "ListVersionsByFunction"],
  ["POST", "/2015-03-31/functions/{FunctionName}/versions", "PublishVersion"],
  ["DELETE", "/2018-10-31/layers/{LayerName}/versions/{VersionNumber}/policy/{StatementId}", "RemoveLayerVersionPermission"],
  ["DELETE", "/2015-03-31/functions/{FunctionName}/policy/{StatementId}", "RemovePermission"],
  ["DELETE", "/2017-03-31/tags/{ARN}#tagKeys", "UntagResource"],
  ["PUT", "/2015-03-31/functions/{FunctionName}/code", "UpdateFunctionCode"],
];

export const SDK_ENDPOINTS: SdkEndpoint[] = ENDPOINT_ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const BY_OPERATION = new Map<string, SdkEndpoint>(SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint]));

export const DEFAULT_BASE_URL = "https://lambda.us-east-1.amazonaws.com";

export interface ClientOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  maxRetries?: number;
  retryDelayMs?: number;
}

export type QueryValue = string | number | boolean | undefined | null;

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface SDKResponse {
  status: number;
  ok: boolean;
  headers: Headers;
  data: unknown;
}

const sleep = (ms: number): Promise<void> =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

/** Names of the `{Placeholder}` segments of a path, in order. */
export function pathParameterNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) names.push(name);
  }
  return names;
}

export class LambdaClient {
  readonly baseUrl: string;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly defaultHeaders: Record<string, string>;
  private readonly maxRetries: number;
  private readonly retryDelayMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    this.defaultHeaders = { ...options.headers };
    this.maxRetries = options.maxRetries ?? 2;
    this.retryDelayMs = options.retryDelayMs ?? 20;
  }

  /** Resolves path placeholders, the `#fragment` query defaults, and explicit query values into a URL. */
  buildUrl(path: string, options: RequestOptions = {}): URL {
    const hashIndex = path.indexOf("#");
    const rawPath = hashIndex === -1 ? path : path.slice(0, hashIndex);
    const fragment = hashIndex === -1 ? "" : path.slice(hashIndex + 1);
    const pathParams = options.pathParams ?? {};
    const resolved = rawPath.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
      const value = pathParams[name];
      if (value === undefined) throw new Error(`missing path parameter: ${name}`);
      return encodeURIComponent(String(value));
    });
    const url = new URL(this.baseUrl + resolved);
    for (const part of fragment.split("&")) {
      const eq = part.indexOf("=");
      if (eq > 0) {
        url.searchParams.set(part.slice(0, eq), part.slice(eq + 1));
      }
    }
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value === undefined || value === null) continue;
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** The one generic request function every endpoint goes through. */
  async request(method: string, path: string, options: RequestOptions = {}): Promise<SDKResponse> {
    const url = this.buildUrl(path, options);
    const headers = new Headers({ ...this.defaultHeaders, ...(options.headers ?? {}) });
    let body: string | undefined;
    if (options.body !== undefined) {
      body = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
      if (!headers.has("content-type")) headers.set("content-type", "application/json");
    }
    let attempt = 0;
    for (;;) {
      const init: RequestInit = { method, headers };
      if (body !== undefined) init.body = body;
      if (options.signal !== undefined) init.signal = options.signal;
      const response = await this.fetchImpl(url.toString(), init);
      if (attempt < this.maxRetries && (response.status === 429 || response.status === 503)) {
        const retryAfter = Number(response.headers.get("retry-after") ?? "0");
        await response.body?.cancel();
        const delay = retryAfter > 0 ? retryAfter * 1000 : this.retryDelayMs * 2 ** attempt;
        await sleep(delay);
        attempt += 1;
        continue;
      }
      const text = await response.text();
      const contentType = response.headers.get("content-type") ?? "";
      let data: unknown = text;
      if (text.length === 0) {
        data = undefined;
      } else if (contentType.includes("json")) {
        try {
          data = JSON.parse(text) as unknown;
        } catch {
          data = text;
        }
      }
      return { status: response.status, ok: response.ok, headers: response.headers, data };
    }
  }

  /** Dispatches by operationId using the endpoint table. */
  async call(operationId: string, options: RequestOptions = {}): Promise<SDKResponse> {
    const endpoint = BY_OPERATION.get(operationId);
    if (endpoint === undefined) throw new Error(`unknown operationId: ${operationId}`);
    return this.request(endpoint.method, endpoint.path, options);
  }
}

export const createClient = (options: ClientOptions = {}): LambdaClient => new LambdaClient(options);
