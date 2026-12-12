/**
 * Request pipeline of the Amazon WorkLink SDK.
 *
 * One generic `invoke` serves every operation of the endpoint table, and the
 * per-operation methods are installed from that table, so the package keeps
 * only its typed surface and its MCP wiring. Uses only Web Standards: fetch,
 * URL, URLSearchParams, Headers and AbortController.
 */
import {
  UnsafeInputError,
  appendQuery,
  assertBounded,
  assertSafeHeader,
  fillPath,
  redactMessage,
  redactSecrets,
  resolveSameOrigin,
  sanitizePayload,
  type CredentialSource,
  type QueryValue,
} from "./hardening";
import {
  PAGED_OPERATIONS,
  RESOURCE_OPERATIONS,
  ROUTES,
  methodName,
  route,
} from "./routes";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Per-call knobs shared by every generated endpoint method. */
export interface CallOptions extends RequestOptions {
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
}

/** Configuration for {@link WorklinkTransport}. */
export interface ClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  credentials?: CredentialSource;
}

/** Default region of the WorkLink endpoint. */
export const DEFAULT_REGION = "us-east-1";
/** Default endpoint of the SDK. */
export const DEFAULT_BASE_URL = `https://worklink.${DEFAULT_REGION}.amazonaws.com`;

const JSON_TYPE = "application/json";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

/** Error thrown for every non-2xx response. */
export class WorklinkApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(redactMessage(message));
    this.name = "WorklinkApiError";
    this.status = status;
    this.body = redactSecrets(body);
    this.code = code;
  }
}

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return redactMessage(text);
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const raw = record["code"] ?? record["__type"] ?? record["Code"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return redactMessage(at < 0 ? raw : raw.slice(at + 1));
    }
  }
  return undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

/** Pagination parameters echoed into the query string of list operations. */
function pageQuery(body: JsonObject): Record<string, QueryValue> {
  return {
    NextToken: body["NextToken"] as string | undefined,
    MaxResults: body["MaxResults"] as number | undefined,
  };
}

/** Anything that can execute one operation, i.e. a transport or a client. */
export interface OperationCaller {
  invoke<T>(operationId: string, body: JsonObject | undefined, options?: CallOptions): Promise<T>;
}

/**
 * Maps the positional arguments of a generated method onto one operation call,
 * following the resource-operation conventions of the endpoint table.
 */
export function callOperation(
  caller: OperationCaller,
  operationId: string,
  a?: unknown,
  b?: unknown,
  c?: unknown
): Promise<unknown> {
  const kind = RESOURCE_OPERATIONS[operationId];
  const body = (kind === "body" ? b : kind === undefined ? a : undefined) as JsonObject | undefined;
  const options = (kind === undefined ? b : kind === "options" ? b : c) as
    | RequestOptions
    | undefined;
  let query: CallOptions["query"];
  if (kind === "tagKeys") {
    query = { tagKeys: b as readonly string[] };
  } else if (PAGED_OPERATIONS.has(operationId)) {
    query = pageQuery(body ?? {});
  }
  return caller.invoke(operationId, body ?? (kind === undefined ? {} : undefined), {
    ...options,
    pathParams: kind === undefined ? undefined : { ResourceArn: String(a) },
    query,
  });
}

/** Positional arguments of an operation recovered from one flat input object. */
export function operationArgs(
  operationId: string,
  input: Record<string, unknown>
): [a?: unknown, b?: unknown, c?: unknown] {
  const kind = RESOURCE_OPERATIONS[operationId];
  if (kind === "tagKeys") {
    return [input["ResourceArn"], input["tagKeys"]];
  }
  if (kind === "body") {
    return [input["ResourceArn"], { Tags: input["Tags"] }];
  }
  if (kind === "options") {
    return [input["ResourceArn"]];
  }
  return [input];
}

/**
 * Transport of every generated endpoint method: origin locking, header
 * validation, bounded payloads, timeouts, abort signals, retry with backoff and
 * typed errors live here in one place.
 */
export class WorklinkTransport {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly credentials: CredentialSource | undefined;

  constructor(config: ClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://worklink.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    const defaults: Record<string, string> = {
      "Content-Type": JSON_TYPE,
      Accept: JSON_TYPE,
      ...config.headers,
    };
    for (const [name, value] of Object.entries(defaults)) {
      assertSafeHeader(name, value);
    }
    this.defaultHeaders = defaults;
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.credentials = config.credentials;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path of one operation with `{placeholders}` substituted and query applied. */
  operationPath(
    operationId: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): string {
    const [, , template] = route(operationId);
    return appendQuery(fillPath(template, pathParams), query);
  }

  /** Installs one method per operation of the endpoint table on `target`. */
  installOperationMethods(target: Record<string, unknown>): void {
    for (const [operationId] of ROUTES) {
      target[methodName(operationId)] = (
        a?: unknown,
        b?: unknown,
        c?: unknown
      ): Promise<unknown> => callOperation(this, operationId, a, b, c);
    }
  }

  /** Sends one operation and resolves with its parsed response body. */
  async invoke<T>(
    operationId: string,
    body: JsonObject | undefined,
    options?: CallOptions
  ): Promise<T> {
    if (body !== undefined) {
      assertBounded(body);
    }
    const url = this.buildUrl(this.operationPath(operationId, options?.pathParams, options?.query));
    const payload = body === undefined ? undefined : JSON.stringify(sanitizePayload(body));
    const external = options?.signal ?? this.signal;
    const method = route(operationId)[1];

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries({
          ...this.defaultHeaders,
          ...options?.headers,
        })) {
          assertSafeHeader(name, value);
          headers.set(name, value);
        }
        if (this.credentials !== undefined) {
          const token = await this.credentials.get();
          assertSafeHeader("Authorization", token);
          headers.set("Authorization", token);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new WorklinkApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        if (
          error instanceof WorklinkApiError ||
          error instanceof UnsafeInputError ||
          external?.aborted === true
        ) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
          continue;
        }
        const reason = error instanceof Error ? redactMessage(error.message) : "unknown error";
        throw new Error(`Request failed for ${operationId}: ${reason}`);
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw new WorklinkApiError(`Request failed for ${operationId}`, 0, null);
  }
}
