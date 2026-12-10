/**
 * Zero-dependency TypeScript SDK for the カラーミーショップアプリストア API
 * (`apisguru-apis-shop-pro.jp-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/appstore/v1/application_charges.json", operationId: "postApplicationCharge" },
  { method: "DELETE", path: "/appstore/v1/installation.json", operationId: "deleteInstallation" },
  {
    method: "POST",
    path: "/appstore/v1/recurring_application_charges/{recurringApplicationChargeId}/usage_charges.json",
    operationId: "createUsageCharge",
  },
  { method: "GET", path: "/appstore/v1/script_tags.json", operationId: "getShopScriptTags" },
  { method: "POST", path: "/appstore/v1/script_tags.json", operationId: "createShopScriptTag" },
  { method: "DELETE", path: "/appstore/v1/script_tags/{scriptTagId}.json", operationId: "deleteScriptTag" },
  { method: "GET", path: "/appstore/v1/script_tags/{scriptTagId}.json", operationId: "getShopScriptTag" },
  { method: "PUT", path: "/appstore/v1/script_tags/{scriptTagId}.json", operationId: "updateShopScriptTag" },
  { method: "GET", path: "/v1/inline_script_tags.json", operationId: "getInlineScriptTags" },
  { method: "POST", path: "/v1/inline_script_tags.json", operationId: "createInlineScriptTag" },
  { method: "DELETE", path: "/v1/inline_script_tags/{inlineScriptTagId}.json", operationId: "deleteInlineScriptTag" },
  { method: "GET", path: "/v1/inline_script_tags/{inlineScriptTagId}.json", operationId: "getInlineScriptTag" },
  { method: "PUT", path: "/v1/inline_script_tags/{inlineScriptTagId}.json", operationId: "updateInlineScriptTag" },
  { method: "GET", path: "/v1/script_tags.json", operationId: "getScriptTags" },
  { method: "POST", path: "/v1/script_tags.json", operationId: "createScriptTag" },
  { method: "DELETE", path: "/v1/script_tags/{scriptTagId}.json", operationId: "deleteScriptTagDeprecated" },
  { method: "GET", path: "/v1/script_tags/{scriptTagId}.json", operationId: "getScriptTag" },
  { method: "PUT", path: "/v1/script_tags/{scriptTagId}.json", operationId: "updateScriptTag" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Pages a shop script tag is emitted on. */
export type ShopDisplayScope = "shop" | "thanks_page";

/** Pages a (deprecated) script tag is emitted on. */
export type ScriptDisplayScope = "all" | "shop" | "thanks_page" | "cart";

/** Pages an inline script tag is emitted on. */
export type InlineDisplayScope = "all" | "thanks_page" | "cart";

/** Moment an inline script is executed. */
export type TriggerEvent = "object_builded";

/** Script tag registered through the appstore script tag API. */
export interface ShopScriptTag {
  readonly account_id?: string;
  readonly display_scope?: ShopDisplayScope;
  readonly id?: number;
  readonly integrity?: string;
  readonly make_date?: number;
  readonly oauth_application_id?: number;
  readonly src?: string;
  readonly update_date?: number;
}

/** Script tag registered through the deprecated script tag API. */
export interface ScriptTag {
  readonly display_scope?: ScriptDisplayScope;
  readonly id?: number;
  readonly make_date?: number;
  readonly src?: string;
  readonly update_date?: number;
}

/** Inline script tag registered through the inline script tag API. */
export interface InlineScriptTag {
  readonly account_id?: string;
  readonly display_scope?: InlineDisplayScope;
  readonly id?: number;
  readonly make_date?: number;
  readonly oauth_application_id?: number;
  readonly script?: string;
  readonly trigger_event?: TriggerEvent;
  readonly update_date?: number;
}

/** In-app purchase charge. */
export interface ApplicationCharge {
  readonly id?: string;
  readonly make_date?: number;
  readonly point?: number;
  readonly update_date?: number;
}

