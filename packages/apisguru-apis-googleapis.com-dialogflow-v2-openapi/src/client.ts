/**
 * Zero-dependency TypeScript SDK for the Dialogflow API v2
 * (`apisguru-apis-googleapis.com-dialogflow-v2-openapi`).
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
  {
    method: "POST",
    path: "/v2/{conversationProfile}:clearSuggestionFeatureConfig",
    operationId: "dialogflow.projects.locations.conversationProfiles.clearSuggestionFeatureConfig",
  },
  {
    method: "POST",
    path: "/v2/{conversationProfile}:setSuggestionFeatureConfig",
    operationId: "dialogflow.projects.locations.conversationProfiles.setSuggestionFeatureConfig",
  },
  {
    method: "POST",
    path: "/v2/{conversation}/suggestions:searchKnowledge",
    operationId: "dialogflow.projects.locations.conversations.suggestions.searchKnowledge",
  },
  {
    method: "POST",
    path: "/v2/{conversation}/suggestions:suggestConversationSummary",
    operationId: "dialogflow.projects.locations.conversations.suggestions.suggestConversationSummary",
  },
  {
    method: "DELETE",
    path: "/v2/{name}",
    operationId: "dialogflow.projects.locations.knowledgeBases.documents.delete",
  },
  {
    method: "GET",
    path: "/v2/{name}",
    operationId: "dialogflow.projects.operations.get",
  },
  {
    method: "PATCH",
    path: "/v2/{name}",
    operationId: "dialogflow.projects.locations.knowledgeBases.documents.patch",
  },
  {
    method: "GET",
    path: "/v2/{name}/locations",
    operationId: "dialogflow.projects.locations.list",
  },
  {
    method: "GET",
    path: "/v2/{name}/operations",
    operationId: "dialogflow.projects.operations.list",
  },
  {
    method: "POST",
    path: "/v2/{name}:cancel",
    operationId: "dialogflow.projects.operations.cancel",
  },
  {
    method: "POST",
    path: "/v2/{name}:complete",
    operationId: "dialogflow.projects.locations.conversations.complete",
  },
  {
    method: "POST",
    path: "/v2/{name}:deploy",
    operationId: "dialogflow.projects.locations.conversationModels.deploy",
  },
  {
    method: "POST",
    path: "/v2/{name}:export",
    operationId: "dialogflow.projects.locations.knowledgeBases.documents.export",
  },
  {
    method: "POST",
    path: "/v2/{name}:importConversationData",
    operationId: "dialogflow.projects.locations.conversationDatasets.importConversationData",
  },
  {
    method: "POST",
    path: "/v2/{name}:reload",
    operationId: "dialogflow.projects.locations.knowledgeBases.documents.reload",
  },
  {
    method: "POST",
    path: "/v2/{name}:undeploy",
    operationId: "dialogflow.projects.locations.conversationModels.undeploy",
  },
  {
    method: "DELETE",
    path: "/v2/{parent}/agent",
    operationId: "dialogflow.projects.locations.deleteAgent",
  },
  {
    method: "GET",
    path: "/v2/{parent}/agent",
    operationId: "dialogflow.projects.locations.getAgent",
  },
  {
    method: "POST",
    path: "/v2/{parent}/agent",
    operationId: "dialogflow.projects.locations.setAgent",
  },
  {
    method: "GET",
    path: "/v2/{parent}/agent/validationResult",
    operationId: "dialogflow.projects.locations.agent.getValidationResult",
  },
  {
    method: "POST",
    path: "/v2/{parent}/agent:export",
    operationId: "dialogflow.projects.locations.agent.export",
  },
  {
    method: "POST",
    path: "/v2/{parent}/agent:import",
    operationId: "dialogflow.projects.locations.agent.import",
  },
  {
    method: "POST",
    path: "/v2/{parent}/agent:restore",
    operationId: "dialogflow.projects.locations.agent.restore",
  },
  {
    method: "GET",
    path: "/v2/{parent}/agent:search",
    operationId: "dialogflow.projects.locations.agent.search",
  },
  {
    method: "POST",
    path: "/v2/{parent}/agent:train",
    operationId: "dialogflow.projects.locations.agent.train",
  },
  {
    method: "GET",
    path: "/v2/{parent}/answerRecords",
    operationId: "dialogflow.projects.locations.answerRecords.list",
  },
  {
    method: "DELETE",
    path: "/v2/{parent}/contexts",
    operationId: "dialogflow.projects.locations.agent.sessions.deleteContexts",
  },
  {
    method: "GET",
    path: "/v2/{parent}/contexts",
    operationId: "dialogflow.projects.locations.agent.sessions.contexts.list",
  },
  {
    method: "POST",
    path: "/v2/{parent}/contexts",
    operationId: "dialogflow.projects.locations.agent.sessions.contexts.create",
  },
  {
    method: "GET",
    path: "/v2/{parent}/conversationDatasets",
    operationId: "dialogflow.projects.locations.conversationDatasets.list",
  },
  {
    method: "POST",
    path: "/v2/{parent}/conversationDatasets",
    operationId: "dialogflow.projects.locations.conversationDatasets.create",
  },
  {
    method: "GET",
    path: "/v2/{parent}/conversationModels",
    operationId: "dialogflow.projects.locations.conversationModels.list",
  },
  {
    method: "POST",
    path: "/v2/{parent}/conversationModels",
    operationId: "dialogflow.projects.locations.conversationModels.create",
  },
  {
    method: "GET",
    path: "/v2/{parent}/conversationProfiles",
    operationId: "dialogflow.projects.locations.conversationProfiles.list",
  },
  {
    method: "POST",
    path: "/v2/{parent}/conversationProfiles",
    operationId: "dialogflow.projects.locations.conversationProfiles.create",
  },
  {
    method: "GET",
    path: "/v2/{parent}/conversations",
    operationId: "dialogflow.projects.locations.conversations.list",
  },
  {
    method: "POST",
    path: "/v2/{parent}/conversations",
    operationId: "dialogflow.projects.locations.conversations.create",
  },
  {
    method: "GET",
    path: "/v2/{parent}/documents",
    operationId: "dialogflow.projects.locations.knowledgeBases.documents.list",
  },
  {
    method: "POST",
    path: "/v2/{parent}/documents",
    operationId: "dialogflow.projects.locations.knowledgeBases.documents.create",
  },
  {
    method: "POST",
    path: "/v2/{parent}/documents:import",
    operationId: "dialogflow.projects.locations.knowledgeBases.documents.import",
  },
  {
    method: "POST",
    path: "/v2/{parent}/entities:batchCreate",
    operationId: "dialogflow.projects.locations.agent.entityTypes.entities.batchCreate",
  },
  {
    method: "POST",
    path: "/v2/{parent}/entities:batchDelete",
    operationId: "dialogflow.projects.locations.agent.entityTypes.entities.batchDelete",
  },
  {
    method: "POST",
    path: "/v2/{parent}/entities:batchUpdate",
    operationId: "dialogflow.projects.locations.agent.entityTypes.entities.batchUpdate",
  },
  {
    method: "GET",
    path: "/v2/{parent}/entityTypes",
    operationId: "dialogflow.projects.locations.agent.sessions.entityTypes.list",
  },
  {
    method: "POST",
    path: "/v2/{parent}/entityTypes",
    operationId: "dialogflow.projects.locations.agent.sessions.entityTypes.create",
  },
  {
    method: "POST",
    path: "/v2/{parent}/entityTypes:batchDelete",
    operationId: "dialogflow.projects.locations.agent.entityTypes.batchDelete",
  },
  {
    method: "POST",
    path: "/v2/{parent}/entityTypes:batchUpdate",
    operationId: "dialogflow.projects.locations.agent.entityTypes.batchUpdate",
  },
  {
    method: "GET",
    path: "/v2/{parent}/environments",
    operationId: "dialogflow.projects.locations.agent.environments.list",
  },
  {
    method: "POST",
    path: "/v2/{parent}/environments",
    operationId: "dialogflow.projects.locations.agent.environments.create",
  },
  {
    method: "GET",
    path: "/v2/{parent}/evaluations",
    operationId: "dialogflow.projects.locations.conversationModels.evaluations.list",
  },
  {
    method: "POST",
    path: "/v2/{parent}/evaluations",
    operationId: "dialogflow.projects.locations.conversationModels.evaluations.create",
  },
  {
    method: "GET",
    path: "/v2/{parent}/history",
    operationId: "dialogflow.projects.locations.agent.environments.getHistory",
  },
  {
    method: "GET",
    path: "/v2/{parent}/intents",
    operationId: "dialogflow.projects.locations.agent.intents.list",
  },
  {
    method: "POST",
    path: "/v2/{parent}/intents",
    operationId: "dialogflow.projects.locations.agent.intents.create",
  },
  {
    method: "POST",
    path: "/v2/{parent}/intents:batchDelete",
    operationId: "dialogflow.projects.locations.agent.intents.batchDelete",
  },
  {
    method: "POST",
    path: "/v2/{parent}/intents:batchUpdate",
    operationId: "dialogflow.projects.locations.agent.intents.batchUpdate",
  },
  {
    method: "GET",
    path: "/v2/{parent}/knowledgeBases",
    operationId: "dialogflow.projects.locations.knowledgeBases.list",
  },
  {
    method: "POST",
    path: "/v2/{parent}/knowledgeBases",
    operationId: "dialogflow.projects.locations.knowledgeBases.create",
  },
  {
    method: "GET",
    path: "/v2/{parent}/messages",
    operationId: "dialogflow.projects.locations.conversations.messages.list",
  },
  {
    method: "GET",
    path: "/v2/{parent}/participants",
    operationId: "dialogflow.projects.locations.conversations.participants.list",
  },
  {
    method: "POST",
    path: "/v2/{parent}/participants",
    operationId: "dialogflow.projects.locations.conversations.participants.create",
  },
  {
    method: "POST",
    path: "/v2/{parent}/suggestions:generateStatelessSummary",
    operationId: "dialogflow.projects.suggestions.generateStatelessSummary",
  },
  {
    method: "POST",
    path: "/v2/{parent}/suggestions:searchKnowledge",
    operationId: "dialogflow.projects.suggestions.searchKnowledge",
  },
  {
    method: "POST",
    path: "/v2/{parent}/suggestions:suggestArticles",
    operationId: "dialogflow.projects.locations.conversations.participants.suggestions.suggestArticles",
  },
  {
    method: "POST",
    path: "/v2/{parent}/suggestions:suggestFaqAnswers",
    operationId: "dialogflow.projects.locations.conversations.participants.suggestions.suggestFaqAnswers",
  },
  {
    method: "POST",
    path: "/v2/{parent}/suggestions:suggestSmartReplies",
    operationId: "dialogflow.projects.locations.conversations.participants.suggestions.suggestSmartReplies",
  },
  {
    method: "GET",
    path: "/v2/{parent}/versions",
    operationId: "dialogflow.projects.locations.agent.versions.list",
  },
  {
    method: "POST",
    path: "/v2/{parent}/versions",
    operationId: "dialogflow.projects.locations.agent.versions.create",
  },
  {
    method: "POST",
    path: "/v2/{participant}:analyzeContent",
    operationId: "dialogflow.projects.locations.conversations.participants.analyzeContent",
  },
  {
    method: "POST",
    path: "/v2/{session}:detectIntent",
    operationId: "dialogflow.projects.locations.agent.sessions.detectIntent",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object accepted or returned by Dialogflow operations. */
