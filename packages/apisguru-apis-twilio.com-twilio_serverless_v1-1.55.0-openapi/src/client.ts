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

/** `METHOD path operationId` for 100% of the operations in the OpenAPI document. */
const ROUTES = [
  "GET /v1/Services ListService",
  "POST /v1/Services CreateService",
  "GET /v1/Services/{ServiceSid}/Assets ListAsset",
  "POST /v1/Services/{ServiceSid}/Assets CreateAsset",
  "GET /v1/Services/{ServiceSid}/Assets/{AssetSid}/Versions ListAssetVersion",
  "GET /v1/Services/{ServiceSid}/Assets/{AssetSid}/Versions/{Sid} FetchAssetVersion",
  "DELETE /v1/Services/{ServiceSid}/Assets/{Sid} DeleteAsset",
  "GET /v1/Services/{ServiceSid}/Assets/{Sid} FetchAsset",
  "POST /v1/Services/{ServiceSid}/Assets/{Sid} UpdateAsset",
  "GET /v1/Services/{ServiceSid}/Builds ListBuild",
  "POST /v1/Services/{ServiceSid}/Builds CreateBuild",
  "DELETE /v1/Services/{ServiceSid}/Builds/{Sid} DeleteBuild",
  "GET /v1/Services/{ServiceSid}/Builds/{Sid} FetchBuild",
  "GET /v1/Services/{ServiceSid}/Builds/{Sid}/Status FetchBuildStatus",
  "GET /v1/Services/{ServiceSid}/Environments ListEnvironment",
  "POST /v1/Services/{ServiceSid}/Environments CreateEnvironment",
  "GET /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Deployments ListDeployment",
  "POST /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Deployments CreateDeployment",
  "GET /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Deployments/{Sid} FetchDeployment",
  "GET /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Logs ListLog",
  "GET /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Logs/{Sid} FetchLog",
  "GET /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Variables ListVariable",
  "POST /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Variables CreateVariable",
  "DELETE /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Variables/{Sid} DeleteVariable",
  "GET /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Variables/{Sid} FetchVariable",
  "POST /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Variables/{Sid} UpdateVariable",
  "DELETE /v1/Services/{ServiceSid}/Environments/{Sid} DeleteEnvironment",
  "GET /v1/Services/{ServiceSid}/Environments/{Sid} FetchEnvironment",
  "GET /v1/Services/{ServiceSid}/Functions ListFunction",
  "POST /v1/Services/{ServiceSid}/Functions CreateFunction",
  "GET /v1/Services/{ServiceSid}/Functions/{FunctionSid}/Versions ListFunctionVersion",
  "GET /v1/Services/{ServiceSid}/Functions/{FunctionSid}/Versions/{Sid} FetchFunctionVersion",
  "GET /v1/Services/{ServiceSid}/Functions/{FunctionSid}/Versions/{Sid}/Content FetchFunctionVersionContent",
  "DELETE /v1/Services/{ServiceSid}/Functions/{Sid} DeleteFunction",
  "GET /v1/Services/{ServiceSid}/Functions/{Sid} FetchFunction",
  "POST /v1/Services/{ServiceSid}/Functions/{Sid} UpdateFunction",
  "DELETE /v1/Services/{Sid} DeleteService",
  "GET /v1/Services/{Sid} FetchService",
  "POST /v1/Services/{Sid} UpdateService",
] as const;

function row(value: string): EndpointSpec {
  const [method, path, operationId] = value.split(" ");
  return { method: method ?? "", path: path ?? "", operationId: operationId ?? "" };
}

function camel(value: string): string {
  return value.charAt(0).toLowerCase() + value.slice(1);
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

const BASE_URL = "https://serverless.twilio.com";
const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(() => resolve(), ms);
  });
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function encodeForm(form: Record<string, FormValue>): string | undefined {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(safeRecord(form))) {
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const entry of value) {
        params.append(key, String(entry));
      }
      continue;
    }
    params.append(key, String(value));
  }
  const encoded = params.toString();
  return encoded.length > 0 ? encoded : undefined;
}

function substitute(template: string, values: Record<string, string>): string {
  assertNoTraversal(template);
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(assertSafePathSegment(name, value));
  });
}

function basicAuth(accountSid: string, authToken: string): string {
  const raw = `${sanitizeCredential(accountSid)}:${sanitizeCredential(authToken)}`;
  const bytes = new TextEncoder().encode(raw);
  return `Basic ${btoa(String.fromCharCode(...bytes))}`;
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
  private readonly accountSid: string | undefined;
  private readonly authToken: string | undefined;
  private readonly token: TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.accountSid = options.accountSid;
    this.authToken = options.authToken;
    this.token = options.token;
    this.headers = safeRecord(options.headers ?? {});
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    for (const entry of SDK_ENDPOINTS) {
      const params = [...entry.path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
      const bound = (...args: unknown[]): Promise<Resource> =>
        this.call(entry.method, entry.path, params, args);
      (this as unknown as Record<string, unknown>)[camel(entry.operationId)] = bound;
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const root = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const base = new URL(root);
    if (base.username.length > 0 || base.password.length > 0) {
      throw new Error("Credentials in base URL are not allowed");
    }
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

  /** Dispatch one table row: positional path params, then query or form body. */
  private call(
    method: string,
    path: string,
    params: readonly string[],
    args: readonly unknown[]
  ): Promise<Resource> {
    const rest = [...args];
    const tail = rest[rest.length - 1];
    let options: RequestOptions = {};
    if (typeof tail === "object" && tail !== null && "signal" in tail) {
      options = rest.pop() as RequestOptions;
    }
    const values: Record<string, string> = {};
    for (const name of params) {
      const value = rest.shift();
      values[name] = typeof value === "string" ? value : "";
    }
    const extra = rest[0];
    const query = method === "GET" ? (extra ?? {}) : {};
    const form = method === "POST" ? extra : undefined;
    return this.send(
      method,
      path,
      values,
      query as Record<string, QueryValue>,
      form as Record<string, FormValue> | undefined,
      options
    );
  }

  /** Perform one request with retries, timeouts and redaction. */
  private async send(
    method: string,
    path: string,
    values: Record<string, string>,
    query: Record<string, QueryValue>,
    form: Record<string, FormValue> | undefined,
    options: RequestOptions
  ): Promise<Resource> {
    const target = substitute(path, values);
    const url = this.buildUrl(target, query);
    const encodedForm = form ? encodeForm(form) : undefined;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      let sentToken: string | null = null;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token) {
          sentToken = await this.token.getToken();
          const scheme = this.token.tokenType ?? "Bearer";
          headers.set("Authorization", `${scheme} ${sanitizeCredential(sentToken)}`);
        } else if (this.accountSid && this.authToken) {
          headers.set("Authorization", basicAuth(this.accountSid, this.authToken));
        }
        let payload: string | undefined;
        if (encodedForm !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
          payload = encodedForm;
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        if (text.length > MAX_RESPONSE_BYTES) {
          throw new ApiError(`Response too large for ${method} ${path}`, response.status, undefined);
        }
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as Resource;
        }
        if (response.status === 401 && sentToken !== null) {
          this.token?.invalidate?.(sentToken);
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (isAbortError(error) && options.signal?.aborted === true) {
          throw new Error(this.redact(error instanceof Error ? error.message : "aborted"));
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(this.redact(error instanceof Error ? error.message : String(error)));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(this.redact(lastError.message));
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private redact(message: string): string {
    return redactAuthPatterns(redactSecrets(message, [this.authToken, this.accountSid]));
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** The 39 OpenAPI operations as typed client methods. */
export interface OrchidClient extends Operations {}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
