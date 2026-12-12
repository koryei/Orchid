/**
 * Option, value and parameter types shared by the Azure Migrate V2 SDK and its
 * MCP server.
 */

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

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Constructor options for `OrchidClient`. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used when a call does not supply one. */
  subscriptionId?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
  readonly acceptLanguage?: string;
}

/** Parameters identifying one assessment project. */
export interface ProjectParams {
  readonly resourceGroupName: string;
  readonly projectName: string;
}

/** Parameters identifying one group inside a project. */
export interface GroupParams extends ProjectParams {
  readonly groupName: string;
}

/** Parameters identifying one assessment inside a group. */
export interface AssessmentParams extends GroupParams {
  readonly assessmentName: string;
}

/** Parameters identifying one Hyper-V collector inside a project. */
export interface HyperVCollectorParams extends ProjectParams {
  readonly hyperVCollectorName: string;
}

/** Parameters identifying one VMware collector inside a project. */
export interface VMwareCollectorParams extends ProjectParams {
  readonly vmWareCollectorName: string;
}
