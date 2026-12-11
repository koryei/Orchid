/**
 * Zero-dependency TypeScript SDK for the ClickSend REST API v3
 * (`apisguru-apis-clicksend.com-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`,
 * `TextEncoder` and `btoa`.
 */

/** HTTP verbs used by the ClickSend API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit
) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Every `{placeholder}` name appearing in a path template. */
export type PathParams<P extends string> = P extends `${string}{${infer Head}}${infer Tail}`
  ? (Head extends `${infer Name}?${string}`
      ? Name
      : Head extends `${infer Name}&${string}`
        ? Name
        : Head) | PathParams<Tail>
  : never;

/** Arguments accepted by {@link OrchidClient.call} for a given path template. */
export type OperationArgs<P extends string> = {
  /** Query-string parameters. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
} & ([PathParams<P>] extends [never]
  ? { pathParams?: Record<string, string | number> }
  : { pathParams: Record<PathParams<P> & string, string | number> });

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API username used for HTTP basic auth. */
  username?: string;
  /** API key (or account password) used for HTTP basic auth. */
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
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://rest.clicksend.com/v3";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const REDACTED = "[REDACTED]";
const MAX_SEGMENT_LENGTH = 1024;

/** Keys that could rewrite a prototype when copied into a plain object. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

const UNSAFE_SEGMENT = /[/\\%\u0000-\u001f\u007f]/;
const CONTROL_CHARS = /[\r\n\u0000]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Reject object keys that could pollute a prototype chain. */
export function assertSafeKey(key: string, where = "input"): string {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Unsafe key "${key}" rejected in ${where}`);
  }
  return key;
}

/** Reject CRLF / NUL characters that could split a header or status line. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Validate an HTTP header name (RFC 7230 `token`). */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Percent-encode one path segment, refusing traversal and origin overrides.
 *
 * Values containing `/`, `\`, `%`, control characters or `..` are rejected so a
 * hostile path parameter can never escape its segment or rewrite the URL host.
 */
export function safePathSegment(value: string, name = "value"): string {
  if (value.length > MAX_SEGMENT_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (UNSAFE_SEGMENT.test(value) || value.includes("..")) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/** Serialize one query value, refusing control characters. */
export function safeQueryValue(value: QueryValue, key: string): string | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  const text = String(value);
  if (CONTROL_CHARS.test(text)) {
    throw new Error(`Invalid control character in query parameter: ${key}`);
  }
  return text;
}

/** Strip credentials (`Basic`/`Bearer` schemes and known secrets) from text. */
export function redactSecrets(
  text: string,
  secrets: readonly (string | undefined)[] = []
): string {
  let out = text.replace(
    /\b(Basic|Bearer)\s+[A-Za-z0-9._~+/=-]+/gi,
    (_match, scheme: string) => `${scheme} ${REDACTED}`
  );
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 3) {
      out = out.split(secret).join(REDACTED);
    }
  }
  return out;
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

function encodeBasicAuth(username: string, password: string): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `Basic ${btoa(binary)}`;
}

/**
 * Typed client for the ClickSend REST API v3.
 *
 * @example
 * const client = new OrchidClient({ username: "user", apiKey: "KEY" });
 * const settings = await client.call("GET", "/account");
 * const list = await client.call("GET", "/lists/{list_id}", { pathParams: { list_id: 437 } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly username: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.username = options.username;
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
      assertSafeKey(key, "query");
      const text = safeQueryValue(value, key);
      if (text !== undefined) {
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Substitute `{placeholder}` segments of an OpenAPI path template. */
  static expandPath(template: string, values: Record<string, string | number> = {}): string {
    return template.replace(/\{([^}]+)\}/g, (_match, rawName: string) => {
      const name = rawName.trim();
      const value = values[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return safePathSegment(String(value), name);
    });
  }

  /** Redact credentials from text before it reaches an error message or log. */
  redact(text: string): string {
    return redactSecrets(text, [this.apiKey, this.username]);
  }

  /** Dispatch any OpenAPI operation by method and path template. */
  async call<P extends string>(
    method: HttpMethod,
    path: P,
    ...rest: [PathParams<P>] extends [never] ? [args?: OperationArgs<P>] : [args: OperationArgs<P>]
  ): Promise<unknown> {
    const args = (rest[0] ?? {}) as OperationArgs<P>;
    const expanded = OrchidClient.expandPath(path, args.pathParams ?? {});
    return this.request(method, expanded, args.query ?? {}, args.body, {});
  }

  /** Low-level request helper returning the parsed JSON payload. */
  async request<T = unknown>(
    method: HttpMethod,
    path: string,
    query: Record<string, QueryValue> = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const hasBody = body !== undefined && method !== "GET" && method !== "HEAD";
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
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.username !== undefined && this.apiKey !== undefined) {
          headers.set(
            "Authorization",
            encodeBasicAuth(
              sanitizeHeaderValue(this.username),
              sanitizeHeaderValue(this.apiKey)
            )
          );
        }
        let payload: string | undefined;
        if (hasBody) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          this.redact(`HTTP ${response.status} for ${method} ${path}`),
          response.status,
          parsed
        );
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
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(this.redact(`Request failed: ${method} ${path}`));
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

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/account", operationId: "Get account" },
  { method: "POST", path: "/account", operationId: "Create a new account" },
  { method: "PUT", path: "/account", operationId: "Update Account" },
  { method: "PUT", path: "/account-verify/send", operationId: "Send account activation token" },
  { method: "PUT", path: "/account-verify/verify/{activation_token}", operationId: "Verify new account" },
  { method: "GET", path: "/account/usage/{year}/{month}/{type}", operationId: "Account Usage" },
  { method: "GET", path: "/automations/email/receipt", operationId: "List Rules" },
  { method: "POST", path: "/automations/email/receipt", operationId: "Create a New Rule" },
  { method: "GET", path: "/automations/email/receipt/{rule_id}", operationId: "Get a Specific Rule" },
  { method: "PUT", path: "/automations/email/receipt/{rule_id}", operationId: "Update a Rule" },
  { method: "DELETE", path: "/automations/email/receipt/{rule_id}", operationId: "Delete a Rule" },
  { method: "GET", path: "/automations/fax/inbound", operationId: "List rules" },
  { method: "POST", path: "/automations/fax/inbound", operationId: "Create a new rule" },
  { method: "GET", path: "/automations/fax/inbound/{inbound_rule_id}", operationId: "Get a specific rule" },
  { method: "PUT", path: "/automations/fax/inbound/{inbound_rule_id}", operationId: "Update a rule" },
  { method: "DELETE", path: "/automations/fax/inbound/{inbound_rule_id}", operationId: "Delete a rule" },
  { method: "GET", path: "/automations/fax/receipts", operationId: "List Rules" },
  { method: "POST", path: "/automations/fax/receipts", operationId: "Create a New Rule" },
  { method: "GET", path: "/automations/fax/receipts/{rule_id}", operationId: "Get a Specific Rule" },
  { method: "PUT", path: "/automations/fax/receipts/{rule_id}", operationId: "Update a Rule" },
  { method: "DELETE", path: "/automations/fax/receipts/{rule_id}", operationId: "Delete a Rule" },
  { method: "GET", path: "/automations/sms/inbound", operationId: "List rules" },
  { method: "POST", path: "/automations/sms/inbound/", operationId: "Create a new rule" },
  { method: "GET", path: "/automations/sms/inbound/{inbound_rule_id}", operationId: "Get a specific rule" },
  { method: "PUT", path: "/automations/sms/inbound/{inbound_rule_id}", operationId: "Update a rule" },
  { method: "DELETE", path: "/automations/sms/inbound/{inbound_rule_id}", operationId: "Delete a rule" },
  { method: "GET", path: "/automations/sms/receipts", operationId: "List rules" },
  { method: "POST", path: "/automations/sms/receipts", operationId: "Create a new rule" },
  { method: "GET", path: "/automations/sms/receipts/{receipt_rule_id}", operationId: "Get a specific rule" },
  { method: "PUT", path: "/automations/sms/receipts/{receipt_rule_id}", operationId: "Update a rule" },
  { method: "DELETE", path: "/automations/sms/receipts/{receipt_rule_id}", operationId: "Delete a rule" },
  { method: "GET", path: "/automations/voice/receipts", operationId: "List rules" },
  { method: "POST", path: "/automations/voice/receipts", operationId: "Create a new rule" },
  { method: "GET", path: "/automations/voice/receipts/{receipt_rule_id}", operationId: "Get a specific rule" },
  { method: "PUT", path: "/automations/voice/receipts/{receipt_rule_id}", operationId: "Update a rule" },
  { method: "DELETE", path: "/automations/voice/receipts/{receipt_rule_id}", operationId: "Delete a rule" },
  { method: "GET", path: "/contact-suggestions", operationId: "List Contact Suggestions" },
  { method: "GET", path: "/countries", operationId: "Get all Countries" },
  { method: "GET", path: "/delivery-issues", operationId: "Get Delivery Issues" },
  { method: "POST", path: "/delivery-issues", operationId: "Create Delivery Issue" },
  { method: "GET", path: "/email-campaigns", operationId: "Get All Email Campaigns" },
  { method: "POST", path: "/email-campaigns/price", operationId: "Calculate Price" },
  { method: "POST", path: "/email-campaigns/send", operationId: "Create Email Campaign" },
  { method: "GET", path: "/email-campaigns/{campaign_id}/history", operationId: "Get Specific Email Campaign History" },
  { method: "GET", path: "/email-campaigns/{email_campaign_id}", operationId: "Get Specific Email Campaign" },
  { method: "PUT", path: "/email-campaigns/{email_campaign_id}", operationId: "Update Email Campaign" },
  { method: "PUT", path: "/email-campaigns/{email_campaign_id}/cancel", operationId: "Cancel Email Campaign" },
  { method: "PUT", path: "/email/address-verify/{email_address_id}/send", operationId: "Send Verification Token" },
  { method: "PUT", path: "/email/address-verify/{email_address_id}/verify/{activation_token}", operationId: "Verify Allowed Email Address" },
  { method: "GET", path: "/email/addresses", operationId: "Get All Allowed Email Addresses" },
  { method: "POST", path: "/email/addresses", operationId: "Create Allowed Email Address" },
  { method: "GET", path: "/email/addresses/{email_address_id}", operationId: "Get Specific Allowed Email Address" },
  { method: "DELETE", path: "/email/addresses/{email_address_id}", operationId: "Delete Allowed Email Address" },
  { method: "GET", path: "/email/history", operationId: "Email History" },
  { method: "GET", path: "/email/history/export?filename={filename}", operationId: "Export History" },
  { method: "GET", path: "/email/master-templates", operationId: "Get All Master Email Templates" },
  { method: "GET", path: "/email/master-templates-categories", operationId: "Get All Master Template Categories" },
  { method: "GET", path: "/email/master-templates-categories/{category_id}", operationId: "Get Specific Email Template Category" },
  { method: "GET", path: "/email/master-templates-categories/{category_id}/master-templates", operationId: "Get All Templates For Category" },
  { method: "GET", path: "/email/master-templates/{template_id}", operationId: "Get Specific Master Template" },
  { method: "POST", path: "/email/price", operationId: "Email Price" },
  { method: "POST", path: "/email/receipts", operationId: "Add a Test Delivery Receipt" },
  { method: "POST", path: "/email/send", operationId: "Email Send" },
  { method: "GET", path: "/email/templates", operationId: "Get All Email Templates" },
  { method: "POST", path: "/email/templates", operationId: "Create New Email Template from Master Template" },
  { method: "POST", path: "/email/templates-images/{template_id}", operationId: "Upload Image to Specific Template" },
  { method: "GET", path: "/email/templates/{template_id}", operationId: "Get Specific Email Template" },
  { method: "PUT", path: "/email/templates/{template_id}", operationId: "Update an Email Template" },
  { method: "DELETE", path: "/email/templates/{template_id}", operationId: "Delete Email Template" },
  { method: "GET", path: "/fax/history/export?filename={filename}", operationId: "Export Fax History" },
  { method: "GET", path: "/fax/history?date_from={date_from}&date_to={date_to}&q={q}&order_by={order_by}", operationId: "Get Fax History" },
  { method: "POST", path: "/fax/price", operationId: "Calculate Price" },
  { method: "GET", path: "/fax/receipts", operationId: "List of Fax Delivery Receipts" },
  { method: "POST", path: "/fax/receipts", operationId: "Add a Test Delivery Receipt" },
  { method: "PUT", path: "/fax/receipts-read", operationId: "Mark Fax Delivery Receipts as read" },
  { method: "GET", path: "/fax/receipts/{message_id}", operationId: "Get a Specific Fax Delivery Receipt" },
  { method: "POST", path: "/fax/send", operationId: "Send Fax" },
  { method: "PUT", path: "/forgot-password", operationId: "Forgot Password" },
  { method: "PUT", path: "/forgot-password/verify", operationId: "Verify Forgot Password" },
  { method: "PUT", path: "/forgot-username", operationId: "Forgot Username" },
  { method: "GET", path: "/lists", operationId: "Get all Contact Lists" },
  { method: "POST", path: "/lists", operationId: "Create a new contact list" },
  { method: "PUT", path: "/lists/{from_list_id}/contacts/{contact_id}/{to_list_id}", operationId: "Transfer a Contact" },
  { method: "GET", path: "/lists/{list_id}", operationId: "Get a specific contact list" },
  { method: "PUT", path: "/lists/{list_id}", operationId: "Update a specific contact list" },
  { method: "DELETE", path: "/lists/{list_id}", operationId: "Delete a specific contact list" },
  { method: "GET", path: "/lists/{list_id}/contacts", operationId: "Get all Contacts in a List" },
  { method: "POST", path: "/lists/{list_id}/contacts", operationId: "Create a new contact" },
  { method: "GET", path: "/lists/{list_id}/contacts/{contact_id}", operationId: "Get a specific contact" },
  { method: "PUT", path: "/lists/{list_id}/contacts/{contact_id}", operationId: "Update a specific contact" },
  { method: "DELETE", path: "/lists/{list_id}/contacts/{contact_id}", operationId: "Delete a specific contact" },
  { method: "GET", path: "/lists/{list_id}/export?filename={filename}", operationId: "Export Contacts List" },
  { method: "POST", path: "/lists/{list_id}/import", operationId: "Import Contacts to List" },
  { method: "POST", path: "/lists/{list_id}/import-csv-preview", operationId: "Show CSV Import File Preview" },
  { method: "GET", path: "/lists/{list_id}/import-fields", operationId: "Get List of Acceptable Import Fields" },
  { method: "PUT", path: "/lists/{list_id}/remove-duplicates", operationId: "Remove Duplicate Contacts" },
  { method: "PUT", path: "/lists/{list_id}/remove-opted-out-contacts/{opt_out_list_id}", operationId: "Remove Opted Out Contacts" },
  { method: "PUT", path: "/mms/cancel-all", operationId: "Cancel All MMS" },
  { method: "GET", path: "/mms/history/export?filename={filename}", operationId: "Export MMS History" },
  { method: "GET", path: "/mms/history?q={q}&order_by={order_by}&date_from={date_from}&date_to={date_to}", operationId: "Get MMS History" },
  { method: "POST", path: "/mms/price", operationId: "Get Price" },
  { method: "GET", path: "/mms/receipts", operationId: "Get all Delivery Receipts" },
  { method: "PUT", path: "/mms/receipts-read", operationId: "Mark Receipts As Read" },
  { method: "GET", path: "/mms/receipts/{message_id}", operationId: "Get Delivery Receipt" },
  { method: "POST", path: "/mms/send", operationId: "Send MMS" },
  { method: "PUT", path: "/mms/{message_id}/cancel", operationId: "Cancel MMS" },
  { method: "GET", path: "/numbers", operationId: "Get all Dedicated Numbers" },
  { method: "POST", path: "/numbers/buy/{dedicated_number}", operationId: "Buy dedicated number" },
  { method: "GET", path: "/numbers/search/{country}?{search}=1&{search_type}=2", operationId: "Search Dedicated Numbers by Country" },
  { method: "GET", path: "/post/direct-mail/campaigns", operationId: "List Direct Mail Campaigns" },
  { method: "POST", path: "/post/direct-mail/campaigns/price", operationId: "Calculate Direct Mail Campaign Price" },
  { method: "POST", path: "/post/direct-mail/campaigns/send", operationId: "Create New Campaign" },
  { method: "GET", path: "/post/direct-mail/locations/search/{country}/?q={query}", operationId: "Search Locations" },
  { method: "POST", path: "/post/letters/detect-address", operationId: "Detect Address" },
  { method: "GET", path: "/post/letters/history", operationId: "Get Post Letter History" },
  { method: "GET", path: "/post/letters/history/export?filename={filename}", operationId: "Export Post Letter History" },
  { method: "POST", path: "/post/letters/price", operationId: "Calculate Price" },
  { method: "POST", path: "/post/letters/send", operationId: "Send Post Letter" },
  { method: "GET", path: "/post/postcards/export?filename={filename}", operationId: "Export Postcard History" },
  { method: "GET", path: "/post/postcards/history", operationId: "Get Postcard History" },
  { method: "POST", path: "/post/postcards/price", operationId: "Calculate Pricing" },
  { method: "POST", path: "/post/postcards/send", operationId: "Send Postcard" },
  { method: "GET", path: "/post/return-addresses", operationId: "Get List of Post Return Addresses" },
  { method: "POST", path: "/post/return-addresses", operationId: "Create a Post Return Address" },
  { method: "GET", path: "/post/return-addresses/{return_address_id}", operationId: "Get Post Return Address" },
  { method: "PUT", path: "/post/return-addresses/{return_address_id}", operationId: "Update Post Return Address" },
  { method: "DELETE", path: "/post/return-addresses/{return_address_id}", operationId: "Delete Post Return Address" },
  { method: "GET", path: "/pricing/{country}?currency={currency}", operationId: "Get Country Pricing" },
  { method: "GET", path: "/recharge/credit-card", operationId: "Get Credit Card info" },
  { method: "PUT", path: "/recharge/credit-card", operationId: "Update Credit Card info" },
  { method: "GET", path: "/recharge/packages?country={country}", operationId: "List of Packages" },
  { method: "PUT", path: "/recharge/purchase/{package_id}", operationId: "Purchase a Package" },
  { method: "GET", path: "/recharge/transactions", operationId: "Get Transactions" },
  { method: "GET", path: "/recharge/transactions/{transaction_id}", operationId: "Get a specific transaction" },
  { method: "GET", path: "/referral/accounts", operationId: "Get List of Referral Accounts" },
  { method: "GET", path: "/reseller", operationId: "Get Reseller Setting" },
  { method: "PUT", path: "/reseller", operationId: "Update Reseller Setting" },
  { method: "GET", path: "/reseller/accounts", operationId: "List of Reseller Accounts" },
  { method: "POST", path: "/reseller/accounts", operationId: "Create Reseller Account" },
  { method: "POST", path: "/reseller/accounts-public", operationId: "Create Reseller Account - Public" },
  { method: "GET", path: "/reseller/accounts/{client_user_id}", operationId: "Get Reseller Account" },
  { method: "PUT", path: "/reseller/accounts/{client_user_id}", operationId: "Update Reseller Account" },
  { method: "PUT", path: "/reseller/transfer-credit", operationId: "Transfer Credit" },
  { method: "GET", path: "/reseller/{subdomain}", operationId: "Reseller By Subdomain" },
  { method: "GET", path: "/sdk-download/{type}", operationId: "SDK Download" },
  { method: "GET", path: "/search/contacts-lists?q={q}", operationId: "Search Contacts-Lists" },
  { method: "GET", path: "/sms-campaigns", operationId: "Get list of SMS Campaigns" },
  { method: "POST", path: "/sms-campaigns/price", operationId: "Calculate Price for SMS Campaign" },
  { method: "POST", path: "/sms-campaigns/send", operationId: "Use Short URL" },
  { method: "GET", path: "/sms-campaigns/{campaign_id}/link-export?filename={filename}", operationId: "Link Tracking Export" },
  { method: "GET", path: "/sms-campaigns/{campaign_id}/link-statistics", operationId: "Link Statistics" },
  { method: "GET", path: "/sms-campaigns/{campaign_id}/link-tracking", operationId: "Link Tracking" },
  { method: "GET", path: "/sms-campaigns/{sms_campaign_id}", operationId: "Get SMS Campaign" },
  { method: "PUT", path: "/sms-campaigns/{sms_campaign_id}", operationId: "Update an SMS Campaign" },
  { method: "PUT", path: "/sms-campaigns/{sms_campaign_id}/cancel", operationId: "Cancel an SMS Campaign" },
  { method: "PUT", path: "/sms/cancel-all", operationId: "Cancel all Scheduled Messages" },
  { method: "GET", path: "/sms/email-sms", operationId: "List of Email-to-SMS Allowed Address" },
  { method: "POST", path: "/sms/email-sms", operationId: "Create Email to SMS Allowed Address" },
  { method: "GET", path: "/sms/email-sms-stripped-strings", operationId: "List Stripped Strings" },
  { method: "POST", path: "/sms/email-sms-stripped-strings", operationId: "Create Stripped String" },
  { method: "GET", path: "/sms/email-sms-stripped-strings/{rule_id}", operationId: "Find Specific Stripped String" },
  { method: "PUT", path: "/sms/email-sms-stripped-strings/{rule_id}", operationId: "Update Stripped String" },
  { method: "DELETE", path: "/sms/email-sms-stripped-strings/{rule_id}", operationId: "Delete Stripped String" },
  { method: "GET", path: "/sms/email-sms/{email_address_id}", operationId: "Get specific Email-to-SMS Allowed Address" },
  { method: "PUT", path: "/sms/email-sms/{email_address_id}", operationId: "Update Email-to-SMS Allowed Address" },
  { method: "DELETE", path: "/sms/email-sms/{email_address_id}", operationId: "Delete Email-to-SMS Allowed Address" },
  { method: "GET", path: "/sms/history/export?filename={filename}", operationId: "Export SMS History" },
  { method: "GET", path: "/sms/history?date_from={date_from}&date_to={date_to}", operationId: "Get all History" },
  { method: "GET", path: "/sms/inbound", operationId: "Get all Inbound SMS - Pull" },
  { method: "POST", path: "/sms/inbound", operationId: "Add a Test Inbound SMS" },
  { method: "PUT", path: "/sms/inbound-read", operationId: "Mark all Inbound SMS as read" },
  { method: "PUT", path: "/sms/inbound-read/{message_id}", operationId: "Mark a specific Inbound SMS as read" },
  { method: "GET", path: "/sms/inbound/{outbound_message_id}", operationId: "Get Specific Inbound - Pull" },
  { method: "POST", path: "/sms/price", operationId: "Calculate Price" },
  { method: "GET", path: "/sms/receipts", operationId: "Get all Delivery Receipts" },
  { method: "POST", path: "/sms/receipts", operationId: "Add a Test Delivery Receipt" },
  { method: "PUT", path: "/sms/receipts-read", operationId: "Mark Delivery Receipts as read" },
  { method: "GET", path: "/sms/receipts/{message_id}", operationId: "Get a Specific Delivery Receipt" },
  { method: "POST", path: "/sms/send", operationId: "Send an SMS" },
  { method: "GET", path: "/sms/templates", operationId: "List of Templates" },
  { method: "POST", path: "/sms/templates", operationId: "Create a Template" },
  { method: "PUT", path: "/sms/templates/{template_id}", operationId: "Update a Template" },
  { method: "DELETE", path: "/sms/templates/{template_id}", operationId: "Delete a Template" },
  { method: "PUT", path: "/sms/{message_id}/cancel", operationId: "Cancel a Scheduled Message" },
  { method: "GET", path: "/statistics/sms", operationId: "Get SMS Statistics" },
  { method: "GET", path: "/statistics/voice", operationId: "Get Voice Statistics" },
  { method: "GET", path: "/subaccounts", operationId: "Get all Subaccounts" },
  { method: "POST", path: "/subaccounts", operationId: "Create a new subaccount" },
  { method: "GET", path: "/subaccounts/{subaccount_id}", operationId: "Get a specific subaccount" },
  { method: "PUT", path: "/subaccounts/{subaccount_id}", operationId: "Update a specific subaccount" },
  { method: "DELETE", path: "/subaccounts/{subaccount_id}", operationId: "Delete a specific subaccount" },
  { method: "PUT", path: "/subaccounts/{subaccount_id}/regen-api-key", operationId: "Regenerate API Key" },
  { method: "GET", path: "/timezones", operationId: "Get Timezones" },
  { method: "POST", path: "/uploads?convert={convert}", operationId: "Upload a file" },
  { method: "PUT", path: "/voice/cancel-all", operationId: "Cancel all Voice Calls" },
  { method: "GET", path: "/voice/history/export?filename={filename}", operationId: "Export Voice History" },
  { method: "GET", path: "/voice/history?date_from={date_from}&date_to={date_to}", operationId: "Get Voice History" },
  { method: "GET", path: "/voice/lang", operationId: "Voice Languages" },
  { method: "POST", path: "/voice/price", operationId: "Calculate Price" },
  { method: "GET", path: "/voice/receipts", operationId: "Get Voice receipts" },
  { method: "POST", path: "/voice/receipts", operationId: "Add a Test Delivery Receipt" },
  { method: "PUT", path: "/voice/receipts-read?date_before={date_before}", operationId: "Marked Voice Receipts as Read" },
  { method: "GET", path: "/voice/receipts/{message_id}", operationId: "Get Specific Voice Receipt" },
  { method: "POST", path: "/voice/send", operationId: "Send a Voice Call" },
  { method: "PUT", path: "/voice/{message_id}/cancel", operationId: "Cancel a Specific Voice Call" },
];
