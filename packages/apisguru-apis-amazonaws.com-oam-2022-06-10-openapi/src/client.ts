/**
 * Zero-dependency TypeScript SDK for Amazon CloudWatch Observability Access
 * Manager (`apisguru-apis-amazonaws.com-oam-2022-06-10-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * OAM speaks the AWS REST-JSON protocol: operations are selected by the HTTP
 * method plus the URI path, with JSON request bodies and query parameters.
 */
import {
  OPERATION_BY_ID,
  OPERATIONS_METADATA,
  type HttpMethod,
  type OamOperationId,
  type OperationMetadata,
} from "./client.part";

export {
  OPERATION_BY_ID,
  OPERATIONS_METADATA,
  type HttpMethod,
  type OamOperationId,
  type OperationMetadata,
};

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A JSON object value. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Any JSON-encodable value. */
export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];

/** Every operation ID defined by the OAM OpenAPI document. */
export const OPERATION_IDS: readonly OamOperationId[] = OPERATIONS_METADATA.map(
  (operation) => operation.operationId
);

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS_METADATA.map((operation) => ({
  method: operation.method,
  path: operation.path,
  operationId: operation.operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** The resource types that can be shared through a link. */
export type ResourceType = "AWS::CloudWatch::Metric" | "AWS::Logs::LogGroup" | "AWS::XRay::Trace";

/** A tag map, as accepted by the tagging operations. */
export type TagMap = Readonly<Record<string, string>>;

/** One attached link returned by `ListAttachedLinks`. */
export interface ListAttachedLinksItem {
  readonly Label?: string;
  readonly LinkArn?: string;
  readonly ResourceTypes?: readonly string[];
}

/** One link returned by `ListLinks`. */
export interface ListLinksItem {
  readonly Arn?: string;
  readonly Id?: string;
  readonly Label?: string;
  readonly ResourceTypes?: readonly string[];
  readonly SinkArn?: string;
}

/** One sink returned by `ListSinks`. */
export interface ListSinksItem {
  readonly Arn?: string;
  readonly Id?: string;
  readonly Name?: string;
}

/** Input payloads of every operation, keyed by operation ID. */
export interface OamInputMap {
  CreateLink: {
    readonly LabelTemplate: string;
    readonly ResourceTypes: readonly ResourceType[];
    readonly SinkIdentifier: string;
    readonly Tags?: TagMap;
  };
  CreateSink: { readonly Name: string; readonly Tags?: TagMap };
  DeleteLink: { readonly Identifier: string };
  DeleteSink: { readonly Identifier: string };
  GetLink: { readonly Identifier: string };
  GetSink: { readonly Identifier: string };
  GetSinkPolicy: { readonly SinkIdentifier: string };
  ListAttachedLinks: {
    readonly SinkIdentifier: string;
    readonly MaxResults?: number;
    readonly NextToken?: string;
  };
  ListLinks: { readonly MaxResults?: number; readonly NextToken?: string };
  ListSinks: { readonly MaxResults?: number; readonly NextToken?: string };
  ListTagsForResource: { readonly ResourceArn: string };
  TagResource: { readonly ResourceArn: string; readonly Tags: TagMap };
  UntagResource: { readonly ResourceArn: string; readonly tagKeys: readonly string[] };
  PutSinkPolicy: { readonly SinkIdentifier: string; readonly Policy: string };
  UpdateLink: { readonly Identifier: string; readonly ResourceTypes: readonly ResourceType[] };
}

/** Constructor options for {@link OamClient}. */
export interface ClientOptions {
  /** API root, defaults to the regional OAM endpoint. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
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

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function defaultBaseUrl(region: string): string {
  return `https://oam.${region}.amazonaws.com`;
}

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

function toRecord(input: unknown): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (input === null || typeof input !== "object") {
    return out;
  }
  for (const [key, value] of Object.entries(input)) {
    out[key] = value;
  }
  return out;
}

function parseBody(text: string, ok: boolean): JsonObject {
  if (text.length === 0) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed !== null && typeof parsed === "object") {
      return parsed as JsonObject;
    }
    return { value: parsed as JsonValue };
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return { message: text };
  }
}

/**
 * Typed client for the Amazon CloudWatch Observability Access Manager API.
 *
 * @example
 * const client = new OamClient({ region: "eu-west-1" });
 * const sinks = await client.listSinks({ MaxResults: 10 });
 */
export class OamClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? defaultBaseUrl(this.region);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Path parameters are substituted and the OpenAPI fragment (the `#tagKeys`
   * suffix of `UntagResource`) is dropped because `tagKeys` travels as a query
   * parameter.
   */
  buildUrl(
    path: string,
    pathParams: Readonly<Record<string, unknown>> = {},
    query: Readonly<Record<string, unknown>> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const template = path.split("#")[0] ?? path;
    const resolved = template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
      const value = pathParams[name];
      if (value === undefined || value === null) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      const text = String(value);
      if (/[\r\n]/.test(text)) {
        throw new Error("Invalid CRLF sequence in path parameter");
      }
      if (text.split("/").includes("..")) {
        throw new Error("Path traversal blocked");
      }
      return encodeURIComponent(text);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Typed entry point: invoke one operation with its documented input shape. */
  call<K extends OamOperationId>(
    operationId: K,
    input: OamInputMap[K],
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.invoke(operationId, input, options);
  }

  /** Invoke an operation with a raw payload. */
  async invoke(
    operationId: OamOperationId,
    input: unknown = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const operation = OPERATION_BY_ID.get(operationId);
    if (!operation) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const source = toRecord(input);
    const pathParams: Record<string, unknown> = {};
    for (const name of operation.pathParams) {
      pathParams[name] = source[name];
    }
    const query: Record<string, unknown> = {};
    for (const name of operation.queryParams) {
      if (source[name] !== undefined) {
        query[name] = source[name];
      }
    }
    const body: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(source)) {
      if (operation.pathParams.includes(key) || operation.queryParams.includes(key)) continue;
      body[key] = value;
    }

    const url = this.buildUrl(operation.path, pathParams, query);
    const hasBody =
      operation.method === "POST" || operation.method === "PUT" || Object.keys(body).length > 0;
    const payload = hasBody ? JSON.stringify(body) : null;

    let lastError: unknown = null;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...options.headers })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method: operation.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${operation.method} ${operation.path}`,
          response.status,
          parsed
        );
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
    throw new Error(`Request failed: ${operation.method} ${operation.path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  createLink(input: OamInputMap["CreateLink"]): Promise<JsonObject> {
    return this.call("CreateLink", input);
  }

  createSink(input: OamInputMap["CreateSink"]): Promise<JsonObject> {
    return this.call("CreateSink", input);
  }

  deleteLink(input: OamInputMap["DeleteLink"]): Promise<JsonObject> {
    return this.call("DeleteLink", input);
  }

  deleteSink(input: OamInputMap["DeleteSink"]): Promise<JsonObject> {
    return this.call("DeleteSink", input);
  }

  getLink(input: OamInputMap["GetLink"]): Promise<JsonObject> {
    return this.call("GetLink", input);
  }

  getSink(input: OamInputMap["GetSink"]): Promise<JsonObject> {
    return this.call("GetSink", input);
  }

  getSinkPolicy(input: OamInputMap["GetSinkPolicy"]): Promise<JsonObject> {
    return this.call("GetSinkPolicy", input);
  }

  listAttachedLinks(input: OamInputMap["ListAttachedLinks"]): Promise<JsonObject> {
    return this.call("ListAttachedLinks", input);
  }

  listLinks(input: OamInputMap["ListLinks"] = {}): Promise<JsonObject> {
    return this.call("ListLinks", input);
  }

  listSinks(input: OamInputMap["ListSinks"] = {}): Promise<JsonObject> {
    return this.call("ListSinks", input);
  }

  listTagsForResource(input: OamInputMap["ListTagsForResource"]): Promise<JsonObject> {
    return this.call("ListTagsForResource", input);
  }

  tagResource(input: OamInputMap["TagResource"]): Promise<JsonObject> {
    return this.call("TagResource", input);
  }

  untagResource(input: OamInputMap["UntagResource"]): Promise<JsonObject> {
    return this.call("UntagResource", input);
  }

  putSinkPolicy(input: OamInputMap["PutSinkPolicy"]): Promise<JsonObject> {
    return this.call("PutSinkPolicy", input);
  }

  updateLink(input: OamInputMap["UpdateLink"]): Promise<JsonObject> {
    return this.call("UpdateLink", input);
  }
}

/** Convenience factory mirroring `new OamClient(options)`. */
export function createClient(options: ClientOptions = {}): OamClient {
  return new OamClient(options);
}

/** HTTP method of a given operation. */
export function operationMethod(operationId: OamOperationId): HttpMethod {
  const operation: OperationMetadata | undefined = OPERATION_BY_ID.get(operationId);
  return operation ? operation.method : "POST";
}
