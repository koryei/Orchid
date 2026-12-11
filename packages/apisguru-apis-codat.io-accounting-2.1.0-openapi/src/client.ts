/**
 * Zero-dependency TypeScript SDK for the Codat Accounting API.
 *
 * Only Web Standards are used (`fetch`, `URL`, `Headers`, `FormData`,
 * `AbortController`) and every endpoint is one compact row of the table in
 * `./endpoints`, so the client stays tiny while covering the whole document.
 */
import { OPS } from "./endpoints";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A path parameter value, keyed by the OpenAPI template name. */
export type PathParams = Readonly<Record<string, string | number>>;

/** A query parameter value. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameters keyed by their wire name. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** JSON object shape shared by the loosely typed Codat payloads. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.codat.io`. */
  baseUrl?: string;
  /** Codat API key sent as `Authorization: Basic <apiKey>`. */
  apiKey?: string;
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

/** Attachment upload payload (`multipart/form-data`). */
export interface UploadPayload {
  readonly content: string;
  readonly fileName?: string;
  readonly contentType?: string;
}

/** Arguments accepted by every operation handle. */
export interface CallArgs {
  readonly path?: PathParams;
  readonly query?: QueryParams;
  readonly body?: JsonObject;
  readonly file?: UploadPayload;
  readonly signal?: AbortSignal;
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

/** HTTP verbs used by the Accounting API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

/** Parameter shape family of an operation. */
export type ParamShape = "N" | "P" | "R" | "G" | "C" | "B" | "U" | "T" | "Q";

/** Request body kind of an operation. */
export type BodyKind = "J" | "M";

/** Documented query parameter: `[wire name, JSON type, required]`. */
export type QueryParamSpec = readonly [string, "string" | "integer" | "boolean", boolean];

/** Documented query parameters per shape family. */
export const OPERATION_SHAPES: Readonly<Record<ParamShape, readonly QueryParamSpec[]>> = {
  N: [],
  P: [
    ["page", "integer", true],
    ["pageSize", "integer", false],
    ["query", "string", false],
    ["orderBy", "string", false],
  ],
  R: [
    ["periodLength", "integer", true],
    ["periodsToCompare", "integer", true],
    ["startMonth", "string", false],
  ],
  G: [
    ["reportDate", "string", false],
    ["numberOfPeriods", "integer", false],
    ["periodLengthDays", "integer", false],
  ],
  C: [["timeoutInMinutes", "integer", false]],
  B: [
    ["allowSyncOnPushComplete", "boolean", false],
    ["timeoutInMinutes", "integer", false],
  ],
  U: [
    ["timeoutInMinutes", "integer", false],
    ["forceUpdate", "boolean", false],
  ],
  T: [["timeoutInMinutes", "integer", false]],
  Q: [["query", "string", false]],
};

/** OpenAPI operation id of one operation. */
export type OperationId = (typeof OPS)[number][0];

/** JavaScript-friendly operation key (`list-bills` becomes `list_bills`). */
export type OperationKey<K extends string = OperationId> = K extends `${infer Head}-${infer Tail}`
  ? `${OperationKey<Head>}_${OperationKey<Tail>}`
  : Lowercase<K>;

/** Full metadata of one operation. */
export interface OperationSpec extends EndpointSpec {
  readonly method: HttpMethod;
  /** JavaScript-friendly operation key. */
  readonly key: string;
  readonly body: BodyKind | undefined;
  /** Path template parameter names, in template order. */
  readonly pathParams: readonly string[];
  /** Documented query parameters. */
  readonly queryParams: readonly QueryParamSpec[];
  /** True when the operation responds with binary content. */
  readonly binary: boolean;
}

/** Convert an OpenAPI operation id into a snake_case identifier. */
export function operationKey(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

/** Path template parameter names, in template order. */
function namesOf(template: string): string[] {
  return [...new Set([...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? ""))];
}

function buildOperations(): Record<string, OperationSpec> {
  const out: Record<string, OperationSpec> = {};
  for (const row of OPS) {
    const [operationId, method, path, shape = "N", body] = row;
    out[operationId] = {
      operationId,
      method: method as HttpMethod,
      path,
      key: operationKey(operationId),
      body,
      pathParams: namesOf(path),
      queryParams: OPERATION_SHAPES[shape],
      binary: path.endsWith("/download") || path.endsWith("/pdf"),
    };
  }
  return out;
}

/** Every operation, keyed by OpenAPI operation id. */
export const OPERATIONS: Readonly<Record<OperationId, OperationSpec>> = buildOperations() as Record<
  OperationId,
  OperationSpec
>;

/** 100% of the operations defined in the Codat Accounting OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.values(OPERATIONS).map((op) => ({
  method: op.method,
  path: op.path,
  operationId: op.operationId,
}));

/** Handle bound to one operation of the Accounting API. */
export interface OperationHandle {
  /** Operation metadata (method, path, operation id, parameters). */
  readonly spec: OperationSpec;
  /** Execute the operation and parse the JSON response. */
  call<T = JsonObject>(args?: CallArgs): Promise<T>;
  /** Execute the operation and return the raw text response. */
  text(args?: CallArgs): Promise<string>;
}

/** One handle per operation, keyed by snake_case operation key. */
export type OperationHandles = { readonly [K in OperationId as OperationKey<K>]: OperationHandle };

const BASE_URL = "https://api.codat.io";
const POLLUTION = ["__proto__", "prototype", "constructor"];
const HOP_HEADERS = "host content-length connection upgrade trailer te set-cookie cookie";
const SECRET_PATTERNS = [
  /\b(?:bearer|basic|token|api[-_]?key|secret|password)\s+[A-Za-z0-9._~+/=-]{4,}/gi,
  /\bsk-[A-Za-z0-9_-]{8,}/g,
];
const MAX_VALUE = 2048;
const MAX_HEADER = 4096;
const MAX_BODY = 1_000_000;
const MAX_DEPTH = 32;

/**
 * Remove anything that looks like a credential from a message before it can
 * reach a log or an error payload.
 */
export function redact(message: string, secrets: readonly string[] = []): string {
  let out = message;
  for (const secret of secrets) {
    if (secret.length > 0) {
      out = out.split(secret).join("[redacted]");
    }
  }
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, "[redacted]");
  }
  return out;
}

