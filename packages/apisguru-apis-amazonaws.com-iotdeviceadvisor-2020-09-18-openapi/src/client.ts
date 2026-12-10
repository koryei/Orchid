/**
 * Zero-dependency TypeScript SDK for the AWS IoT Core Device Advisor API
 * (`apisguru-apis-amazonaws.com-iotdeviceadvisor-2020-09-18-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/suiteDefinitions", operationId: "CreateSuiteDefinition" },
  { method: "GET", path: "/suiteDefinitions", operationId: "ListSuiteDefinitions" },
  { method: "DELETE", path: "/suiteDefinitions/{suiteDefinitionId}", operationId: "DeleteSuiteDefinition" },
  { method: "GET", path: "/suiteDefinitions/{suiteDefinitionId}", operationId: "GetSuiteDefinition" },
  { method: "PATCH", path: "/suiteDefinitions/{suiteDefinitionId}", operationId: "UpdateSuiteDefinition" },
  { method: "GET", path: "/endpoint", operationId: "GetEndpoint" },
  { method: "GET", path: "/suiteDefinitions/{suiteDefinitionId}/suiteRuns/{suiteRunId}", operationId: "GetSuiteRun" },
  {
    method: "GET",
    path: "/suiteDefinitions/{suiteDefinitionId}/suiteRuns/{suiteRunId}/report",
    operationId: "GetSuiteRunReport",
  },
  { method: "GET", path: "/suiteRuns", operationId: "ListSuiteRuns" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/suiteDefinitions/{suiteDefinitionId}/suiteRuns", operationId: "StartSuiteRun" },
  {
    method: "POST",
    path: "/suiteDefinitions/{suiteDefinitionId}/suiteRuns/{suiteRunId}/stop",
    operationId: "StopSuiteRun",
  },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** MQTT protocol configured in a suite definition. */
export type Protocol = "MqttV3_1_1" | "MqttV5" | "MqttV3_1_1_OverWebSocket" | "MqttV5_OverWebSocket";

/** Authentication method used during a device connection. */
export type AuthenticationMethod = "X509ClientCertificate" | "SignatureVersion4";

/** Status of a test case or suite run. */
export type SuiteRunStatus =
  | "PASS"
  | "FAIL"
  | "CANCELED"
  | "PENDING"
  | "RUNNING"
  | "STOPPING"
  | "STOPPED"
  | "PASS_WITH_WARNINGS"
  | "ERROR";

/** Map of tag key to tag value attached to a Device Advisor resource. */
export type TagMap = Record<string, string>;

/** Information about a device under test. */
export interface DeviceUnderTest {
  readonly thingArn?: string;
  readonly certificateArn?: string;
  readonly deviceRoleArn?: string;
}

/** Configuration of a Device Advisor test suite definition. */
export interface SuiteDefinitionConfiguration {
  readonly suiteDefinitionName?: string;
  readonly devices?: readonly DeviceUnderTest[];
  readonly intendedForQualification?: boolean;
  readonly isLongDurationTest?: boolean;
  readonly rootGroup?: string;
  readonly devicePermissionRoleArn?: string;
  readonly protocol?: Protocol;
}

/** Configuration of a suite run. */
export interface SuiteRunConfiguration {
  readonly primaryDevice: DeviceUnderTest;
  readonly selectedTestList?: readonly string[];
  readonly parallelRun?: boolean;
}

/** Empty JSON object returned by operations without a payload. */
export type EmptyResponse = Record<string, never>;

export interface CreateSuiteDefinitionResponse {
  readonly suiteDefinitionId?: string;
  readonly suiteDefinitionArn?: string;
  readonly suiteDefinitionName?: string;
  readonly createdAt?: string;
}

export interface DeleteSuiteDefinitionResponse {
  readonly [key: string]: never;
}

export interface GetEndpointResponse {
  readonly endpoint?: string;
}

export interface GetSuiteDefinitionResponse {
  readonly suiteDefinitionId?: string;
  readonly suiteDefinitionArn?: string;
  readonly suiteDefinitionVersion?: string;
  readonly latestVersion?: string;
  readonly suiteDefinitionConfiguration?: SuiteDefinitionConfiguration;
  readonly createdAt?: string;
  readonly lastModifiedAt?: string;
  readonly tags?: TagMap;
}

export interface GetSuiteRunResponse {
  readonly suiteDefinitionId?: string;
  readonly suiteDefinitionVersion?: string;
  readonly suiteRunId?: string;
  readonly suiteRunArn?: string;
  readonly suiteRunConfiguration?: SuiteRunConfiguration;
  readonly startTime?: string;
  readonly endTime?: string;
  readonly status?: SuiteRunStatus;
  readonly errorReason?: string;
  readonly tags?: TagMap;
}

