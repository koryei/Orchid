/**
 * Transport for Amazon WorkSpaces over the AWS JSON 1.1 protocol: one
 * `invoke` path shared by every operation, with timeout, abort forwarding and
 * retry with backoff.
 */
import {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  OPERATION_IDS,
  SERVICE_TARGET_PREFIX,
  methodName,
  operationPath,
  queryKeysOf,
} from "./operations";
import { appendQuery } from "./query";
import { resolveSameOrigin } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link WorkspacesClient}. */
export interface WorkspacesClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class WorkspacesApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "WorkspacesApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

const RETRYABLE_STATUS = [429, 500, 502, 503, 504];

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  const raw = (body as Record<string, unknown> | null)?.["__type"];
  if (typeof raw !== "string") {
    return undefined;
  }
  const at = raw.indexOf("#");
  return at < 0 ? raw : raw.slice(at + 1);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = Number(retryAfter);
  return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds * 1000, 2000) : 50 * (attempt + 1);
}

/** Transport for Amazon WorkSpaces. */
export class WorkspacesClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: WorkspacesClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://workspaces.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Dispatches one operation by name: the single implementation behind every method. */
  async invoke<T>(operationId: string, body?: JsonObject, options?: RequestOptions): Promise<T> {
    const query: Record<string, string | number | undefined> = {};
    for (const key of queryKeysOf(operationId)) {
      query[key] = body?.[key] as string | number | undefined;
    }
    const url = this.buildUrl(appendQuery(operationPath(operationId), query));
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; ; attempt += 1) {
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
        const headers = {
          ...this.defaultHeaders,
          "X-Amz-Target": `${SERVICE_TARGET_PREFIX}.${operationId}`,
          ...options?.headers,
        };
        const response = await this.fetchImpl(url, {
          method: "POST",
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
          RETRYABLE_STATUS.includes(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new WorkspacesApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        if (error instanceof WorkspacesApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(backoffMs(attempt, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }
}

/** Operation forwarders are installed once, from the operation table. */
export interface WorkspacesOperations {
  [key: string]: (
    this: WorkspacesClient,
    body?: JsonObject,
    options?: RequestOptions
  ) => Promise<unknown>;
}

const forwarders = WorkspacesClient.prototype as unknown as WorkspacesOperations;

for (const operationId of OPERATION_IDS) {
  forwarders[methodName(operationId)] = function (
    this: WorkspacesClient,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<unknown> {
    return this.invoke(operationId, body, options);
  };
}

/** Creates a client with the given configuration. */
export function createClient(config: WorkspacesClientConfig = {}): WorkspacesClient {
  return new WorkspacesClient(config);
}

export { DEFAULT_BASE_URL, DEFAULT_REGION, operationPath };

import type { OperationSurface } from "./surface";

/** The client also exposes one typed method per operation of the table. */
export interface WorkspacesClient extends OperationSurface {}
