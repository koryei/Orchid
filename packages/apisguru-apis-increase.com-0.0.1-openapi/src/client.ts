/**
 * Zero-dependency TypeScript SDK for the Increase API (v0.0.1).
 *
 * Built exclusively on Web Standards (`fetch`, `URL`, `Headers`,
 * `AbortController`) so it runs unchanged in browsers, Bun, Deno and Node 18+.
 *
 * Every operation lives once in the compact route table (`./endpoints`); the
 * {@link SDK_ENDPOINTS} manifest and the typed client methods are derived from
 * it, so there is no per-endpoint boilerplate to keep in sync.
 *
 * All request material (path parameters, query keys, JSON bodies, header names
 * and values) passes through the guards in this module before it can reach the
 * network, which neutralises SSRF origin overrides, path traversal, prototype
 * pollution, CRLF header injection and oversized/deeply nested payloads.
 */
import { TABLE, paramKeys, type HttpMethod } from "./endpoints/index.js";

export type { HttpMethod };

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue | readonly QueryValue[] };
export type PathParams = { readonly [key: string]: string };
export type HeaderMap = { readonly [key: string]: string };

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: HeaderMap;
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly apiKey?: string;
  readonly tokenSource?: TokenSource;
  readonly fetch?: FetchLike;
  readonly headers?: HeaderMap;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

export interface ListPage<T> {
  readonly data: T[];
  readonly next_cursor: string | null;
}

export type Resource = { readonly [key: string]: Json | undefined };

export interface Account extends Resource {
  readonly id: string;
  readonly name: string;
  readonly status: string;
}

export interface AccountTransfer extends Resource {
  readonly id: string;
  readonly amount: number;
  readonly status: string;
}

export interface AchTransfer extends Resource {
  readonly id: string;
  readonly amount: number;
  readonly status: string;
}

export interface Card extends Resource {
  readonly id: string;
  readonly status: string;
}

export interface Transaction extends Resource {
  readonly id: string;
  readonly amount: number;
}

export interface WireTransfer extends Resource {
  readonly id: string;
  readonly amount: number;
  readonly status: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    const parsed = body as { code?: unknown } | null;
    this.code = parsed && typeof parsed.code === "string" ? parsed.code : undefined;
  }
}

const DEFAULT_BASE_URL = "https://api.increase.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const UNSAFE_CHARS = /[\r\n\0]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const MAX_KEY_LENGTH = 200;
const MAX_DEPTH = 64;
const MAX_BODY_BYTES = 1_000_000;
const REDACTED = "[redacted]";

/** Reject header names that are not RFC 7230 tokens and values with CR/LF/NUL. */
export function assertSafeHeader(name: string, value: string): string {
  if (!HEADER_NAME.test(name)) throw new Error("Unsafe header name");
  if (UNSAFE_CHARS.test(value)) throw new Error(`Unsafe characters in header ${name}`);
  return value;
}

/** Reject object keys that would pollute prototypes when merged server-side. */
export function assertSafeKey(key: string): string {
  if (!key || key.length > MAX_KEY_LENGTH || FORBIDDEN_KEYS.has(key) || UNSAFE_CHARS.test(key)) {
    throw new Error(`Unsafe payload key: ${key.slice(0, 32)}`);
  }
  return key;
}

function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Every decoding stage of a value, so double-encoded traversal cannot slip through. */
function decodeStages(value: string): string[] {
  const stages: string[] = [value];
  let current = value;
  for (let pass = 0; pass < 3; pass += 1) {
    const next = decodeOnce(current);
    if (next === current) break;
    stages.push(next);
    current = next;
  }
  return stages;
}

/** Encode one path parameter, rejecting traversal and separator smuggling. */
export function encodePathSegment(value: string): string {
  if (!value) throw new Error("Unsafe path parameter");
  for (const stage of decodeStages(value)) {
    if (
      stage === "." ||
      stage.includes("..") ||
      stage.includes("/") ||
      stage.includes("\\") ||
      UNSAFE_CHARS.test(stage)
    ) {
      throw new Error("Unsafe path parameter");
    }
  }
  return encodeURIComponent(value);
}

/**
 * Deep-copy a JSON payload while rejecting dangerous keys and absurd nesting.
 * Own enumerable keys only, so inherited properties never survive the copy.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) throw new Error("Payload nesting too deep");
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((item) => sanitizeJson(item, depth + 1));
  const source = value as { readonly [key: string]: unknown };
  const out: { [key: string]: unknown } = {};
  for (const key of Object.keys(source)) {
    assertSafeKey(key);
    out[key] = sanitizeJson(source[key], depth + 1);
  }
  return out;
}

function redactSecrets(value: unknown, secrets: readonly string[]): unknown {
  const usable = secrets.filter((secret) => secret.length > 0);
  if (usable.length === 0) return value;
  if (typeof value === "string") {
    let out = value;
    for (const secret of usable) out = out.split(secret).join(REDACTED);
    return out;
  }
  if (Array.isArray(value)) return value.map((item) => redactSecrets(item, usable));
  if (value && typeof value === "object") {
    const out: { [key: string]: unknown } = {};
    for (const [key, item] of Object.entries(value)) out[key] = redactSecrets(item, usable);
    return out;
  }
  return value;
}

/**
 * Single-flight credential source.
 *
 * Many concurrent requests share one in-flight refresh, so an expiring OAuth
 * token is minted exactly once instead of racing and leaking stale tokens.
 */
