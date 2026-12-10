/**
 * Zero-dependency TypeScript SDK for the Twilio Serverless API
 * (`apisguru-apis-twilio.com-twilio_serverless_v1-1.55.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  MAX_RESPONSE_BYTES,
  assertNoTraversal,
  assertSafePathSegment,
  assertSameOrigin,
  redactAuthPatterns,
  redactSecrets,
  safeRecord,
  sanitizeCredential,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./guards";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/Services", operationId: "ListService" },
  { method: "POST", path: "/v1/Services", operationId: "CreateService" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Assets", operationId: "ListAsset" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Assets", operationId: "CreateAsset" },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Assets/{AssetSid}/Versions",
    operationId: "ListAssetVersion",
  },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Assets/{AssetSid}/Versions/{Sid}",
    operationId: "FetchAssetVersion",
  },
  { method: "DELETE", path: "/v1/Services/{ServiceSid}/Assets/{Sid}", operationId: "DeleteAsset" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Assets/{Sid}", operationId: "FetchAsset" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Assets/{Sid}", operationId: "UpdateAsset" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Builds", operationId: "ListBuild" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Builds", operationId: "CreateBuild" },
  { method: "DELETE", path: "/v1/Services/{ServiceSid}/Builds/{Sid}", operationId: "DeleteBuild" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Builds/{Sid}", operationId: "FetchBuild" },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Builds/{Sid}/Status",
    operationId: "FetchBuildStatus",
  },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Environments", operationId: "ListEnvironment" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Environments", operationId: "CreateEnvironment" },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Deployments",
    operationId: "ListDeployment",
  },
  {
    method: "POST",
    path: "/v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Deployments",
    operationId: "CreateDeployment",
  },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Deployments/{Sid}",
    operationId: "FetchDeployment",
  },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Logs",
    operationId: "ListLog",
  },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Logs/{Sid}",
    operationId: "FetchLog",
  },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Variables",
    operationId: "ListVariable",
  },
  {
    method: "POST",
    path: "/v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Variables",
    operationId: "CreateVariable",
  },
  {
    method: "DELETE",
    path: "/v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Variables/{Sid}",
    operationId: "DeleteVariable",
  },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Variables/{Sid}",
    operationId: "FetchVariable",
  },
  {
    method: "POST",
    path: "/v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Variables/{Sid}",
    operationId: "UpdateVariable",
  },
  {
    method: "DELETE",
    path: "/v1/Services/{ServiceSid}/Environments/{Sid}",
    operationId: "DeleteEnvironment",
  },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Environments/{Sid}",
    operationId: "FetchEnvironment",
  },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Functions", operationId: "ListFunction" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Functions", operationId: "CreateFunction" },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Functions/{FunctionSid}/Versions",
    operationId: "ListFunctionVersion",
  },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Functions/{FunctionSid}/Versions/{Sid}",
    operationId: "FetchFunctionVersion",
  },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Functions/{FunctionSid}/Versions/{Sid}/Content",
    operationId: "FetchFunctionVersionContent",
  },
  {
    method: "DELETE",
    path: "/v1/Services/{ServiceSid}/Functions/{Sid}",
    operationId: "DeleteFunction",
  },
  {
    method: "GET",
    path: "/v1/Services/{ServiceSid}/Functions/{Sid}",
    operationId: "FetchFunction",
  },
  {
    method: "POST",
    path: "/v1/Services/{ServiceSid}/Functions/{Sid}",
    operationId: "UpdateFunction",
  },
  { method: "DELETE", path: "/v1/Services/{Sid}", operationId: "DeleteService" },
  { method: "GET", path: "/v1/Services/{Sid}", operationId: "FetchService" },
  { method: "POST", path: "/v1/Services/{Sid}", operationId: "UpdateService" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a form-urlencoded body field. */
export type FormValue = string | number | boolean | readonly string[] | null | undefined;

/** Pagination metadata returned by Twilio list endpoints. */
export interface Meta {
  readonly first_page_url?: string;
  readonly key?: string;
  readonly next_page_url?: string | null;
  readonly page?: number;
  readonly page_size?: number;
  readonly previous_page_url?: string | null;
  readonly url?: string;
}

