/** Configuration surface of the Amazon ECS SDK. */
import type { TokenProviderOptions } from "./auth";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for the ECS client. */
export interface ClientOptions {
  /** API base URL, defaults to the regional ECS endpoint. */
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
  /** Single-flight session credential refresh (optional). */
  readonly refreshToken?: TokenProviderOptions;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
}

/** Common reference to a cluster by short name or full ARN. */
export interface ClusterRef {
  readonly cluster?: string;
}

/** Common reference to a service by short name or full ARN. */
export interface ServiceRef extends ClusterRef {
  readonly service: string;
}

/** Common reference to a task by ID or full ARN. */
export interface TaskRef extends ClusterRef {
  readonly task: string;
}

/** Pagination parameters shared by list operations. */
export interface Pagination {
  readonly maxResults?: number;
  readonly nextToken?: string;
}

/** Credential refresh options accepted by {@link ClientOptions}. */
export type { TokenProviderOptions };
