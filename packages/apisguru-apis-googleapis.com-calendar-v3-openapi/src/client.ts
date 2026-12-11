/**
 * Zero-dependency TypeScript SDK for the Google Calendar API v3
 * (`apisguru-apis-googleapis.com-calendar-v3-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The whole API surface comes from the compact route table in `./routes`, and
 * every operation is exposed both as a named shortcut method and through
 * {@link CalendarClient.invoke}.
 */
import { exceedsDepth, hasControlChars, redactSecrets, stripUnsafeKeys } from "./security";
import {
  BODY_KEYS,
  OPERATION_IDS,
  PATH_PARAM,
  ROUTE_BY_ID,
  pathParams,
  queryName,
  type Route,
} from "./routes";
import type {
  AclInsertParams,
  AclListParams,
  AclRuleParams,
  CalendarListEntryParams,
  CalendarListListParams,
  ChannelStopParams,
  CommonParams,
  EventsDeleteParams,
  EventsGetParams,
  EventsImportParams,
  EventsInsertParams,
  EventsInstancesParams,
  EventsListParams,
  EventsMoveParams,
  EventsMutationParams,
  EventsQuickAddParams,
  QueryValue,
  RequestOptions,
  SettingsListParams,
} from "./params";
import type {
  Acl,
  AclRule,
  Calendar,
  CalendarList,
  CalendarListEntry,
  Channel,
  Colors,
  Event,
  Events,
  FreeBusyRequest,
  FreeBusyResponse,
  Setting,
  Settings,
} from "./models";

export * from "./models";
export * from "./params";
export {
  BODY_KEYS,
  OPERATION_IDS,
  ROUTE_BY_ID,
  ROUTE_TABLE,
  ROUTES,
  SDK_ENDPOINTS,
  pathParams,
  queryName,
  type EndpointSpec,
  type Route,
} from "./routes";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link CalendarClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 20000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const BASE = "https://www.googleapis.com/calendar/v3";
const RETRYABLE = new Set([429, 502, 503, 504]);
const LIMIT = 8 * 1024 * 1024;