/** Reject control characters (CR/LF/NUL/DEL) in header values. */
function headerValue(value: string): string {
  if (value.length > MAX_HEADER) {
    throw new Error("Header value too long");
  }
  if (/[\r\n\0\u007f]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens or that override routing. */
function headerName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  if (HOP_HEADERS.split(" ").includes(name.toLowerCase())) {
    throw new Error(`Forbidden header: ${name}`);
  }
  return name;
}

function hasTraversal(text: string): boolean {
  return /[\\\0\r\n]/.test(text) || text.split("/").some((s) => s === "." || s === "..");
}

/**
 * Validate one path parameter value: bounded length, no dot segments, no
 * encoded separators, no control characters and no absolute-URL trickery.
 */
function pathValue(name: string, value: string | number): string {
  const text = String(value);
  const unsafe = `Unsafe path parameter: ${name}`;
  if (text.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (text.length > MAX_VALUE) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(text) || text.startsWith("//")) {
    throw new Error(unsafe);
  }
  if (/%2e|%2f|%5c|%00|%0d|%0a/i.test(text)) {
    throw new Error(unsafe);
  }
  let decoded = text;
  try {
    decoded = decodeURIComponent(text);
  } catch {
    decoded = text;
  }
  if (hasTraversal(text) || hasTraversal(decoded)) {
    throw new Error(unsafe);
  }
  return text;
}

/** Reject query keys that could pollute an object prototype. */
function queryKey(key: string): string {
  if (POLLUTION.includes(key)) {
    throw new Error(`Forbidden query parameter: ${key}`);
  }
  if (!/^[A-Za-z0-9_.-]+$/.test(key)) {
    throw new Error(`Invalid query parameter name: ${key}`);
  }
  return key;
}

/** Validate one query parameter value. */
function queryValue(key: string, value: string): string {
  if (value.length > MAX_VALUE) {
    throw new Error(`Query parameter too long: ${key}`);
  }
  if (/[\0\r\n]/.test(value)) {
    throw new Error(`Invalid control character in query parameter: ${key}`);
  }
  return value;
}

/**
 * Copy a value into a null-prototype structure, dropping every prototype
 * pollution key, and enforce the size/depth limits.
 */
function safeClone(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Request body nested too deeply");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => safeClone(entry, depth + 1));
  }
  const source = value as Record<string, unknown>;
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const key of Object.keys(source)) {
    if (!POLLUTION.includes(key)) {
      out[key] = safeClone(source[key], depth + 1);
    }
  }
  return out;
}

