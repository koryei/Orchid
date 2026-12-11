/**
 * Zero-dependency TypeScript SDK for the Google Tag Manager API v1
 * (`apisguru-apis-googleapis.com-tagmanager-v1-openapi`).
 *
 * Every operation lives in one compact row of {@link ROUTES}; the generic
 * {@link RouteClient} of `@factory/core` installs one method per row, so this
 * package only declares its table, its typed surface and its auth options.
 *
 * Hardened transport: the base URL is origin-locked and credential-free, path
 * parameters may not smuggle separators or traversal, query keys may not pollute
 * a prototype, request bodies are bounded before serialization, and every
 * failure is scrubbed of credentials before it escapes.
 */
import { ApiError, RouteClient, type RouteRow } from "@factory/core";
import { ROUTES, type Route, type RouteName } from "./routes";
import type { JsonObject } from "./types";
import {
  assertHttpProtocol,
  assertSafeBaseUrlShape,
  assertSafeBody,
  assertSafePathParam,
  assertSafeQuery,
  assertSafeRoutePath,
  sanitizeError,
  scrubText,
} from "./guards";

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

/** Positional layout of a route row: path parameter names, optional body, query, options. */
interface RouteLayout {
  readonly pathNames: readonly string[];
  readonly hasBody: boolean;
}

const LAYOUT: ReadonlyMap<string, RouteLayout> = new Map(
  ROUTES.map(([, template, , name, hasBody]) => [
    name as string,
    { pathNames: (template.match(/\{[^}]+\}/g) ?? []).map((token) => token.slice(1, -1)), hasBody: hasBody === 1 },
  ])
);

/** Validates every untrusted positional argument of a route method. */
function assertSafeArguments(name: string, args: unknown[]): void {
  const layout = LAYOUT.get(name);
  if (!layout) {
    throw new Error(`Unknown route: ${name}`);
  }
  layout.pathNames.forEach((param, position) => {
    const value = args[position];
    if (typeof value === "string" || typeof value === "number") {
      assertSafePathParam(param, String(value));
    }
  });
  let index = layout.pathNames.length;
  if (layout.hasBody) {
    assertSafeBody(args[index]);
    index += 1;
  }
  assertSafeQuery(args[index]);
}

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
  private readonly secrets: readonly string[];

  constructor(options: ClientOptions = {}) {
    const baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    assertSafeBaseUrlShape(baseUrl);
    this.baseUrl = baseUrl;
    this.secrets = [options.accessToken, options.apiKey].filter(
      (value): value is string => typeof value === "string" && value.length > 0
    );
    this.transport = new RouteClient({ ...options, baseUrl: this.baseUrl }, ROUTE_ROWS);
    const self = this as unknown as Record<string, Dispatcher>;
    const inner = this.transport as unknown as Record<string, Dispatcher>;
    for (const row of ROUTE_ROWS) {
      self[row.name] = async (...args: unknown[]): Promise<JsonObject> => {
        const dispatch = inner[row.name];
        if (!dispatch) {
          return {};
        }
        try {
          assertSafeArguments(row.name, args);
          return ((await dispatch(...args)) ?? {}) as JsonObject;
        } catch (error) {
          throw sanitizeError(error, this.secrets);
        }
      };
    }
  }

  /** Removes every credential of this client from text before it is logged. */
  redact(text: string): string {
    return scrubText(text, this.secrets);
  }

  /** Builds a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, string | number | boolean | null | undefined>): URL {
    assertSafeRoutePath(path);
    assertSafeQuery(query);
    try {
      const url = this.transport.buildUrl(path, query);
      assertHttpProtocol(url);
      return url;
    } catch (error) {
      throw sanitizeError(error, this.secrets);
    }
  }
}

/** Method surface merged onto {@link OrchidClient} from the route table. */
export interface OrchidClient extends OrchidMethods {}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
