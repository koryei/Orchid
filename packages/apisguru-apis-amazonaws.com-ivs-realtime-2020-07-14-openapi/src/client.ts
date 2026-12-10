/**
 * Zero-dependency TypeScript SDK for the Amazon IVS Real-Time Streaming API
 * (`apisguru-apis-amazonaws.com-ivs-realtime-2020-07-14-openapi`).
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
  { method: "POST", path: "/CreateParticipantToken", operationId: "CreateParticipantToken" },
  { method: "POST", path: "/CreateStage", operationId: "CreateStage" },
  { method: "POST", path: "/DeleteStage", operationId: "DeleteStage" },
  { method: "POST", path: "/DisconnectParticipant", operationId: "DisconnectParticipant" },
  { method: "POST", path: "/GetParticipant", operationId: "GetParticipant" },
  { method: "POST", path: "/GetStage", operationId: "GetStage" },
  { method: "POST", path: "/GetStageSession", operationId: "GetStageSession" },
  { method: "POST", path: "/ListParticipantEvents", operationId: "ListParticipantEvents" },
  { method: "POST", path: "/ListParticipants", operationId: "ListParticipants" },
  { method: "POST", path: "/ListStageSessions", operationId: "ListStageSessions" },
  { method: "POST", path: "/ListStages", operationId: "ListStages" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "POST", path: "/UpdateStage", operationId: "UpdateStage" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Headers the caller may contribute before a request is sent (e.g. AWS SigV4). */
