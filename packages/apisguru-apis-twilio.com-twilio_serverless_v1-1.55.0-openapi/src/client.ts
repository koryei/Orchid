/**
 * Zero-dependency TypeScript SDK for the Twilio Serverless API.
 * Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
 * Every operation is one row of a compact route table; the typed methods,
 * the `SDK_ENDPOINTS` manifest and the MCP catalogue are derived from it.
 */
import type { TokenProvider } from "./auth";
import {
  MAX_RESPONSE_BYTES,
  assertNoTraversal,
  assertSafeBaseUrl,
  assertSafePathSegment,
  assertSameOrigin,
  redactAuthPatterns,
  redactSecrets,
  safeRecord,
  sanitizeCredential,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./guards";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BASE_URL = "https://serverless.twilio.com";
const PREFIX = "/v1/Services";
const SLOT = /\{([^}]+)\}/g;

/**
 * `<METHOD> <path below /v1/Services> <operationId>` for 100% of the operations
 * in the OpenAPI document; an empty path field means the service collection.
 */
const ROUTES = [
  "GET  ListService",
  "POST  CreateService",
  "GET /{ServiceSid}/Assets ListAsset",
  "POST /{ServiceSid}/Assets CreateAsset",
  "GET /{ServiceSid}/Assets/{AssetSid}/Versions ListAssetVersion",
  "GET /{ServiceSid}/Assets/{AssetSid}/Versions/{Sid} FetchAssetVersion",
  "DELETE /{ServiceSid}/Assets/{Sid} DeleteAsset",
  "GET /{ServiceSid}/Assets/{Sid} FetchAsset",
  "POST /{ServiceSid}/Assets/{Sid} UpdateAsset",
  "GET /{ServiceSid}/Builds ListBuild",
  "POST /{ServiceSid}/Builds CreateBuild",
  "DELETE /{ServiceSid}/Builds/{Sid} DeleteBuild",
  "GET /{ServiceSid}/Builds/{Sid} FetchBuild",
  "GET /{ServiceSid}/Builds/{Sid}/Status FetchBuildStatus",
  "GET /{ServiceSid}/Environments ListEnvironment",
  "POST /{ServiceSid}/Environments CreateEnvironment",
  "GET /{ServiceSid}/Environments/{EnvironmentSid}/Deployments ListDeployment",
  "POST /{ServiceSid}/Environments/{EnvironmentSid}/Deployments CreateDeployment",
  "GET /{ServiceSid}/Environments/{EnvironmentSid}/Deployments/{Sid} FetchDeployment",
  "GET /{ServiceSid}/Environments/{EnvironmentSid}/Logs ListLog",
  "GET /{ServiceSid}/Environments/{EnvironmentSid}/Logs/{Sid} FetchLog",
  "GET /{ServiceSid}/Environments/{EnvironmentSid}/Variables ListVariable",
  "POST /{ServiceSid}/Environments/{EnvironmentSid}/Variables CreateVariable",
  "DELETE /{ServiceSid}/Environments/{EnvironmentSid}/Variables/{Sid} DeleteVariable",
  "GET /{ServiceSid}/Environments/{EnvironmentSid}/Variables/{Sid} FetchVariable",
  "POST /{ServiceSid}/Environments/{EnvironmentSid}/Variables/{Sid} UpdateVariable",
  "DELETE /{ServiceSid}/Environments/{Sid} DeleteEnvironment",
  "GET /{ServiceSid}/Environments/{Sid} FetchEnvironment",
  "GET /{ServiceSid}/Functions ListFunction",
  "POST /{ServiceSid}/Functions CreateFunction",
  "GET /{ServiceSid}/Functions/{FunctionSid}/Versions ListFunctionVersion",
  "GET /{ServiceSid}/Functions/{FunctionSid}/Versions/{Sid} FetchFunctionVersion",
  "GET /{ServiceSid}/Functions/{FunctionSid}/Versions/{Sid}/Content FetchFunctionVersionContent",
  "DELETE /{ServiceSid}/Functions/{Sid} DeleteFunction",
  "GET /{ServiceSid}/Functions/{Sid} FetchFunction",
  "POST /{ServiceSid}/Functions/{Sid} UpdateFunction",
  "DELETE /{Sid} DeleteService",
  "GET /{Sid} FetchService",
  "POST /{Sid} UpdateService",
] as const;

