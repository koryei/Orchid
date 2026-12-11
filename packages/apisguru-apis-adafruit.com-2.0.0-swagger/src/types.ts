/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an endpoint template. */
export type PathParams = Readonly<Record<string, string | number>>;

/** Per-call options shared by every SDK method. */
export interface Call<Body = unknown> {
  readonly path?: PathParams;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: Body;
  readonly signal?: AbortSignal;
  readonly raw?: boolean;
}

/** A user record returned by `GET /user`. */
export interface User {
  readonly id?: number;
  readonly username?: string;
  readonly name?: string;
  readonly color?: string;
  readonly time_zone?: string;
  readonly created_at?: string;
  readonly updated_at?: string;
}

/** A feed record. */
export interface Feed {
  readonly id?: number;
  readonly key?: string;
  readonly name?: string;
  readonly description?: string;
  readonly license?: string;
  readonly history?: boolean;
  readonly visibility?: "private" | "public";
  readonly unit_type?: string;
  readonly unit_symbol?: string;
  readonly status?: string;
  readonly status_notify?: boolean;
  readonly status_timeout?: number;
  readonly last_value?: string;
  readonly enabled?: boolean;
  readonly created_at?: string;
  readonly updated_at?: string;
}

/** A group record. */
export interface Group {
  readonly id?: number;
  readonly name?: string;
  readonly description?: string;
  readonly feeds?: readonly Feed[];
  readonly created_at?: string;
  readonly updated_at?: string;
}

/** A dashboard record. */
export interface Dashboard {
  readonly key?: string;
  readonly name?: string;
  readonly description?: string;
  readonly blocks?: readonly Block[];
}

/** A dashboard block record. */
export interface Block {
  readonly key?: string;
  readonly name?: string;
  readonly description?: string;
  readonly visual_type?: string;
  readonly column?: number;
  readonly row?: number;
  readonly size_x?: number;
  readonly size_y?: number;
}

/** A data record stored on a feed. */
export interface FeedData {
  readonly id?: string;
  readonly value?: string;
  readonly feed_id?: number;
  readonly group_id?: number;
  readonly lat?: number;
  readonly lon?: number;
  readonly ele?: number;
  readonly epoch?: number;
  readonly created_at?: string;
  readonly created_epoch?: number;
  readonly updated_at?: string;
  readonly completed_at?: string;
  readonly expiration?: string;
}

/** An activity log record. */
export interface Activity {
  readonly id?: number;
  readonly user_id?: number;
  readonly model?: string;
  readonly action?: string;
  readonly data?: Record<string, unknown>;
  readonly created_at?: string;
  readonly updated_at?: string;
}

/** An API token record. */
export interface Token {
  readonly token?: string;
}

/** A trigger record. */
export interface Trigger {
  readonly name?: string;
}

/** An access-control permission record. */
export interface Permission {
  readonly id?: number;
  readonly user_id?: number;
  readonly model?: "feed" | "group" | "dashboard";
  readonly object_id?: number;
  readonly scope?: "secret" | "public" | "user" | "organization";
  readonly scope_value?: string;
  readonly created_at?: string;
  readonly updated_at?: string;
}

/** Data rate limit and current activity level. */
export interface Throttle {
  readonly data_rate_limit?: number;
  readonly active_data_rate?: number;
}

/** Aggregated chart payload for a feed. */
export interface ChartResponse {
  readonly columns?: readonly string[];
  readonly data?: readonly (readonly string[])[];
  readonly feed?: { readonly id?: number; readonly key?: string; readonly name?: string };
  readonly parameters?: Record<string, unknown>;
}

/** Body accepted when creating or updating a feed. */
export interface FeedInput {
  readonly name?: string;
  readonly key?: string;
  readonly description?: string;
  readonly license?: string;
}

/** Body accepted when creating or updating a dashboard. */
export interface DashboardInput {
  readonly name?: string;
  readonly key?: string;
  readonly description?: string;
}

/** Body accepted when creating or updating a block. */
export interface BlockInput {
  readonly name?: string;
  readonly key?: string;
  readonly description?: string;
  readonly visual_type?: string;
  readonly column?: number;
  readonly row?: number;
  readonly size_x?: number;
  readonly size_y?: number;
  readonly dashboard_id?: number;
  readonly properties?: Record<string, unknown>;
}

/** Body accepted when creating or updating a data record. */
export interface DataInput {
  readonly value?: string;
  readonly lat?: string;
  readonly lon?: string;
  readonly ele?: string;
  readonly epoch?: number;
  readonly created_at?: string;
}

/** Body accepted when creating a group. */
export interface GroupInput {
  readonly name?: string;
  readonly key?: string;
  readonly description?: string;
}

/** Body accepted when creating a token. */
export interface TokenInput {
  readonly token?: string;
}

/** Body accepted when creating or updating a trigger. */
export interface TriggerInput {
  readonly name?: string;
}

/** Body accepted when creating a permission. */
export interface PermissionInput {
  readonly mode?: "r" | "w" | "rw";
  readonly scope?: "secret" | "public" | "user" | "organization";
  readonly scope_value?: string;
}

/** Body accepted by the group multi-feed data endpoint. */
export interface GroupDataInput {
  readonly feeds: readonly { readonly key: string; readonly value: string }[];
  readonly created_at?: string;
  readonly location?: { readonly lat: number; readonly lon: number; readonly ele?: number };
}

/** Constructor options for `OrchidClient`. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `X-AIO-Key` header (or `X-AIO-Key` query parameter). */
  apiKey?: string;
  /** Send the API key as the `X-AIO-Key` query parameter instead of a header. */
  apiKeyInQuery?: boolean;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound applied to a `Retry-After` driven backoff (default 2000). */
  maxRetryAfterMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}