export interface SignableRequest {
  readonly method: string;
  readonly url: string;
  readonly headers: Headers;
  readonly body?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://ivsrealtime.<region>.amazonaws.com`. */
  baseUrl?: string;
  /** AWS region used when `baseUrl` is not supplied (default `us-east-1`). */
  region?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Optional request signer (for example AWS SigV4) returning extra headers. */
  signRequest?: (request: SignableRequest) => Record<string, string> | Promise<Record<string, string>>;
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

/** Set of capabilities a participant token may carry. */
export type ParticipantTokenCapability = "PUBLISH" | "SUBSCRIBE";

/** Whether a participant is currently connected to the stage. */
export type ParticipantState = "CONNECTED" | "DISCONNECTED";

/** Names of the events emitted during a stage session. */
export type EventName =
  | "JOINED"
  | "LEFT"
  | "PUBLISH_STARTED"
  | "PUBLISH_STOPPED"
  | "SUBSCRIBE_STARTED"
  | "SUBSCRIBE_STOPPED"
  | "PUBLISH_ERROR"
  | "SUBSCRIBE_ERROR"
  | "JOIN_ERROR";

/** Error codes attached to error events. */
export type EventErrorCode = "INSUFFICIENT_CAPABILITIES" | "QUOTA_EXCEEDED" | "PUBLISHER_NOT_FOUND";

/** Empty response payload (`{}`). */
export type EmptyResponse = Record<string, never>;

/** Object specifying a participant token in a stage. */
export interface ParticipantToken {
  participantId?: string;
  token?: string;
  userId?: string;
  attributes?: Record<string, string>;
  capabilities?: readonly ParticipantTokenCapability[];
  duration?: number;
  expirationTime?: string;
}

/** Object specifying a stage. */
export interface Stage {
  arn: string;
  name?: string;
  activeSessionId?: string;
  tags?: Record<string, string>;
}

/** Summary information about a stage. */
export interface StageSummary {
  arn: string;
  name?: string;
  activeSessionId?: string;
  tags?: Record<string, string>;
}

/** A stage session begins when the first participant joins and ends after the last leaves. */
export interface StageSession {
  sessionId?: string;
  startTime?: string;
  endTime?: string;
}

/** Summary information about a stage session. */
export interface StageSessionSummary {
  sessionId?: string;
  startTime?: string;
  endTime?: string;
}

/** Object describing a participant that has joined a stage. */
export interface Participant {
  participantId?: string;
  userId?: string;
  state?: ParticipantState;
  published?: boolean;
  firstJoinTime?: string;
  attributes?: Record<string, string>;
}

/** Summary object describing a participant that has joined a stage. */
export interface ParticipantSummary {
  participantId?: string;
  userId?: string;
  state?: ParticipantState;
  published?: boolean;
  firstJoinTime?: string;
}

/** An occurrence during a stage session. */
export interface Event {
  name?: EventName;
  participantId?: string;
  remoteParticipantId?: string;
  eventTime?: string;
  errorCode?: EventErrorCode;
}

/** Participant token configuration attached to a stage. */
export interface ParticipantTokenConfiguration {
  attributes?: Record<string, string>;
  capabilities?: readonly ParticipantTokenCapability[];
  duration?: number;
  userId?: string;
}

/** Request body of `POST /CreateParticipantToken`. */
export interface CreateParticipantTokenRequest {
  stageArn: string;
  attributes?: Record<string, string>;
  capabilities?: readonly ParticipantTokenCapability[];
  duration?: number;
  userId?: string;
}

/** Response of `POST /CreateParticipantToken`. */
export interface CreateParticipantTokenResponse {
  participantToken?: ParticipantToken;
}

/** Request body of `POST /CreateStage`. */
export interface CreateStageRequest {
  name?: string;
  participantTokenConfigurations?: readonly ParticipantTokenConfiguration[];
  tags?: Record<string, string>;
}

/** Response of `POST /CreateStage`. */
export interface CreateStageResponse {
  stage?: Stage;
  participantTokens?: readonly ParticipantToken[];
}

/** Request body of `POST /DeleteStage`. */
export interface DeleteStageRequest {
  arn: string;
}

/** Request body of `POST /DisconnectParticipant`. */
export interface DisconnectParticipantRequest {
  participantId: string;
  stageArn: string;
  reason?: string;
}

/** Request body of `POST /GetParticipant`. */
export interface GetParticipantRequest {
  participantId: string;
  sessionId: string;
  stageArn: string;
}

/** Response of `POST /GetParticipant`. */
export interface GetParticipantResponse {
  participant?: Participant;
}

/** Request body of `POST /GetStage`. */
export interface GetStageRequest {
  arn: string;
}

/** Response of `POST /GetStage`. */
export interface GetStageResponse {
  stage?: Stage;
}

/** Request body of `POST /GetStageSession`. */
export interface GetStageSessionRequest {
  sessionId: string;
  stageArn: string;
}

/** Response of `POST /GetStageSession`. */
export interface GetStageSessionResponse {
  stageSession?: StageSession;
}

/** Pagination fields shared by the list operations. */
export interface PaginationRequest {
  maxResults?: number;
  nextToken?: string;
}

/** Request body of `POST /ListParticipantEvents`. */
export interface ListParticipantEventsRequest extends PaginationRequest {
  participantId: string;
  sessionId: string;
  stageArn: string;
}

/** Response of `POST /ListParticipantEvents`. */
export interface ListParticipantEventsResponse {
  events: readonly Event[];
  nextToken?: string;
}

/** Request body of `POST /ListParticipants`. */
export interface ListParticipantsRequest extends PaginationRequest {
  sessionId: string;
  stageArn: string;
  filterByPublished?: boolean;
  filterByState?: ParticipantState;
  filterByUserId?: string;
}

/** Response of `POST /ListParticipants`. */
export interface ListParticipantsResponse {
  participants: readonly ParticipantSummary[];
  nextToken?: string;
}

/** Request body of `POST /ListStageSessions`. */
export interface ListStageSessionsRequest extends PaginationRequest {
  stageArn: string;
}

/** Response of `POST /ListStageSessions`. */
export interface ListStageSessionsResponse {
  stageSessions: readonly StageSessionSummary[];
  nextToken?: string;
}

/** Request body of `POST /ListStages`. */
export type ListStagesRequest = PaginationRequest;

/** Response of `POST /ListStages`. */
export interface ListStagesResponse {
  stages: readonly StageSummary[];
  nextToken?: string;
}

/** Path parameters of `GET /tags/{resourceArn}`. */
export interface ListTagsForResourceRequest {
  resourceArn: string;
}

/** Response of `GET /tags/{resourceArn}`. */
export interface ListTagsForResourceResponse {
  tags: Record<string, string>;
}

/** Path and body of `POST /tags/{resourceArn}`. */
export interface TagResourceRequest {
  resourceArn: string;
  tags: Record<string, string>;
}

/** Path and query of `DELETE /tags/{resourceArn}`. */
export interface UntagResourceRequest {
  resourceArn: string;
  tagKeys: readonly string[];
}

/** Request body of `POST /UpdateStage`. */
export interface UpdateStageRequest {
  arn: string;
  name?: string;
}

/** Response of `POST /UpdateStage`. */
export interface UpdateStageResponse {
  stage?: Stage;
}

const DEFAULT_REGION = "us-east-1";
const HOST_TEMPLATE = "https://ivsrealtime.{region}.amazonaws.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function encodePathValue(value: PathValue, name: string): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (raw.includes("..") || raw.includes("\\") || /[\r\n\u0000]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return encodeURIComponent(raw);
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

interface CallOptions {
  pathParams?: Record<string, PathValue>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
}

/**
 * Typed client for the Amazon IVS Real-Time Streaming API.
 *
 * @example
 * const client = new OrchidClient({ region: "us-east-1" });
 * const stages = await client.listStages({ maxResults: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly signRequest: ClientOptions["signRequest"];
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? HOST_TEMPLATE.replace("{region}", region);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.signRequest = options.signRequest;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams?: Record<string, PathValue>,
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const pathOnly = pathTemplate.split("#")[0] ?? pathTemplate;
    const resolved = pathOnly.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathValue(value, key);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /CreateParticipantToken` — create an additional token for a stage. */
  async createParticipantToken(
    input: CreateParticipantTokenRequest,
    options: RequestOptions = {}
  ): Promise<CreateParticipantTokenResponse> {
    return this.request<CreateParticipantTokenResponse>("POST", "/CreateParticipantToken", {
      body: input,
      signal: options.signal,
    });
  }

