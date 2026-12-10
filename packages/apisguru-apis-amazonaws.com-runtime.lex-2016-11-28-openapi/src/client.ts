/**
 * Zero-dependency TypeScript SDK for the Amazon Lex Runtime Service
 * (`apisguru-apis-amazonaws.com-runtime.lex-2016-11-28-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import type {
  ClientOptions,
  DeleteSessionParams,
  DeleteSessionResponse,
  EndpointSpec,
  FetchLike,
  GetSessionParams,
  GetSessionResponse,
  PostContentParams,
  PostContentResponse,
  PostTextParams,
  PostTextResponse,
  PutSessionParams,
  PutSessionResponse,
  QueryValue,
  RequestOptions,
} from "./types";

export type {
  ActiveContext,
  Button,
  ClientOptions,
  ConfirmationStatus,
  DeleteSessionParams,
  DeleteSessionResponse,
  DialogAction,
  DialogActionType,
  DialogState,
  EndpointSpec,
  FetchLike,
  FulfillmentState,
  GenericAttachment,
  GetSessionParams,
  GetSessionResponse,
  IntentConfidence,
  IntentSummary,
  MessageFormatType,
  PostContentParams,
  PostContentResponse,
  PostTextParams,
  PostTextResponse,
  PredictedIntent,
  PutSessionParams,
  PutSessionResponse,
  QueryValue,
  RequestOptions,
  ResponseCard,
  SentimentResponse,
  SessionPathParams,
  StringMap,
} from "./types";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/bot/{botName}/alias/{botAlias}/user/{userId}/session", operationId: "DeleteSession" },
  { method: "POST", path: "/bot/{botName}/alias/{botAlias}/user/{userId}/session", operationId: "PutSession" },
  { method: "GET", path: "/bot/{botName}/alias/{botAlias}/user/{userId}/session/", operationId: "GetSession" },
  {
    method: "POST",
    path: "/bot/{botName}/alias/{botAlias}/user/{userId}/content#Content-Type",
    operationId: "PostContent",
  },
  { method: "POST", path: "/bot/{botName}/alias/{botAlias}/user/{userId}/text", operationId: "PostText" },
];

/** Default API root (first server of the OpenAPI document, `us-east-1`). */
export const DEFAULT_BASE_URL = "https://runtime.lex.us-east-1.amazonaws.com";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: string): string {
  if (/[/\\]/.test(value) || value.includes("..") || /[\r\n]/.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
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

/**
 * Typed client for the Amazon Lex Runtime Service.
 *
 * @example
 * const client = new LexRuntimeClient({ baseUrl: "https://runtime.lex.us-east-1.amazonaws.com" });
 * const reply = await client.postText({ botName: "OrderPizza", botAlias: "Prod", userId: "u1", inputText: "hi" });
 */
export class LexRuntimeClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly getAuthHeader: (() => string | undefined | Promise<string | undefined>) | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.getAuthHeader = options.getAuthHeader;
  }

  /** Build a same-origin URL for a known endpoint path (URL fragments are dropped). */
  buildUrl(pathTemplate: string, pathParams?: Record<string, string>, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const [rawPath = ""] = pathTemplate.split("#");
    const resolved = rawPath.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const url = new URL(`${base}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /bot/{botName}/alias/{botAlias}/user/{userId}/session` — removes session information. */
  async deleteSession(params: DeleteSessionParams): Promise<DeleteSessionResponse> {
    return this.request<DeleteSessionResponse>("DELETE", "/bot/{botName}/alias/{botAlias}/user/{userId}/session", {
      pathParams: this.sessionPath(params),
      signal: params.signal,
    });
  }

  /** `GET /bot/{botName}/alias/{botAlias}/user/{userId}/session/` — returns session information. */
  async getSession(params: GetSessionParams): Promise<GetSessionResponse> {
    return this.request<GetSessionResponse>("GET", "/bot/{botName}/alias/{botAlias}/user/{userId}/session/", {
      pathParams: this.sessionPath(params),
      query: { checkpointLabelFilter: params.checkpointLabelFilter },
    });
  }

  /** `POST /bot/{botName}/alias/{botAlias}/user/{userId}/session` — creates or modifies a session. */
  async putSession(params: PutSessionParams): Promise<PutSessionResponse> {
    return this.request<PutSessionResponse>("POST", "/bot/{botName}/alias/{botAlias}/user/{userId}/session", {
      pathParams: this.sessionPath(params),
      body: {
        sessionAttributes: params.sessionAttributes,
        dialogAction: params.dialogAction,
        recentIntentSummaryView: params.recentIntentSummaryView,
        activeContexts: params.activeContexts,
      },
      headers: params.accept === undefined ? undefined : { Accept: params.accept },
      signal: params.signal,
    });
  }

  /** `POST /bot/{botName}/alias/{botAlias}/user/{userId}/content#Content-Type` — sends text or audio input. */
  async postContent(params: PostContentParams): Promise<PostContentResponse> {
    const headers: Record<string, string> = { "Content-Type": params.contentType };
    if (params.accept !== undefined) {
      headers.Accept = params.accept;
    }
    if (params.sessionAttributes !== undefined) {
      headers["x-amz-lex-session-attributes"] = params.sessionAttributes;
    }
    if (params.requestAttributes !== undefined) {
      headers["x-amz-lex-request-attributes"] = params.requestAttributes;
    }
    if (params.activeContexts !== undefined) {
      headers["x-amz-lex-active-contexts"] = params.activeContexts;
    }
    return this.request<PostContentResponse>("POST", "/bot/{botName}/alias/{botAlias}/user/{userId}/content#Content-Type", {
      pathParams: this.sessionPath(params),
      body: { inputStream: params.inputStream },
      headers,
      signal: params.signal,
    });
  }

  /** `POST /bot/{botName}/alias/{botAlias}/user/{userId}/text` — sends text input to the bot. */
  async postText(params: PostTextParams): Promise<PostTextResponse> {
    return this.request<PostTextResponse>("POST", "/bot/{botName}/alias/{botAlias}/user/{userId}/text", {
      pathParams: this.sessionPath(params),
      body: {
        inputText: params.inputText,
        sessionAttributes: params.sessionAttributes,
        requestAttributes: params.requestAttributes,
        activeContexts: params.activeContexts,
      },
      signal: params.signal,
    });
  }

  private sessionPath(params: { botName: string; botAlias: string; userId: string }): Record<string, string> {
    return { botName: params.botName, botAlias: params.botAlias, userId: params.userId };
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    opts: {
      pathParams?: Record<string, string>;
      query?: Record<string, QueryValue>;
      body?: unknown;
      headers?: Record<string, string>;
      signal?: AbortSignal;
    }
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, opts.pathParams, opts.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      opts.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(opts.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (!headers.has("Accept")) {
          headers.set("Accept", "application/json");
        }
        if (this.getAuthHeader) {
          const auth = await this.getAuthHeader();
          if (auth !== undefined) {
            headers.set("Authorization", sanitizeHeaderValue(auth));
          }
        }
        let bodyText: string | undefined;
        if (opts.body !== undefined) {
          if (!headers.has("Content-Type")) {
            headers.set("Content-Type", "application/json");
          }
          bodyText = JSON.stringify(opts.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
        opts.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new LexRuntimeClient(options)`. */
export function createClient(options: ClientOptions = {}): LexRuntimeClient {
  return new LexRuntimeClient(options);
}

/** Convenience helper for a caller-supplied abort signal. */
export function requestOptions(signal?: AbortSignal): RequestOptions {
  return signal === undefined ? {} : { signal };
}
