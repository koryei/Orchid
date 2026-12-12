/**
 * Request pipeline for the AWS Network Firewall SDK.
 *
 * Every operation of the service is an HTTP POST to the service root whose
 * selector travels in the `X-Amz-Target` header and whose payload is a JSON
 * body. This module owns origin locking, payload hardening, paging query
 * parameters, timeouts, abort signals, retry with backoff and error decoding
 * so the package only declares its operation table and its domain wiring.
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController.
 */
import {
  assertSafeBaseUrl,
  assertSafeHeader,
  redactSecrets,
  sanitizePayload,
} from "./security";
import { appendQuery, resolveSameOrigin } from "./url";
import { transportDelay } from "./retry";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of an SDK endpoint manifest. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration shared by every generated client. */
export interface ClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** One operation of the table. */
export interface TableRow {
  readonly operationId: string;
  readonly paginated?: boolean;
}

/** Service-wide defaults supplied by the package. */
export interface ClientDefaults {
  baseUrl: string;
  target: string;
  headers?: Record<string, string>;
}

/**
 * Error thrown for every non-2xx response.
 *
 * The message is credential-free: only the status and the operation id are
 * included, and the response body is redacted before it is stored.
 */
export class NetworkFirewallApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "NetworkFirewallApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

/** `[operationId, description, paginated]` rows backing the operation table. */
type DescriptionRow = readonly [string, string, number?];

/** Expands description rows into the full operation metadata. */
export function expandRows(
  rows: readonly DescriptionRow[],
  target: string
): Array<{ operationId: string; description: string; paginated: boolean; path: string }> {
  return rows.map(([operationId, description, paginated]) => ({
    operationId,
    description,
    paginated: paginated === 1,
    path: targetPath(target, operationId),
  }));
}

/** Request path of one operation, including its `X-Amz-Target` selector. */
export function targetPath(target: string, operationId: string): string {
  return `/#X-Amz-Target=${target}.${operationId}`;
}

const text = (value: unknown): string | undefined =>
  typeof value === "string" ? value : undefined;

function parseBody(raw: string): unknown {
  if (raw.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return raw;
  }
}

/**
 * Summarises a response body for an error, keeping only short, redacted text so
 * a hostile or credential-bearing body can never leak through an exception.
 */
function summarizeBody(body: unknown): unknown {
  if (typeof body === "string") {
    return redactSecrets(body);
  }
  if (body === null || typeof body !== "object") {
    return body;
  }
  const record = body as Record<string, unknown>;
  const summary: Record<string, unknown> = {};
  for (const key of ["__type", "code", "Message", "message"]) {
    const value = record[key];
    if (typeof value === "string") {
      summary[key] = key === "__type" || key === "code" ? value.slice(0, 120) : redactSecrets(value);
    }
  }
  return summary;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Base client for the Network Firewall API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in the
 * single {@link TableClient.request} pipeline; every endpoint method is a thin
 * typed wrapper over the compact operation table. Hostile input is refused
 * before any network call: unsafe base URLs, header injection,
 * prototype-polluting payload keys and over-deep or oversized payloads.
 */
export class TableClient {
  private readonly baseUrl: string;
  private readonly target: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ClientConfig, defaults: ClientDefaults) {
    this.baseUrl = (config.baseUrl ?? defaults.baseUrl).replace(/\/+$/, "");
    assertSafeBaseUrl(this.baseUrl);
    this.target = defaults.target;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...defaults.headers,
    };
    for (const [name, value] of Object.entries({ ...config.headers })) {
      assertSafeHeader(name, value);
      headers[name] = value;
    }
    this.defaultHeaders = headers;
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /**
   * Resolves a relative endpoint path against the configured base URL.
   *
   * @throws Error when the path would escape the configured origin.
   */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Sends one operation, retrying throttling and transient failures. */
  async request(
    operationId: string,
    body: JsonObject = {},
    options?: RequestOptions,
    paginated = false
  ): Promise<JsonObject> {
    const safeBody = sanitizePayload(body) as JsonObject;
    let path = targetPath(this.target, operationId);
    if (paginated) {
      path = appendQuery(path, {
        MaxResults: text(safeBody.MaxResults),
        NextToken: text(safeBody.NextToken),
      });
    }
    const url = this.buildUrl(path);
    const payload = JSON.stringify(safeBody);
    const extraHeaders = Object.entries(options?.headers ?? {});
    for (const [name, value] of extraHeaders) {
      assertSafeHeader(name, value);
    }
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${this.target}.${operationId}`);
        for (const [name, value] of extraHeaders) {
          headers.set(name, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as JsonObject;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(transportDelay(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new NetworkFirewallApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          summarizeBody(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof NetworkFirewallApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(transportDelay(attempt, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }
}

/** Runtime shape of one installed SDK method. */
export type TableInvoke = (
  body?: JsonObject,
  options?: RequestOptions
) => Promise<JsonObject>;