export type JsonObject = Record<string, unknown>;

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Value a per-call parameter may hold. */
export type CallParamValue =
  | QueryValue
  | JsonObject
  | Record<string, string | number>
  | AbortSignal;

/**
 * Parameters accepted by {@link OrchidClient.call}.
 *
 * Keys listed in `RESERVED_KEYS` are handled by the client itself; every other
 * primitive key is forwarded verbatim as a query parameter of the operation.
 */
export interface CallParams extends RequestOptions {
  /** Body sent as JSON (operations with a `requestBody`). */
  body?: JsonObject;
  /** Overrides the `{placeholder}` segments of the operation path. */
  pathParams?: Record<string, string | number>;
  /** Extra query parameters merged with the top-level keys of this object. */
  query?: Record<string, QueryValue>;
  /** Operation-specific query parameters (OpenAPI `in: query` names). */
  [param: string]: CallParamValue | undefined;
}

/** Keys of {@link CallParams} that are never forwarded as query parameters. */
export const RESERVED_KEYS: ReadonlySet<string> = new Set([
  "signal",
  "body",
  "pathParams",
  "query",
]);

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://dialogflow.googleapis.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const METHODS_WITH_BODY: ReadonlySet<string> = new Set(["POST", "PUT", "PATCH"]);

/**
 * Encode a single path segment.
 *
 * Resource names travel through `{name}`-style segments (slashes included) so
 * `/` and `:` stay readable; everything else is percent-encoded.
 */
