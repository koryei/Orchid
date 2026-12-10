/**
 * Zero-dependency TypeScript SDK for the HubSpot Automation Actions V4 API
 * (`apisguru-apis-hubapi.com-automation-v4-openapi`).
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
    method: "POST",
    path: "/automation/v4/actions/callbacks/complete",
    operationId: "completeCallbackBatch",
  },
  {
    method: "POST",
    path: "/automation/v4/actions/callbacks/{callbackId}/complete",
    operationId: "completeCallback",
  },
  { method: "GET", path: "/automation/v4/actions/{appId}", operationId: "getActionDefinitionsPage" },
  { method: "POST", path: "/automation/v4/actions/{appId}", operationId: "createActionDefinition" },
  {
    method: "DELETE",
    path: "/automation/v4/actions/{appId}/{definitionId}",
    operationId: "archiveActionDefinition",
  },
  {
    method: "GET",
    path: "/automation/v4/actions/{appId}/{definitionId}",
    operationId: "getActionDefinitionById",
  },
  {
    method: "PATCH",
    path: "/automation/v4/actions/{appId}/{definitionId}",
    operationId: "patchActionDefinition",
  },
  {
    method: "GET",
    path: "/automation/v4/actions/{appId}/{definitionId}/functions",
    operationId: "getActionFunctionsPage",
  },
  {
    method: "DELETE",
    path: "/automation/v4/actions/{appId}/{definitionId}/functions/{functionType}",
    operationId: "archiveActionFunctionByType",
  },
  {
    method: "GET",
    path: "/automation/v4/actions/{appId}/{definitionId}/functions/{functionType}",
    operationId: "getActionFunctionByType",
  },
  {
    method: "PUT",
    path: "/automation/v4/actions/{appId}/{definitionId}/functions/{functionType}",
    operationId: "createOrReplaceActionFunctionByType",
  },
  {
    method: "DELETE",
    path: "/automation/v4/actions/{appId}/{definitionId}/functions/{functionType}/{functionId}",
    operationId: "archiveActionFunction",
  },
  {
    method: "GET",
    path: "/automation/v4/actions/{appId}/{definitionId}/functions/{functionType}/{functionId}",
    operationId: "getActionFunctionById",
  },
  {
    method: "PUT",
    path: "/automation/v4/actions/{appId}/{definitionId}/functions/{functionType}/{functionId}",
    operationId: "createOrReplaceActionFunction",
  },
  {
    method: "GET",
    path: "/automation/v4/actions/{appId}/{definitionId}/revisions",
    operationId: "getActionRevisionsPage",
  },
  {
    method: "GET",
    path: "/automation/v4/actions/{appId}/{definitionId}/revisions/{revisionId}",
    operationId: "getActionRevisionById",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object exchanged with the API. */
export type JsonObject = Record<string, unknown>;

/** A function hook type supported by an action definition. */
export type FunctionType =
  | "PRE_ACTION_EXECUTION"
  | "PRE_FETCH_OPTIONS"
  | "POST_FETCH_OPTIONS"
  | "POST_ACTION_EXECUTION";

/** Every function hook type, in schema order. */
export const FUNCTION_TYPES = [
  "PRE_ACTION_EXECUTION",
  "PRE_FETCH_OPTIONS",
  "POST_FETCH_OPTIONS",
  "POST_ACTION_EXECUTION",
] as const satisfies readonly FunctionType[];

/** Paging parameters shared by list operations. */
export interface PageParams {
  /** The maximum number of results to display per page. */
  limit?: number;
  /** The paging cursor token of the last successfully read resource. */
  after?: string;
  /** Whether to return only results that have been archived. */
  archived?: boolean;
}

/** Parameters of `GET /automation/v4/actions/{appId}/{definitionId}`. */
export interface GetDefinitionParams {
  /** Whether to return only results that have been archived. */
  archived?: boolean;
}

/** Paging parameters of the revisions list operation. */
export interface RevisionPageParams {
  /** The maximum number of results to display per page. */
  limit?: number;
  /** The paging cursor token of the last successfully read resource. */
  after?: string;
}

/** Output fields produced by a callback completion. */
export interface CallbackCompletionRequest {
  readonly outputFields: Record<string, string>;
}

/** One entry of a batch callback completion. */
export interface CallbackCompletionBatchRequest {
  readonly callbackId: string;
  readonly outputFields: Record<string, string>;
}

/** Batch wrapper accepted by `POST /automation/v4/actions/callbacks/complete`. */
export interface BatchInputCallbackCompletionBatchRequest {
  readonly inputs: readonly CallbackCompletionBatchRequest[];
}

/** Further information about an error. */
export interface ErrorDetail {
  readonly code?: string;
  readonly context?: Record<string, readonly string[]>;
  readonly in?: string;
  readonly message: string;
  readonly subCategory?: string;
}

