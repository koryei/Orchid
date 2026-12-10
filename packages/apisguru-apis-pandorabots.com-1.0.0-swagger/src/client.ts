/**
 * Zero-dependency TypeScript SDK for the Pandorabots AIaaS API
 * (`apisguru-apis-pandorabots.com-1.0.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/atalk/{app_id}/{botname}", operationId: "atalkBot" },
  { method: "GET", path: "/bot/{app_id}", operationId: "listBots" },
  { method: "PUT", path: "/bot/{app_id}/{botname}", operationId: "createBot" },
  { method: "GET", path: "/bot/{app_id}/{botname}", operationId: "listBotFiles" },
  { method: "DELETE", path: "/bot/{app_id}/{botname}", operationId: "deleteBot" },
  { method: "GET", path: "/bot/{app_id}/{botname}/verify", operationId: "compileBot" },
  { method: "PUT", path: "/bot/{app_id}/{botname}/{file-kind}", operationId: "uploadFile2" },
  { method: "GET", path: "/bot/{app_id}/{botname}/{file-kind}", operationId: "getBotFile2" },
  { method: "DELETE", path: "/bot/{app_id}/{botname}/{file-kind}", operationId: "deleteBotFile2" },
  { method: "PUT", path: "/bot/{app_id}/{botname}/{file-kind}/{filename}", operationId: "uploadFile1" },
  { method: "GET", path: "/bot/{app_id}/{botname}/{file-kind}/{filename}", operationId: "getBotFile1" },
  { method: "DELETE", path: "/bot/{app_id}/{botname}/{file-kind}/{filename}", operationId: "deleteBotFile1" },
  { method: "POST", path: "/talk/{app_id}/{botname}", operationId: "debugBot" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Shape of the conversational payload returned by `/atalk` and `/talk`. */
export interface TalkResponse {
  readonly response: string;
  readonly sessionid: string;
  readonly client_name?: string;
  readonly [key: string]: unknown;
}

/** Parameters shared by `POST /atalk/{app_id}/{botname}` and `POST /talk/{app_id}/{botname}`. */
export interface TalkParams {
  /** Message sent to the bot (currently limited to 500 characters). */
  input: string;
  /** End-user identifier (3-64 chars, `[0-9][a-z]`). */
  clientName?: string;
  /** Session identifier grouping interactions together. */
  sessionid?: string;
  /** When `true`, an uncompiled bot falls back to a previous version. */
  recent?: string;
}

/** Parameters accepted by {@link PandorabotsClient.debugBot} (`POST /talk/...`). */
export interface DebugTalkParams extends TalkParams {
  /** Overrides the bot memory `that` value for this input. */
  that?: string;
  /** Overrides the bot memory `topic` value for this input. */
  topic?: string;
  /** When `true`, returns the matched pattern, filename and template. */
  extra?: string;
  /** When `true`, discards every predicate value held for the bot. */
  reset?: string;
  /** When `true`, returns AIML trace data (not available with `clientName`). */
  trace?: string;
  /** When `true`, forces the bot to be reloaded into memory. */
  reload?: string;
}

/** Parameters accepted by {@link PandorabotsClient.listBotFiles}. */
export interface BotFilesParams {
  /** Sent as the `return` query parameter: `zip` returns every bot file zipped. */
  returnFormat?: string;
}

/** Constructor options for {@link PandorabotsClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://aiaas.pandorabots.com`. */
  baseUrl?: string;
  /** Application user key sent as the `user_key` query parameter. */
  userKey?: string;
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://aiaas.pandorabots.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([^}]+)\}/g;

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

function compact(query: Record<string, QueryValue>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = String(value);
    }
  }
  return out;
}

/**
 * Typed client for the Pandorabots AIaaS API.
 *
 * @example
 * const client = new PandorabotsClient({ userKey: process.env.USER_KEY });
 * const bots = await client.listBots("app_id");
 */