function encodeSegment(value: string): string {
  return encodeURIComponent(value).replace(/%2F/g, "/").replace(/%3A/g, ":");
}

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

function fillPath(template: string, pathParams: Record<string, string | number> | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) {
      return match;
    }
    return encodeSegment(String(value));
  });
}

function queryFromParams(params: CallParams): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (RESERVED_KEYS.has(key)) {
      continue;
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  for (const [key, value] of Object.entries(params.query ?? {})) {
    out[key] = value;
  }
  return out;
}

/** Typed client for the Dialogflow API v2. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Execute any operation of {@link SDK_ENDPOINTS} by its `operationId`.
   *
   * Path placeholders are filled from `params.pathParams`, the JSON body from
   * `params.body`, and every remaining primitive key becomes a query parameter.
   */
  async call(operationId: string, params: CallParams = {}): Promise<unknown> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request(endpoint.method, endpoint.path, params);
  }

  private async request(method: string, pathTemplate: string, params: CallParams): Promise<unknown> {
    const path = fillPath(pathTemplate, params.pathParams);
    const url = this.buildUrl(path, queryFromParams(params));
    const hasBody = params.body !== undefined && METHODS_WITH_BODY.has(method);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let body: string | undefined;
        if (hasBody) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(params.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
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
        params.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
