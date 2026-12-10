/**
 * Zero-dependency TypeScript SDK for the nic.at Domainfinder API.
 * Pure Web Standards only: fetch, URL, Headers, AbortController.
 */

/** Base URL of the public nic.at Domainfinder service. */
export const DEFAULT_BASE_URL = "https://domainfinder.nic.at";

/** Minimal fetch signature so callers can inject any Web-Standards-compatible implementation. */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Query parameter bag; undefined and null entries are omitted from the URL. */
export type QueryParams = Record<string, string | number | boolean | undefined | null>;

/** Per-client configuration. */
export interface ClientOptions {
  /** Overrides {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** Custom fetch implementation (defaults to the global fetch). */
  fetch?: FetchLike;
  /** Headers merged into every request. */
  headers?: Record<string, string>;
  /** Default request timeout in milliseconds. */
  timeoutMs?: number;
}

/** Per-request options. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

/** Parameters accepted by the domain suggestion endpoint. */
export interface SuggestParams {
  /** Domain name or search term to obtain suggestions for. */
  term: string;
}

/** Descriptor of one OpenAPI operation exposed by this SDK. */
export interface EndpointDescriptor {
  method: string;
  path: string;
  operationId: string;
}

/** Error raised for non-2xx responses, carrying the parsed payload and retry hint. */
export class DomainfinderApiError extends Error {
  readonly status: number;
  readonly statusText: string;
  readonly body: unknown;
  readonly retryAfterMs: number | undefined;

  constructor(status: number, statusText: string, body: unknown, retryAfterMs?: number) {
    super(`Domainfinder request failed: ${status} ${statusText}`);
    this.name = "DomainfinderApiError";
    this.status = status;
    this.statusText = statusText;
    this.body = body;
    this.retryAfterMs = retryAfterMs;
  }
}

/** Normalizes any JSON-shaped payload into a flat list of suggestion strings. */
export function toSuggestionList(payload: unknown): string[] {
  if (Array.isArray(payload)) {
    return payload.filter((item): item is string => typeof item === "string");
  }
  if (payload !== null && typeof payload === "object") {
    const out: string[] = [];
    for (const value of Object.values(payload as Record<string, unknown>)) {
      if (Array.isArray(value)) {
        for (const item of value) {
          if (typeof item === "string") out.push(item);
        }
      }
    }
    return out;
  }
  return [];
}

function parseRetryAfter(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  const date = Date.parse(header);
  if (Number.isFinite(date)) return Math.max(0, date - Date.now());
  return undefined;
}

function parsePayload(text: string): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function withTimeout(signal: AbortSignal | undefined, timeoutMs: number | undefined): AbortSignal | undefined {
  if (!timeoutMs || timeoutMs <= 0) return signal;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("Domainfinder request timed out")), timeoutMs);
  controller.signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
  if (signal) {
    if (signal.aborted) {
      controller.abort(signal.reason);
    } else {
      signal.addEventListener("abort", () => controller.abort(signal.reason), { once: true });
    }
  }
  return controller.signal;
}

/** Every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointDescriptor[] = [
  { method: "GET", path: "/api/v1/suggest", operationId: "getApiV1Suggest" },
];

/** Client for the nic.at Domainfinder API. */
export class DomainfinderClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: Record<string, string>;
  private readonly timeoutMs: number | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.fetchImpl = options.fetch ?? ((input, init) => fetch(input, init));
    this.defaultHeaders = { accept: "application/json", ...(options.headers ?? {}) };
    this.timeoutMs = options.timeoutMs;
  }

  /** Builds a fully qualified URL for a path plus optional query parameters. */
  buildUrl(path: string, query?: QueryParams): URL {
    const url = new URL(`${this.baseUrl}${path}`);
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value === undefined || value === null) continue;
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Executes one HTTP operation and returns the parsed JSON payload. */
  async send(
    method: string,
    path: string,
    init: { query?: QueryParams; body?: unknown; options?: RequestOptions } = {}
  ): Promise<unknown> {
    const url = this.buildUrl(path, init.query);
    const headers = new Headers({ ...this.defaultHeaders, ...(init.options?.headers ?? {}) });
    let body: string | undefined;
    if (init.body !== undefined) {
      headers.set("content-type", "application/json");
      body = JSON.stringify(init.body);
    }
    const signal = withTimeout(init.options?.signal, init.options?.timeoutMs ?? this.timeoutMs);
    const response = await this.fetchImpl(url.toString(), { method, headers, body, signal });
    const payload = parsePayload(await response.text());
    if (!response.ok) {
      throw new DomainfinderApiError(
        response.status,
        response.statusText,
        payload,
        parseRetryAfter(response.headers.get("retry-after"))
      );
    }
    return payload;
  }

  /** GET /api/v1/suggest - list of available .at domain names related to the term. */
  async getSuggestions(params: SuggestParams, options?: RequestOptions): Promise<string[]> {
    const payload = await this.send("GET", "/api/v1/suggest", {
      query: { term: params.term },
      options,
    });
    return toSuggestionList(payload);
  }
}

/** Creates a {@link DomainfinderClient}. */
export function createClient(options: ClientOptions = {}): DomainfinderClient {
  return new DomainfinderClient(options);
}
