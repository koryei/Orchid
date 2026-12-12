/**
 * Request and path parameter shapes of the Azure Content Moderator API.
 */
import type { FetchLike, RequestPayload } from "./types";

/** Options accepted by the client constructor. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as `Ocp-Apim-Subscription-Key`. */
  subscriptionKey?: string;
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
  /**
   * Async bearer token source. Concurrent callers share a single in-flight
   * refresh so a rotating token is fetched exactly once (no refresh races).
   */
  tokenProvider?: () => Promise<string>;
}

/** Per-call options. */
export interface RequestOptions {
  /** Correlation id for the request. */
  correlationId?: string;
  /** Abort signal forwarded to the underlying fetch. */
  signal?: AbortSignal;
  /** Overrides the `Content-Type` header (needed by text endpoints). */
  contentType?: string;
  /** Raw body overriding the JSON body (binary uploads, transcripts). */
  body?: RequestPayload;
}

/** Alias of {@link RequestPayload} kept for the transport signature. */
export type RequestPayloadLike = RequestPayload;

/** Path parameter of the image / term list family. */
export interface ListParams {
  listId: string;
}

/** Path parameter of the image family. */
export interface ListImageParams extends ListParams {
  ImageId: string;
}

/** Query parameters accepted when adding an image to a list. */
export interface AddImageParams extends ListParams {
  tag?: number;
  label?: string;
}

/** Parameters of the term endpoints, which all require a language. */
export interface TermParams extends ListParams {
  language: string;
}

/** Parameters of the single term endpoints. */
export interface SingleTermParams extends TermParams {
  term: string;
}

/** Pagination parameters of the term listing endpoint. */
export interface TermQueryParams extends TermParams {
  offset?: number;
  limit?: number;
}

/** Parameters shared by every image moderation endpoint. */
export interface ImageParams {
  CacheImage?: boolean;
  language?: string;
  enhanced?: boolean;
  listId?: string;
}

/** Parameters of the text moderation endpoints. */
export interface TextParams {
  language?: string;
  autocorrect?: boolean;
  PII?: boolean;
  listId?: string;
  classify?: boolean;
}

/** Path parameters of the team scoped review endpoints. */
export interface TeamParams {
  teamName: string;
}

/** Path parameters of the job details endpoint. */
export interface JobParams extends TeamParams {
  JobId: string;
}

/** Path parameters of the review scoped endpoints. */
export interface ReviewParams extends TeamParams {
  reviewId: string;
}

/** Query parameters of the frame listing endpoint. */
export interface FramesParams extends ReviewParams {
  startSeed?: number;
  noOfRecords?: number;
  filter?: string;
}

/** Parameters of the create job endpoint. */
export interface CreateJobParams extends TeamParams {
  ContentType: "Image" | "Text" | "Video";
  ContentId: string;
  WorkflowName: string;
  CallBackEndpoint?: string;
}

/** Parameters of the reviews creation endpoints. */
export interface ReviewsParams extends TeamParams {
  subTeam?: string;
}

/** Parameters of the video frame endpoints. */
export interface VideoFrameParams extends ReviewParams {
  timescale?: number;
}