/** Validate and normalise a JSON request body before it is serialised. */
function bodyText(body: unknown): string {
  const text = JSON.stringify(safeClone(body)) ?? "null";
  if (text.length > MAX_BODY) {
    throw new Error("Request body too large");
  }
  return text;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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

function fillPath(template: string, params: PathParams | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params?.[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(pathValue(key, value));
  });
}

function appendQuery(url: URL, query: QueryParams | undefined): void {
  for (const key of Object.keys(query ?? {})) {
    const value = query?.[key];
    if (value === undefined || value === null || value === "") {
      continue;
    }
    url.searchParams.set(queryKey(key), queryValue(key, String(value)));
  }
}

function toFormData(file: UploadPayload): FormData {
  const form = new FormData();
  const type = file.contentType ?? "application/octet-stream";
  form.append("file", new Blob([file.content], { type }), file.fileName ?? "upload");
  return form;
}

/** Only absolute http(s) roots without credentials are accepted. */
function validateBaseUrl(baseUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not contain credentials");
  }
  return baseUrl;
}

/**
 * Zero-dependency client for the Codat Accounting API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.CODAT_API_KEY });
 * const bills = await client.ops.list_bills.call({ path: { companyId: "c1" } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiKey: string | undefined;
  readonly ops: OperationHandles;
  private readonly origin: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = validateBaseUrl(options.baseUrl ?? BASE_URL);
    this.origin = new URL(this.baseUrl).origin;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;

    const handles: Record<string, OperationHandle> = {};
    for (const spec of Object.values(OPERATIONS)) {
      handles[spec.key] = {
        spec,
        call: <T>(args: CallArgs = {}) => this.request<T>(spec, args),
        text: (args: CallArgs = {}) => this.send(spec, args),
      };
    }
    this.ops = handles as OperationHandles;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams?: PathParams, query?: QueryParams): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const filled = fillPath(path.startsWith("/") ? path : `/${path}`, pathParams);
    let url: URL;
    try {
      url = new URL(`${base}${filled}`);
    } catch {
      throw new Error("Invalid URL");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL credentials are not allowed (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /** Execute an arbitrary operation and parse its payload. */
  async request<T>(spec: OperationSpec, args: CallArgs = {}): Promise<T> {
    const text = await this.send(spec, args);
    if (spec.binary) {
      return text as unknown as T;
    }
    if (text.length === 0) {
      return undefined as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError(
        "Malformed JSON response",
        200,
        redact(text.slice(0, 200), this.secrets())
      );
    }
  }

  /** Execute an operation and return the raw text payload. */
  requestText(spec: OperationSpec, args: CallArgs = {}): Promise<string> {
    return this.send(spec, args);
  }

  /** Values that must never appear in a message produced by this client. */
  private secrets(): readonly string[] {
    return this.apiKey === undefined ? [] : [this.apiKey];
  }

  private async send(spec: OperationSpec, args: CallArgs): Promise<string> {
    const url = this.buildUrl(spec.path, args.path, args.query);
    const form = args.file === undefined ? undefined : toFormData(args.file);
    const signal = args.signal;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(headerName(key), headerValue(value));
        }
        if (this.apiKey !== undefined) {
          headers.set("Authorization", headerValue(`Basic ${this.apiKey}`));
        }
        headers.set("Accept", spec.binary ? "application/octet-stream" : "application/json");
        const init: RequestInit = {
          method: spec.method,
          headers,
          signal: controller.signal,
        };
        if (form !== undefined) {
          init.body = form;
        } else if (args.body !== undefined) {
          init.body = bodyText(args.body);
          headers.set("Content-Type", "application/json");
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (response.ok) {
          return text;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.delay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${spec.method} ${url.pathname}`,
          response.status,
          parseBody(redact(text, this.secrets()))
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
        throw new Error(this.failure(error, spec, url));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(this.failure(lastError, spec, url));
  }

  /** Message for a transport failure, always stripped of credentials. */
  private failure(error: unknown, spec: OperationSpec, url: URL): string {
    const detail = error instanceof Error ? error.message : "unknown error";
    return redact(`Request failed: ${spec.method} ${url.pathname}: ${detail}`, this.secrets());
  }

  private delay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
