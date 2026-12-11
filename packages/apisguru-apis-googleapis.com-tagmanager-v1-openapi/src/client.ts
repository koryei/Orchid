/**
 * Zero-dependency TypeScript SDK for the Google Tag Manager API v1
 * (`apisguru-apis-googleapis.com-tagmanager-v1-openapi`).
 *
 * Every operation lives in one compact row of {@link ROUTES}; the generic
 * {@link RouteClient} of `@factory/core` installs one method per row, so this
 * package only declares its table, its typed surface and its auth options.
 */
import { ApiError, RouteClient, type RouteRow } from "@factory/core";
import { ROUTES, type Route, type RouteName } from "./routes";
import type { JsonObject } from "./types";

export type * from "./types";

export { ApiError, ROUTES, type Route, type RouteName };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  accessToken?: string;
  apiKey?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS = ROUTES.map(([method, path, operationId]) => ({ method, path, operationId }));

/** Route table in the shape the shared transport consumes. */
const ROUTE_ROWS: readonly RouteRow[] = ROUTES.map(([method, template, operationId, name, hasBody]) => ({
  method,
  template,
  operationId,
  name,
  hasBody: hasBody === 1,
}));

const DEFAULT_BASE_URL = "https://tagmanager.googleapis.com";

/** Typed method surface of {@link OrchidClient}, installed from the route table. */
export type OrchidMethods = {
  readonly [K in RouteName]: (...args: unknown[]) => Promise<JsonObject>;
};

/** Runtime shape of one table-driven method. */
export type Dispatcher = (...args: unknown[]) => Promise<JsonObject>;

/**
 * Typed client for the Google Tag Manager API v1.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GTM_TOKEN });
 * const accounts = await client.accountsList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly transport: RouteClient;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.transport = new RouteClient({ ...options, baseUrl: this.baseUrl }, ROUTE_ROWS);
    const self = this as unknown as Record<string, Dispatcher>;
    const inner = this.transport as unknown as Record<string, Dispatcher>;
    for (const row of ROUTE_ROWS) {
      self[row.name] = (...args: unknown[]): Promise<JsonObject> =>
        inner[row.name]?.(...args) ?? Promise.resolve({});
    }
  }

  /** Builds a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, string | number | boolean | null | undefined>): URL {
    return this.transport.buildUrl(path, query);
  }
}

/** Method surface merged onto {@link OrchidClient} from the route table. */
export interface OrchidClient extends OrchidMethods {}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
