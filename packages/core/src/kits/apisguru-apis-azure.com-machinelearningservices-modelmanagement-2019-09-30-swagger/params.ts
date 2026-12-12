/**
 * Constructor, per-call and per-operation option types of the Model
 * Management SDK: everything a caller passes into an operation.
 */
import type { FetchLike } from "./types";

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared in the OpenAPI document. */
  baseUrl?: string;
  /** Default subscription id used by workspace-scoped operations. */
  subscriptionId?: string;
  /** Default resource group used by workspace-scoped operations. */
  resourceGroup?: string;
  /** Default workspace name used by workspace-scoped operations. */
  workspace?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for a single retry delay in milliseconds (default 5000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Path parameters shared by every operation of this API. */
export interface ScopeParams {
  subscriptionId?: string;
  resourceGroup?: string;
  workspace?: string;
}

/** Options accepted by `Assets_ListQuery`. */
export interface ListAssetsParams extends ScopeParams {
  runId?: string;
  name?: string;
  count?: number;
  skipToken?: string;
  tags?: string;
  properties?: string;
  orderby?: string;
}

/** Options accepted by `Profiles_ListQuery`. */
export interface ListProfilesParams extends ScopeParams {
  name?: string;
  description?: string;
  tags?: string;
  properties?: string;
  count?: number;
  skipToken?: string;
  orderBy?: string;
}

/** Options accepted by `MLModels_ListQuery`. */
export interface ListModelsParams extends ScopeParams {
  name?: string;
  framework?: string;
  description?: string;
  count?: number;
  skipToken?: string;
  tags?: string;
  properties?: string;
  runId?: string;
  orderBy?: string;
}

/** Options accepted by `MLModels_GetMetrics`. */
export interface GetModelMetricsParams extends ScopeParams {
  startDate?: string;
  endDate?: string;
}

/** Options accepted by `Services_ListQuery`. */
export interface ListServicesParams extends ScopeParams {
  imageId?: string;
  imageName?: string;
  modelId?: string;
  modelName?: string;
  name?: string;
  count?: number;
  computeType?: string;
  skipToken?: string;
  tags?: string;
  properties?: string;
  expand?: boolean;
  orderby?: string;
}

/** Options accepted by `Services_QueryById`. */
export interface GetServiceParams extends ScopeParams {
  expand?: boolean;
}
