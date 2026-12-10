/**
 * Zero-dependency TypeScript SDK for the Blockchain Node Engine API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of
 * `specs/valid/apisguru-apis-googleapis.com-blockchainnodeengine-v1-openapi.json`
 * is implemented and declared in {@link SDK_ENDPOINTS} for 100% parity.
 */
import type {
  BlockchainNode,
  CancelOperationRequest,
  GoogleProtobufEmpty,
  ListBlockchainNodesResponse,
  ListLocationsResponse,
  ListOperationsResponse,
  Operation,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A scalar value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | undefined;

/**
 * Google API system parameters accepted by every operation.
 * Property names are camelCase; they are serialized to their wire names.
 */
export type GlobalParams = {
  /** `$.xgafv` - V1 error format. */
  dollarXgafv?: "1" | "2";
  /** `access_token` - OAuth access token. */
  accessToken?: string;
  /** `alt` - Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** `callback` - JSONP callback name. */
  callback?: string;
  /** `fields` - Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** `key` - API key identifying the calling project. */
  key?: string;
  /** `oauth_token` - OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** `prettyPrint` - Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** `quotaUser` - Arbitrary string used for quota purposes on the server side. */
  quotaUser?: string;
  /** `upload_protocol` - Upload protocol for media uploads. */
  uploadProtocol?: string;
  /** `uploadType` - Legacy upload protocol for media uploads. */
  uploadType?: string;
};

/** Configuration for {@link BlockchainNodeEngineClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://blockchainnodeengine.googleapis.com`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link ClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  /** Values substituted into `{placeholder}` segments of the path template. */
  pathParams?: Record<string, string | number | boolean>;
  /** Query-string parameters, serialized to their wire names. */
  query?: object;
  /** Request payload, serialized as JSON when present. */
  body?: unknown;
  /** Extra headers for this request only. */
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class BlockchainNodeEngineError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "BlockchainNodeEngineError";
    this.status = status;
    this.body = body;
  }
}

const OPERATIONS = {
  deleteOperation: { method: "DELETE", path: "/v1/{name}" },
  getOperation: { method: "GET", path: "/v1/{name}" },
  updateBlockchainNode: { method: "PATCH", path: "/v1/{name}" },
  listLocations: { method: "GET", path: "/v1/{name}/locations" },
  listOperations: { method: "GET", path: "/v1/{name}/operations" },
  cancelOperation: { method: "POST", path: "/v1/{name}:cancel" },
  listBlockchainNodes: { method: "GET", path: "/v1/{parent}/blockchainNodes" },
  createBlockchainNode: { method: "POST", path: "/v1/{parent}/blockchainNodes" },
} as const;

/** Name of an operation declared in the SDK manifest. */
export type OperationName = keyof typeof OPERATIONS;

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://blockchainnodeengine.googleapis.com";

const QUERY_ALIASES: Record<string, string> = {
  dollarXgafv: "$.xgafv",
  accessToken: "access_token",
  oauthToken: "oauth_token",
  uploadProtocol: "upload_protocol",
};

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathSegment(segment: string): string {
  if (segment.length === 0) {
    throw new Error("Path parameter segment must not be empty");
  }
  if (/[\r\n]/.test(segment)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (segment === "." || segment === "..") {
    throw new Error(`Unsafe path parameter segment: ${segment}`);
  }
  return encodeURIComponent(segment);
}

/**
 * Encodes a Google-style resource name for use in a path template.
 * Resource names such as `projects/p/locations/l/operations/o` legitimately
 * contain slashes, so each segment is validated and percent-encoded
 * individually while the separators are preserved.
 */
export function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return raw.split("/").map(encodePathSegment).join("/");
}

/** Serializes camelCase parameter objects into their wire query names. */
function serializeQuery(params: object | undefined): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  if (!params) {
    return out;
  }
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) {
      continue;
    }
    out[QUERY_ALIASES[key] ?? key] = value as QueryValue;
  }
  return out;
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: object
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  for (const [key, value] of Object.entries(serializeQuery(query))) {
    if (value !== undefined) {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof BlockchainNodeEngineError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Blockchain Node Engine API v1. */
export class BlockchainNodeEngineClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof BlockchainNodeEngineError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new BlockchainNodeEngineError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  private call<T>(op: OperationName, opts: RequestOptions = {}): Promise<T> {
    const entry = OPERATIONS[op];
    return this.request<T>(entry.method, entry.path, opts);
  }

  /** `DELETE /v1/{name}` - Deletes a long-running operation. */
  deleteOperation(name: string, params: GlobalParams & { requestId?: string } = {}): Promise<GoogleProtobufEmpty> {
    return this.call<GoogleProtobufEmpty>("deleteOperation", { pathParams: { name }, query: params });
  }

  /** `GET /v1/{name}` - Gets the latest state of a long-running operation. */
  getOperation(name: string, params: GlobalParams = {}): Promise<Operation> {
    return this.call<Operation>("getOperation", { pathParams: { name }, query: params });
  }

  /** `PATCH /v1/{name}` - Updates the parameters of a single blockchain node. */
  updateBlockchainNode(
    name: string,
    body: BlockchainNode,
    params: GlobalParams & { requestId?: string; updateMask?: string } = {}
  ): Promise<Operation> {
    return this.call<Operation>("updateBlockchainNode", { pathParams: { name }, query: params, body });
  }

  /** `GET /v1/{name}/locations` - Lists information about the supported locations. */
  listLocations(
    name: string,
    params: GlobalParams & { filter?: string; pageSize?: number; pageToken?: string } = {}
  ): Promise<ListLocationsResponse> {
    return this.call<ListLocationsResponse>("listLocations", { pathParams: { name }, query: params });
  }

  /** `GET /v1/{name}/operations` - Lists operations matching a filter. */
  listOperations(
    name: string,
    params: GlobalParams & { filter?: string; pageSize?: number; pageToken?: string } = {}
  ): Promise<ListOperationsResponse> {
    return this.call<ListOperationsResponse>("listOperations", { pathParams: { name }, query: params });
  }

  /** `POST /v1/{name}:cancel` - Starts asynchronous cancellation of an operation. */
  cancelOperation(
    name: string,
    body: CancelOperationRequest = {},
    params: GlobalParams = {}
  ): Promise<GoogleProtobufEmpty> {
    return this.call<GoogleProtobufEmpty>("cancelOperation", { pathParams: { name }, query: params, body });
  }

  /** `GET /v1/{parent}/blockchainNodes` - Lists blockchain nodes in a project and location. */
  listBlockchainNodes(
    parent: string,
    params: GlobalParams & { filter?: string; orderBy?: string; pageSize?: number; pageToken?: string } = {}
  ): Promise<ListBlockchainNodesResponse> {
    return this.call<ListBlockchainNodesResponse>("listBlockchainNodes", { pathParams: { parent }, query: params });
  }

  /** `POST /v1/{parent}/blockchainNodes` - Creates a new blockchain node. */
  createBlockchainNode(
    parent: string,
    body: BlockchainNode,
    params: GlobalParams & { blockchainNodeId?: string; requestId?: string } = {}
  ): Promise<Operation> {
    return this.call<Operation>("createBlockchainNode", { pathParams: { parent }, query: params, body });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = (
  Object.keys(OPERATIONS) as OperationName[]
).map((operationId) => {
  const entry = OPERATIONS[operationId];
  return { method: entry.method, path: entry.path, operationId };
});