export interface GetSuiteRunReportResponse {
  readonly qualificationReportDownloadUrl?: string;
}

export interface SuiteDefinitionInformation {
  readonly suiteDefinitionId?: string;
  readonly suiteDefinitionName?: string;
  readonly defaultDevices?: readonly DeviceUnderTest[];
  readonly intendedForQualification?: boolean;
  readonly isLongDurationTest?: boolean;
  readonly protocol?: Protocol;
  readonly createdAt?: string;
}

export interface SuiteRunInformation {
  readonly suiteDefinitionId?: string;
  readonly suiteDefinitionVersion?: string;
  readonly suiteDefinitionName?: string;
  readonly suiteRunId?: string;
  readonly createdAt?: string;
  readonly startedAt?: string;
  readonly endAt?: string;
  readonly status?: SuiteRunStatus;
  readonly passed?: number;
  readonly failed?: number;
}

export interface ListSuiteDefinitionsResponse {
  readonly suiteDefinitionInformationList?: readonly SuiteDefinitionInformation[];
  readonly nextToken?: string;
}

export interface ListSuiteRunsResponse {
  readonly suiteRunsList?: readonly SuiteRunInformation[];
  readonly nextToken?: string;
}

export interface ListTagsForResourceResponse {
  readonly tags?: TagMap;
}

export interface StartSuiteRunResponse {
  readonly suiteRunId?: string;
  readonly suiteRunArn?: string;
  readonly createdAt?: string;
  readonly endpoint?: string;
}

export interface StopSuiteRunResponse {
  readonly [key: string]: never;
}

export interface TagResourceResponse {
  readonly [key: string]: never;
}

export interface UntagResourceResponse {
  readonly [key: string]: never;
}

