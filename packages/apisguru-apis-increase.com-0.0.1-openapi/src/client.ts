/**
 * Zero-dependency TypeScript SDK for the Increase API (v0.0.1).
 *
 * Built exclusively on Web Standards (`fetch`, `URL`, `Headers`,
 * `AbortController`) so it runs unchanged in browsers, Bun, Deno and Node 18+.
 *
 * Every operation lives once in the compact route table (`./endpoints`); the
 * {@link SDK_ENDPOINTS} manifest and the typed client methods are derived from
 * it, so there is no per-endpoint boilerplate to keep in sync.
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

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) throw new Error(`Unsafe characters in header ${name}`);
  return value;
}

export function encodePathSegment(value: string): string {
  if (!value || value.includes("..") || value.includes("/") || value.includes("\\") || UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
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
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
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
    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers(this.defaultHeaders as { [key: string]: string });
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      let body: string | undefined;
      if (options?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), { method, headers, body, signal: controller.signal });
        const text = await response.text();
        if (response.ok) return parseBody(text) as T;
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt);
          continue;
        }
        throw new ApiError(`Increase request failed with status ${response.status}`, response.status, parseBody(text));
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
