/**
 * Public surface of the Storage Sync SDK: the options, the generated method
 * map and the shared types of the request engine.
 */

import type { QueryPrimitive } from "./security";
import type { OperationId } from "./routes";
import type { Json } from "./models";

/** Value accepted as a query-string parameter. */
export type QueryValue = QueryPrimitive;

/** Path parameters substituted into an operation path template. */
export type PathParams = { readonly [key: string]: string | undefined };

/** Minimal fetch signature the SDK depends on. */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link OrchidClient}. */
export type ClientOptions = {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Async token source; concurrent callers share a single in-flight refresh. */
  tokenProvider?: () => Promise<string | undefined>;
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
};

/** Per-call options. */
export type RequestOptions = {
  readonly signal?: AbortSignal;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
};

/** Arguments accepted by a generated resource method. */
export type MethodParams = RequestOptions & { readonly [key: string]: unknown };

/** Method name of an operation id at the type level. */
type OpMethod<S extends string> = S extends `${infer A}_${infer B}`
  ? `${Uncapitalize<A>}${Capitalize<B>}`
  : Uncapitalize<S>;

/** One generated method per OpenAPI operation. */
export type GeneratedMethods = {
  [K in OperationId as OpMethod<K>]: (
    params?: MethodParams,
    body?: Json,
    options?: RequestOptions
  ) => Promise<Json>;
};

/** Shared implementation of every generated resource method. */
export interface ClientCore {
  readonly baseUrl: string;
  buildUrl(path: string, query?: Record<string, QueryValue>): URL;
  call<T = Json>(
    operationId: OperationId | string,
    params?: PathParams,
    options?: RequestOptions & { body?: Json }
  ): Promise<T>;
}