/** Metered (usage based) charge. */
export interface UsageCharge {
  readonly description?: string;
  readonly id?: string;
  readonly make_date?: number;
  readonly point?: number;
  readonly update_date?: number;
}

/** Post-uninstallation metered charge credentials. */
export interface UsageChargeToken {
  readonly api_token?: string;
  readonly closing_on?: number;
}

/** Result of deleting the installation bound to the access token. */
export interface UninstallationResult {
  readonly account_id?: string;
  readonly application_charge_source_id?: string;
  readonly recurring_application_charge_id?: string;
  readonly uninstalled_at?: number;
  readonly usage_charge?: UsageChargeToken;
}

/** Body of a shop script tag create/update request. */
export interface ShopScriptTagInput {
  readonly display_scope?: ShopDisplayScope;
  readonly integrity?: string;
  readonly src?: string;
}

/** Body of a (deprecated) script tag create/update request. */
export interface ScriptTagInput {
  readonly display_scope?: ScriptDisplayScope;
  readonly src?: string;
}

/** Body of an inline script tag create/update request. */
export interface InlineScriptTagInput {
  readonly display_scope?: InlineDisplayScope;
  readonly script?: string;
  readonly trigger_event?: TriggerEvent;
}

/** Body of an in-app purchase charge request. */
export interface ApplicationChargeInput {
  readonly application_charge_source_id?: string;
}

/** Body of a metered charge request. */
export interface UsageChargeInput {
  readonly point: number;
  readonly description: string;
}

/** `{ application_charge }` response envelope. */
export interface ApplicationChargeEnvelope {
  readonly application_charge?: ApplicationCharge;
}

/** `{ usage_charge }` response envelope. */
export interface UsageChargeEnvelope {
  readonly usage_charge?: UsageCharge;
}

/** `{ script_tag }` response envelope for shop script tags. */
export interface ShopScriptTagEnvelope {
  readonly script_tag?: ShopScriptTag;
}

/** `{ script_tags }` response envelope for shop script tags. */
export interface ShopScriptTagsEnvelope {
  readonly script_tags?: readonly ShopScriptTag[];
}

/** `{ script_tag }` response envelope for deprecated script tags. */
export interface ScriptTagEnvelope {
  readonly script_tag?: ScriptTag;
}

/** `{ script_tags }` response envelope for deprecated script tags. */
export interface ScriptTagsEnvelope {
  readonly script_tags?: readonly ScriptTag[];
}

/** `{ inline_script_tag }` response envelope. */
export interface InlineScriptTagEnvelope {
  readonly inline_script_tag?: InlineScriptTag;
}

