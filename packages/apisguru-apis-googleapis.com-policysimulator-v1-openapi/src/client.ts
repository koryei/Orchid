/**
 * Zero-dependency TypeScript SDK for the Policy Simulator API (v1)
 * (`apisguru-apis-googleapis.com-policysimulator-v1-openapi`).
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
  {
    method: "GET",
    path: "/v1/{name}",
    operationId: "policysimulator.projects.locations.replays.operations.list",
  },
  {
    method: "GET",
    path: "/v1/{parent}/orgPolicyViolations",
    operationId: "policysimulator.organizations.locations.orgPolicyViolationsPreviews.orgPolicyViolations.list",
  },
  {
    method: "GET",
    path: "/v1/{parent}/orgPolicyViolationsPreviews",
    operationId: "policysimulator.organizations.locations.orgPolicyViolationsPreviews.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/orgPolicyViolationsPreviews",
    operationId: "policysimulator.organizations.locations.orgPolicyViolationsPreviews.create",
  },
  {
    method: "POST",
    path: "/v1/{parent}/replays",
    operationId: "policysimulator.projects.locations.replays.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/results",
    operationId: "policysimulator.projects.locations.replays.results.list",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON object, used for request bodies and open API payloads. */
export type JsonObject = Record<string, unknown>;

/** The query parameters shared by every operation of the API. */
export interface GlobalParams {
  /** V1 error format (`$.xgafv`). */
  dollarXgafv?: "1" | "2";
  /** OAuth access token query parameter. */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary string for quota purposes, at most 40 characters. */
  quotaUser?: string;
  /** Upload protocol for media (`raw`, `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol (`media`, `multipart`). */
  uploadType?: string;
}

/** A status object signalling an error, mirroring `google.rpc.Status`. */
export interface GoogleRpcStatus {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly JsonObject[];
}

/** A long-running operation returned by mutating calls. */
export interface GoogleLongrunningOperation {
  readonly name?: string;
  readonly done?: boolean;
  readonly error?: GoogleRpcStatus;
  readonly metadata?: JsonObject;
  readonly response?: JsonObject;
}

/** Response message for `Operations.ListOperations`. */
export interface GoogleLongrunningListOperationsResponse {
  readonly operations?: readonly GoogleLongrunningOperation[];
  readonly nextPageToken?: string;
}

/** The principal, resource and permission that were replayed. */
export interface AccessTuple {
  readonly principal?: string;
  readonly fullResourceName?: string;
  readonly permission?: string;
}

/** A whole or partial calendar date. */
export interface GoogleTypeDate {
  readonly year?: number;
  readonly month?: number;
  readonly day?: number;
}

/** The result of replaying a single access tuple against a simulated state. */
export interface ReplayResult {
  readonly name?: string;
  readonly parent?: string;
  readonly accessTuple?: AccessTuple;
  readonly diff?: JsonObject;
  readonly error?: GoogleRpcStatus;
  readonly lastSeenDate?: GoogleTypeDate;
}

/** Response message for `Simulator.ListReplayResults`. */
export interface GoogleCloudPolicysimulatorV1ListReplayResultsResponse {
  readonly replayResults?: readonly ReplayResult[];
  readonly nextPageToken?: string;
}

/** A single resource violating a single OrgPolicy constraint. */
export interface OrgPolicyViolation {
  readonly name?: string;
  readonly customConstraint?: JsonObject;
  readonly error?: GoogleRpcStatus;
  readonly resource?: JsonObject;
}

/** Response message for `OrgPolicyViolationsPreviewService.ListOrgPolicyViolations`. */
export interface GoogleCloudPolicysimulatorV1ListOrgPolicyViolationsResponse {
  readonly orgPolicyViolations?: readonly OrgPolicyViolation[];
  readonly nextPageToken?: string;
}

/** A preview of the violations that will exist after an OrgPolicy change. */
export interface OrgPolicyViolationsPreview {
  readonly name?: string;
  readonly createTime?: string;
  readonly state?: string;
  readonly overlay?: JsonObject;
  readonly customConstraints?: readonly string[];
  readonly resourceCounts?: JsonObject;
  readonly violationsCount?: number;
}

/** Response message for `OrgPolicyViolationsPreviewService.ListOrgPolicyViolationsPreviews`. */
export interface GoogleCloudPolicysimulatorV1ListOrgPolicyViolationsPreviewsResponse {
  readonly orgPolicyViolationsPreviews?: readonly OrgPolicyViolationsPreview[];
  readonly nextPageToken?: string;
}

/** Parameters accepted by {@link OrchidClient.listOperations}. */
export interface ListOperationsParams extends GlobalParams {
  /** The name of the operation's parent resource. */
  name: string;
  /** The standard list filter. */
  filter?: string;
  /** The standard list page size. */
  pageSize?: number;
  /** The standard list page token. */
  pageToken?: string;
}

