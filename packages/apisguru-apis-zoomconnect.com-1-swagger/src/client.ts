/**
 * Zero-dependency TypeScript SDK for the ZoomConnect SMS API
 * (`apisguru-apis-zoomconnect.com-1-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every hostile input (path parameter, query value, header, JSON body) is
 * validated by the guards in `./security` before it reaches the network.
 *
 * All 54 operations come from the compact table in `./routes`; the callable
 * methods are installed on the prototype from that table, so the shipped code
 * is the table plus one dispatcher while the public surface stays fully typed.
 */
import { ApiError } from "./error";
import { ROUTES, SDK_ENDPOINTS, type Route } from "./routes";
import {
  assertSafeHeader,
  assertSafePathParam,
  assertSafePayload,
  assertSafeQuery,
  isForbiddenKey,
  sanitizeMessage,
  SecurityError,
} from "./security";
import type {
  ClientOptions,
  FetchLike,
  JsonValue,
  MessagesParams,
  QueryValue,
  RequestOptions,
  SendUrlParamsParams,
  SendUrlSendParams,
  SingleAudioParams,
  StatisticsParams,
  VoiceMessagesParams,
} from "./types";

export { ApiError };
export { SDK_ENDPOINTS };
export type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  JsonValue,
  MessagesParams,
  QueryValue,
  RequestOptions,
  SendUrlParamsParams,
  SendUrlSendParams,
  SingleAudioParams,
  StatisticsParams,
  VoiceMessagesParams,
} from "./types";

/** Callable SDK methods, one per OpenAPI operation. */
export interface OrchidMethods {
  getBalance(options?: RequestOptions): Promise<unknown>;
  getStatistics(params?: StatisticsParams, options?: RequestOptions): Promise<unknown>;
  transfer(body: JsonValue, options?: RequestOptions): Promise<unknown>;
  searchUser(searchEmail: string, options?: RequestOptions): Promise<unknown>;
  createUser(body: JsonValue, options?: RequestOptions): Promise<unknown>;
  getUser(userId: number, options?: RequestOptions): Promise<unknown>;
  updateUser(userId: number, body: JsonValue, options?: RequestOptions): Promise<unknown>;
  listContacts(options?: RequestOptions): Promise<unknown>;
  createContact(body: JsonValue, options?: RequestOptions): Promise<unknown>;
  deleteContact(contactId: string, options?: RequestOptions): Promise<unknown>;
  getContact(contactId: string, options?: RequestOptions): Promise<unknown>;
  updateContact(contactId: string, body: JsonValue, options?: RequestOptions): Promise<unknown>;
  removeContactFromGroupGet(contactId: string, groupId: string, options?: RequestOptions): Promise<unknown>;
  removeContactFromGroupPost(contactId: string, groupId: string, options?: RequestOptions): Promise<unknown>;
  addContactToGroupGet(contactId: string, groupId: string, options?: RequestOptions): Promise<unknown>;
  addContactToGroupPost(contactId: string, groupId: string, options?: RequestOptions): Promise<unknown>;
  listGroups(options?: RequestOptions): Promise<unknown>;
  createGroup(body: JsonValue, options?: RequestOptions): Promise<unknown>;
  deleteGroup(groupId: string, options?: RequestOptions): Promise<unknown>;
  getGroup(groupId: string, options?: RequestOptions): Promise<unknown>;
  updateGroup(groupId: string, body: JsonValue, options?: RequestOptions): Promise<unknown>;
  addGroupContactGet(groupId: string, contactId: string, options?: RequestOptions): Promise<unknown>;
  addGroupContactPost(groupId: string, contactId: string, options?: RequestOptions): Promise<unknown>;
  removeGroupContactGet(groupId: string, contactId: string, options?: RequestOptions): Promise<unknown>;
  removeGroupContactPost(groupId: string, contactId: string, options?: RequestOptions): Promise<unknown>;
  listMessages(params?: MessagesParams, options?: RequestOptions): Promise<unknown>;
  analyseFull(body: JsonValue, options?: RequestOptions): Promise<unknown>;
  analyseMessageCreditCost(body: JsonValue, options?: RequestOptions): Promise<unknown>;
  analyseMessageEncoding(body: JsonValue, options?: RequestOptions): Promise<unknown>;
  analyseMessageLength(body: JsonValue, options?: RequestOptions): Promise<unknown>;
  analyseMessageLengthWithinMaxAllowed(body: JsonValue, options?: RequestOptions): Promise<unknown>;
  analyseNumberOfMessages(body: JsonValue, options?: RequestOptions): Promise<unknown>;
  deleteMessage(messageId: string, options?: RequestOptions): Promise<unknown>;
  getMessage(messageId: string, options?: RequestOptions): Promise<unknown>;
  markMessageReadPost(messageId: string, options?: RequestOptions): Promise<unknown>;
  markMessageReadPut(messageId: string, options?: RequestOptions): Promise<unknown>;
  markMessageUnreadPost(messageId: string, options?: RequestOptions): Promise<unknown>;
  markMessageUnreadPut(messageId: string, options?: RequestOptions): Promise<unknown>;
  getSendExample(options?: RequestOptions): Promise<unknown>;
  sendSms(body: JsonValue, options?: RequestOptions): Promise<unknown>;
  getSendBulkExample(options?: RequestOptions): Promise<unknown>;
  sendSmsBulk(body: JsonValue, options?: RequestOptions): Promise<unknown>;
  sendUrlParametersGet(params: SendUrlParamsParams, options?: RequestOptions): Promise<unknown>;
  sendUrlParametersPost(params: SendUrlParamsParams, options?: RequestOptions): Promise<unknown>;
  sendUrlGet(params: SendUrlSendParams, options?: RequestOptions): Promise<unknown>;
  sendUrlPost(params: SendUrlSendParams, options?: RequestOptions): Promise<unknown>;
  listTemplates(options?: RequestOptions): Promise<unknown>;
  deleteTemplate(templateId: number, options?: RequestOptions): Promise<unknown>;
  getTemplate(templateId: number, options?: RequestOptions): Promise<unknown>;
  listVoiceMessages(params?: VoiceMessagesParams, options?: RequestOptions): Promise<unknown>;
  sendSingleAudio(params: SingleAudioParams, options?: RequestOptions): Promise<unknown>;
  sendSingleText(body: JsonValue, options?: RequestOptions): Promise<unknown>;
  deleteVoiceMessage(messageId: string, options?: RequestOptions): Promise<unknown>;
  getVoiceMessage(messageId: string, options?: RequestOptions): Promise<unknown>;
}

