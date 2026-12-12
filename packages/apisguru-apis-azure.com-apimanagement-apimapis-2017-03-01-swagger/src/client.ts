/**
 * Zero-dependency TypeScript SDK for the Azure API Management API entity service
 * (`apisguru-apis-azure.com-apimanagement-apimapis-2017-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is one table row in `./endpoints`; the client methods are
 * installed from that table, which keeps the bundle small and parity exact.
 */

import { ROWS, camel, type Row } from "./endpoints";
import type {
  ClientOptions,
  FetchLike,
  ListOptions,
  Operations,
  PathValue,
  QueryValue,
  RequestOptions,
} from "./types";

export * from "./types";

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-03-01";
const JSON_TYPE = "application/json";
const POLICY_TYPE = "application/vnd.ms-azure-apim.policy+xml";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);

type ResponseType = "json" | "text" | "tag" | "none";

/** Mutable per-request configuration assembled from one table row and its arguments. */
interface RequestConfig {
  pathParams: Record<string, PathValue>;
  query: Record<string, QueryValue>;
  headers: Record<string, string>;
  body?: unknown;
  contentType?: string;
  responseType?: ResponseType;
  options: RequestOptions;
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

function cleanHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function safeParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || /[/\\\r\n]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function pathParams(source: object): Record<string, PathValue> {
  const out: Record<string, PathValue> = {};
  for (const [key, value] of Object.entries(source)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

function parseBody(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Turn one table row plus the caller's positional arguments into an SDK request.
 * The shape letter of the row decides which argument is the body, the entity
 * tag, the policy document, the export format or the paging options.
 */
function invoke(client: OrchidClient, row: Row, args: readonly unknown[]): Promise<unknown> {
  const [method, template, , shape] = row;
  const [path, search] = template.split("?");
  const config: RequestConfig = {
    pathParams: pathParams((args[0] ?? {}) as object),
    query: {},
    headers: {},
    options: {},
  };
  if (search) {
    for (const pair of search.split("&")) {
      const [key, value] = pair.split("=");
      config.query[key ?? "export"] = value ?? "true";
    }
  }
  const second = args[1];
  const third = args[2];
  const options = (value: unknown): RequestOptions => (value as RequestOptions | undefined) ?? {};
  if (shape === "l") {
    const list = (second ?? {}) as ListOptions;
    config.query = { ...config.query, $filter: list.filter, $top: list.top, $skip: list.skip };
    config.options = options(third);
  } else if (shape === "h" || shape === "t") {
    config.responseType = shape === "h" ? "tag" : "text";
    config.options = options(second);
  } else if (shape === "d") {
    config.headers = { "If-Match": second as string };
    config.responseType = "none";
    config.options = options(third);
  } else if (shape === "z") {
    config.responseType = "none";
    config.options = options(second);
  } else if (shape === "p") {
    config.body = second;
    config.headers = { "If-Match": third as string };
    config.responseType = "none";
    config.options = options(args[3]);
  } else if (shape === "q") {
    config.body = second;
    config.contentType = typeof second === "string" ? POLICY_TYPE : JSON_TYPE;
    config.headers = { "If-Match": third as string };
    config.options = options(args[3]);
  } else if (shape === "v") {
    config.body = second;
    config.options = options(third);
  } else if (shape === "w") {
    config.body = second;
    if (typeof third === "string") {
      config.headers = { "If-Match": third };
    }
    config.options = options(typeof third === "object" ? third : args[3]);
  } else if (shape === "e") {
    config.headers = { Accept: second as string };
    config.options = options(third);
  } else {
    config.options = options(second);
  }
  return client.request(method, path ?? "", config);
}

/**
 * Typed client for the Azure API Management API entity service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const apis = await client.apiListByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    template: string,
    params: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (!/^https?:$/.test(base.protocol)) {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const path = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return safeParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute one request with retries, timeouts, auth and response decoding. */
  async request<T>(method: string, pathTemplate: string, config: RequestConfig): Promise<T> {
    const options = config.options;
    const kind: ResponseType = config.responseType ?? "json";
    const url = this.buildUrl(pathTemplate, config.pathParams, {
      ...config.query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      if (options.signal?.aborted) {
        controller.abort();
      }
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, cleanHeader(value));
        }
        if (kind !== "tag") {
          headers.set("Accept", kind === "text" ? "*/*" : JSON_TYPE);
        }
        for (const [key, value] of Object.entries(config.headers)) {
          headers.set(key, cleanHeader(value));
        }
        const token = typeof this.accessToken === "function" ? await this.accessToken() : this.accessToken;
        if (token) {
          headers.set("Authorization", cleanHeader(`Bearer ${token}`));
        }
        let body: string | undefined;
        if (config.body !== undefined) {
          const contentType = config.contentType ?? JSON_TYPE;
          headers.set("Content-Type", contentType);
          body = contentType === JSON_TYPE ? JSON.stringify(config.body) : String(config.body);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });

        if (response.ok) {
          if (kind === "tag") {
            return { etag: response.headers.get("ETag") ?? undefined } as T;
          }
          if (kind === "none") {
            return undefined as T;
          }
          const text = await response.text();
          if (kind === "text") {
            return text as T;
          }
          return (text.length === 0 ? undefined : JSON.parse(text)) as T;
        }

        const errorText = await response.text();
        const parsed = errorText.length === 0 ? undefined : parseBody(errorText);
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** The table-installed operation methods, typed per endpoint. */
export interface OrchidClient extends Operations {}

type Operation = (this: OrchidClient, ...args: unknown[]) => Promise<unknown>;

const operations = OrchidClient.prototype as unknown as Record<string, Operation>;

for (const row of ROWS) {
  operations[camel(row[2])] = function (this: OrchidClient, ...args: unknown[]) {
    return invoke(this, row, args);
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

export { SDK_ENDPOINTS } from "./endpoints";
