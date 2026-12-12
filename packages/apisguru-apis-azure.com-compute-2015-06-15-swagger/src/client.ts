import { ROWS } from "./endpoints";
import type { OrchidMethods } from "./endpoints/methods";
import { presentQuery } from "./buildUrl";

/** HTTP verbs used by the Compute API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** One OpenAPI operation exposed by this SDK. */
export type EndpointSpec = {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
};

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Per-call options. */
export type RequestOptions = { signal?: AbortSignal };

/** Parameters accepted by `invoke`. */
export type CallParams = RequestOptions & Record<string, unknown>;

/** Constructor options for the client. */
export type ClientOptions = {
  /** API root, defaults to the Azure Resource Manager endpoint. */
  baseUrl?: string;
  /** Subscription used when a call omits `subscriptionId`. */
  subscriptionId?: string;
  /** ARM `api-version`, defaults to `2015-06-15`. */
  apiVersion?: string;
  /** Static bearer token or a provider invoked before every request. */
  token?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
};

/** Generic JSON object produced by the ARM control plane. */
export type JsonObject = { [key: string]: JsonValue };

/** Any JSON value. */
export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];

/** Paged ARM list envelope. */
export type ListResult<T> = { value?: T[]; nextLink?: string };

/** ARM resource envelope. */
export type Resource = {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  properties?: JsonObject;
};

/** Long-running operation status payload. */
export type OperationStatusResponse = {
  name?: string;
  status?: string;
  startTime?: string;
  endTime?: string;
  error?: JsonObject;
};

/** Virtual machine image metadata resource. */
export type VirtualMachineImageResource = Resource & { name?: string; location?: string };

/** Virtual machine extension image metadata. */
export type VirtualMachineExtensionImage = VirtualMachineImageResource;

/** Full virtual machine image document. */
export type VirtualMachineImage = VirtualMachineImageResource;

/** A VM size offering for a region. */
export type VirtualMachineSize = {
  name?: string;
  numberOfCores?: number;
  osDiskSizeInMB?: number;
  resourceDiskSizeInMB?: number;
  memoryInMB?: number;
  maxDataDiskCount?: number;
};

/** Compute resource usage record. */
export type Usage = {
  unit?: string;
  currentValue?: number;
  limit?: number;
  name?: { value?: string; localizedValue?: string };
};

/** Availability set resource. */
export type AvailabilitySet = Resource;

/** Virtual machine resource. */
export type VirtualMachine = Resource;

/** Virtual machine scale set resource. */
export type VirtualMachineScaleSet = Resource;

/** Virtual machine inside a scale set. */
export type VirtualMachineScaleSetVM = Resource;

/** Virtual machine extension resource. */
export type VirtualMachineExtension = Resource;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Options shared by the low-level `send` executor. */
export type CallOptions = RequestOptions & {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
};

/** Default Azure Resource Manager endpoint. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** API version of the Compute Management plane implemented here. */
export const DEFAULT_API_VERSION = "2015-06-15";

/** Longest accepted path segment. */
export const MAX_SEGMENT_LENGTH = 256;

/** Longest accepted query-string value. */
export const MAX_QUERY_LENGTH = 2048;

/** Deepest accepted JSON request body. */
export const MAX_BODY_DEPTH = 12;

/** Largest accepted JSON request body node count. */
export const MAX_BODY_NODES = 2000;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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

const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const UNSAFE_SEGMENT = /[/\\?#@:]/;
const CRLF = /[\r\n\u0000]/;
const PLACEHOLDER = /\{([^}]+)\}/g;