/** Resolved client configuration shared by every generated method. */
interface Cfg {
  readonly baseUrl: string;
  readonly email: string | undefined;
  readonly token: string | undefined;
  readonly headers: Record<string, string>;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly baseDelayMs: number;
  readonly fetch: FetchLike;
}

const DEFAULT_BASE_URL = "https://www.zoomconnect.com/app";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_WAIT = 2_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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

function fillPath(path: string, values: readonly (string | number)[]): string {
  let index = 0;
  return path.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = values[index];
    index += 1;
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(assertSafePathParam(name, value));
  });
}

function secrets(cfg: Cfg): string[] {
  const list: string[] = [];
  if (cfg.token !== undefined) list.push(cfg.token);
  if (cfg.email !== undefined) list.push(cfg.email);
  for (const [key, value] of Object.entries(cfg.headers)) {
    if (/(token|key|secret|password|auth)/i.test(key)) list.push(value);
  }
  return list;
}

function resolveUrl(baseUrl: string, path: string, query?: Record<string, QueryValue>): URL {
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) {
    throw new SecurityError("Path must be a single-slash absolute path");
  }
  const base = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const root = new URL(base);
  const url = new URL(`${base}${path}`);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new SecurityError(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== root.origin || url.host !== root.host) {
    throw new SecurityError("URL origin mismatch (SSRF blocked)");
  }
  if (!url.pathname.startsWith(root.pathname)) {
    throw new SecurityError("URL path escapes the configured base path");
  }
  for (const [key, value] of Object.entries(query ?? {})) {
    if (isForbiddenKey(key)) {
      throw new SecurityError(`Forbidden query parameter: ${key}`);
    }
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, assertSafeQuery(key, String(value)));
    }
  }
  return url;
}

function retryDelay(cfg: Cfg, response: Response, attempt: number): number {
  const seconds = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, MAX_WAIT);
  }
  return Math.min(cfg.baseDelayMs * 2 ** attempt, MAX_WAIT);
}