function sanitizeHeaderName(name: string): string {
  if (name.length === 0 || !/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function sanitizeHeaderValue(value: string): string {
  if (hasControlChars(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
  if (exceedsDepth(parsed)) {
    throw new ApiError("Response payload nesting too deep", ok ? 200 : 0, undefined);
  }
  return parsed;
}

function fillPath(path: string, values: readonly string[]): string {
  let index = 0;
  return path.replace(PATH_PARAM, (_match: string, name: string): string => {
    const value = values[index++];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    if (hasControlChars(value)) {
      throw new Error(`Invalid control character in path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function appendQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (hasControlChars(key)) {
      throw new Error("Invalid control character in query parameter name");
    }
    const values: readonly (string | number | boolean)[] =
      typeof value === "object" ? value : [value as string | number | boolean];
    for (const item of values) {
      const text = String(item);
      if (hasControlChars(text)) {
        throw new Error(`Invalid control character in query parameter: ${key}`);
      }
      url.searchParams.append(key, text);
    }
  }
}

/**
 * Build the query object of one call: every parameter that is not a request
 * body field, with `oauthToken` mapped to its wire name `oauth_token`.
 */
function queryOf(params: Record<string, unknown>): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (BODY_KEYS.includes(key)) {
      continue;
    }
    query[queryName(key)] = value as QueryValue;
  }
  return query;
}

/** Signature of every generated shortcut method. */
export type OperationMethod = (...args: unknown[]) => Promise<unknown>;

/**
 * Typed shortcut methods, one per route table row.
 *
 * Arguments are positional: path parameters first (in template order), then
 * the JSON request body for body-carrying operations, then the parameter bag,
 * then the per-call {@link RequestOptions}.
 */
export interface CalendarSdk {
  calendarsInsert(body?: Calendar, params?: CommonParams, options?: RequestOptions): Promise<Calendar>;
  calendarsDelete(calendarId: string, params?: CommonParams, options?: RequestOptions): Promise<void>;
  calendarsGet(calendarId: string, params?: CommonParams, options?: RequestOptions): Promise<Calendar>;
  calendarsPatch(
    calendarId: string,
    body?: Calendar,
    params?: CommonParams,
    options?: RequestOptions
  ): Promise<Calendar>;
  calendarsUpdate(
    calendarId: string,
    body?: Calendar,
    params?: CommonParams,
    options?: RequestOptions
  ): Promise<Calendar>;
  aclList(calendarId: string, params?: AclListParams, options?: RequestOptions): Promise<Acl>;
  aclInsert(calendarId: string, body?: AclRule, params?: AclInsertParams, options?: RequestOptions): Promise<AclRule>;
  aclWatch(calendarId: string, body?: Channel, params?: AclListParams, options?: RequestOptions): Promise<Channel>;
  aclDelete(calendarId: string, ruleId: string, params?: CommonParams, options?: RequestOptions): Promise<void>;
  aclGet(calendarId: string, ruleId: string, params?: CommonParams, options?: RequestOptions): Promise<AclRule>;
  aclPatch(
    calendarId: string,
    ruleId: string,
    body?: AclRule,
    params?: AclRuleParams,
    options?: RequestOptions
  ): Promise<AclRule>;
  aclUpdate(
    calendarId: string,
    ruleId: string,
    body?: AclRule,
    params?: AclRuleParams,
    options?: RequestOptions
  ): Promise<AclRule>;
  calendarsClear(calendarId: string, params?: CommonParams, options?: RequestOptions): Promise<void>;
  eventsList(calendarId: string, params?: EventsListParams, options?: RequestOptions): Promise<Events>;
  eventsInsert(calendarId: string, body?: Event, params?: EventsInsertParams, options?: RequestOptions): Promise<Event>;
  eventsImport(calendarId: string, body?: Event, params?: EventsImportParams, options?: RequestOptions): Promise<Event>;
  eventsQuickAdd(calendarId: string, params: EventsQuickAddParams, options?: RequestOptions): Promise<Event>;
  eventsWatch(calendarId: string, body?: Channel, params?: EventsListParams, options?: RequestOptions): Promise<Channel>;
  eventsDelete(
    calendarId: string,
    eventId: string,
    params?: EventsDeleteParams,
    options?: RequestOptions
  ): Promise<void>;
  eventsGet(calendarId: string, eventId: string, params?: EventsGetParams, options?: RequestOptions): Promise<Event>;
  eventsPatch(
    calendarId: string,
    eventId: string,
    body?: Event,
    params?: EventsMutationParams,
    options?: RequestOptions
  ): Promise<Event>;
  eventsUpdate(
    calendarId: string,
    eventId: string,
    body?: Event,
    params?: EventsMutationParams,
    options?: RequestOptions
  ): Promise<Event>;
  eventsInstances(
    calendarId: string,
    eventId: string,
    params?: EventsInstancesParams,
    options?: RequestOptions
  ): Promise<Events>;
  eventsMove(
    calendarId: string,
    eventId: string,
    params: EventsMoveParams,
    options?: RequestOptions
  ): Promise<Event>;
  channelsStop(body?: Channel, params?: ChannelStopParams, options?: RequestOptions): Promise<void>;
  colorsGet(params?: CommonParams, options?: RequestOptions): Promise<Colors>;
  freebusyQuery(
    body?: FreeBusyRequest,
    params?: CommonParams,
    options?: RequestOptions
  ): Promise<FreeBusyResponse>;
  calendarListList(params?: CalendarListListParams, options?: RequestOptions): Promise<CalendarList>;
  calendarListInsert(
    body?: CalendarListEntry,
    params?: CalendarListEntryParams,
    options?: RequestOptions
  ): Promise<CalendarListEntry>;
  calendarListWatch(body?: Channel, params?: CalendarListListParams, options?: RequestOptions): Promise<Channel>;
  calendarListDelete(calendarId: string, params?: CommonParams, options?: RequestOptions): Promise<void>;
  calendarListGet(calendarId: string, params?: CommonParams, options?: RequestOptions): Promise<CalendarListEntry>;
  calendarListPatch(
    calendarId: string,
    body?: CalendarListEntry,
    params?: CalendarListEntryParams,
    options?: RequestOptions
  ): Promise<CalendarListEntry>;
  calendarListUpdate(
    calendarId: string,
    body?: CalendarListEntry,
    params?: CalendarListEntryParams,
    options?: RequestOptions
  ): Promise<CalendarListEntry>;
  settingsList(params?: SettingsListParams, options?: RequestOptions): Promise<Settings>;
  settingsWatch(body?: Channel, params?: SettingsListParams, options?: RequestOptions): Promise<Channel>;
  settingsGet(setting: string, params?: CommonParams, options?: RequestOptions): Promise<Setting>;
}

/**
 * Typed client for the Google Calendar API v3.
 *
 * @example
 * const client = new CalendarClient({ headers: { Authorization: "Bearer <token>" } });
 * const events = await client.eventsList("primary", { maxResults: 10 });
 */
export class CalendarClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 20_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Route of an operation id. */
  route(operationId: string): Route | undefined {
    return ROUTE_BY_ID[operationId];
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query ?? {});
    return url;
  }

  /**
   * Dispatch one operation by id.
   *
   * Arguments are positional: path parameters first (in template order), then
   * the JSON request body for body-carrying operations, then the parameter bag
   * (query parameters), then the per-call {@link RequestOptions}.
   */
  invoke<T = unknown>(operationId: string, ...args: unknown[]): Promise<T> {
    const route = ROUTE_BY_ID[operationId];
    if (!route) {
      return Promise.reject(new Error(`Unknown operation: ${operationId}`));
    }
    let index = pathParams(route.path).length;
    const pathValues = args.slice(0, index) as string[];
    const body = route.body ? args[index++] : undefined;
    const params = (args[index] ?? {}) as Record<string, unknown>;
    const options = (args[index + 1] ?? {}) as RequestOptions;
    return this.call<T>(route.method, route.path, pathValues, queryOf(params), body, options);
  }

  /**
   * Perform one HTTP request with timeout, retry and abort support.
   *
   * Exposed so callers can reach any endpoint of the API, including ones added
   * upstream after this SDK was generated.
   */
  async call<T = unknown>(
    method: string,
    path: string,
    pathValues: readonly string[] = [],
    query: Record<string, QueryValue> = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(fillPath(path, pathValues), query);
    const payload = body === undefined ? undefined : JSON.stringify(stripUnsafeKeys(body));
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (payload !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (options.signal?.aborted) {
        controller.abort();
      } else {
        options.signal?.addEventListener("abort", forwardAbort, { once: true });
      }
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal, body: payload });
        const text = await readLimitedBody(response, LIMIT);
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * (attempt + 1)
          );
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(redactSecrets(error instanceof Error ? error.message : "Request failed"));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactSecrets(lastError.message));
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** The client type including every generated shortcut method. */
export interface CalendarClient extends CalendarSdk {}

for (const operationId of OPERATION_IDS) {
  Object.defineProperty(CalendarClient.prototype, operationId, {
    value: function shortcut(this: CalendarClient, ...args: unknown[]): Promise<unknown> {
      return this.invoke(operationId, ...args);
    },
    writable: true,
    configurable: true,
  });
}

/** Read a response body, aborting once it exceeds `limit` bytes. */
async function readLimitedBody(response: Response, limit: number): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) {
    return "";
  }
  const decoder = new TextDecoder();
  let total = 0;
  let text = "";
  try {
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      total += chunk.value.byteLength;
      if (total > limit) {
        await reader.cancel();
        throw new ApiError("Response body exceeds size limit", response.status, undefined);
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
  return text + decoder.decode();
}

/** Convenience factory mirroring `new CalendarClient(options)`. */
export function createClient(options: ClientOptions = {}): CalendarClient {
  return new CalendarClient(options);
}
