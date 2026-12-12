/**
 * Zero-dependency TypeScript SDK for the Google Admin SDK Directory API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * {@link SDK_ENDPOINTS} mirrors every `(METHOD, path)` operation of
 * `specs/valid/apisguru-apis-googleapis.com-admin-directory_v1-openapi.json`.
 *
 * Every URL is built from the configured origin only: path parameters are
 * traversal-checked, query and header names are validated, and the origin is
 * re-verified after resolution, so a hostile parameter can neither redirect
 * the request (SSRF) nor inject headers (CRLF).
 */
import type {
  Alias,
  Aliases,
  Asp,
  Asps,
  BatchChangeChromeOsDeviceStatusRequest,
  BatchChangeChromeOsDeviceStatusResponse,
  BatchCreatePrintersRequest,
  BatchCreatePrintersResponse,
  BatchCreatePrintServersRequest,
  BatchCreatePrintServersResponse,
  BatchDeletePrintersRequest,
  BatchDeletePrintersResponse,
  BatchDeletePrintServersRequest,
  BatchDeletePrintServersResponse,
  Building,
  Buildings,
  CalendarResource,
  CalendarResources,
  Channel,
  ChromeOsDevice,
  ChromeOsDeviceAction,
  ChromeOsDevices,
  ChromeOsMoveDevicesToOu,
  Customer,
  DirectoryChromeosdevicesCommand,
  DirectoryChromeosdevicesIssueCommandRequest,
  DirectoryChromeosdevicesIssueCommandResponse,
  DomainAlias,
  DomainAliases,
  Domains,
  Domains2,
  Empty,
  Feature,
  FeatureRename,
  Features,
  Group,
  Groups,
  ListPrinterModelsResponse,
  ListPrintersResponse,
  ListPrintServersResponse,
  Member,
  Members,
  MembersHasMember,
  MobileDevice,
  MobileDeviceAction,
  MobileDevices,
  OrgUnit,
  OrgUnits,
  PrintServer,
  Printer,
  Privileges,
  Role,
  RoleAssignment,
  RoleAssignments,
  Roles,
  Schema,
  Schemas,
  Token,
  Tokens,
  User,
  UserMakeAdmin,
  UserPhoto,
  UserUndelete,
  Users,
  VerificationCodes,
} from "./types";
import { assertSafeBaseUrlString, assertSafeHeader, assertSafeQueryKey, encodePathValue } from "./security";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Scalar query-parameter values; `undefined` entries are dropped. */
export type QueryValue = string | number | boolean | undefined;

/** Query string parameters keyed by their wire name. */
export type QueryParams = Record<string, QueryValue>;

/** Path template parameters keyed by their `{name}` placeholder. */
export type PathParams = Record<string, string | number | boolean>;

/** Per-request options accepted by {@link DirectoryClient.request}. */
export interface RequestOptions {
  pathParams?: PathParams;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Configuration for {@link DirectoryClient}. */
export interface DirectoryClientOptions {
  /** API root, defaults to `https://admin.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth 2.0 bearer token. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Error thrown for any non-2xx response or transport failure. */
export class DirectoryApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "DirectoryApiError";
    this.status = status;
    this.body = body;
  }
}

/** Shared path prefixes: each Directory resource root is written once. */
const P = {
  v1: "/admin/directory/v1",
  cid: "/admin/directory/v1/customer/{customerId}",
  c: "/admin/directory/v1/customer/{customer}",
  ck: "/admin/directory/v1/customers/{customerKey}",
  g: "/admin/directory/v1/groups",
  gk: "/admin/directory/v1/groups/{groupKey}",
  u: "/admin/directory/v1/users",
  uk: "/admin/directory/v1/users/{userKey}",
  pc: "/admin/directory/v1/{parent}/chrome",
  n: "/admin/directory/v1/{name}",
} as const;

const RETRYABLE = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://admin.googleapis.com";

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the configured origin (SSRF) or traverse the path.
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: PathParams,
  query?: QueryParams
): string {
  const base = new URL(assertSafeBaseUrlString(baseUrl));
  if (!pathTemplate.startsWith("/")) {
    throw new Error("Path template must be absolute");
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${resolved}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        assertSafeQueryKey(key);
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof DirectoryApiError) {
    return RETRYABLE.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Typed client for the Google Admin SDK Directory API v1.
 *
 * ```ts
 * const client = new DirectoryClient({ token: process.env.GOOGLE_TOKEN });
 * const { users } = await client.usersList({ domain: "example.com" });
 * ```
 */
export class DirectoryClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(o: DirectoryClientOptions = {}) {
    this.baseUrl = o.baseUrl ?? DEFAULT_BASE_URL;
    this.token = o.token;
    this.getToken = o.getToken;
    this.headers = o.headers ?? {};
    this.fetchFn = o.fetch ?? globalThis.fetch;
    this.maxRetries = o.maxRetries ?? 2;
    this.baseDelayMs = o.baseDelayMs ?? 50;
    this.timeoutMs = o.timeoutMs ?? 3e4;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        await sleep(
          err instanceof DirectoryApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1)
        );
      }
    }
  }

  /** Positional shorthand used by every generated operation method. */
  private q<T>(m: string, p: string, pp?: PathParams, qy?: QueryParams, b?: unknown): Promise<T> {
    return this.request<T>(m, p, { pathParams: pp, query: qy, body: b });
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries({ ...this.headers, ...opts.headers })) {
      headers.set(key, assertSafeHeader(key, value));
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", assertSafeHeader("Authorization", `Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const parsed = parseBody(await response.text());
      if (response.ok) {
        return parsed as T;
      }
      const error = new DirectoryApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}