/** A Serverless Service resource. */
export interface ServiceResource {
  readonly sid?: string | null;
  readonly account_sid?: string | null;
  readonly friendly_name?: string | null;
  readonly unique_name?: string | null;
  readonly include_credentials?: boolean | null;
  readonly ui_editable?: boolean | null;
  readonly domain_base?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly links?: Record<string, unknown> | null;
  readonly url?: string | null;
}

/** A Serverless Asset resource. */
export interface AssetResource {
  readonly sid?: string | null;
  readonly account_sid?: string | null;
  readonly service_sid?: string | null;
  readonly friendly_name?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly links?: Record<string, unknown> | null;
  readonly url?: string | null;
}

/** A Serverless Asset Version resource. */
export interface AssetVersionResource {
  readonly sid?: string | null;
  readonly account_sid?: string | null;
  readonly service_sid?: string | null;
  readonly asset_sid?: string | null;
  readonly path?: string | null;
  readonly visibility?: string | null;
  readonly date_created?: string | null;
  readonly url?: string | null;
}

/** A Serverless Build resource. */
export interface BuildResource {
  readonly sid?: string | null;
  readonly account_sid?: string | null;
  readonly service_sid?: string | null;
  readonly status?: string | null;
  readonly runtime?: string | null;
  readonly asset_versions?: readonly unknown[] | null;
  readonly function_versions?: readonly unknown[] | null;
  readonly dependencies?: readonly unknown[] | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly links?: Record<string, unknown> | null;
  readonly url?: string | null;
}

/** A Serverless Build Status resource. */
export interface BuildStatusResource {
  readonly sid?: string | null;
  readonly account_sid?: string | null;
  readonly service_sid?: string | null;
  readonly status?: string | null;
  readonly url?: string | null;
}

/** A Serverless Environment resource. */
export interface EnvironmentResource {
  readonly sid?: string | null;
  readonly account_sid?: string | null;
  readonly service_sid?: string | null;
  readonly build_sid?: string | null;
  readonly unique_name?: string | null;
  readonly domain_suffix?: string | null;
  readonly domain_name?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly links?: Record<string, unknown> | null;
  readonly url?: string | null;
}

/** A Serverless Deployment resource. */
export interface DeploymentResource {
  readonly sid?: string | null;
  readonly account_sid?: string | null;
  readonly service_sid?: string | null;
  readonly environment_sid?: string | null;
  readonly build_sid?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly url?: string | null;
}

/** A Serverless Log resource. */
export interface LogResource {
  readonly sid?: string | null;
  readonly account_sid?: string | null;
  readonly service_sid?: string | null;
  readonly environment_sid?: string | null;
  readonly build_sid?: string | null;
  readonly deployment_sid?: string | null;
  readonly function_sid?: string | null;
  readonly request_sid?: string | null;
  readonly level?: string | null;
  readonly message?: string | null;
  readonly date_created?: string | null;
  readonly url?: string | null;
}

/** A Serverless Environment Variable resource. */
export interface VariableResource {
  readonly sid?: string | null;
  readonly account_sid?: string | null;
  readonly service_sid?: string | null;
  readonly environment_sid?: string | null;
  readonly key?: string | null;
  readonly value?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly url?: string | null;
}

/** A Serverless Function resource. */
export interface FunctionResource {
  readonly sid?: string | null;
  readonly account_sid?: string | null;
  readonly service_sid?: string | null;
  readonly friendly_name?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly links?: Record<string, unknown> | null;
  readonly url?: string | null;
}

/** A Serverless Function Version resource. */
export interface FunctionVersionResource {
  readonly sid?: string | null;
  readonly account_sid?: string | null;
  readonly service_sid?: string | null;
  readonly function_sid?: string | null;
  readonly path?: string | null;
  readonly visibility?: string | null;
  readonly date_created?: string | null;
  readonly links?: Record<string, unknown> | null;
  readonly url?: string | null;
}

