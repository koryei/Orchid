/**
 * Zero-dependency TypeScript SDK for the Mailsquad / inboxroute.com API
 * (`apisguru-apis-inboxroute.com-0.9-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/contacts", operationId: "getContacts" },
  { method: "GET", path: "/contacts/lists", operationId: "getContactLists" },
  { method: "POST", path: "/contacts/lists", operationId: "addContactList" },
  { method: "DELETE", path: "/contacts/lists/{listid}", operationId: "deleteContactList" },
  { method: "PUT", path: "/contacts/lists/{listid}", operationId: "updateContactList" },
  { method: "DELETE", path: "/contacts/{contactid}", operationId: "deleteContact" },
  { method: "PUT", path: "/contacts/{contactid}", operationId: "updateContact" },
  { method: "POST", path: "/subscription/{listid}", operationId: "subscribe" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form dictionary of custom field key to value. */
export type CustomFields = Record<string, string | number | boolean>;

/** Error entry returned by the API for 401, 404 and 422 responses. */
export interface ApiErrorEntry {
  readonly classification?: string;
  readonly message?: string;
}

/** Paged envelope used by list endpoints. */
export interface Page<T> {
  readonly page?: readonly T[];
  readonly total?: number;
}

/** Custom field definition attached to a contact list. */
export interface ContactCustomFieldSchema {
  readonly key?: string;
  readonly label?: string;
  readonly required?: boolean;
  readonly type?: number;
}

/** Landing page customisation for one contact list event. */
export interface ContactListEventCustomization {
  readonly redirecturl?: string;
  readonly type: number;
}

/** A subscriber stored in a contact list. */
export interface Contact {
  readonly _id?: string;
  readonly clientid?: string;
  readonly confirmed?: string;
  readonly customfields?: CustomFields;
  readonly email?: string;
  readonly fullname?: string;
  readonly ip?: string;
  readonly lang?: string;
  readonly listid?: string;
  readonly status?: number;
}

/** A contact list owned by the client. */
export interface ContactList {
  readonly _id?: string;
  readonly clientid?: string;
  readonly created?: string;
  readonly customfields?: readonly ContactCustomFieldSchema[];
  readonly eventcustomizations?: readonly ContactListEventCustomization[];
  readonly name?: string;
}

/** Payload accepted when creating or updating a contact list. */
export interface ContactListUpdate {
  readonly customfields?: readonly ContactCustomFieldSchema[];
  readonly eventcustomizations?: readonly ContactListEventCustomization[];
  readonly name?: string;
}

/** Payload accepted when updating an existing contact. */
export interface ContactUpdate {
  readonly confirmed?: string;
  readonly customfields?: CustomFields;
  readonly email?: string;
  readonly ip?: string;
  readonly status?: number;
}

/** Contact creation payload (used by subscription flows). */
export interface ContactAdd {
  readonly confirmed?: string;
  readonly customfields?: CustomFields;
  readonly email: string;
  readonly ip?: string;
  readonly listid: string;
  readonly status?: number;
}

/** Identifier envelope returned when a resource is created. */
export interface NewId {
  readonly _id?: string;
}

/** Subscription payload accepted by `POST /subscription/{listid}`. */
export interface SubscriptionRequest {
  readonly confirmed?: string;
  readonly email: string;
  readonly fullname?: string;
  readonly ip?: string;
  readonly lang?: string;
  readonly singleoptin?: boolean;
}

/** Paging and sorting query used by the list endpoints. */
export interface PageParams {
  readonly offset?: number;
  readonly limit?: number;
  readonly sort?: string;
}

/** Parameters accepted by {@link OrchidClient.listContacts}. */
export interface ContactsParams extends PageParams {
  readonly listid?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://api.inboxroute.com/api`. */
  baseUrl?: string;
  /** API key sent in the `Authorization` header. */
  apiKey?: string;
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://api.inboxroute.com/api";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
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

interface RequestInit_ {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/**
 * Typed client for the Mailsquad / inboxroute.com API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.MQ_API_KEY });
 * const lists = await client.listContactLists({ limit: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /contacts` — paged contacts, optionally filtered by list. */
  listContacts(params: ContactsParams = {}, options: RequestOptions = {}): Promise<Page<Contact>> {
    return this.request<Page<Contact>>("GET", "/contacts", {
      query: { listid: params.listid, offset: params.offset, limit: params.limit, sort: params.sort },
      signal: options.signal,
    });
  }

  /** `GET /contacts/lists` — paged contact lists. */
  listContactLists(params: PageParams = {}, options: RequestOptions = {}): Promise<Page<ContactList>> {
    return this.request<Page<ContactList>>("GET", "/contacts/lists", {
      query: { offset: params.offset, limit: params.limit, sort: params.sort },
      signal: options.signal,
    });
  }

  /** `POST /contacts/lists` — create a contact list. */
  createContactList(body: ContactListUpdate, options: RequestOptions = {}): Promise<NewId> {
    return this.request<NewId>("POST", "/contacts/lists", { body, signal: options.signal });
  }

  /** `DELETE /contacts/lists/{listid}` — delete a contact list. */
  deleteContactList(listid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", `/contacts/lists/${encodeSegment(listid)}`, {
      signal: options.signal,
    });
  }

  /** `PUT /contacts/lists/{listid}` — update a contact list. */
  updateContactList(
    listid: string,
    body: ContactListUpdate,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PUT", `/contacts/lists/${encodeSegment(listid)}`, {
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /contacts/{contactid}` — delete a contact. */
  deleteContact(contactid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", `/contacts/${encodeSegment(contactid)}`, {
      signal: options.signal,
    });
  }

  /** `PUT /contacts/{contactid}` — update a contact. */
  updateContact(contactid: string, body: ContactUpdate, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("PUT", `/contacts/${encodeSegment(contactid)}`, {
      body,
      signal: options.signal,
    });
  }

  /** `POST /subscription/{listid}` — subscribe an email address to a list. */
  subscribe(
    listid: string,
    body: SubscriptionRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", `/subscription/${encodeSegment(listid)}`, {
      body,
      signal: options.signal,
    });
  }

  private async request<T>(method: string, path: string, init: RequestInit_): Promise<T> {
    const url = this.buildUrl(path, init.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.apiKey !== undefined && this.apiKey.length > 0) {
          headers.set("Authorization", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          requestInit.body = JSON.stringify(init.body);
        }

        const response = await this.fetchFn(url, requestInit);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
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
        throw error;
      } finally {
        clearTimeout(timer);
        init.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
