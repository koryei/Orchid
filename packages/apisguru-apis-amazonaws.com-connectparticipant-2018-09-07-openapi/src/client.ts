/**
 * Zero-dependency TypeScript SDK for the Amazon Connect Participant Service
 * (`apisguru-apis-amazonaws.com-connectparticipant-2018-09-07-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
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
    path: "/participant/complete-attachment-upload#X-Amz-Bearer",
    operationId: "CompleteAttachmentUpload",
  },
  {
    method: "POST",
    path: "/participant/connection#X-Amz-Bearer",
    operationId: "CreateParticipantConnection",
  },
  {
    method: "POST",
    path: "/participant/disconnect#X-Amz-Bearer",
    operationId: "DisconnectParticipant",
  },
  {
    method: "POST",
    path: "/participant/attachment#X-Amz-Bearer",
    operationId: "GetAttachment",
  },
  {
    method: "POST",
    path: "/participant/transcript#X-Amz-Bearer",
    operationId: "GetTranscript",
  },
  {
    method: "POST",
    path: "/participant/event#X-Amz-Bearer",
    operationId: "SendEvent",
  },
  {
    method: "POST",
    path: "/participant/message#X-Amz-Bearer",
    operationId: "SendMessage",
  },
  {
    method: "POST",
    path: "/participant/start-attachment-upload#X-Amz-Bearer",
    operationId: "StartAttachmentUpload",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Type of connection information requested from the service. */
export type ConnectionType = "WEBSOCKET" | "CONNECTION_CREDENTIALS";

/** Direction from `StartPosition` used when reading a transcript. */
export type ScanDirection = "FORWARD" | "BACKWARD";

/** Sort order applied to transcript records. */
export type SortOrder = "DESCENDING" | "ASCENDING";

/** Status of an uploaded attachment artifact. */
export type ArtifactStatus = "APPROVED" | "REJECTED" | "IN_PROGRESS";

/** Kind of item stored in a transcript. */
export type ChatItemType =
  | "TYPING"
  | "PARTICIPANT_JOINED"
  | "PARTICIPANT_LEFT"
  | "CHAT_ENDED"
  | "TRANSFER_SUCCEEDED"
  | "TRANSFER_FAILED"
  | "MESSAGE"
  | "EVENT"
  | "ATTACHMENT"
  | "CONNECTION_ACK"
  | "MESSAGE_DELIVERED"
  | "MESSAGE_READ";

/** Role of the participant that produced a transcript item. */
export type ParticipantRole = "AGENT" | "CUSTOMER" | "SYSTEM";

/** Websocket connection information for a participant. */
export interface Websocket {
  readonly Url?: string;
  readonly ConnectionExpiry?: string;
}

/** Connection credentials for a participant. */
export interface ConnectionCredentials {
  readonly ConnectionToken?: string;
  readonly Expiry?: string;
}

/** A filtering option for where to start reading the transcript. */
export interface StartPosition {
  readonly Id?: string;
  readonly AbsoluteTime?: string;
  readonly MostRecent?: number;
}

/** Attachment metadata carried by a transcript item. */
export interface AttachmentItem {
  readonly ContentType?: string;
  readonly AttachmentId?: string;
  readonly AttachmentName?: string;
  readonly Status?: ArtifactStatus;
}

/** Receipt information for one recipient of a message. */
export interface Receipt {
  readonly DeliveredTimestamp?: string;
  readonly ReadTimestamp?: string;
  readonly RecipientParticipantId?: string;
}

/** Metadata related to a message, including delivery receipts. */
export interface MessageMetadata {
  readonly MessageId?: string;
  readonly Receipts?: readonly Receipt[];
}