/** The code of a Function Version. */
export interface FunctionVersionContentResource {
  readonly sid?: string | null;
  readonly account_sid?: string | null;
  readonly service_sid?: string | null;
  readonly function_sid?: string | null;
  readonly content?: string | null;
  readonly url?: string | null;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Serverless server of the OpenAPI document. */
  baseUrl?: string;
  /** Twilio Account SID used for HTTP basic authentication. */
  accountSid?: string;
  /** Twilio auth token used for HTTP basic authentication. */
  authToken?: string;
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
  signal?: AbortSignal;
}

/** Common Twilio list query parameters. */
export interface PageParams {
  PageSize?: number;
  Page?: number;
  PageToken?: string;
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

const DEFAULT_BASE_URL = "https://serverless.twilio.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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

function encodeForm(form: Record<string, FormValue>): string | undefined {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(safeRecord(form))) {
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const entry of value) {
        params.append(key, String(entry));
      }
      continue;
    }
    params.append(key, String(value));
  }
  const encoded = params.toString();
  return encoded.length > 0 ? encoded : undefined;
}

function substitutePath(template: string, values: Record<string, string>): string {
  assertNoTraversal(template);
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(assertSafePathSegment(name, value));
  });
}

function toQuery(params: Record<string, QueryValue>): Record<string, QueryValue> {
  return safeRecord(params);
}

function basicAuth(accountSid: string, authToken: string): string {
  const raw = `${sanitizeCredential(accountSid)}:${sanitizeCredential(authToken)}`;
  const bytes = new TextEncoder().encode(raw);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `Basic ${btoa(binary)}`;
}