/** Error envelope returned by the API on failure. */
export interface ApiErrorPayload {
  readonly category: string;
  readonly correlationId: string;
  readonly message: string;
  readonly context?: Record<string, readonly string[]>;
  readonly errors?: readonly ErrorDetail[];
  readonly links?: Record<string, string>;
  readonly subCategory?: string;
}

/** Forward paging cursor of a list response. */
export interface NextPage {
  readonly after: string;
  readonly link?: string;
}

/** Forward paging envelope. */
export interface ForwardPaging {
  readonly next?: NextPage;
}

/** Generic paged collection response. */
export interface CollectionResponse<T> {
  readonly results: readonly T[];
  readonly paging?: ForwardPaging;
}

/** Identifier of a function attached to a definition. */
export interface PublicActionFunctionIdentifier {
  readonly functionType: FunctionType;
  readonly id?: string;
}

/** A function with its source attached to a definition. */
export interface PublicActionFunction {
  readonly functionSource: string;
  readonly functionType: FunctionType;
  readonly id?: string;
}

/** A published revision of an action definition. */
export interface PublicActionRevision {
  readonly createdAt: string;
  readonly definition: JsonObject;
  readonly id: string;
  readonly revisionId: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Developer API key, sent as the `hapikey` query parameter. */
  apiKey?: string;
  /** OAuth access token, sent as an `Authorization: Bearer` header. */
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

const DEFAULT_BASE_URL = "https://api.hubapi.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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

interface CallOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  rawBody?: string;
  signal?: AbortSignal;
}