/** An item - message or event - that has been sent. */
export interface Item {
  readonly AbsoluteTime?: string;
  readonly Content?: string;
  readonly ContentType?: string;
  readonly Id?: string;
  readonly Type?: ChatItemType;
  readonly ParticipantId?: string;
  readonly DisplayName?: string;
  readonly ParticipantRole?: ParticipantRole;
  readonly Attachments?: readonly AttachmentItem[];
  readonly MessageMetadata?: MessageMetadata;
  readonly RelatedContactId?: string;
  readonly ContactId?: string;
}

/** Fields to be used while uploading an attachment. */
export interface UploadMetadata {
  readonly Url?: string;
  readonly UrlExpiry?: string;
  readonly HeadersToInclude?: Readonly<Record<string, string>>;
}

/** `CompleteAttachmentUpload` request. */
export interface CompleteAttachmentUploadRequest {
  readonly AttachmentIds: readonly string[];
  readonly ClientToken: string;
}

/** `CompleteAttachmentUpload` response. */
export interface CompleteAttachmentUploadResponse {}

/** `CreateParticipantConnection` request. */
export interface CreateParticipantConnectionRequest {
  readonly Type?: readonly ConnectionType[];
  readonly ConnectParticipant?: boolean;
}

/** `CreateParticipantConnection` response. */
export interface CreateParticipantConnectionResponse {
  readonly Websocket?: Websocket;
  readonly ConnectionCredentials?: ConnectionCredentials;
}

/** `DisconnectParticipant` request. */
export interface DisconnectParticipantRequest {
  readonly ClientToken?: string;
}

/** `DisconnectParticipant` response. */
export interface DisconnectParticipantResponse {}

/** `GetAttachment` request. */
export interface GetAttachmentRequest {
  readonly AttachmentId: string;
}

/** `GetAttachment` response. */
export interface GetAttachmentResponse {
  readonly Url?: string;
  readonly UrlExpiry?: string;
}

/** `GetTranscript` request body. */
export interface GetTranscriptRequest {
  readonly ContactId?: string;
  readonly MaxResults?: number;
  readonly NextToken?: string;
  readonly ScanDirection?: ScanDirection;
  readonly SortOrder?: SortOrder;
  readonly StartPosition?: StartPosition;
}

/** `GetTranscript` response. */
export interface GetTranscriptResponse {
  readonly InitialContactId?: string;
  readonly Transcript?: readonly Item[];
  readonly NextToken?: string;
}

/** `SendEvent` request. */
export interface SendEventRequest {
  readonly ContentType: string;
  readonly Content?: string;
  readonly ClientToken?: string;
}

/** `SendEvent` response. */
export interface SendEventResponse {
  readonly Id?: string;
  readonly AbsoluteTime?: string;
}

/** `SendMessage` request. */
export interface SendMessageRequest {
  readonly ContentType: string;
  readonly Content: string;
  readonly ClientToken?: string;
}

/** `SendMessage` response. */
export interface SendMessageResponse {
  readonly Id?: string;
  readonly AbsoluteTime?: string;
}

/** `StartAttachmentUpload` request. */
export interface StartAttachmentUploadRequest {
  readonly ContentType: string;
  readonly AttachmentSizeInBytes: number;
  readonly AttachmentName: string;
  readonly ClientToken: string;
}

/** `StartAttachmentUpload` response. */
export interface StartAttachmentUploadResponse {
  readonly AttachmentId?: string;
  readonly UploadMetadata?: UploadMetadata;
}