/**
 * Typed client for the Twilio Serverless API.
 *
 * @example
 * const client = new OrchidClient({ accountSid, authToken });
 * const services = await client.listService({ PageSize: 20 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accountSid: string | undefined;
  private readonly authToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accountSid = options.accountSid;
    this.authToken = options.authToken;
    this.headers = safeRecord(options.headers ?? {});
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (baseUrl.username.length > 0 || baseUrl.password.length > 0) {
      throw new Error("Credentials in base URL are not allowed");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    assertNoTraversal(relative);
    const url = new URL(`${base}${relative}`);
    assertSameOrigin(url, baseUrl.origin);
    for (const [key, value] of Object.entries(safeRecord(query ?? {}))) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1/Services` — list Services. */
  async listService(params: PageParams = {}, options: RequestOptions = {}): Promise<{
    services?: ServiceResource[];
    meta?: Meta;
  }> {
    return this.request("GET", "/v1/Services", toQuery({ ...params }), undefined, options);
  }

  /** `POST /v1/Services` — create a Service. */
  async createService(
    body: { UniqueName: string; FriendlyName: string; IncludeCredentials?: boolean; UiEditable?: boolean },
    options: RequestOptions = {}
  ): Promise<ServiceResource> {
    return this.request("POST", "/v1/Services", {}, body, options);
  }

  /** `GET /v1/Services/{ServiceSid}/Assets` — list Assets. */
  async listAsset(
    serviceSid: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<{ assets?: AssetResource[]; meta?: Meta }> {
    return this.request(
      "GET",
      substitutePath("/v1/Services/{ServiceSid}/Assets", { ServiceSid: serviceSid }),
      toQuery({ ...params }),
      undefined,
      options
    );
  }

  /** `POST /v1/Services/{ServiceSid}/Assets` — create an Asset. */
  async createAsset(
    serviceSid: string,
    body: { FriendlyName: string },
    options: RequestOptions = {}
  ): Promise<AssetResource> {
    return this.request(
      "POST",
      substitutePath("/v1/Services/{ServiceSid}/Assets", { ServiceSid: serviceSid }),
      {},
      body,
      options
    );
  }

  /** `GET /v1/Services/{ServiceSid}/Assets/{AssetSid}/Versions` — list Asset Versions. */
  async listAssetVersion(
    serviceSid: string,
    assetSid: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<{ asset_versions?: AssetVersionResource[]; meta?: Meta }> {
    return this.request(
      "GET",
      substitutePath("/v1/Services/{ServiceSid}/Assets/{AssetSid}/Versions", {
        ServiceSid: serviceSid,
        AssetSid: assetSid,
      }),
      toQuery({ ...params }),
      undefined,
      options
    );
  }

  /** `GET /v1/Services/{ServiceSid}/Assets/{AssetSid}/Versions/{Sid}` — fetch an Asset Version. */
  async fetchAssetVersion(
    serviceSid: string,
    assetSid: string,
    sid: string,
    options: RequestOptions = {}
  ): Promise<AssetVersionResource> {
    return this.request(
      "GET",
      substitutePath("/v1/Services/{ServiceSid}/Assets/{AssetSid}/Versions/{Sid}", {
        ServiceSid: serviceSid,
        AssetSid: assetSid,
        Sid: sid,
      }),
      {},
      undefined,
      options
    );
  }

  /** `DELETE /v1/Services/{ServiceSid}/Assets/{Sid}` — delete an Asset. */
  async deleteAsset(serviceSid: string, sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request(
      "DELETE",
      substitutePath("/v1/Services/{ServiceSid}/Assets/{Sid}", { ServiceSid: serviceSid, Sid: sid }),
      {},
      undefined,
      options
    );
  }

  /** `GET /v1/Services/{ServiceSid}/Assets/{Sid}` — fetch an Asset. */
  async fetchAsset(serviceSid: string, sid: string, options: RequestOptions = {}): Promise<AssetResource> {
    return this.request(
      "GET",
      substitutePath("/v1/Services/{ServiceSid}/Assets/{Sid}", { ServiceSid: serviceSid, Sid: sid }),
      {},
      undefined,
      options
    );
  }

  /** `POST /v1/Services/{ServiceSid}/Assets/{Sid}` — update an Asset. */
  async updateAsset(
    serviceSid: string,
    sid: string,
    body: { FriendlyName: string },
    options: RequestOptions = {}
  ): Promise<AssetResource> {
    return this.request(
      "POST",
      substitutePath("/v1/Services/{ServiceSid}/Assets/{Sid}", { ServiceSid: serviceSid, Sid: sid }),
      {},
      body,
      options
    );
  }

  /** `GET /v1/Services/{ServiceSid}/Builds` — list Builds. */
  async listBuild(
    serviceSid: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<{ builds?: BuildResource[]; meta?: Meta }> {
    return this.request(
      "GET",
      substitutePath("/v1/Services/{ServiceSid}/Builds", { ServiceSid: serviceSid }),
      toQuery({ ...params }),
      undefined,
      options
    );
  }

  /** `POST /v1/Services/{ServiceSid}/Builds` — create a Build. */
  async createBuild(
    serviceSid: string,
    body: {
      AssetVersions?: readonly string[];
      Dependencies?: string;
      FunctionVersions?: readonly string[];
      Runtime?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<BuildResource> {
    return this.request(
      "POST",
      substitutePath("/v1/Services/{ServiceSid}/Builds", { ServiceSid: serviceSid }),
      {},
      body,
      options
    );
  }

  /** `DELETE /v1/Services/{ServiceSid}/Builds/{Sid}` — delete a Build. */
  async deleteBuild(serviceSid: string, sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request(
      "DELETE",
      substitutePath("/v1/Services/{ServiceSid}/Builds/{Sid}", { ServiceSid: serviceSid, Sid: sid }),
      {},
      undefined,
      options
    );
  }

  /** `GET /v1/Services/{ServiceSid}/Builds/{Sid}` — fetch a Build. */
  async fetchBuild(serviceSid: string, sid: string, options: RequestOptions = {}): Promise<BuildResource> {
    return this.request(
      "GET",
      substitutePath("/v1/Services/{ServiceSid}/Builds/{Sid}", { ServiceSid: serviceSid, Sid: sid }),
      {},
      undefined,
      options
    );
  }

  /** `GET /v1/Services/{ServiceSid}/Builds/{Sid}/Status` — fetch a Build Status. */
  async fetchBuildStatus(
    serviceSid: string,
    sid: string,
    options: RequestOptions = {}
  ): Promise<BuildStatusResource> {
    return this.request(
      "GET",
      substitutePath("/v1/Services/{ServiceSid}/Builds/{Sid}/Status", { ServiceSid: serviceSid, Sid: sid }),
      {},
      undefined,
      options
    );
  }

  /** `GET /v1/Services/{ServiceSid}/Environments` — list Environments. */
  async listEnvironment(
    serviceSid: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<{ environments?: EnvironmentResource[]; meta?: Meta }> {
    return this.request(
      "GET",
      substitutePath("/v1/Services/{ServiceSid}/Environments", { ServiceSid: serviceSid }),
      toQuery({ ...params }),
      undefined,
      options
    );
  }

  /** `POST /v1/Services/{ServiceSid}/Environments` — create an Environment. */
  async createEnvironment(
    serviceSid: string,
    body: { UniqueName: string; DomainSuffix?: string },
    options: RequestOptions = {}
  ): Promise<EnvironmentResource> {
    return this.request(
      "POST",
      substitutePath("/v1/Services/{ServiceSid}/Environments", { ServiceSid: serviceSid }),
      {},
      body,
      options
    );
  }

  /** `GET /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Deployments` — list Deployments. */
  async listDeployment(
    serviceSid: string,
    environmentSid: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<{ deployments?: DeploymentResource[]; meta?: Meta }> {
    return this.request(
      "GET",
      substitutePath("/v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Deployments", {
        ServiceSid: serviceSid,
        EnvironmentSid: environmentSid,
      }),
      toQuery({ ...params }),
      undefined,
      options
    );
  }

  /** `POST /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Deployments` — create a Deployment. */
  async createDeployment(
    serviceSid: string,
    environmentSid: string,
    body: { BuildSid?: string } = {},
    options: RequestOptions = {}
  ): Promise<DeploymentResource> {
    return this.request(
      "POST",
      substitutePath("/v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Deployments", {
        ServiceSid: serviceSid,
        EnvironmentSid: environmentSid,
      }),
      {},
      body,
      options
    );
  }

  /** `GET /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Deployments/{Sid}` — fetch a Deployment. */
  async fetchDeployment(
    serviceSid: string,
    environmentSid: string,
    sid: string,
    options: RequestOptions = {}
  ): Promise<DeploymentResource> {
    return this.request(
      "GET",
      substitutePath("/v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Deployments/{Sid}", {
        ServiceSid: serviceSid,
        EnvironmentSid: environmentSid,
        Sid: sid,
      }),
      {},
      undefined,
      options
    );
  }

  /** `GET /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Logs` — list Logs. */
  async listLog(
    serviceSid: string,
    environmentSid: string,
    params: PageParams & { FunctionSid?: string; StartDate?: string; EndDate?: string } = {},
    options: RequestOptions = {}
  ): Promise<{ logs?: LogResource[]; meta?: Meta }> {
    return this.request(
      "GET",
      substitutePath("/v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Logs", {
        ServiceSid: serviceSid,
        EnvironmentSid: environmentSid,
      }),
      toQuery({ ...params }),
      undefined,
      options
    );
  }

  /** `GET /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Logs/{Sid}` — fetch a Log. */
  async fetchLog(
    serviceSid: string,
    environmentSid: string,
    sid: string,
    options: RequestOptions = {}
  ): Promise<LogResource> {
    return this.request(
      "GET",
      substitutePath("/v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Logs/{Sid}", {
        ServiceSid: serviceSid,
        EnvironmentSid: environmentSid,
        Sid: sid,
      }),
      {},
      undefined,
      options
    );
  }

  /** `GET /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Variables` — list Variables. */
  async listVariable(
    serviceSid: string,
    environmentSid: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<{ variables?: VariableResource[]; meta?: Meta }> {
    return this.request(
      "GET",
      substitutePath("/v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Variables", {
        ServiceSid: serviceSid,
        EnvironmentSid: environmentSid,
      }),
      toQuery({ ...params }),
      undefined,
      options
    );
  }

  /** `POST /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Variables` — create a Variable. */
  async createVariable(
    serviceSid: string,
    environmentSid: string,
    body: { Key: string; Value: string },
    options: RequestOptions = {}
  ): Promise<VariableResource> {
    return this.request(
      "POST",
      substitutePath("/v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Variables", {
        ServiceSid: serviceSid,
        EnvironmentSid: environmentSid,
      }),
      {},
      body,
      options
    );
  }

  /** `DELETE /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Variables/{Sid}` — delete a Variable. */
  async deleteVariable(
    serviceSid: string,
    environmentSid: string,
    sid: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request(
      "DELETE",
      substitutePath("/v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Variables/{Sid}", {
        ServiceSid: serviceSid,
        EnvironmentSid: environmentSid,
        Sid: sid,
      }),
      {},
      undefined,
      options
    );
  }

  /** `GET /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Variables/{Sid}` — fetch a Variable. */
  async fetchVariable(
    serviceSid: string,
    environmentSid: string,
    sid: string,
    options: RequestOptions = {}
  ): Promise<VariableResource> {
    return this.request(
      "GET",
      substitutePath("/v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Variables/{Sid}", {
        ServiceSid: serviceSid,
        EnvironmentSid: environmentSid,
        Sid: sid,
      }),
      {},
      undefined,
      options
    );
  }

  /** `POST /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Variables/{Sid}` — update a Variable. */
  async updateVariable(
    serviceSid: string,
    environmentSid: string,
    sid: string,
    body: { Key?: string; Value?: string } = {},
    options: RequestOptions = {}
  ): Promise<VariableResource> {
    return this.request(
      "POST",
      substitutePath("/v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Variables/{Sid}", {
        ServiceSid: serviceSid,
        EnvironmentSid: environmentSid,
        Sid: sid,
      }),
      {},
      body,
      options
    );
  }

  /** `DELETE /v1/Services/{ServiceSid}/Environments/{Sid}` — delete an Environment. */
  async deleteEnvironment(serviceSid: string, sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request(
      "DELETE",
      substitutePath("/v1/Services/{ServiceSid}/Environments/{Sid}", {
        ServiceSid: serviceSid,
        Sid: sid,
      }),
      {},
      undefined,
      options
    );
  }

  /** `GET /v1/Services/{ServiceSid}/Environments/{Sid}` — fetch an Environment. */
  async fetchEnvironment(
    serviceSid: string,
    sid: string,
    options: RequestOptions = {}
  ): Promise<EnvironmentResource> {
    return this.request(
      "GET",
      substitutePath("/v1/Services/{ServiceSid}/Environments/{Sid}", {
        ServiceSid: serviceSid,
        Sid: sid,
      }),
      {},
      undefined,
      options
    );
  }

  /** `GET /v1/Services/{ServiceSid}/Functions` — list Functions. */
  async listFunction(
    serviceSid: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<{ functions?: FunctionResource[]; meta?: Meta }> {
    return this.request(
      "GET",
      substitutePath("/v1/Services/{ServiceSid}/Functions", { ServiceSid: serviceSid }),
      toQuery({ ...params }),
      undefined,
      options
    );
  }

  /** `POST /v1/Services/{ServiceSid}/Functions` — create a Function. */
  async createFunction(
    serviceSid: string,
    body: { FriendlyName: string },
    options: RequestOptions = {}
  ): Promise<FunctionResource> {
    return this.request(
      "POST",
      substitutePath("/v1/Services/{ServiceSid}/Functions", { ServiceSid: serviceSid }),
      {},
      body,
      options
    );
  }

  /** `GET /v1/Services/{ServiceSid}/Functions/{FunctionSid}/Versions` — list Function Versions. */
  async listFunctionVersion(
    serviceSid: string,
    functionSid: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<{ function_versions?: FunctionVersionResource[]; meta?: Meta }> {
    return this.request(
      "GET",
      substitutePath("/v1/Services/{ServiceSid}/Functions/{FunctionSid}/Versions", {
        ServiceSid: serviceSid,
        FunctionSid: functionSid,
      }),
      toQuery({ ...params }),
      undefined,
      options
    );
  }

  /** `GET /v1/Services/{ServiceSid}/Functions/{FunctionSid}/Versions/{Sid}` — fetch a Function Version. */
  async fetchFunctionVersion(
    serviceSid: string,
    functionSid: string,
    sid: string,
    options: RequestOptions = {}
  ): Promise<FunctionVersionResource> {
    return this.request(
      "GET",
      substitutePath("/v1/Services/{ServiceSid}/Functions/{FunctionSid}/Versions/{Sid}", {
        ServiceSid: serviceSid,
        FunctionSid: functionSid,
        Sid: sid,
      }),
      {},
      undefined,
      options
    );
  }

  /** `GET /v1/Services/{ServiceSid}/Functions/{FunctionSid}/Versions/{Sid}/Content` — fetch Function Version content. */
  async fetchFunctionVersionContent(
    serviceSid: string,
    functionSid: string,
    sid: string,
    options: RequestOptions = {}
  ): Promise<FunctionVersionContentResource> {
    return this.request(
      "GET",
      substitutePath("/v1/Services/{ServiceSid}/Functions/{FunctionSid}/Versions/{Sid}/Content", {
        ServiceSid: serviceSid,
        FunctionSid: functionSid,
        Sid: sid,
      }),
      {},
      undefined,
      options
    );
  }

  /** `DELETE /v1/Services/{ServiceSid}/Functions/{Sid}` — delete a Function. */
  async deleteFunction(serviceSid: string, sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request(
      "DELETE",
      substitutePath("/v1/Services/{ServiceSid}/Functions/{Sid}", {
        ServiceSid: serviceSid,
        Sid: sid,
      }),
      {},
      undefined,
      options
    );
  }

  /** `GET /v1/Services/{ServiceSid}/Functions/{Sid}` — fetch a Function. */
  async fetchFunction(
    serviceSid: string,
    sid: string,
    options: RequestOptions = {}
  ): Promise<FunctionResource> {
    return this.request(
      "GET",
      substitutePath("/v1/Services/{ServiceSid}/Functions/{Sid}", {
        ServiceSid: serviceSid,
        Sid: sid,
      }),
      {},
      undefined,
      options
    );
  }

  /** `POST /v1/Services/{ServiceSid}/Functions/{Sid}` — update a Function. */
  async updateFunction(
    serviceSid: string,
    sid: string,
    body: { FriendlyName: string },
    options: RequestOptions = {}
  ): Promise<FunctionResource> {
    return this.request(
      "POST",
      substitutePath("/v1/Services/{ServiceSid}/Functions/{Sid}", {
        ServiceSid: serviceSid,
        Sid: sid,
      }),
      {},
      body,
      options
    );
  }

  /** `DELETE /v1/Services/{Sid}` — delete a Service. */
  async deleteService(sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request(
      "DELETE",
      substitutePath("/v1/Services/{Sid}", { Sid: sid }),
      {},
      undefined,
      options
    );
  }

  /** `GET /v1/Services/{Sid}` — fetch a Service. */
  async fetchService(sid: string, options: RequestOptions = {}): Promise<ServiceResource> {
    return this.request(
      "GET",
      substitutePath("/v1/Services/{Sid}", { Sid: sid }),
      {},
      undefined,
      options
    );
  }

  /** `POST /v1/Services/{Sid}` — update a Service. */
  async updateService(
    sid: string,
    body: { FriendlyName?: string; IncludeCredentials?: boolean; UiEditable?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<ServiceResource> {
    return this.request(
      "POST",
      substitutePath("/v1/Services/{Sid}", { Sid: sid }),
      {},
      body,
      options
    );
  }

  private redact(message: string): string {
    return redactAuthPatterns(redactSecrets(message, [this.authToken, this.accountSid]));
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    form: Record<string, FormValue> | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const encodedForm = form ? encodeForm(form) : undefined;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accountSid && this.authToken) {
          headers.set("Authorization", basicAuth(this.accountSid, this.authToken));
        }
        let payload: string | undefined;
        if (encodedForm !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
          payload = encodedForm;
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        if (text.length > MAX_RESPONSE_BYTES) {
          throw new ApiError(`Response too large for ${method} ${path}`, response.status, undefined);
        }
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(this.redact(error instanceof Error ? error.message : String(error)));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(this.redact(lastError.message));
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