/** Parameters accepted by {@link OrchidClient.listOrgPolicyViolations}. */
export interface ListOrgPolicyViolationsParams extends GlobalParams {
  /** The OrgPolicyViolationsPreview to read violations from. */
  parent: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters accepted by {@link OrchidClient.listOrgPolicyViolationsPreviews}. */
export interface ListOrgPolicyViolationsPreviewsParams extends GlobalParams {
  /** The parent the violations are scoped to. */
  parent: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters accepted by {@link OrchidClient.createOrgPolicyViolationsPreview}. */
export interface CreateOrgPolicyViolationsPreviewParams extends GlobalParams {
  /** The organization under which the preview is created. */
  parent: string;
  /** Optional user-specified ID for the preview. */
  orgPolicyViolationsPreviewId?: string;
  /** The proposed OrgPolicy overlay to preview violations for. */
  body: JsonObject;
}

/** Parameters accepted by {@link OrchidClient.createReplay}. */
export interface CreateReplayParams extends GlobalParams {
  /** The project, folder or organization that owns the Replay. */
  parent: string;
  /** The Replay configuration to create and start. */
  body: JsonObject;
}

/** Parameters accepted by {@link OrchidClient.listReplayResults}. */
export interface ListReplayResultsParams extends GlobalParams {
  /** The Replay whose results are listed. */
  parent: string;
  pageSize?: number;
  pageToken?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://policysimulator.googleapis.com`. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** OAuth access token sent as an `Authorization: Bearer` header. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://policysimulator.googleapis.com";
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

function encodePathParam(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal segment rejected");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
}

function globalQuery(params: GlobalParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.dollarXgafv,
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
 * const client = new OrchidClient({ accessToken: token });
 * const previews = await client.listOrgPolicyViolationsPreviews({
 *   parent: "organizations/123/locations/global",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    template: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const filled = fillPath(template, pathParams);
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1/{name}` — lists operations matching the given filter. */
  async listOperations(
    params: ListOperationsParams,
    options: RequestOptions = {}
  ): Promise<GoogleLongrunningListOperationsResponse> {
    return this.request<GoogleLongrunningListOperationsResponse>(
      "GET",
      "/v1/{name}",
      { name: params.name },
      {
        ...globalQuery(params),
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `GET /v1/{parent}/orgPolicyViolations` — lists violations in a preview. */
  async listOrgPolicyViolations(
    params: ListOrgPolicyViolationsParams,
    options: RequestOptions = {}
  ): Promise<GoogleCloudPolicysimulatorV1ListOrgPolicyViolationsResponse> {
    return this.request<GoogleCloudPolicysimulatorV1ListOrgPolicyViolationsResponse>(
      "GET",
      "/v1/{parent}/orgPolicyViolations",
      { parent: params.parent },
      { ...globalQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `GET /v1/{parent}/orgPolicyViolationsPreviews` — lists previews in an organization. */
  async listOrgPolicyViolationsPreviews(
    params: ListOrgPolicyViolationsPreviewsParams,
    options: RequestOptions = {}
  ): Promise<GoogleCloudPolicysimulatorV1ListOrgPolicyViolationsPreviewsResponse> {
    return this.request<GoogleCloudPolicysimulatorV1ListOrgPolicyViolationsPreviewsResponse>(
      "GET",
      "/v1/{parent}/orgPolicyViolationsPreviews",
      { parent: params.parent },
      { ...globalQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/orgPolicyViolationsPreviews` — creates a violations preview. */
  async createOrgPolicyViolationsPreview(
    params: CreateOrgPolicyViolationsPreviewParams,
    options: RequestOptions = {}
  ): Promise<GoogleLongrunningOperation> {
    return this.request<GoogleLongrunningOperation>(
      "POST",
      "/v1/{parent}/orgPolicyViolationsPreviews",
      { parent: params.parent },
      {
        ...globalQuery(params),
        orgPolicyViolationsPreviewId: params.orgPolicyViolationsPreviewId,
      },
      params.body,
      options
    );
  }

  /** `POST /v1/{parent}/replays` — creates and starts a Replay. */
  async createReplay(
    params: CreateReplayParams,
    options: RequestOptions = {}
  ): Promise<GoogleLongrunningOperation> {
    return this.request<GoogleLongrunningOperation>(
      "POST",
      "/v1/{parent}/replays",
      { parent: params.parent },
      globalQuery(params),
      params.body,
      options
    );
  }

  /** `GET /v1/{parent}/results` — lists the results of running a Replay. */
  async listReplayResults(
    params: ListReplayResultsParams,
    options: RequestOptions = {}
  ): Promise<GoogleCloudPolicysimulatorV1ListReplayResultsResponse> {
    return this.request<GoogleCloudPolicysimulatorV1ListReplayResultsResponse>(
      "GET",
      "/v1/{parent}/results",
      { parent: params.parent },
      { ...globalQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
    options: RequestOptions
  ): Promise<T> {
    const merged: Record<string, QueryValue> = { ...query };
    if (merged.key === undefined) {
      merged.key = this.apiKey;
    }
    const url = this.buildUrl(template, pathParams, merged);

    for (let attempt = 0; ; attempt += 1) {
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          clearTimeout(timer);
          options.signal?.removeEventListener("abort", forwardAbort);
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