/** Constructor options for {@link ConnectParticipantClient}. */
export interface ClientOptions {
  /** API root, defaults to the regional participant endpoint. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
}

/** Error thrown for non-2xx responses. */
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

const DEFAULT_REGION = "us-east-1";
const BEARER_HEADER = "X-Amz-Bearer";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function defaultBaseUrl(region: string): string {
  return `https://participant.connect.${region}.amazonaws.com`;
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

/** Narrow a decoded response body to the shape declared for an operation. */
function asResponse<T>(raw: unknown): T {
  const value: unknown = raw === undefined || raw === null ? {} : raw;
  return value as T;
}

/** Arguments for the internal request helper. */
interface CallArgs {
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly extraHeaders?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

/**
 * Typed client for the Amazon Connect Participant Service.
 *
 * Every operation authenticates with the participant or connection token sent
 * in the `X-Amz-Bearer` header; the SDK never signs requests with SigV4.
 *
 * @example
 * const client = new ConnectParticipantClient({ region: "eu-west-1" });
 * await client.sendMessage({
 *   connectionToken,
 *   ContentType: "text/plain",
 *   Content: "Hello",
 * });
 */
export class ConnectParticipantClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? defaultBaseUrl(this.region);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * OpenAPI paths may carry a `#X-Amz-Bearer` URI-template marker; it is dropped
   * from the request target because the token travels in a header.
   */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const rawPath = path.split("#")[0] ?? path;
    const relative = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
    const url = new URL(`${base}${relative}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Render a path template such as `/participant/{id}`. */
  static buildPath(template: string, params: Readonly<Record<string, string>>): string {
    return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = params[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /**
   * `POST /participant/complete-attachment-upload` - confirm that an
   * attachment finished uploading to its pre-signed URL.
   */
  async completeAttachmentUpload(
    input: CompleteAttachmentUploadRequest & { readonly connectionToken: string },
    options: RequestOptions = {}
  ): Promise<CompleteAttachmentUploadResponse> {
    const raw = await this.call("POST", "/participant/complete-attachment-upload", {
      headers: { [BEARER_HEADER]: input.connectionToken },
      body: { AttachmentIds: input.AttachmentIds, ClientToken: input.ClientToken },
      extraHeaders: options.headers,
      signal: options.signal,
    });
    return asResponse<CompleteAttachmentUploadResponse>(raw);
  }

  /**
   * `POST /participant/connection` - create the participant connection,
   * returning websocket details and/or connection credentials.
   */
  async createParticipantConnection(
    input: CreateParticipantConnectionRequest & { readonly connectionToken: string },
    options: RequestOptions = {}
  ): Promise<CreateParticipantConnectionResponse> {
    const raw = await this.call("POST", "/participant/connection", {
      headers: { [BEARER_HEADER]: input.connectionToken },
      body: {
        ...(input.Type === undefined ? {} : { Type: input.Type }),
        ...(input.ConnectParticipant === undefined
          ? {}
          : { ConnectParticipant: input.ConnectParticipant }),
      },
      extraHeaders: options.headers,
      signal: options.signal,
    });
    return asResponse<CreateParticipantConnectionResponse>(raw);
  }

  /** `POST /participant/disconnect` - disconnect the participant. */
  async disconnectParticipant(
    input: DisconnectParticipantRequest & { readonly connectionToken: string },
    options: RequestOptions = {}
  ): Promise<DisconnectParticipantResponse> {
    const raw = await this.call("POST", "/participant/disconnect", {
      headers: { [BEARER_HEADER]: input.connectionToken },
      body: input.ClientToken === undefined ? {} : { ClientToken: input.ClientToken },
      extraHeaders: options.headers,
      signal: options.signal,
    });
    return asResponse<DisconnectParticipantResponse>(raw);
  }

  /** `POST /participant/attachment` - get a pre-signed download URL. */
  async getAttachment(
    input: GetAttachmentRequest & { readonly connectionToken: string },
    options: RequestOptions = {}
  ): Promise<GetAttachmentResponse> {
    const raw = await this.call("POST", "/participant/attachment", {
      headers: { [BEARER_HEADER]: input.connectionToken },
      body: { AttachmentId: input.AttachmentId },
      extraHeaders: options.headers,
      signal: options.signal,
    });
    return asResponse<GetAttachmentResponse>(raw);
  }

  /**
   * `POST /participant/transcript` - retrieve the transcript of the session.
   *
   * The OpenAPI operation also declares `MaxResults` and `NextToken` query
   * parameters, exposed here as `queryMaxResults` / `queryNextToken` so they do
   * not collide with the identically named body fields.
   */
  async getTranscript(
    input: GetTranscriptRequest & {
      readonly connectionToken: string;
      readonly queryMaxResults?: string;
      readonly queryNextToken?: string;
    },
    options: RequestOptions = {}
  ): Promise<GetTranscriptResponse> {
    const raw = await this.call("POST", "/participant/transcript", {
      headers: { [BEARER_HEADER]: input.connectionToken },
      query: { MaxResults: input.queryMaxResults, NextToken: input.queryNextToken },
      body: {
        ...(input.ContactId === undefined ? {} : { ContactId: input.ContactId }),
        ...(input.MaxResults === undefined ? {} : { MaxResults: input.MaxResults }),
        ...(input.NextToken === undefined ? {} : { NextToken: input.NextToken }),
        ...(input.ScanDirection === undefined ? {} : { ScanDirection: input.ScanDirection }),
        ...(input.SortOrder === undefined ? {} : { SortOrder: input.SortOrder }),
        ...(input.StartPosition === undefined ? {} : { StartPosition: input.StartPosition }),
      },
      extraHeaders: options.headers,
      signal: options.signal,
    });
    return asResponse<GetTranscriptResponse>(raw);
  }

  /** `POST /participant/event` - send an event such as typing or a receipt. */
  async sendEvent(
    input: SendEventRequest & { readonly connectionToken: string },
    options: RequestOptions = {}
  ): Promise<SendEventResponse> {
    const raw = await this.call("POST", "/participant/event", {
      headers: { [BEARER_HEADER]: input.connectionToken },
      body: {
        ContentType: input.ContentType,
        ...(input.Content === undefined ? {} : { Content: input.Content }),
        ...(input.ClientToken === undefined ? {} : { ClientToken: input.ClientToken }),
      },
      extraHeaders: options.headers,
      signal: options.signal,
    });
    return asResponse<SendEventResponse>(raw);
  }

  /** `POST /participant/message` - send a chat message. */
  async sendMessage(
    input: SendMessageRequest & { readonly connectionToken: string },
    options: RequestOptions = {}
  ): Promise<SendMessageResponse> {
    const raw = await this.call("POST", "/participant/message", {
      headers: { [BEARER_HEADER]: input.connectionToken },
      body: {
        ContentType: input.ContentType,
        Content: input.Content,
        ...(input.ClientToken === undefined ? {} : { ClientToken: input.ClientToken }),
      },
      extraHeaders: options.headers,
      signal: options.signal,
    });
    return asResponse<SendMessageResponse>(raw);
  }

  /** `POST /participant/start-attachment-upload` - get a pre-signed upload URL. */
  async startAttachmentUpload(
    input: StartAttachmentUploadRequest & { readonly connectionToken: string },
    options: RequestOptions = {}
  ): Promise<StartAttachmentUploadResponse> {
    const raw = await this.call("POST", "/participant/start-attachment-upload", {
      headers: { [BEARER_HEADER]: input.connectionToken },
      body: {
        ContentType: input.ContentType,
        AttachmentSizeInBytes: input.AttachmentSizeInBytes,
        AttachmentName: input.AttachmentName,
        ClientToken: input.ClientToken,
      },
      extraHeaders: options.headers,
      signal: options.signal,
    });
    return asResponse<StartAttachmentUploadResponse>(raw);
  }

  private async call(method: string, template: string, args: CallArgs = {}): Promise<unknown> {
    const path = ConnectParticipantClient.buildPath(template, {});
    const url = this.buildUrl(path, args.query);
    const payload = args.body === undefined ? undefined : JSON.stringify(args.body);
    const extraHeaders = args.extraHeaders ?? {};
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      args.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...extraHeaders })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(args.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text);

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
        args.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new ConnectParticipantClient(options)`. */
export function createClient(options: ClientOptions = {}): ConnectParticipantClient {
  return new ConnectParticipantClient(options);
}
