/**
 * Zero-dependency TypeScript SDK for the Policy Simulator API (v1beta).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1beta/{name}", operationId: "policysimulator.projects.locations.replays.operations.list" },
  {
    method: "GET",
    path: "/v1beta/{parent}/orgPolicyViolations",
    operationId: "policysimulator.organizations.locations.orgPolicyViolationsPreviews.orgPolicyViolations.list",
  },
  {
    method: "GET",
    path: "/v1beta/{parent}/orgPolicyViolationsPreviews",
    operationId: "policysimulator.organizations.locations.orgPolicyViolationsPreviews.list",
  },
  {
    method: "POST",
    path: "/v1beta/{parent}/orgPolicyViolationsPreviews",
    operationId: "policysimulator.organizations.locations.orgPolicyViolationsPreviews.create",
  },
  {
    method: "POST",
    path: "/v1beta/{parent}/orgPolicyViolationsPreviews:generate",
    operationId: "policysimulator.organizations.locations.orgPolicyViolationsPreviews.generate",
  },
  {
    method: "GET",
    path: "/v1beta/{parent}/replays",
    operationId: "policysimulator.projects.locations.replays.list",
  },
  {
    method: "POST",
    path: "/v1beta/{parent}/replays",
    operationId: "policysimulator.projects.locations.replays.create",
  },
  {
    method: "GET",
    path: "/v1beta/{parent}/results",
    operationId: "policysimulator.projects.locations.replays.results.list",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object payload used for request bodies and responses. */
export type JsonObject = Record<string, unknown>;

/** Standard Google API query parameters accepted by every operation. */
export interface CommonParams {
  /** V1 error format (`1` or `2`). */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response (`json`, `media`, `proto`). */
  alt?: string;
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for server-side applications. */
  quotaUser?: string;
  /** Upload protocol (`raw`, `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media. */
  uploadType?: string;
}

/** Parameters for listing long-running operations. */
export interface ListOperationsParams extends CommonParams {
  /** The name of the operation's parent resource. */
  name: string;
  /** The standard list filter. */
  filter?: string;
  /** The standard list page size. */
  pageSize?: number;
  /** The standard list page token. */
  pageToken?: string;
}

/** Parameters for listing the violations of an OrgPolicyViolationsPreview. */
export interface ListOrgPolicyViolationsParams extends CommonParams {
  /** The OrgPolicyViolationsPreview resource. */
  parent: string;
  /** Maximum number of items to return. */
  pageSize?: number;
  /** Page token from a previous call. */
  pageToken?: string;
}

/** Parameters for listing OrgPolicyViolationsPreviews. */
export interface ListOrgPolicyViolationsPreviewsParams extends CommonParams {
  /** The parent the violations are scoped to. */
  parent: string;
  /** Maximum number of items to return. */
  pageSize?: number;
  /** Page token from a previous call. */
  pageToken?: string;
}

/** Parameters for creating an OrgPolicyViolationsPreview. */
export interface CreateOrgPolicyViolationsPreviewParams extends CommonParams {
  /** The organization under which the preview will be created. */
  parent: string;
  /** Optional user-specified ID for the preview. */
  orgPolicyViolationsPreviewId?: string;
  /** The preview resource to create. */
  body?: JsonObject;
}

/** Parameters for generating an OrgPolicyViolationsPreview. */
export interface GenerateOrgPolicyViolationsPreviewParams extends CommonParams {
  /** The organization under which the preview will be created. */
  parent: string;
  /** The preview resource describing the overlay to simulate. */
  body?: JsonObject;
}

/** Parameters for listing Replays. */
export interface ListReplaysParams extends CommonParams {
  /** The project, folder or organization that owns the Replays. */
  parent: string;
  /** Maximum number of Replay objects to return. */
  pageSize?: number;
  /** Page token from a previous call. */
  pageToken?: string;
}

/** Parameters for creating a Replay. */
export interface CreateReplayParams extends CommonParams {
  /** The parent resource where this Replay will be created. */
  parent: string;
  /** The Replay resource to create. */
  body?: JsonObject;
}

/** Parameters for listing the results of a Replay. */
export interface ListReplayResultsParams extends CommonParams {
  /** The Replay whose results are listed. */
  parent: string;
  /** Maximum number of ReplayResult objects to return. */
  pageSize?: number;
  /** Page token from a previous call. */
  pageToken?: string;
}

/** Constructor options for {@link PolicySimulatorClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://policysimulator.googleapis.com/";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(param: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in path parameter "${param}"`);
  }
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error(`Invalid path segment in parameter "${param}"`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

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

function commonQuery(params: CommonParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/**
 * Typed client for the Policy Simulator API.
 *
 * @example
 * const client = new PolicySimulatorClient();
 * const replays = await client.listReplays({ parent: "projects/my-project/locations/global" });
 */
export class PolicySimulatorClient {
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
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1beta/{name}` — lists long-running operations. */
  async listOperations(params: ListOperationsParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      this.buildPath("/v1beta/{name}", { name: params.name }),
      { ...commonQuery(params), filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `GET /v1beta/{parent}/orgPolicyViolations` — lists OrgPolicyViolations. */
  async listOrgPolicyViolations(
    params: ListOrgPolicyViolationsParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      this.buildPath("/v1beta/{parent}/orgPolicyViolations", { parent: params.parent }),
      { ...commonQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `GET /v1beta/{parent}/orgPolicyViolationsPreviews` — lists previews. */
  async listOrgPolicyViolationsPreviews(
    params: ListOrgPolicyViolationsPreviewsParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      this.buildPath("/v1beta/{parent}/orgPolicyViolationsPreviews", { parent: params.parent }),
      { ...commonQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1beta/{parent}/orgPolicyViolationsPreviews` — creates a preview. */
  async createOrgPolicyViolationsPreview(
    params: CreateOrgPolicyViolationsPreviewParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      this.buildPath("/v1beta/{parent}/orgPolicyViolationsPreviews", { parent: params.parent }),
      {
        ...commonQuery(params),
        orgPolicyViolationsPreviewId: params.orgPolicyViolationsPreviewId,
      },
      params.body,
      options
    );
  }

  /** `POST /v1beta/{parent}/orgPolicyViolationsPreviews:generate` — generates a preview. */
  async generateOrgPolicyViolationsPreview(
    params: GenerateOrgPolicyViolationsPreviewParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      this.buildPath("/v1beta/{parent}/orgPolicyViolationsPreviews:generate", { parent: params.parent }),
      commonQuery(params),
      params.body,
      options
    );
  }

  /** `GET /v1beta/{parent}/replays` — lists Replays. */
  async listReplays(params: ListReplaysParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      this.buildPath("/v1beta/{parent}/replays", { parent: params.parent }),
      { ...commonQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1beta/{parent}/replays` — creates and starts a Replay. */
  async createReplay(params: CreateReplayParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      this.buildPath("/v1beta/{parent}/replays", { parent: params.parent }),
      commonQuery(params),
      params.body,
      options
    );
  }

  /** `GET /v1beta/{parent}/results` — lists the results of a Replay. */
  async listReplayResults(params: ListReplayResultsParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      this.buildPath("/v1beta/{parent}/results", { parent: params.parent }),
      { ...commonQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  private buildPath(template: string, values: Record<string, string>): string {
    let out = template;
    for (const [key, value] of Object.entries(values)) {
      out = out.split(`{${key}}`).join(encodePathValue(key, value));
    }
    return out;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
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
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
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

/** Convenience factory mirroring `new PolicySimulatorClient(options)`. */
export function createClient(options: ClientOptions = {}): PolicySimulatorClient {
  return new PolicySimulatorClient(options);
}