/** Repeatedly percent-decode a value so encoded traversal cannot slip through. */
export function decodeRepeatedly(text: string, rounds = 3): string {
  let current = text;
  for (let i = 0; i < rounds; i++) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

function hasTraversal(candidate: string): boolean {
  if (candidate.includes("\0") || UNSAFE_SEGMENT.test(candidate)) {
    return true;
  }
  return candidate.split(/[/\\]/).some((part) => part === "." || part === "..");
}

/** Validate and encode a single path segment. */
export function pathParam(name: string, value: string | number | undefined): string {
  if (value === undefined || value === null || String(value).length === 0) {
    throw new Error(`Missing required path parameter "${name}"`);
  }
  const text = String(value);
  if (text.length > MAX_SEGMENT_LENGTH) {
    throw new Error(`Invalid path parameter "${name}": exceeds ${MAX_SEGMENT_LENGTH} characters`);
  }
  if (CONTROL_CHARS.test(text) || hasTraversal(text) || hasTraversal(decodeRepeatedly(text))) {
    throw new Error(`Invalid path parameter "${name}": ${text}`);
  }
  return encodeURIComponent(text);
}

/** Reject header names that are not RFC 7230 tokens. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  return name;
}

/** Reject header values carrying CRLF sequences or NUL bytes (header injection). */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function assertSafeKey(key: string, context: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Prototype pollution attempt blocked in ${context}: ${key}`);
  }
}

function sanitizeNode(value: unknown, depth: number, counter: { nodes: number }, context: string): unknown {
  counter.nodes += 1;
  if (counter.nodes > MAX_BODY_NODES) {
    throw new Error(`Payload too large for ${context}`);
  }
  if (depth > MAX_BODY_DEPTH) {
    throw new Error(`Payload nesting too deep for ${context}`);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeNode(entry, depth + 1, counter, context));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      assertSafeKey(key, context);
      out[key] = sanitizeNode(entry, depth + 1, counter, context);
    }
    return out;
  }
  return value;
}

/**
 * Deep-copy a JSON value while rejecting prototype-polluting keys and
 * unbounded / deeply nested payloads.
 */
export function sanitizeJsonValue(value: unknown, context = "request body"): unknown {
  return sanitizeNode(value, 0, { nodes: 0 }, context);
}

function childEntries(node: unknown): unknown[] {
  if (Array.isArray(node)) {
    return node;
  }
  if (node !== null && typeof node === "object") {
    return Object.values(node as Record<string, unknown>);
  }
  return [];
}

/** Maximum nesting depth of a JSON value (iterative, no recursion blow-up). */
export function jsonDepth(value: unknown): number {
  let max = 0;
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) {
      break;
    }
    max = Math.max(max, item.depth);
    if (item.depth > MAX_BODY_DEPTH + 4) {
      return max;
    }
    for (const entry of childEntries(item.value)) {
      stack.push({ value: entry, depth: item.depth + 1 });
    }
  }
  return max;
}

/** Count JSON nodes of a value (iterative). */
export function jsonNodes(value: unknown, limit = MAX_BODY_NODES + 1): number {
  let count = 0;
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const node = stack.pop();
    count += 1;
    if (count > limit) {
      return count;
    }
    for (const entry of childEntries(node)) {
      stack.push(entry);
    }
  }
  return count;
}

/** True when a JSON value carries a prototype-polluting key. */
export function hasUnsafeKey(value: unknown): boolean {
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const node = stack.pop();
    if (node !== null && typeof node === "object" && !Array.isArray(node)) {
      for (const [key, entry] of Object.entries(node as Record<string, unknown>)) {
        if (FORBIDDEN_KEYS.has(key)) {
          return true;
        }
        stack.push(entry);
      }
    } else {
      for (const entry of childEntries(node)) {
        stack.push(entry);
      }
    }
  }
  return false;
}

/** Strip bearer tokens and known secrets from a message before it is surfaced. */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[] = []): string {
  let out = text.replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]");
  for (const secret of secrets) {
    if (secret && secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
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

/** Typed operation methods merged onto the {@link OrchidClient} class type. */
export interface OrchidClient extends OrchidMethods {}

/**
 * Typed client for the Azure Compute Management API (2015-06-15).
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, token });
 * const vms = await client.listVirtualMachines("my-rg");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly token: string | (() => string | Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly origin: string;
  private inflightToken: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}) {
    const base = new URL(options.baseUrl ?? DEFAULT_BASE_URL);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username || base.password) {
      throw new Error("Credentials in base URL are not allowed");
    }
    this.baseUrl = `${base.origin}${base.pathname.replace(/\/+$/, "")}`;
    this.origin = base.origin;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand `{name}` placeholders of a path template, validating each segment. */
  resolvePath(template: string, params: Record<string, string | number> = {}): string {
    for (const key of Object.keys(params)) {
      assertSafeKey(key, "path parameters");
    }
    return template.replace(PLACEHOLDER, (_match: string, name: string) => {
      const raw = name === "subscriptionId" ? (params[name] ?? this.subscriptionId) : params[name];
      return pathParam(name, raw);
    });
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const url = new URL(`${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(presentQuery(query))) {
      assertSafeKey(key, "query parameters");
      const text = String(value);
      if (text.length > MAX_QUERY_LENGTH) {
        throw new Error(`Query parameter "${key}" exceeds ${MAX_QUERY_LENGTH} characters`);
      }
      if (CONTROL_CHARS.test(text)) {
        throw new Error(`Query parameter "${key}" contains control characters`);
      }
      url.searchParams.set(key, text);
    }
    return url;
  }

  /** Execute any operation of {@link SDK_ENDPOINTS} by its `operationId`. */
  invoke<T = JsonValue>(operationId: string, options: CallOptions = {}): Promise<T> {
    const row = ROWS.find((entry) => entry[2] === operationId);
    if (!row) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.send<T>(row[0] as HttpMethod, row[1], options);
  }

  /**
   * Resolve the bearer token, sharing one in-flight refresh between concurrent
   * callers so a racing OAuth refresh can never be executed twice.
   */
  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.token !== "function") {
      return this.token;
    }
    if (this.inflightToken) {
      return this.inflightToken;
    }
    const provider = this.token;
    const pending = Promise.resolve()
      .then(() => provider())
      .then((value) => (value.length > 0 ? value : undefined))
      .finally(() => {
        this.inflightToken = null;
      });
    this.inflightToken = pending;
    return pending;
  }

  /** Sleep that wakes up immediately when the caller aborts. */
  private async pause(ms: number, signal?: AbortSignal): Promise<void> {
    if (!signal) {
      await new Promise<void>((resolve) => setTimeout(resolve, ms));
      return;
    }
    await new Promise<void>((resolve) => {
      const timer = setTimeout(finish, ms);
      function finish(): void {
        clearTimeout(timer);
        signal?.removeEventListener("abort", finish);
        resolve();
      }
      signal.addEventListener("abort", finish, { once: true });
    });
  }

  /** Low-level request executor shared by every operation. */
  async send<T>(method: HttpMethod, template: string, options: CallOptions = {}): Promise<T> {
    const path = this.resolvePath(template, options.pathParams ?? {});
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...(options.query ?? {}) });
    const body = options.body === undefined ? undefined : sanitizeJsonValue(options.body);
    const caller = options.signal;
    if (caller?.aborted) {
      throw new Error(`Request aborted: ${method} ${path}`);
    }
    const token = await this.resolveToken();
    let attempt = 0;
    let lastError: unknown = null;
    const fail = (error: unknown): Error =>
      new Error(
        redactSecrets(
          error instanceof Error && error.message.length > 0 ? error.message : `Request failed: ${method} ${path}`,
          [token]
        )
      );

    while (attempt <= this.maxRetries) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      caller?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await this.pause(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * attempt, caller);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        // A caller abort is final: never retry or wait on behalf of a cancelled request.
        if (caller?.aborted || attempt >= this.maxRetries) {
          throw fail(error);
        }
        attempt += 1;
        await this.pause(this.baseDelayMs * attempt, caller);
      } finally {
        clearTimeout(timer);
        caller?.removeEventListener("abort", forwardAbort);
      }
    }

    throw fail(lastError);
  }
}

