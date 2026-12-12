/**
 * Request pipeline for the Azure Custom Vision Training client.
 *
 * Configuration, header assembly, multipart payloads, timeouts, abort signals
 * and retry with backoff live here so the package keeps only its endpoint
 * table and its domain types.
 *
 * Uses only Web Standards: fetch, URL, Headers, FormData and AbortController.
 */
import { fillPathTemplate } from "@factory/core/origin-lock";
import { pathParams, type TrainingRow } from "./endpoints";

/** Query value types accepted by one call. */
export type QueryValue = string | number | boolean | string[] | number[] | undefined;

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for the training client. */
export interface TrainingClientConfig {
  baseUrl?: string;
  trainingKey?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class TrainingApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "TrainingApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function appendQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      if (value.length === 0) continue;
      url.searchParams.set(key, value.join(","));
    } else {
      url.searchParams.set(key, String(value));
    }
  }
}

/**
 * Transport shared by every operation of the training client.
 *
 * Origin locking, header assembly, timeouts, abort signals and retry with
 * backoff live in one place so endpoint methods stay declarative.
 */
export class TrainingTransport {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(baseUrl: string, config: TrainingClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? baseUrl).replace(/\/+$/, "");
    this.defaultHeaders = {
      Accept: "application/json",
      ...(config.trainingKey === undefined ? {} : { "Training-Key": config.trainingKey }),
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    const base = new URL(this.baseUrl);
    const prefix = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${prefix}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    return url.toString();
  }

  /** Runs one operation described by a table row and a flat input object. */
  call<T>(row: TrainingRow, input: Record<string, unknown> = {}, options?: RequestOptions): Promise<T> {
    const pathValues = pathParams(row.path).reduce<Record<string, string>>((acc, name) => {
      const value = input[name];
      if (value !== undefined) {
        acc[name] = String(value);
      }
      return acc;
    }, {});
    const query: Record<string, QueryValue> = {};
    for (const name of row.query ?? []) {
      query[name] = input[name] as QueryValue;
    }
    const form: Record<string, string | Blob> = {};
    if (row.formKey !== undefined) {
      const raw = input[row.formKey];
      if (typeof raw === "string") {
        form[row.formKey] = new Blob([raw], { type: "application/octet-stream" });
      } else if (raw instanceof Blob) {
        form[row.formKey] = raw;
      }
    }
    const body = row.bodyKey === undefined ? undefined : input[row.bodyKey];
    return this.request<T>(row, pathValues, query, body, form, options);
  }

  /** Executes one HTTP call against the configured origin. */
  private async request<T>(
    row: TrainingRow,
    pathValues: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    form: Record<string, string | Blob>,
    options?: RequestOptions
  ): Promise<T> {
    const url = new URL(this.buildUrl(fillPathTemplate(row.path, pathValues)));
    appendQuery(url, query);
    const headers = new Headers(this.defaultHeaders);
    for (const [key, value] of Object.entries(options?.headers ?? {})) {
      headers.set(key, value);
    }
    let payload: string | FormData | undefined;
    if (Object.keys(form).length > 0) {
      const data = new FormData();
      for (const [key, value] of Object.entries(form)) {
        data.append(key, value);
      }
      payload = data;
    } else if (body !== undefined) {
      payload = JSON.stringify(body);
      headers.set("Content-Type", "application/json");
    }

    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const response = await this.fetchImpl(url.toString(), {
          method: row.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new TrainingApiError(
          `HTTP ${response.status} for ${row.operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof TrainingApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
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