/** `{ inline_script_tags }` response envelope. */
export interface InlineScriptTagsEnvelope {
  readonly inline_script_tags?: readonly InlineScriptTag[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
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

/** Options for {@link OrchidClient.createUsageCharge}. */
export interface UsageChargeOptions extends RequestOptions {
  /** `X-Appstore-Usage-Charge-Token` header value, required after uninstallation. */
  readonly usageChargeToken?: string;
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

interface RequestSpec {
  readonly method: string;
  readonly path: string;
  readonly pathParams?: Readonly<Record<string, string | number>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

const DEFAULT_BASE_URL = "https://api.shop-pro.jp";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([^}]+)\}/g;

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

/**
 * Typed client for the カラーミーショップアプリストア API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const tags = await client.getShopScriptTags();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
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

  /** `POST /appstore/v1/application_charges.json` — create an in-app purchase charge. */
  postApplicationCharge(body: ApplicationChargeInput, options: RequestOptions = {}): Promise<ApplicationChargeEnvelope> {
    return this.request<ApplicationChargeEnvelope>({
      method: "POST",
      path: "/appstore/v1/application_charges.json",
      body: { application_charge: body },
      signal: options.signal,
    });
  }

  /** `DELETE /appstore/v1/installation.json` — uninstall the app bound to the access token. */
  deleteInstallation(options: RequestOptions = {}): Promise<UninstallationResult> {
    return this.request<UninstallationResult>({
      method: "DELETE",
      path: "/appstore/v1/installation.json",
      signal: options.signal,
    });
  }

  /** `POST /appstore/v1/recurring_application_charges/{recurringApplicationChargeId}/usage_charges.json`. */
  createUsageCharge(
    recurringApplicationChargeId: string,
    body: UsageChargeInput,
    options: UsageChargeOptions = {}
  ): Promise<UsageChargeEnvelope> {
    return this.request<UsageChargeEnvelope>({
      method: "POST",
      path: "/appstore/v1/recurring_application_charges/{recurringApplicationChargeId}/usage_charges.json",
      pathParams: { recurringApplicationChargeId },
      body: { usage_charge: body },
      headers:
        options.usageChargeToken === undefined
          ? undefined
          : { "X-Appstore-Usage-Charge-Token": options.usageChargeToken },
      signal: options.signal,
    });
  }

  /** `GET /appstore/v1/script_tags.json` — list shop script tags. */
  getShopScriptTags(options: RequestOptions = {}): Promise<ShopScriptTagsEnvelope> {
    return this.request<ShopScriptTagsEnvelope>({
      method: "GET",
      path: "/appstore/v1/script_tags.json",
      signal: options.signal,
    });
  }

  /** `POST /appstore/v1/script_tags.json` — create a shop script tag. */
  createShopScriptTag(body: ShopScriptTagInput, options: RequestOptions = {}): Promise<ShopScriptTagEnvelope> {
    return this.request<ShopScriptTagEnvelope>({
      method: "POST",
      path: "/appstore/v1/script_tags.json",
      body: { script_tag: body },
      signal: options.signal,
    });
  }

  /** `GET /appstore/v1/script_tags/{scriptTagId}.json` — fetch one shop script tag. */
  getShopScriptTag(scriptTagId: number, options: RequestOptions = {}): Promise<ShopScriptTagEnvelope> {
    return this.request<ShopScriptTagEnvelope>({
      method: "GET",
      path: "/appstore/v1/script_tags/{scriptTagId}.json",
      pathParams: { scriptTagId },
      signal: options.signal,
    });
  }

  /** `PUT /appstore/v1/script_tags/{scriptTagId}.json` — update one shop script tag. */
  updateShopScriptTag(
    scriptTagId: number,
    body: ShopScriptTagInput,
    options: RequestOptions = {}
  ): Promise<ShopScriptTagEnvelope> {
    return this.request<ShopScriptTagEnvelope>({
      method: "PUT",
      path: "/appstore/v1/script_tags/{scriptTagId}.json",
      pathParams: { scriptTagId },
      body: { script_tag: body },
      signal: options.signal,
    });
  }

  /** `DELETE /appstore/v1/script_tags/{scriptTagId}.json` — delete one shop script tag. */
  deleteShopScriptTag(scriptTagId: number, options: RequestOptions = {}): Promise<void> {
    return this.request<void>({
      method: "DELETE",
      path: "/appstore/v1/script_tags/{scriptTagId}.json",
      pathParams: { scriptTagId },
      signal: options.signal,
    });
  }

  /** `GET /v1/inline_script_tags.json` — list inline script tags. */
  getInlineScriptTags(options: RequestOptions = {}): Promise<InlineScriptTagsEnvelope> {
    return this.request<InlineScriptTagsEnvelope>({
      method: "GET",
      path: "/v1/inline_script_tags.json",
      signal: options.signal,
    });
  }

  /** `POST /v1/inline_script_tags.json` — create an inline script tag. */
  createInlineScriptTag(
    body: InlineScriptTagInput,
    options: RequestOptions = {}
  ): Promise<InlineScriptTagEnvelope> {
    return this.request<InlineScriptTagEnvelope>({
      method: "POST",
      path: "/v1/inline_script_tags.json",
      body: { inline_script_tag: body },
      signal: options.signal,
    });
  }

  /** `GET /v1/inline_script_tags/{inlineScriptTagId}.json` — fetch one inline script tag. */
  getInlineScriptTag(inlineScriptTagId: number, options: RequestOptions = {}): Promise<InlineScriptTagEnvelope> {
    return this.request<InlineScriptTagEnvelope>({
      method: "GET",
      path: "/v1/inline_script_tags/{inlineScriptTagId}.json",
      pathParams: { inlineScriptTagId },
      signal: options.signal,
    });
  }

  /** `PUT /v1/inline_script_tags/{inlineScriptTagId}.json` — update one inline script tag. */
  updateInlineScriptTag(
    inlineScriptTagId: number,
    body: InlineScriptTagInput,
    options: RequestOptions = {}
  ): Promise<InlineScriptTagEnvelope> {
    return this.request<InlineScriptTagEnvelope>({
      method: "PUT",
      path: "/v1/inline_script_tags/{inlineScriptTagId}.json",
      pathParams: { inlineScriptTagId },
      body: { inline_script_tag: body },
      signal: options.signal,
    });
  }

  /** `DELETE /v1/inline_script_tags/{inlineScriptTagId}.json` — delete one inline script tag. */
  deleteInlineScriptTag(inlineScriptTagId: number, options: RequestOptions = {}): Promise<void> {
    return this.request<void>({
      method: "DELETE",
      path: "/v1/inline_script_tags/{inlineScriptTagId}.json",
      pathParams: { inlineScriptTagId },
      signal: options.signal,
    });
  }

  /** `GET /v1/script_tags.json` — list (deprecated) script tags. */
  getScriptTags(options: RequestOptions = {}): Promise<ScriptTagsEnvelope> {
    return this.request<ScriptTagsEnvelope>({
      method: "GET",
      path: "/v1/script_tags.json",
      signal: options.signal,
    });
  }

  /** `POST /v1/script_tags.json` — create a (deprecated) script tag. */
  createScriptTag(body: ScriptTagInput, options: RequestOptions = {}): Promise<ScriptTagEnvelope> {
    return this.request<ScriptTagEnvelope>({
      method: "POST",
      path: "/v1/script_tags.json",
      body: { script_tag: body },
      signal: options.signal,
    });
  }

  /** `GET /v1/script_tags/{scriptTagId}.json` — fetch one (deprecated) script tag. */
  getScriptTag(scriptTagId: number, options: RequestOptions = {}): Promise<ScriptTagEnvelope> {
    return this.request<ScriptTagEnvelope>({
      method: "GET",
      path: "/v1/script_tags/{scriptTagId}.json",
      pathParams: { scriptTagId },
      signal: options.signal,
    });
  }

  /** `PUT /v1/script_tags/{scriptTagId}.json` — update one (deprecated) script tag. */
  updateScriptTag(
    scriptTagId: number,
    body: ScriptTagInput,
    options: RequestOptions = {}
  ): Promise<ScriptTagEnvelope> {
    return this.request<ScriptTagEnvelope>({
      method: "PUT",
      path: "/v1/script_tags/{scriptTagId}.json",
      pathParams: { scriptTagId },
      body: { script_tag: body },
      signal: options.signal,
    });
  }

  /** `DELETE /v1/script_tags/{scriptTagId}.json` — delete one (deprecated) script tag. */
  deleteDeprecatedScriptTag(scriptTagId: number, options: RequestOptions = {}): Promise<void> {
    return this.request<void>({
      method: "DELETE",
      path: "/v1/script_tags/{scriptTagId}.json",
      pathParams: { scriptTagId },
      signal: options.signal,
    });
  }

  private fillPath(template: string, params: Readonly<Record<string, string | number>>): string {
    return template.replace(PATH_PARAM, (match: string, name: string): string => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
  }

  private async request<T>(spec: RequestSpec): Promise<T> {
    const path = this.fillPath(spec.path, spec.pathParams ?? {});
    const url = this.buildUrl(path, spec.query);
    const payload = spec.body === undefined ? undefined : JSON.stringify(spec.body);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(spec.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method: spec.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${spec.method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        spec.signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