type Generated = (this: OrchidClient, ...args: unknown[]) => Promise<unknown>;

const isOptions = (value: unknown): value is RequestOptions =>
  value !== null &&
  typeof value === "object" &&
  Object.keys(value).every((key) => key === "signal");

const generated = OrchidClient.prototype as unknown as Record<string, Generated>;

for (const [method, path, operationId, name] of ROWS) {
  const keys = [...path.matchAll(PLACEHOLDER)]
    .map((match) => match[1] ?? "")
    .filter((key) => key.length > 0 && key !== "subscriptionId");
  const dispatch = function (this: OrchidClient, ...args: unknown[]): Promise<unknown> {
    const pathParams: Record<string, string | number> = {};
    keys.forEach((key, index) => {
      const value = args[index];
      if (value !== undefined && value !== null) {
        pathParams[key] = value as string | number;
      }
    });
    const rest = args.slice(keys.length);
    let query: Record<string, QueryValue> | undefined;
    let body: unknown;
    let signal: AbortSignal | undefined;
    rest.forEach((arg, index) => {
      if (arg === undefined || arg === null) {
        return;
      }
      if (index === rest.length - 1 && isOptions(arg)) {
        signal = arg.signal;
        return;
      }
      if (method === "GET" || method === "DELETE") {
        if (typeof arg === "string") {
          query = { ...query, $expand: arg };
        } else if (typeof arg === "object") {
          for (const [key, value] of Object.entries(arg as Record<string, QueryValue>)) {
            query = { ...query, [`$${key}`]: value };
          }
        }
      } else {
        body = arg;
      }
    });
    return this.send(method as HttpMethod, path, { pathParams, query, body, signal });
  };
  generated[name] = dispatch;
  generated[operationId] = dispatch;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