export class TokenSource {
  private readonly mint: () => Promise<string>;
  private pending: Promise<string> | null = null;
  private token: string | null = null;

  constructor(mint: () => Promise<string>) {
    this.mint = mint;
  }

  get cached(): string | null {
    return this.token;
  }

  refresh(): Promise<string> {
    if (this.pending) return this.pending;
    const pending = this.mint().then((token) => {
      this.token = token;
      return token;
    });
    this.pending = pending.finally(() => {
      this.pending = null;
    });
    return this.pending;
  }
}

function parseBody(text: string): unknown {
  if (!text) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function buildUrl(baseUrl: string, pathTemplate: string, pathParams?: PathParams, query?: QueryParams): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username || base.password) throw new Error("Credentials are not allowed in the base URL");
  if (
    !pathTemplate.startsWith("/") ||
    pathTemplate.startsWith("//") ||
    pathTemplate.includes("\\") ||
    SCHEME.test(pathTemplate) ||
    pathTemplate.split("/").some((segment) => segment === ".." || segment === ".")
  ) {
    throw new Error("Unsafe path template");
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${prefix}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;
      assertSafeKey(key);
      if (Array.isArray(value)) {
        const joined = value.filter((item) => item !== undefined && item !== null).join(",");
        if (joined) url.searchParams.set(key, joined);
        continue;
      }
      url.searchParams.set(key, String(value));
    }
  }
  return url;
}

export class IncreaseClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: HeaderMap;
  private readonly tokenSource: TokenSource | null;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.tokenSource = config.tokenSource ?? null;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) headers[key] = assertSafeHeader(key, value);
    if (config.apiKey) headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.apiKey)}`;
    this.defaultHeaders = headers;
  }

  /** Dispatch an arbitrary OpenAPI operation (every method and MCP tool funnels here). */
  async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: PathParams,
    options?: RequestOptions
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query);
    let payload: string | undefined;
    if (options?.body !== undefined) {
      payload = JSON.stringify(sanitizeJson(options.body));
      if (payload.length > MAX_BODY_BYTES) throw new Error("Request body too large");
    }
    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers(this.defaultHeaders as { [key: string]: string });
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      if (this.tokenSource) {
        const token = await this.tokenSource.refresh();
        headers.set("Authorization", `Bearer ${assertSafeHeader("Authorization", token)}`);
      }
      const authorization = headers.get("authorization");
      const secrets = authorization ? [authorization.replace(/^Bearer\s+/i, ""), authorization] : [];
      if (payload !== undefined) headers.set("Content-Type", "application/json");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        if (response.ok) return parseBody(text) as T;
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt);
          continue;
        }
        const safeBody = redactSecrets(parseBody(text), secrets);
        throw new ApiError(`Increase request failed with status ${response.status}`, response.status, safeBody);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
      } finally {
        clearTimeout(timer);
      }
    }
  }
}

/** Typed per-operation surface; populated from the route table below. */
export interface IncreaseClientApi {
  request<T>(method: HttpMethod, pathTemplate: string, pathParams?: PathParams, options?: RequestOptions): Promise<T>;
  getAccounts(query?: QueryParams): Promise<ListPage<Account>>;
  postAccounts(body?: Resource): Promise<Account>;
  getAccountsAccountId(accountId: string): Promise<Account>;
  patchAccountsAccountId(accountId: string, body?: Resource): Promise<Account>;
  getAccountTransfers(query?: QueryParams): Promise<ListPage<AccountTransfer>>;
  postAccountTransfers(body?: Resource): Promise<AccountTransfer>;
  getAchTransfers(query?: QueryParams): Promise<ListPage<AchTransfer>>;
  postAchTransfers(body?: Resource): Promise<AchTransfer>;
  getCards(query?: QueryParams): Promise<ListPage<Card>>;
  postCards(body?: Resource): Promise<Card>;
  getCardsCardId(cardId: string): Promise<Card>;
  patchCardsCardId(cardId: string, body?: Resource): Promise<Card>;
  getGroupsCurrent(): Promise<Resource>;
  getTransactions(query?: QueryParams): Promise<ListPage<Transaction>>;
  getTransactionsTransactionId(transactionId: string): Promise<Transaction>;
  getWireTransfers(query?: QueryParams): Promise<ListPage<WireTransfer>>;
  postWireTransfers(body?: Resource): Promise<WireTransfer>;
  postWireTransfersWireTransferIdApprove(wireTransferId: string): Promise<WireTransfer>;
  postWireTransfersWireTransferIdCancel(wireTransferId: string): Promise<WireTransfer>;
}

export interface IncreaseClient extends IncreaseClientApi {}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = TABLE.map(({ method, path, operationId }) => ({
  method,
  path,
  operationId,
}));

const dispatch = IncreaseClient.prototype as unknown as {
  [name: string]: (...args: unknown[]) => Promise<unknown>;
};

for (const { method, path, operationId } of TABLE) {
  const keys = paramKeys(path);
  dispatch[operationId] = function (this: IncreaseClient, ...args: unknown[]): Promise<unknown> {
    const pathParams: { [key: string]: string } = {};
    for (let index = 0; index < keys.length; index += 1) pathParams[keys[index] as string] = String(args[index]);
    const rest = args[keys.length];
    return method === "GET"
      ? this.request(method, path, pathParams, { query: rest as QueryParams | undefined })
      : this.request(method, path, pathParams, { body: rest });
  };
}

export function createClient(config: ClientConfig = {}): IncreaseClient {
  return new IncreaseClient(config);
}
