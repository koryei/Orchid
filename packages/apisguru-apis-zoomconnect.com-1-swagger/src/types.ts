/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object payload accepted by request bodies. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Parameters accepted by `getStatistics`. */
export interface StatisticsParams {
  from?: string;
  to?: string;
  userEmailAddress?: string;
  campaign?: string;
  includeRefundedAndOptout?: boolean;
  calculateCreditValue?: boolean;
}

/** Parameters accepted by `listMessages`. */
export interface MessagesParams {
  pageSize?: number;
  page?: number;
  type?: string;
  status?: string;
  fromDateTimeSent?: string;
  toDateTimeSent?: string;
  fromDateTimeReceived?: string;
  toDateTimeReceived?: string;
  fromNumber?: string;
  toNumber?: string;
  message?: string;
  campaign?: string;
  dataField?: string;
  deleted?: boolean;
  read?: boolean;
  repliesToMessageId?: string;
}

/** Parameters accepted by `listVoiceMessages`. */
export interface VoiceMessagesParams {
  pageSize?: number;
  page?: number;
  status?: string;
  fromDateTimeSent?: string;
  toDateTimeSent?: string;
  toNumber?: string;
  message?: string;
  campaign?: string;
  dataField?: string;
  deleted?: boolean;
}

/** Parameters accepted by the URL-parameter send endpoints. */
export interface SendUrlParamsParams {
  recipientNumber: string;
  message: string;
  dateToSend?: string;
  campaign?: string;
  dataField?: string;
}

/** Parameters accepted by the token URL send endpoints. */
export interface SendUrlSendParams extends SendUrlParamsParams {
  token: string;
}

/** Parameters accepted by `sendSingleAudio`. */
export interface SingleAudioParams {
  recipientNumber: string;
  campaign?: string;
  dataField?: string;
  retryCount?: number;
  retryMinimumInterval?: number;
  retryMaximumInterval?: number;
  file: Blob | File;
}

/** Constructor options for the SDK client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Account email address sent as the `email` header. */
  email?: string;
  /** REST API token sent as the `token` header. */
  token?: string;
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