  /** `POST /CreateStage` — create a stage (and optionally participant tokens). */
  async createStage(input: CreateStageRequest, options: RequestOptions = {}): Promise<CreateStageResponse> {
    return this.request<CreateStageResponse>("POST", "/CreateStage", { body: input, signal: options.signal });
  }

  /** `POST /DeleteStage` — shut down and delete a stage. */
  async deleteStage(input: DeleteStageRequest, options: RequestOptions = {}): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("POST", "/DeleteStage", { body: input, signal: options.signal });
  }

  /** `POST /DisconnectParticipant` — disconnect and revoke a participant. */
  async disconnectParticipant(
    input: DisconnectParticipantRequest,
    options: RequestOptions = {}
  ): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("POST", "/DisconnectParticipant", { body: input, signal: options.signal });
  }

  /** `POST /GetParticipant` — information about a participant token. */
  async getParticipant(
    input: GetParticipantRequest,
    options: RequestOptions = {}
  ): Promise<GetParticipantResponse> {
    return this.request<GetParticipantResponse>("POST", "/GetParticipant", { body: input, signal: options.signal });
  }

  /** `POST /GetStage` — information for a stage. */
  async getStage(input: GetStageRequest, options: RequestOptions = {}): Promise<GetStageResponse> {
    return this.request<GetStageResponse>("POST", "/GetStage", { body: input, signal: options.signal });
  }

  /** `POST /GetStageSession` — information for a stage session. */
  async getStageSession(
    input: GetStageSessionRequest,
    options: RequestOptions = {}
  ): Promise<GetStageSessionResponse> {
    return this.request<GetStageSessionResponse>("POST", "/GetStageSession", {
      body: input,
      signal: options.signal,
    });
  }

  /** `POST /ListParticipantEvents` — events for a participant in a stage session. */
  async listParticipantEvents(
    input: ListParticipantEventsRequest,
    options: RequestOptions = {}
  ): Promise<ListParticipantEventsResponse> {
    return this.request<ListParticipantEventsResponse>("POST", "/ListParticipantEvents", {
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      body: input,
      signal: options.signal,
    });
  }

  /** `POST /ListParticipants` — participants in a stage session. */
  async listParticipants(
    input: ListParticipantsRequest,
    options: RequestOptions = {}
  ): Promise<ListParticipantsResponse> {
    return this.request<ListParticipantsResponse>("POST", "/ListParticipants", {
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      body: input,
      signal: options.signal,
    });
  }

  /** `POST /ListStageSessions` — sessions of a stage. */
  async listStageSessions(
    input: ListStageSessionsRequest,
    options: RequestOptions = {}
  ): Promise<ListStageSessionsResponse> {
    return this.request<ListStageSessionsResponse>("POST", "/ListStageSessions", {
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      body: input,
      signal: options.signal,
    });
  }

  /** `POST /ListStages` — summary information about all stages. */
  async listStages(input: ListStagesRequest = {}, options: RequestOptions = {}): Promise<ListStagesResponse> {
    return this.request<ListStagesResponse>("POST", "/ListStages", {
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      body: input,
      signal: options.signal,
    });
  }

  /** `GET /tags/{resourceArn}` — tags for the specified ARN. */
  async listTagsForResource(
    input: ListTagsForResourceRequest,
    options: RequestOptions = {}
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>("GET", "/tags/{resourceArn}", {
      pathParams: { resourceArn: input.resourceArn },
      signal: options.signal,
    });
  }

  /** `POST /tags/{resourceArn}` — add or update tags for the specified ARN. */
  async tagResource(input: TagResourceRequest, options: RequestOptions = {}): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("POST", "/tags/{resourceArn}", {
      pathParams: { resourceArn: input.resourceArn },
      body: { tags: input.tags },
      signal: options.signal,
    });
  }

  /** `DELETE /tags/{resourceArn}#tagKeys` — remove tags from the specified ARN. */
  async untagResource(input: UntagResourceRequest, options: RequestOptions = {}): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DELETE", "/tags/{resourceArn}#tagKeys", {
      pathParams: { resourceArn: input.resourceArn },
      query: { tagKeys: input.tagKeys.join(",") },
      signal: options.signal,
    });
  }

  /** `POST /UpdateStage` — update a stage configuration. */
  async updateStage(input: UpdateStageRequest, options: RequestOptions = {}): Promise<UpdateStageResponse> {
    return this.request<UpdateStageResponse>("POST", "/UpdateStage", { body: input, signal: options.signal });
  }

  private async request<T>(method: string, pathTemplate: string, call: CallOptions = {}): Promise<T> {
    const url = this.buildUrl(pathTemplate, call.pathParams, call.query);
    const bodyText = call.body === undefined ? undefined : JSON.stringify(call.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      call.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.signRequest) {
          const extra = await this.signRequest({
            method,
            url: url.toString(),
            headers,
            body: bodyText,
          });
          for (const [key, value] of Object.entries(extra)) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }

        const response = await this.fetchFn(url, { method, headers, body: bodyText, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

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
        call.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