/**
 * Typed client for the HubSpot Automation Actions V4 API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.HUBSPOT_TOKEN });
 * const page = await client.getActionDefinitionsPage(123456);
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

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string | number | boolean> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /automation/v4/actions/callbacks/complete` — completes a batch of callbacks. */
  async completeCallbackBatch(
    body: BatchInputCallbackCompletionBatchRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call<void>("POST", "/automation/v4/actions/callbacks/complete", { body, signal: options.signal });
  }

  /** `POST /automation/v4/actions/callbacks/{callbackId}/complete` — completes a single callback. */
  async completeCallback(
    callbackId: string,
    body: CallbackCompletionRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call<void>("POST", "/automation/v4/actions/callbacks/{callbackId}/complete", {
      pathParams: { callbackId },
      body,
      signal: options.signal,
    });
  }

  /** `GET /automation/v4/actions/{appId}` — get paged extension definitions. */
  async getActionDefinitionsPage(
    appId: number,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<CollectionResponse<JsonObject>> {
    return this.call<CollectionResponse<JsonObject>>("GET", "/automation/v4/actions/{appId}", {
      pathParams: { appId },
      query: { limit: params.limit, after: params.after, archived: params.archived },
      signal: options.signal,
    });
  }

  /** `POST /automation/v4/actions/{appId}` — create a new extension definition. */
  async createActionDefinition(appId: number, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/automation/v4/actions/{appId}", {
      pathParams: { appId },
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /automation/v4/actions/{appId}/{definitionId}` — archive an extension definition. */
  async archiveActionDefinition(appId: number, definitionId: string, options: RequestOptions = {}): Promise<void> {
    await this.call<void>("DELETE", "/automation/v4/actions/{appId}/{definitionId}", {
      pathParams: { appId, definitionId },
      signal: options.signal,
    });
  }

  /** `GET /automation/v4/actions/{appId}/{definitionId}` — get extension definition by id. */
  async getActionDefinitionById(
    appId: number,
    definitionId: string,
    params: GetDefinitionParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/automation/v4/actions/{appId}/{definitionId}", {
      pathParams: { appId, definitionId },
      query: { archived: params.archived },
      signal: options.signal,
    });
  }

  /** `PATCH /automation/v4/actions/{appId}/{definitionId}` — patch an existing extension definition. */
  async patchActionDefinition(
    appId: number,
    definitionId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call<JsonObject>("PATCH", "/automation/v4/actions/{appId}/{definitionId}", {
      pathParams: { appId, definitionId },
      body,
      signal: options.signal,
    });
  }

  /** `GET /automation/v4/actions/{appId}/{definitionId}/functions` — all functions of a definition. */
  async getActionFunctionsPage(
    appId: number,
    definitionId: string,
    options: RequestOptions = {}
  ): Promise<CollectionResponse<PublicActionFunctionIdentifier>> {
    return this.call<CollectionResponse<PublicActionFunctionIdentifier>>(
      "GET",
      "/automation/v4/actions/{appId}/{definitionId}/functions",
      { pathParams: { appId, definitionId }, signal: options.signal }
    );
  }

  /** `DELETE /automation/v4/actions/{appId}/{definitionId}/functions/{functionType}` — delete a function by type. */
  async archiveActionFunctionByType(
    appId: number,
    definitionId: string,
    functionType: FunctionType,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call<void>("DELETE", "/automation/v4/actions/{appId}/{definitionId}/functions/{functionType}", {
      pathParams: { appId, definitionId, functionType },
      signal: options.signal,
    });
  }

  /** `GET /automation/v4/actions/{appId}/{definitionId}/functions/{functionType}` — get a function by type. */
  async getActionFunctionByType(
    appId: number,
    definitionId: string,
    functionType: FunctionType,
    options: RequestOptions = {}
  ): Promise<PublicActionFunction> {
    return this.call<PublicActionFunction>("GET", "/automation/v4/actions/{appId}/{definitionId}/functions/{functionType}", {
      pathParams: { appId, definitionId, functionType },
      signal: options.signal,
    });
  }

  /** `PUT /automation/v4/actions/{appId}/{definitionId}/functions/{functionType}` — insert a function by type. */
  async createOrReplaceActionFunctionByType(
    appId: number,
    definitionId: string,
    functionType: FunctionType,
    functionSource: string,
    options: RequestOptions = {}
  ): Promise<PublicActionFunctionIdentifier> {
    return this.call<PublicActionFunctionIdentifier>(
      "PUT",
      "/automation/v4/actions/{appId}/{definitionId}/functions/{functionType}",
      { pathParams: { appId, definitionId, functionType }, rawBody: functionSource, signal: options.signal }
    );
  }

  /** `DELETE /automation/v4/actions/{appId}/{definitionId}/functions/{functionType}/{functionId}` — archive a function. */
  async archiveActionFunction(
    appId: number,
    definitionId: string,
    functionType: FunctionType,
    functionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call<void>(
      "DELETE",
      "/automation/v4/actions/{appId}/{definitionId}/functions/{functionType}/{functionId}",
      { pathParams: { appId, definitionId, functionType, functionId }, signal: options.signal }
    );
  }

  /** `GET /automation/v4/actions/{appId}/{definitionId}/functions/{functionType}/{functionId}` — get a function. */
  async getActionFunctionById(
    appId: number,
    definitionId: string,
    functionType: FunctionType,
    functionId: string,
    options: RequestOptions = {}
  ): Promise<PublicActionFunction> {
    return this.call<PublicActionFunction>(
      "GET",
      "/automation/v4/actions/{appId}/{definitionId}/functions/{functionType}/{functionId}",
      { pathParams: { appId, definitionId, functionType, functionId }, signal: options.signal }
    );
  }

  /** `PUT /automation/v4/actions/{appId}/{definitionId}/functions/{functionType}/{functionId}` — replace a function. */
  async createOrReplaceActionFunction(
    appId: number,
    definitionId: string,
    functionType: FunctionType,
    functionId: string,
    functionSource: string,
    options: RequestOptions = {}
  ): Promise<PublicActionFunctionIdentifier> {
    return this.call<PublicActionFunctionIdentifier>(
      "PUT",
      "/automation/v4/actions/{appId}/{definitionId}/functions/{functionType}/{functionId}",
      {
        pathParams: { appId, definitionId, functionType, functionId },
        rawBody: functionSource,
        signal: options.signal,
      }
    );
  }

  /** `GET /automation/v4/actions/{appId}/{definitionId}/revisions` — all revisions of a definition. */
  async getActionRevisionsPage(
    appId: number,
    definitionId: string,
    params: RevisionPageParams = {},
    options: RequestOptions = {}
  ): Promise<CollectionResponse<PublicActionRevision>> {
    return this.call<CollectionResponse<PublicActionRevision>>(
      "GET",
      "/automation/v4/actions/{appId}/{definitionId}/revisions",
      {
        pathParams: { appId, definitionId },
        query: { limit: params.limit, after: params.after },
        signal: options.signal,
      }
    );
  }

  /** `GET /automation/v4/actions/{appId}/{definitionId}/revisions/{revisionId}` — a revision by id. */
  async getActionRevisionById(
    appId: number,
    definitionId: string,
    revisionId: string,
    options: RequestOptions = {}
  ): Promise<PublicActionRevision> {
    return this.call<PublicActionRevision>(
      "GET",
      "/automation/v4/actions/{appId}/{definitionId}/revisions/{revisionId}",
      { pathParams: { appId, definitionId, revisionId }, signal: options.signal }
    );
  }

  private async call<T>(method: string, pathTemplate: string, options: CallOptions): Promise<T> {
    const query: Record<string, QueryValue> = { ...options.query };
    if (this.apiKey !== undefined) {
      query["hapikey"] = this.apiKey;
    }
    const url = this.buildUrl(pathTemplate, options.pathParams, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        headers.set("Accept", "application/json");

        let payload: string | undefined;
        if (options.rawBody !== undefined) {
          headers.set("Content-Type", "text/plain");
          payload = options.rawBody;
        } else if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(options.body);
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
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