export class PandorabotsClient {
  readonly baseUrl: string;
  private readonly userKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.userKey = options.userKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = path.replace(PATH_PARAM, (_match: string, name: string): string => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (this.userKey !== undefined) {
      url.searchParams.set("user_key", this.userKey);
    }
    for (const [key, value] of Object.entries(compact(query))) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /** `POST /atalk/{app_id}/{botname}` — anonymous talk that can mint a `client_name`. */
  async atalkBot(
    appId: string,
    botname: string,
    params: TalkParams,
    options: RequestOptions = {}
  ): Promise<TalkResponse> {
    return this.request<TalkResponse>(
      "POST",
      "/atalk/{app_id}/{botname}",
      { app_id: appId, botname },
      {
        input: params.input,
        client_name: params.clientName,
        sessionid: params.sessionid,
        recent: params.recent,
      },
      options
    );
  }

  /** `POST /talk/{app_id}/{botname}` — debug a bot conversation. */
  async debugBot(
    appId: string,
    botname: string,
    params: DebugTalkParams,
    options: RequestOptions = {}
  ): Promise<TalkResponse> {
    return this.request<TalkResponse>(
      "POST",
      "/talk/{app_id}/{botname}",
      { app_id: appId, botname },
      {
        input: params.input,
        client_name: params.clientName,
        sessionid: params.sessionid,
        that: params.that,
        topic: params.topic,
        extra: params.extra,
        reset: params.reset,
        trace: params.trace,
        reload: params.reload,
        recent: params.recent,
      },
      options
    );
  }

  /** `GET /bot/{app_id}` — list every bot of the application. */
  async listBots<T = unknown>(appId: string, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("GET", "/bot/{app_id}", { app_id: appId }, {}, options);
  }

  /** `PUT /bot/{app_id}/{botname}` — create a bot. */
  async createBot<T = unknown>(
    appId: string,
    botname: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("PUT", "/bot/{app_id}/{botname}", { app_id: appId, botname }, {}, options);
  }

  /** `GET /bot/{app_id}/{botname}` — list the files of a bot. */
  async listBotFiles<T = unknown>(
    appId: string,
    botname: string,
    params: BotFilesParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      "/bot/{app_id}/{botname}",
      { app_id: appId, botname },
      { return: params.returnFormat },
      options
    );
  }

  /** `DELETE /bot/{app_id}/{botname}` — delete a bot. */
  async deleteBot<T = unknown>(
    appId: string,
    botname: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "DELETE",
      "/bot/{app_id}/{botname}",
      { app_id: appId, botname },
      {},
      options
    );
  }

  /** `GET /bot/{app_id}/{botname}/verify` — compile a bot. */
  async compileBot<T = unknown>(
    appId: string,
    botname: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      "/bot/{app_id}/{botname}/verify",
      { app_id: appId, botname },
      {},
      options
    );
  }

  /** `PUT /bot/{app_id}/{botname}/{file-kind}` — upload a `pdefaults` or `properties` file. */
  async uploadFile2<T = unknown>(
    appId: string,
    botname: string,
    fileKind: string,
    content: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "PUT",
      "/bot/{app_id}/{botname}/{file-kind}",
      { app_id: appId, botname, "file-kind": fileKind },
      {},
      options,
      content
    );
  }

  /** `GET /bot/{app_id}/{botname}/{file-kind}` — read a `pdefaults` or `properties` file. */
  async getBotFile2<T = unknown>(
    appId: string,
    botname: string,
    fileKind: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      "/bot/{app_id}/{botname}/{file-kind}",
      { app_id: appId, botname, "file-kind": fileKind },
      {},
      options
    );
  }

  /** `DELETE /bot/{app_id}/{botname}/{file-kind}` — delete a `pdefaults` or `properties` file. */
  async deleteBotFile2<T = unknown>(
    appId: string,
    botname: string,
    fileKind: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "DELETE",
      "/bot/{app_id}/{botname}/{file-kind}",
      { app_id: appId, botname, "file-kind": fileKind },
      {},
      options
    );
  }

  /** `PUT /bot/{app_id}/{botname}/{file-kind}/{filename}` — upload an AIML, set, map or substitution file. */
  async uploadFile1<T = unknown>(
    appId: string,
    botname: string,
    fileKind: string,
    filename: string,
    content: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "PUT",
      "/bot/{app_id}/{botname}/{file-kind}/{filename}",
      { app_id: appId, botname, "file-kind": fileKind, filename },
      {},
      options,
      content
    );
  }

  /** `GET /bot/{app_id}/{botname}/{file-kind}/{filename}` — read an AIML, set, map or substitution file. */
  async getBotFile1<T = unknown>(
    appId: string,
    botname: string,
    fileKind: string,
    filename: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      "/bot/{app_id}/{botname}/{file-kind}/{filename}",
      { app_id: appId, botname, "file-kind": fileKind, filename },
      {},
      options
    );
  }

  /** `DELETE /bot/{app_id}/{botname}/{file-kind}/{filename}` — delete an AIML, set, map or substitution file. */
  async deleteBotFile1<T = unknown>(
    appId: string,
    botname: string,
    fileKind: string,
    filename: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "DELETE",
      "/bot/{app_id}/{botname}/{file-kind}/{filename}",
      { app_id: appId, botname, "file-kind": fileKind, filename },
      {},
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: string
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/xml");
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new PandorabotsClient(options)`. */
export function createClient(options: ClientOptions = {}): PandorabotsClient {
  return new PandorabotsClient(options);
}
