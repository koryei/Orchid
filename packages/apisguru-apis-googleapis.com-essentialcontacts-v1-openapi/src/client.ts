/**
 * Zero-dependency TypeScript SDK for the Google Cloud Essential Contacts API (v1).
 *
 * Only Web Standards are used (`fetch`, `URL`, `Headers`, `AbortController`), so the
 * same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type NotificationCategory =
  | "NOTIFICATION_CATEGORY_UNSPECIFIED"
  | "ALL"
  | "SUSPENSION"
  | "SECURITY"
  | "TECHNICAL"
  | "BILLING"
  | "LEGAL"
  | "PRODUCT_UPDATES"
  | "TECHNICAL_INCIDENTS";

export type ValidationState = "VALIDATION_STATE_UNSPECIFIED" | "VALID" | "INVALID";

export interface Contact {
  readonly email?: string;
  readonly languageTag?: string;
  readonly name?: string;
  readonly notificationCategorySubscriptions?: NotificationCategory[];
  readonly validateTime?: string;
  readonly validationState?: ValidationState;
}

export interface ListContactsResponse {
  readonly contacts?: Contact[];
  readonly nextPageToken?: string;
}

export interface ComputeContactsResponse {
  readonly contacts?: Contact[];
  readonly nextPageToken?: string;
}

export interface SendTestMessageRequest {
  readonly contacts?: string[];
  readonly notificationCategory?: NotificationCategory;
}

export interface Empty {
  readonly [key: string]: never;
}

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue };

/** Standard Google API system parameters accepted by every operation. */
export interface StandardQuery {
  readonly "$.xgafv"?: "1" | "2";
  readonly access_token?: string;
  readonly alt?: "json" | "media" | "proto";
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauth_token?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly upload_protocol?: string;
  readonly uploadType?: string;
}

export interface ListContactsQuery extends StandardQuery {
  readonly pageSize?: number;
  readonly pageToken?: string;
}

export interface ComputeContactsQuery extends ListContactsQuery {
  readonly notificationCategories?: NotificationCategory[];
}

export interface UpdateContactQuery extends StandardQuery {
  readonly updateMask?: string;
}

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly apiKey?: string;
  readonly accessToken?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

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

const DEFAULT_BASE_URL = "https://essentialcontacts.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

/**
 * Encodes a Google resource name (`projects/123/contacts/456`) while preserving
 * the `/` separators, rejecting traversal segments and control characters.
 */
export function encodeResourceName(value: string): string {
  if (value.length === 0 || UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  const segments = value.split("/");
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment.length === 0) continue;
    if (segment === "." || segment === ".." || segment.includes("\\")) {
      throw new Error(`Unsafe path parameter: ${value}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  if (encoded.length === 0) throw new Error(`Unsafe path parameter: ${value}`);
  return encoded.join("/");
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: { readonly [key: string]: string },
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodeResourceName(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;
      url.searchParams.append(key, String(value));
    }
  }
  return url;
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "essentialcontacts.projects.contacts.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "essentialcontacts.projects.contacts.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "essentialcontacts.projects.contacts.patch" },
  { method: "GET", path: "/v1/{parent}/contacts", operationId: "essentialcontacts.projects.contacts.list" },
  { method: "POST", path: "/v1/{parent}/contacts", operationId: "essentialcontacts.projects.contacts.create" },
  { method: "GET", path: "/v1/{parent}/contacts:compute", operationId: "essentialcontacts.projects.contacts.compute" },
  {
    method: "POST",
    path: "/v1/{resource}/contacts:sendTestMessage",
    operationId: "essentialcontacts.projects.contacts.sendTestMessage",
  },
];

export class EssentialContactsClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly apiKey: string | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.apiKey = config.apiKey;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.accessToken) {
      headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.accessToken)}`;
    }
    this.defaultHeaders = headers;
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<unknown> {
    const query: QueryParams = this.apiKey
      ? { ...options?.query, key: this.apiKey }
      : (options?.query ?? {});
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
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
        const response = await this.fetchImpl(url.toString(), {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(
          `Essential Contacts request failed with status ${response.status}`,
          response.status,
          parseBody(text)
        );
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<T> {
    const payload = await this.send(method, pathTemplate, pathParams, options);
    return payload as T;
  }

  /** Deletes a contact. */
  deleteContact(name: string, params?: StandardQuery): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1/{name}", { name }, { query: { ...params } });
  }

  /** Gets a single contact. */
  getContact(name: string, params?: StandardQuery): Promise<Contact> {
    return this.request<Contact>("GET", "/v1/{name}", { name }, { query: { ...params } });
  }

  /** Updates a contact; the email address cannot be changed. */
  updateContact(name: string, contact: Contact, params?: UpdateContactQuery): Promise<Contact> {
    return this.request<Contact>("PATCH", "/v1/{name}", { name }, {
      body: contact,
      query: { ...params },
    });
  }

  /** Lists the contacts set on a resource. */
  listContacts(parent: string, params?: ListContactsQuery): Promise<ListContactsResponse> {
    return this.request<ListContactsResponse>("GET", "/v1/{parent}/contacts", { parent }, {
      query: { ...params },
    });
  }

  /** Adds a new contact for a resource. */
  createContact(parent: string, contact: Contact, params?: StandardQuery): Promise<Contact> {
    return this.request<Contact>("POST", "/v1/{parent}/contacts", { parent }, {
      body: contact,
      query: { ...params },
    });
  }

  /** Lists contacts subscribed to the given notification categories, including inherited ones. */
  computeContacts(parent: string, params?: ComputeContactsQuery): Promise<ComputeContactsResponse> {
    const { notificationCategories, ...rest } = params ?? {};
    const query: { [key: string]: QueryValue } = { ...rest };
    if (notificationCategories) query.notificationCategories = notificationCategories.join(",");
    return this.request<ComputeContactsResponse>("GET", "/v1/{parent}/contacts:compute", { parent }, { query });
  }

  /** Sends a test message to the given contacts. */
  sendTestMessage(
    resource: string,
    request: SendTestMessageRequest,
    params?: StandardQuery
  ): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/{resource}/contacts:sendTestMessage", { resource }, {
      body: request,
      query: { ...params },
    });
  }
}

export function createClient(config: ClientConfig = {}): EssentialContactsClient {
  return new EssentialContactsClient(config);
}