function row(value: string): EndpointSpec {
  const [method, path, operationId] = value.split(" ");
  return { method: method ?? "", path: `${PREFIX}${path ?? ""}`, operationId: operationId ?? "" };
}

function camel(value: string): string {
  return value.charAt(0).toLowerCase() + value.slice(1);
}

function sleep(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(row);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a form-urlencoded body field. */
export type FormValue = string | number | boolean | readonly string[] | null | undefined;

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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Common Twilio list query parameters. */
export interface PageParams {
  PageSize?: number;
  Page?: number;
  PageToken?: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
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

type Row = (typeof ROUTES)[number];
type OpIdOf<S> = S extends `${string} ${string} ${infer O}` ? O : never;
type Camel<S extends string> = S extends `${infer C}${infer R}` ? `${Lowercase<C>}${R}` : S;
type Operations = {
  [K in OpIdOf<Row> as Camel<K>]: (...args: unknown[]) => Promise<Resource>;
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
    const root = this.baseUrl.replace(/\/$/, "");
    const base = assertSafeBaseUrl(root);
    const relative = path.startsWith("/") ? path : `/${path}`;
    assertNoTraversal(relative);
    const url = new URL(`${root}${relative}`);
    assertSameOrigin(url, base.origin);
    for (const [key, value] of Object.entries(safeRecord(query))) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Dispatch one table row and perform the request with retries and timeouts. */
  private async send(
    method: string,
    path: string,
    args: readonly unknown[]
  ): Promise<Resource> {
    const rest = [...args];
    const tail = rest[rest.length - 1];
    let signal: AbortSignal | undefined;
    if (typeof tail === "object" && tail !== null && "signal" in tail) {
      signal = (rest.pop() as RequestOptions).signal;
    }
    const target = path.replace(SLOT, (_match, name: string) => {
      const value = rest.shift();
      if (typeof value !== "string") {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return encodeURIComponent(assertSafePathSegment(name, value));
    });
    const extra = rest[0];
    const query = (method === "GET" ? extra ?? {} : {}) as Record<string, QueryValue>;
    const form = method === "POST" ? (extra as Record<string, FormValue>) : undefined;
    const url = this.buildUrl(target, query);

    let payload: string | undefined;
    if (form) {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(safeRecord(form))) {
        if (value === undefined || value === null) {
          continue;
        }
        if (Array.isArray(value)) {
          for (const entry of value) {
            params.append(key, String(entry));
          }
        } else {
          params.append(key, String(value));
        }
      }
      payload = params.toString() || undefined;
    }

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.c.o);
      const forward = (): void => controller.abort();
      signal?.addEventListener("abort", forward, { once: true });
      let sent: string | null = null;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.c.h)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.c.k) {
          sent = await this.c.k.getToken();
          headers.set(
            "Authorization",
            `${this.c.k.tokenType ?? "Bearer"} ${sanitizeCredential(sent)}`
          );
        } else if (this.c.s && this.c.t) {
          const raw = `${sanitizeCredential(this.c.s)}:${sanitizeCredential(this.c.t)}`;
          const bytes = new TextEncoder().encode(raw);
          headers.set("Authorization", `Basic ${btoa(String.fromCharCode(...bytes))}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }

        const response = await this.c.f(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        if (text.length > MAX_RESPONSE_BYTES) {
          throw new ApiError(
            `Response too large for ${method} ${path}`,
            response.status,
            undefined
          );
        }
        let body: unknown;
        if (text.length > 0) {
          try {
            body = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", 200, text);
            }
            body = text;
          }
        }

        const status = response.status;
        if (response.ok) {
          return body as Resource;
        }
        if (status === 401 && sent !== null) {
          this.c.k?.invalidate?.(sent);
        }
        if ((status === 429 || status === 502 || status === 503 || status === 504) && attempt < this.c.r) {
          const after = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(
            Number.isFinite(after) && after > 0
              ? Math.min(after * 1000, 2_000)
              : this.c.d * (attempt + 1)
          );
          continue;
        }
        throw new ApiError(`HTTP ${status} for ${method} ${path}`, status, body);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        const message = error instanceof Error ? error.message : String(error);
        if (
          error instanceof Error &&
          (error.name === "AbortError" || error.name === "TimeoutError") &&
          signal?.aborted === true
        ) {
          throw new Error(this.redact(message));
        }
        if (attempt >= this.c.r) {
          throw new Error(this.redact(message));
        }
        await sleep(this.c.d * (attempt + 1));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forward);
      }
    }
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
