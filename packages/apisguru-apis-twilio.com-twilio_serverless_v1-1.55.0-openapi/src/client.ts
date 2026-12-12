/**
 * Zero-dependency TypeScript SDK for the Twilio Serverless API.
 * Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
 * Every operation is one row of a compact route table; the typed methods,
 * the `SDK_ENDPOINTS` manifest and the MCP catalogue are derived from it.
 */
import {
  camel,
  pathParams,
  type EndpointSpec,
} from "@factory/core/kits/apisguru-apis-twilio.com-twilio_serverless_v1-1.55.0-openapi/names";
import {
  ApiError,
  basicAuth,
  buildEndpointUrl,
  dispatchRequest,
  expandSlots,
  type AuthHeader,
  type FetchLike,
  type FormValue,
  type QueryValue,
  type RequestOptions,
} from "@factory/core/kits/apisguru-apis-twilio.com-twilio_serverless_v1-1.55.0-openapi/engine";
import type { TokenProvider } from "./auth";
import { redactAuthPatterns, redactSecrets, safeRecord } from "./guards";
import { SDK_ENDPOINTS, type OperationId } from "./routes";

export { ApiError, SDK_ENDPOINTS };
export type { EndpointSpec, FetchLike, FormValue, QueryValue, RequestOptions };

const BASE_URL = "https://serverless.twilio.com";

/** Generic JSON resource returned by the API. */
export type Resource = Record<string, unknown>;

/** Pagination metadata returned by Twilio list endpoints. */
export interface Meta {
  readonly first_page_url?: string;
  readonly key?: string;
  readonly next_page_url?: string | null;
  readonly page?: number;
  readonly page_size?: number;
  readonly previous_page_url?: string | null;
  readonly url?: string;
}

export type ServiceResource = Resource;
export type AssetResource = Resource;
export type AssetVersionResource = Resource;
export type BuildResource = Resource;
export type BuildStatusResource = Resource;
export type EnvironmentResource = Resource;
export type DeploymentResource = Resource;
export type LogResource = Resource;
export type VariableResource = Resource;
export type FunctionResource = Resource;
export type FunctionVersionResource = Resource;
export type FunctionVersionContentResource = Resource;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Serverless server of the OpenAPI document. */
  baseUrl?: string;
  /** Twilio Account SID used for HTTP basic authentication. */
  accountSid?: string;
  /** Twilio auth token used for HTTP basic authentication. */
  authToken?: string;
  /** Bearer-token source (single-flight OAuth refresh) used instead of basic auth. */
  token?: TokenProvider;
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

/** Common Twilio list query parameters. */
export interface PageParams {
  PageSize?: number;
  Page?: number;
  PageToken?: string;
}

/** Normalised constructor options kept in one slot to keep the bundle small. */
interface Config {
  readonly s?: string;
  readonly t?: string;
  readonly k?: TokenProvider;
  readonly h: Record<string, string>;
  readonly o: number;
  readonly r: number;
  readonly d: number;
  readonly f: FetchLike;
}

type Operations = {
  [K in OperationId as Uncapitalize<K>]: (...args: unknown[]) => Promise<Resource>;
};

/**
 * Typed client for the Twilio Serverless API.
 *
 * @example
 * const client = new OrchidClient({ accountSid, authToken });
 * const services = await client.listService({ PageSize: 20 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly c: Config;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.c = {
      s: options.accountSid,
      t: options.authToken,
      k: options.token,
      h: safeRecord(options.headers ?? {}),
      o: options.timeoutMs ?? 15_000,
      r: options.maxRetries ?? 2,
      d: options.baseDelayMs ?? 50,
      f: options.fetch ?? globalThis.fetch,
    };
    const table = this as unknown as Record<string, unknown>;
    for (const entry of SDK_ENDPOINTS) {
      table[camel(entry.operationId)] = (...args: unknown[]): Promise<Resource> =>
        this.send(entry.method, entry.path, args);
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    return buildEndpointUrl(this.baseUrl, path, query);
  }

  /** Dispatch one table row and perform the request with retries and timeouts. */
  private async send(method: string, path: string, args: readonly unknown[]): Promise<Resource> {
    const rest = [...args];
    const tail = rest[rest.length - 1];
    let signal: AbortSignal | undefined;
    if (typeof tail === "object" && tail !== null && "signal" in tail) {
      signal = (rest.pop() as RequestOptions).signal;
    }
    const extra = rest[pathParams(path).length];
    const authenticated = this.c.k !== undefined || (this.c.s !== undefined && this.c.t !== undefined);
    return dispatchRequest(
      {
        baseUrl: this.baseUrl,
        headers: this.c.h,
        timeoutMs: this.c.o,
        maxRetries: this.c.r,
        baseDelayMs: this.c.d,
        fetch: this.c.f,
        ...(authenticated ? { authHeader: (): Promise<AuthHeader | undefined> => this.authHeader() } : {}),
        ...(this.c.k ? { onUnauthorized: (token: string): void => this.c.k?.invalidate?.(token) } : {}),
        redact: (message) => this.redact(message),
      },
      method,
      expandSlots(path, rest),
      {
        query: method === "GET" ? (extra as Record<string, QueryValue> | undefined) : undefined,
        form: method === "POST" ? (extra as Record<string, FormValue> | undefined) : undefined,
        signal,
      }
    );
  }

  private async authHeader(): Promise<AuthHeader | undefined> {
    if (this.c.k) {
      const token = await this.c.k.getToken();
      return { header: `${this.c.k.tokenType ?? "Bearer"} ${token}`, token };
    }
    if (this.c.s && this.c.t) {
      return basicAuth(this.c.s, this.c.t);
    }
    return undefined;
  }

  private redact(message: string): string {
    return redactAuthPatterns(redactSecrets(message, [this.c.t, this.c.s]));
  }
}

/** The 39 OpenAPI operations as typed client methods. */
export interface OrchidClient extends Operations {}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