async function send(
  cfg: Cfg,
  method: string,
  path: string,
  query: Record<string, QueryValue>,
  body: JsonValue | FormData | undefined,
  options: RequestOptions
): Promise<unknown> {
  const url = resolveUrl(cfg.baseUrl, path, query);
  if (body !== undefined && !(body instanceof FormData)) {
    assertSafePayload(body, "request body");
  }
  let lastError: unknown = null;

  for (let attempt = 0; attempt <= cfg.maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    options.signal?.addEventListener("abort", forwardAbort, { once: true });
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(cfg.headers)) {
        headers.set(key, assertSafeHeader(key, value));
      }
      headers.set("Accept", "application/json");
      if (cfg.email !== undefined) {
        headers.set("email", assertSafeHeader("email", cfg.email));
      }
      if (cfg.token !== undefined) {
        headers.set("token", assertSafeHeader("token", cfg.token));
      }

      let payload: BodyInit | undefined;
      if (body instanceof FormData) {
        payload = body;
      } else if (body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(body);
      }

      const response = await cfg.fetch(url, { method, headers, body: payload, signal: controller.signal });
      const parsed = parseBody(await response.text(), response.ok);

      if (response.ok) {
        return parsed;
      }
      if (RETRYABLE_STATUS.has(response.status) && attempt < cfg.maxRetries) {
        await sleep(retryDelay(cfg, response, attempt));
        continue;
      }
      throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
    } catch (error) {
      if (error instanceof ApiError || error instanceof SecurityError) {
        throw error;
      }
      lastError = error;
      if (attempt < cfg.maxRetries) {
        await sleep(cfg.baseDelayMs * (attempt + 1));
        continue;
      }
      const message = error instanceof Error ? error.message : String(error);
      throw new SecurityError(sanitizeMessage(message, secrets(cfg)));
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", forwardAbort);
    }
  }

  if (lastError instanceof Error) {
    throw new SecurityError(sanitizeMessage(lastError.message, secrets(cfg)));
  }
  throw new Error(`Request failed: ${method} ${path}`);
}

async function invoke(cfg: Cfg, route: Route, args: readonly unknown[]): Promise<unknown> {
  const kind = route.kind;
  let path = route.path;
  let query: Record<string, QueryValue> = {};
  let body: JsonValue | FormData | undefined;
  let options: RequestOptions = {};

  if (kind === 1) {
    query = (args[0] ?? {}) as Record<string, QueryValue>;
    options = (args[1] ?? {}) as RequestOptions;
  } else if (kind === 2) {
    body = args[0] as JsonValue;
    options = (args[1] ?? {}) as RequestOptions;
  } else if (kind === 3) {
    path = fillPath(path, [args[0] as string | number]);
    options = (args[1] ?? {}) as RequestOptions;
  } else if (kind === 4) {
    path = fillPath(path, [args[0] as string | number]);
    body = args[1] as JsonValue;
    options = (args[2] ?? {}) as RequestOptions;
  } else if (kind === 5) {
    path = fillPath(path, [args[0] as string | number, args[1] as string | number]);
    options = (args[2] ?? {}) as RequestOptions;
  } else if (kind === 6) {
    const params = args[0] as SendUrlSendParams;
    path = fillPath(path, [params.token]);
    const rest: Record<string, QueryValue> = { ...params };
    delete rest.token;
    query = rest;
    options = (args[1] ?? {}) as RequestOptions;
  } else if (kind === 7) {
    const params = args[0] as SingleAudioParams;
    const { file, ...rest } = params;
    query = rest;
    const form = new FormData();
    form.set("file", file, "audio");
    body = form;
    options = (args[1] ?? {}) as RequestOptions;
  } else if (kind === 8) {
    query = { searchEmail: args[0] as string };
    options = (args[1] ?? {}) as RequestOptions;
  } else {
    options = (args[0] ?? {}) as RequestOptions;
  }

  return send(cfg, route.method, path, query, body, options);
}

/** Prototype bag the generated methods are installed into. */
type Bag = Record<string, (this: OrchidClient, ...args: unknown[]) => Promise<unknown>>;

/**
 * Typed client for the ZoomConnect SMS API.
 *
 * @example
 * const client = new OrchidClient({ email, token });
 * const balance = await client.getBalance();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly cfg: Cfg;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.cfg = {
      baseUrl: this.baseUrl,
      email: options.email,
      token: options.token,
      headers: options.headers ?? {},
      timeoutMs: options.timeoutMs ?? 15_000,
      maxRetries: options.maxRetries ?? 2,
      baseDelayMs: options.baseDelayMs ?? 50,
      fetch: options.fetch ?? globalThis.fetch,
    };
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Rejects a path that escapes the configured origin (absolute URLs,
   * protocol-relative `//host` paths, `../` traversal) and any query parameter
   * carrying CRLF or a prototype-polluting name.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    return resolveUrl(this.cfg.baseUrl, path, query);
  }
}

/** The client also exposes one generated method per OpenAPI operation. */
export interface OrchidClient extends OrchidMethods {}

for (const route of ROUTES) {
  (OrchidClient.prototype as unknown as Bag)[route.name] = function dispatch(
    this: OrchidClient,
    ...args: unknown[]
  ): Promise<unknown> {
    return invoke(this.cfg, route, args);
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
