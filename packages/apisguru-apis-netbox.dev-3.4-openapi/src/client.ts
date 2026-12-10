import { PATHS, ROWS } from "./endpoints";

export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, unknown>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface NetboxClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
}

export class NetboxApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "NetboxApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://demo.netbox.dev/api";

const METHOD_BY_LETTER: Readonly<Record<string, string>> = {
  g: "GET",
  o: "POST",
  u: "PUT",
  p: "PATCH",
  d: "DELETE",
  h: "HEAD",
  n: "OPTIONS",
};

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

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

function encodeSegment(value: string | number): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

export function operationIdFor(method: string, pathTemplate: string): string {
  const slug = pathTemplate
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  return `${method.toLowerCase()}_${slug}`;
}

function expandRow(row: string): EndpointSpec[] {
  const match = /^(\d+)([a-z]+)$/.exec(row);
  if (!match) {
    return [];
  }
  const indexPart = match[1] ?? "";
  const letters = match[2] ?? "";
  const pathTemplate = PATHS[Number(indexPart)] ?? "";
  return letters
    .split("")
    .map((letter) => METHOD_BY_LETTER[letter] ?? "")
    .filter((method) => method.length > 0)
    .map((method) => ({ method, path: pathTemplate, operationId: operationIdFor(method, pathTemplate) }));
}

function uniqueOperationIds(entries: EndpointSpec[]): EndpointSpec[] {
  const counts = new Map<string, number>();
  return entries.map((entry) => {
    const seen = counts.get(entry.operationId) ?? 0;
    counts.set(entry.operationId, seen + 1);
    return seen === 0 ? entry : { ...entry, operationId: `${entry.operationId}__${seen}` };
  });
}

export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = uniqueOperationIds(
  ROWS.split("\n")
    .filter((row) => row.length > 0)
    .flatMap(expandRow)
);

export class NetboxClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;

  constructor(config: NetboxClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
  }

  get base(): string {
    return this.baseUrl;
  }

  resolvePath(template: string, pathParams?: Record<string, string | number>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeSegment(value);
    });
  }

  buildUrl(
    template: string,
    pathParams?: Record<string, string | number>,
    query?: Record<string, unknown>
  ): string {
    const base = new URL(this.baseUrl);
    const relative = this.resolvePath(template, pathParams);
    const prefix = base.pathname.replace(/\/+$/, "");
    const suffix = relative.startsWith("/") ? relative : `/${relative}`;
    const url = new URL(`${base.origin}${prefix}${suffix}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined && value !== null) {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url.toString();
  }

  async request<T>(method: string, pathTemplate: string, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(pathTemplate, options.pathParams, options.query);
    const headers = new Headers(this.defaultHeaders);
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      headers.set(key, value);
    }
    let payload: string | undefined;
    if (options.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(options.body);
    }
    const external = options.signal;
    let lastError: unknown;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new NetboxApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof NetboxApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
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

  endpoint(operationId: string): EndpointSpec {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return found;
  }

  invoke<T>(operationId: string, options: RequestOptions = {}): Promise<T> {
    const entry = this.endpoint(operationId);
    return this.request<T>(entry.method, entry.path, options);
  }
}

export function createClient(config: NetboxClientConfig = {}): NetboxClient {
  return new NetboxClient(config);
}