export interface UpdateSuiteDefinitionResponse {
  readonly suiteDefinitionId?: string;
  readonly suiteDefinitionArn?: string;
  readonly suiteDefinitionName?: string;
  readonly suiteDefinitionVersion?: string;
  readonly createdAt?: string;
  readonly lastUpdatedAt?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.iotdeviceadvisor.us-east-1.amazonaws.com`. */
  baseUrl?: string;
  /** Extra headers merged into every request (for example SigV4 headers). */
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

/** Parameters of `CreateSuiteDefinition`. */
export interface CreateSuiteDefinitionParams {
  readonly suiteDefinitionConfiguration: SuiteDefinitionConfiguration;
  readonly tags?: TagMap;
}

/** Parameters of `ListSuiteDefinitions`. */
export interface ListSuiteDefinitionsParams {
  readonly maxResults?: number;
  readonly nextToken?: string;
}

/** Parameters of `DeleteSuiteDefinition`. */
export interface DeleteSuiteDefinitionParams {
  readonly suiteDefinitionId: string;
}

/** Parameters of `GetSuiteDefinition`. */
export interface GetSuiteDefinitionParams {
  readonly suiteDefinitionId: string;
  readonly suiteDefinitionVersion?: string;
}

/** Parameters of `UpdateSuiteDefinition`. */
export interface UpdateSuiteDefinitionParams {
  readonly suiteDefinitionId: string;
  readonly suiteDefinitionConfiguration: SuiteDefinitionConfiguration;
}

/** Parameters of `GetEndpoint`. */
export interface GetEndpointParams {
  readonly thingArn?: string;
  readonly certificateArn?: string;
  readonly deviceRoleArn?: string;
  readonly authenticationMethod?: AuthenticationMethod;
}

/** Parameters of `GetSuiteRun`. */
export interface GetSuiteRunParams {
  readonly suiteDefinitionId: string;
  readonly suiteRunId: string;
}

/** Parameters of `GetSuiteRunReport`. */
export interface GetSuiteRunReportParams {
  readonly suiteDefinitionId: string;
  readonly suiteRunId: string;
}

/** Parameters of `ListSuiteRuns`. */
export interface ListSuiteRunsParams {
  readonly suiteDefinitionId?: string;
  readonly suiteDefinitionVersion?: string;
  readonly maxResults?: number;
  readonly nextToken?: string;
}

/** Parameters of `ListTagsForResource`. */
export interface ListTagsForResourceParams {
  readonly resourceArn: string;
}

/** Parameters of `TagResource`. */
export interface TagResourceParams {
  readonly resourceArn: string;
  readonly tags: TagMap;
}

/** Parameters of `StartSuiteRun`. */
export interface StartSuiteRunParams {
  readonly suiteDefinitionId: string;
  readonly suiteDefinitionVersion?: string;
  readonly suiteRunConfiguration: SuiteRunConfiguration;
  readonly tags?: TagMap;
}

/** Parameters of `StopSuiteRun`. */
export interface StopSuiteRunParams {
  readonly suiteDefinitionId: string;
  readonly suiteRunId: string;
}

/** Parameters of `UntagResource`. */
export interface UntagResourceParams {
  readonly resourceArn: string;
  readonly tagKeys: readonly string[];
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

const DEFAULT_BASE_URL = "https://api.iotdeviceadvisor.us-east-1.amazonaws.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

interface ParsedBody {
  readonly ok: boolean;
  readonly value: unknown;
}

function parseBody(text: string): ParsedBody {
  if (text.length === 0) {
    return { ok: true, value: undefined };
  }
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, value: text };
  }
}

function applyQuery(url: URL, query: Readonly<Record<string, QueryValue | readonly string[]>>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (typeof value === "object") {
      for (const item of value) {
        url.searchParams.append(key, item);
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

function fillPath(template: string, values: Readonly<Record<string, string | undefined>>): string {
  const withoutFragment = template.split("#")[0] ?? template;
  return withoutFragment.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the AWS IoT Core Device Advisor API.
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: signature } });
 * const suites = await client.listSuiteDefinitions({ maxResults: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Readonly<Record<string, string>> = {},
    query: Readonly<Record<string, QueryValue | readonly string[]>> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = fillPath(path, pathParams);
    const url = new URL(`${base}${relative.startsWith("/") ? relative : `/${relative}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    applyQuery(url, query);
    return url;
  }

  /** `POST /suiteDefinitions` — create a Device Advisor test suite. */
  async createSuiteDefinition(
    params: CreateSuiteDefinitionParams,
    options: RequestOptions = {}
  ): Promise<CreateSuiteDefinitionResponse> {
    return this.request<CreateSuiteDefinitionResponse>(
      "POST",
      "/suiteDefinitions",
      {},
      {},
      { suiteDefinitionConfiguration: params.suiteDefinitionConfiguration, tags: params.tags },
      options
    );
  }

  /** `GET /suiteDefinitions` — list the test suites you have created. */
  async listSuiteDefinitions(
    params: ListSuiteDefinitionsParams = {},
    options: RequestOptions = {}
  ): Promise<ListSuiteDefinitionsResponse> {
    return this.request<ListSuiteDefinitionsResponse>(
      "GET",
      "/suiteDefinitions",
      {},
      { maxResults: params.maxResults, nextToken: params.nextToken },
      undefined,
      options
    );
  }

  /** `DELETE /suiteDefinitions/{suiteDefinitionId}` — delete a test suite. */
  async deleteSuiteDefinition(
    params: DeleteSuiteDefinitionParams,
    options: RequestOptions = {}
  ): Promise<DeleteSuiteDefinitionResponse> {
    return this.request<DeleteSuiteDefinitionResponse>(
      "DELETE",
      "/suiteDefinitions/{suiteDefinitionId}",
      { suiteDefinitionId: params.suiteDefinitionId },
      {},
      undefined,
      options
    );
  }

  /** `GET /suiteDefinitions/{suiteDefinitionId}` — get information about a test suite. */
  async getSuiteDefinition(
    params: GetSuiteDefinitionParams,
    options: RequestOptions = {}
  ): Promise<GetSuiteDefinitionResponse> {
    return this.request<GetSuiteDefinitionResponse>(
      "GET",
      "/suiteDefinitions/{suiteDefinitionId}",
      { suiteDefinitionId: params.suiteDefinitionId },
      { suiteDefinitionVersion: params.suiteDefinitionVersion },
      undefined,
      options
    );
  }

  /** `PATCH /suiteDefinitions/{suiteDefinitionId}` — update a test suite. */
  async updateSuiteDefinition(
    params: UpdateSuiteDefinitionParams,
    options: RequestOptions = {}
  ): Promise<UpdateSuiteDefinitionResponse> {
    return this.request<UpdateSuiteDefinitionResponse>(
      "PATCH",
      "/suiteDefinitions/{suiteDefinitionId}",
      { suiteDefinitionId: params.suiteDefinitionId },
      {},
      { suiteDefinitionConfiguration: params.suiteDefinitionConfiguration },
      options
    );
  }

  /** `GET /endpoint` — get information about a Device Advisor endpoint. */
  async getEndpoint(params: GetEndpointParams = {}, options: RequestOptions = {}): Promise<GetEndpointResponse> {
    return this.request<GetEndpointResponse>(
      "GET",
      "/endpoint",
      {},
      {
        thingArn: params.thingArn,
        certificateArn: params.certificateArn,
        deviceRoleArn: params.deviceRoleArn,
        authenticationMethod: params.authenticationMethod,
      },
      undefined,
      options
    );
  }

  /** `GET /suiteDefinitions/{suiteDefinitionId}/suiteRuns/{suiteRunId}` — get a suite run. */
  async getSuiteRun(params: GetSuiteRunParams, options: RequestOptions = {}): Promise<GetSuiteRunResponse> {
    return this.request<GetSuiteRunResponse>(
      "GET",
      "/suiteDefinitions/{suiteDefinitionId}/suiteRuns/{suiteRunId}",
      { suiteDefinitionId: params.suiteDefinitionId, suiteRunId: params.suiteRunId },
      {},
      undefined,
      options
    );
  }

  /** `GET /suiteDefinitions/{suiteDefinitionId}/suiteRuns/{suiteRunId}/report` — get a report download link. */
  async getSuiteRunReport(
    params: GetSuiteRunReportParams,
    options: RequestOptions = {}
  ): Promise<GetSuiteRunReportResponse> {
    return this.request<GetSuiteRunReportResponse>(
      "GET",
      "/suiteDefinitions/{suiteDefinitionId}/suiteRuns/{suiteRunId}/report",
      { suiteDefinitionId: params.suiteDefinitionId, suiteRunId: params.suiteRunId },
      {},
      undefined,
      options
    );
  }

  /** `GET /suiteRuns` — list runs of the specified test suite. */
  async listSuiteRuns(params: ListSuiteRunsParams = {}, options: RequestOptions = {}): Promise<ListSuiteRunsResponse> {
    return this.request<ListSuiteRunsResponse>(
      "GET",
      "/suiteRuns",
      {},
      {
        suiteDefinitionId: params.suiteDefinitionId,
        suiteDefinitionVersion: params.suiteDefinitionVersion,
        maxResults: params.maxResults,
        nextToken: params.nextToken,
      },
      undefined,
      options
    );
  }

  /** `GET /tags/{resourceArn}` — list tags attached to a resource. */
  async listTagsForResource(
    params: ListTagsForResourceParams,
    options: RequestOptions = {}
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      "GET",
      "/tags/{resourceArn}",
      { resourceArn: params.resourceArn },
      {},
      undefined,
      options
    );
  }

  /** `POST /tags/{resourceArn}` — add to and modify existing tags of a resource. */
  async tagResource(params: TagResourceParams, options: RequestOptions = {}): Promise<TagResourceResponse> {
    return this.request<TagResourceResponse>(
      "POST",
      "/tags/{resourceArn}",
      { resourceArn: params.resourceArn },
      {},
      { tags: params.tags },
      options
    );
  }

  /** `POST /suiteDefinitions/{suiteDefinitionId}/suiteRuns` — start a suite run. */
  async startSuiteRun(params: StartSuiteRunParams, options: RequestOptions = {}): Promise<StartSuiteRunResponse> {
    return this.request<StartSuiteRunResponse>(
      "POST",
      "/suiteDefinitions/{suiteDefinitionId}/suiteRuns",
      { suiteDefinitionId: params.suiteDefinitionId },
      {},
      {
        suiteDefinitionVersion: params.suiteDefinitionVersion,
        suiteRunConfiguration: params.suiteRunConfiguration,
        tags: params.tags,
      },
      options
    );
  }

  /** `POST /suiteDefinitions/{suiteDefinitionId}/suiteRuns/{suiteRunId}/stop` — stop a suite run. */
  async stopSuiteRun(params: StopSuiteRunParams, options: RequestOptions = {}): Promise<StopSuiteRunResponse> {
    return this.request<StopSuiteRunResponse>(
      "POST",
      "/suiteDefinitions/{suiteDefinitionId}/suiteRuns/{suiteRunId}/stop",
      { suiteDefinitionId: params.suiteDefinitionId, suiteRunId: params.suiteRunId },
      {},
      undefined,
      options
    );
  }

  /** `DELETE /tags/{resourceArn}#tagKeys` — remove tags from a resource. */
  async untagResource(params: UntagResourceParams, options: RequestOptions = {}): Promise<UntagResourceResponse> {
    return this.request<UntagResourceResponse>(
      "DELETE",
      "/tags/{resourceArn}#tagKeys",
      { resourceArn: params.resourceArn },
      { tagKeys: params.tagKeys },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Readonly<Record<string, string>>,
    query: Readonly<Record<string, QueryValue | readonly string[]>>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    const payload = body === undefined ? undefined : JSON.stringify(body);
    if (payload !== undefined) {
      headers.set("Content-Type", "application/json");
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          if (!parsed.ok) {
            throw new ApiError("Malformed JSON response", response.status, text);
          }
          return (parsed.value ?? {}) as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          clearTimeout(timer);
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed.value);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        clearTimeout(timer);
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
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
