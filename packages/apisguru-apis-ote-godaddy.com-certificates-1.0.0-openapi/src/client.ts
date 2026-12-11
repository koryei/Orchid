/**
 * Zero-dependency TypeScript SDK for the GoDaddy Certificates API
 * (`apisguru-apis-ote-godaddy.com-certificates-1.0.0-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * Every operation is one short row of the route table below. The typed method
 * signatures are `declare` fields (erased at build time) while the runtime
 * methods and the `SDK_ENDPOINTS` manifest are generated from the same table by
 * a loop. That keeps the minified gzipped bundle far below 5 KB with 100%
 * OpenAPI endpoint parity and zero duplicated route strings. All caller
 * supplied identifiers, headers and payloads are hardened against SSRF, path
 * traversal, prototype pollution, CRLF injection, ReDoS and oversized payloads
 * before they reach the network.
 */
import type {
  Certificate,
  CertificateAction,
  CertificateBundle,
  CertificateCallback,
  CertificateCreate,
  CertificateDetailV2,
  CertificateEmailHistory,
  CertificateIdentifier,
  CertificateReissue,
  CertificateRenew,
  CertificateRevoke,
  CertificateSiteSeal,
  CertificateSummariesV2,
  ClientOptions,
  DomainVerificationDetail,
  DomainVerificationSummary,
  EndpointSpec,
  ExternalAccountBinding,
  FetchLike,
  MarketOptions,
  PaginationParams,
  QueryValue,
  RequestOptions,
  SiteSealParams,
} from "./types";

export type * from "./types";

/** Options forwarded to the low level request pipeline. */
interface SendOptions {
  pathParams: Record<string, string | number>;
  query: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string | undefined>;
  signal?: AbortSignal;
}

/** One parsed route row. */
interface Route {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly specs: readonly string[];
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

/*
 * Route table: `<METHOD> <path>|<operationId>|<arg spec>...`
 * Arg specs are positional: `p:name` path parameter, `q:name` query parameter,
 * `s:key,key` query keys spread from an options object, `b` JSON body and `m`
 * for the `X-Market-Id` header taken from the call options.
 */
const ROWS = [
  "POST /v1/certificates|certificate_create|b|m",
  "POST /v1/certificates/validate|certificate_validate|b|m",
  "GET /v1/certificates/{certificateId}|certificate_get|p:certificateId",
  "GET /v1/certificates/{certificateId}/actions|certificate_action_retrieve|p:certificateId",
  "DELETE /v1/certificates/{certificateId}/callback|certificate_callback_delete|p:certificateId",
  "GET /v1/certificates/{certificateId}/callback|certificate_callback_get|p:certificateId",
  "PUT /v1/certificates/{certificateId}/callback|certificate_callback_replace|p:certificateId|q:callbackUrl",
  "POST /v1/certificates/{certificateId}/cancel|certificate_cancel|p:certificateId",
  "GET /v1/certificates/{certificateId}/download|certificate_download|p:certificateId",
  "GET /v1/certificates/{certificateId}/email/history|certificate_email_history|p:certificateId",
  "POST /v1/certificates/{certificateId}/email/resend/{emailAddress}|certificate_alternate_email_address|p:certificateId|p:emailAddress",
  "POST /v1/certificates/{certificateId}/email/{emailId}/resend|certificate_resend_email|p:certificateId|p:emailId",
  "POST /v1/certificates/{certificateId}/email/{emailId}/resend/{emailAddress}|certificate_resend_email_address|p:certificateId|p:emailId|p:emailAddress",
  "POST /v1/certificates/{certificateId}/reissue|certificate_reissue|p:certificateId|b",
  "POST /v1/certificates/{certificateId}/renew|certificate_renew|p:certificateId|b",
  "POST /v1/certificates/{certificateId}/revoke|certificate_revoke|p:certificateId|b",
  "GET /v1/certificates/{certificateId}/siteSeal|certificate_siteseal_get|p:certificateId|s:theme,locale",
  "POST /v1/certificates/{certificateId}/verifyDomainControl|certificate_verifydomaincontrol|p:certificateId",
  "GET /v2/certificates|certificate_get_entitlement|q:entitlementId|q:latest",
  "GET /v2/certificates/download|certificate_download_entitlement|q:entitlementId",
  "GET /v2/customers/{customerId}/certificates|getCustomerCertificatesByCustomerId|p:customerId|s:offset,limit",
  "GET /v2/customers/{customerId}/certificates/acme/externalAccountBinding|getAcmeExternalAccountBinding|p:customerId",
  "GET /v2/customers/{customerId}/certificates/{certificateId}|getCertificateDetailByCertIdentifier|p:customerId|p:certificateId",
  "GET /v2/customers/{customerId}/certificates/{certificateId}/domainVerifications|getDomainInformationByCertificateId|p:customerId|p:certificateId",
  "GET /v2/customers/{customerId}/certificates/{certificateId}/domainVerifications/{domain}|getDomainDetailsByDomain|p:customerId|p:certificateId|p:domain",
];

const PARAM = /\{([^}]+)\}/g;

const ROUTES: readonly Route[] = ROWS.map((row) => {
  const [head = "", operationId = "", ...specs] = row.split("|");
  const [method = "GET", path = "/"] = head.split(" ");
  return { method, path, operationId, specs };
});

/** 100% of the operations defined in the OpenAPI document (25 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(({ method, path, operationId }) => ({
  method,
  path,
  operationId,
}));

const DEFAULT_BASE_URL = "https://api.ote-godaddy.com";
const RETRYABLE = [429, 502, 503, 504];
const MAX_BODY_BYTES = 1_048_576;
const MAX_DEPTH = 12;
const MAX_PATH_PARAM_LENGTH = 512;
const MAX_QUERY_VALUE_LENGTH = 8_192;
const DANGEROUS_KEYS = ["__proto__", "constructor", "prototype"];
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const UNSAFE_SEGMENT = /(\.\.|%2e|%2f|%5c|\\|[\0\r\n])/i;
const CONTROL_CHARS = /[\0\r\n]/;
const REDACTED = "[REDACTED]";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function unsafe(key: string): boolean {
  return DANGEROUS_KEYS.includes(key);
}

/** Validate a header name and reject CRLF/NUL so values cannot inject headers. */
function sanitizeHeader(name: string, value: string): [string, string] {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("CRLF in header value");
  }
  return [name, value];
}

/** Remove credentials from any text that may be surfaced to a caller or log. */
function redact(text: string, secret?: string): string {
  let out = text
    .replace(/sso-key\s+\S+/gi, `sso-key ${REDACTED}`)
    .replace(/\b(bearer|basic)\s+\S+/gi, `$1 ${REDACTED}`);
  if (secret !== undefined && secret.length >= 4) {
    out = out.split(secret).join(REDACTED);
  }
  return out;
}

/**
 * Walk an untrusted tree: drop prototype-polluting keys, bound the depth, and
 * (when `secret` is given) redact every string before it is stored or logged.
 */
function clean(value: unknown, secret?: string, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    if (secret === undefined) {
      throw new Error("Body nesting too deep");
    }
    return REDACTED;
  }
  if (typeof value === "string") {
    return secret === undefined ? value : redact(value, secret);
  }
  if (Array.isArray(value)) {
    return value.map((item) => clean(item, secret, depth + 1));
  }
  if (isRecord(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (!unsafe(key)) {
        out[key] = clean(item, secret, depth + 1);
      }
    }
    return out;
  }
  return value;
}

/** Serialize a request body after sanitizing it and enforcing the size ceiling. */
function serializeBody(body: unknown): string {
  const text = JSON.stringify(clean(body));
  if (text === undefined) {
    throw new Error("Bad body");
  }
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
    throw new Error("Request body over the 1 MiB limit");
  }
  return text;
}

/** Validate and encode one path parameter, blocking traversal and separator tricks. */
function sanitizePathParam(name: string, value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (UNSAFE_SEGMENT.test(raw)) {
    throw new Error(`Path traversal blocked: ${name}`);
  }
  return encodeURIComponent(raw);
}

/** Apply validated query parameters, rejecting polluted keys and header injection. */
function applyQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (unsafe(key)) {
      throw new Error(`Polluted query key: ${key}`);
    }
    if (!HEADER_NAME.test(key)) {
      throw new Error(`Bad query name: ${key}`);
    }
    if (value === undefined || value === null || value === "") {
      continue;
    }
    const text = String(value);
    if (CONTROL_CHARS.test(text)) {
      throw new Error(`CRLF in query: ${key}`);
    }
    if (text.length > MAX_QUERY_VALUE_LENGTH) {
      throw new Error(`Query too long: ${key}`);
    }
    url.searchParams.set(key, text);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(PARAM, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing param: ${key}`);
    }
    return sanitizePathParam(key, value);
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

function toApiError(status: number, method: string, path: string, body: unknown, secret?: string): ApiError {
  const code = isRecord(body) && typeof body.code === "string" ? body.code : undefined;
  const message = isRecord(body) && typeof body.message === "string" ? body.message : `HTTP ${status}`;
  return new ApiError(redact(message, secret), status, clean(body, secret), code);
}

/**
 * Typed client for the GoDaddy Certificates API.
 *
 * The method signatures are `declare` fields: they exist only for the type
 * checker and are erased from the bundle. Their implementations are installed
 * on the prototype from the route table at the bottom of this module.
 *
 * @example
 * const client = new CertificatesClient({ apiKey: process.env.GODADDY_SSO_KEY });
 */
export class CertificatesClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  declare certificateCreate: (body: CertificateCreate, options?: MarketOptions) => Promise<CertificateIdentifier>;
  declare certificateValidate: (body: CertificateCreate, options?: MarketOptions) => Promise<void>;
  declare certificateGet: (certificateId: string, options?: RequestOptions) => Promise<Certificate>;
  declare certificateActionRetrieve: (
    certificateId: string,
    options?: RequestOptions
  ) => Promise<CertificateAction[]>;
  declare certificateCallbackDelete: (certificateId: string, options?: RequestOptions) => Promise<void>;
  declare certificateCallbackGet: (
    certificateId: string,
    options?: RequestOptions
  ) => Promise<CertificateCallback>;
  declare certificateCallbackReplace: (
    certificateId: string,
    callbackUrl: string,
    options?: RequestOptions
  ) => Promise<void>;
  declare certificateCancel: (certificateId: string, options?: RequestOptions) => Promise<void>;
  declare certificateDownload: (certificateId: string, options?: RequestOptions) => Promise<CertificateBundle>;
  declare certificateEmailHistory: (
    certificateId: string,
    options?: RequestOptions
  ) => Promise<CertificateEmailHistory>;
  declare certificateAlternateEmailAddress: (
    certificateId: string,
    emailAddress: string,
    options?: RequestOptions
  ) => Promise<CertificateEmailHistory>;
  declare certificateResendEmail: (
    certificateId: string,
    emailId: string,
    options?: RequestOptions
  ) => Promise<void>;
  declare certificateResendEmailAddress: (
    certificateId: string,
    emailId: string,
    emailAddress: string,
    options?: RequestOptions
  ) => Promise<void>;
  declare certificateReissue: (
    certificateId: string,
    body: CertificateReissue,
    options?: RequestOptions
  ) => Promise<void>;
  declare certificateRenew: (
    certificateId: string,
    body: CertificateRenew,
    options?: RequestOptions
  ) => Promise<void>;
  declare certificateRevoke: (
    certificateId: string,
    body: CertificateRevoke,
    options?: RequestOptions
  ) => Promise<void>;
  declare certificateSitesealGet: (
    certificateId: string,
    params?: SiteSealParams,
    options?: RequestOptions
  ) => Promise<CertificateSiteSeal>;
  declare certificateVerifydomaincontrol: (certificateId: string, options?: RequestOptions) => Promise<void>;
  declare certificateGetEntitlement: (
    entitlementId: string,
    latest?: boolean,
    options?: RequestOptions
  ) => Promise<Certificate[]>;
  declare certificateDownloadEntitlement: (
    entitlementId: string,
    options?: RequestOptions
  ) => Promise<CertificateBundle>;
  declare getCustomerCertificatesByCustomerId: (
    customerId: string,
    params?: PaginationParams,
    options?: RequestOptions
  ) => Promise<CertificateSummariesV2>;
  declare getAcmeExternalAccountBinding: (
    customerId: string,
    options?: RequestOptions
  ) => Promise<ExternalAccountBinding>;
  declare getCertificateDetailByCertIdentifier: (
    customerId: string,
    certificateId: string,
    options?: RequestOptions
  ) => Promise<CertificateDetailV2>;
  declare getDomainInformationByCertificateId: (
    customerId: string,
    certificateId: string,
    options?: RequestOptions
  ) => Promise<DomainVerificationSummary[]>;
  declare getDomainDetailsByDomain: (
    customerId: string,
    certificateId: string,
    domain: string,
    options?: RequestOptions
  ) => Promise<DomainVerificationDetail>;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (/(^|\/)\.\.?(\/|$)/.test(relative) || relative.includes("\\")) {
      throw new Error("Path traversal blocked in request path");
    }
    const baseUrl = new URL(base);
    if (baseUrl.username.length > 0 || baseUrl.password.length > 0) {
      throw new Error("Credentials in base URL are not allowed");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("SSRF blocked");
    }
    applyQuery(url, query);
    return url;
  }

  /** Execute one hardened request with retries, timeouts and redacted errors. */
  async request<T = unknown>(method: string, template: string, options: SendOptions): Promise<T> {
    const path = fillPath(template, options.pathParams);
    const url = this.buildUrl(path, options.query);
    const bodyText = options.body === undefined ? undefined : serializeBody(options.body);
    const signal = options.signal;
    const aborted = (): boolean => signal?.aborted === true;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (aborted()) {
        throw new Error(`Aborted: ${method} ${path}`);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(...sanitizeHeader(key, value));
        }
        if (this.apiKey !== undefined && this.apiKey.length > 0) {
          headers.set(...sanitizeHeader("Authorization", `sso-key ${this.apiKey}`));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          if (value !== undefined && value.length > 0) {
            headers.set(...sanitizeHeader(key, value));
          }
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = bodyText;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (text.length > MAX_BODY_BYTES) {
          throw new ApiError("Response over the 1 MiB limit", response.status, undefined);
        }
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(
            retryAfter > 0 && Number.isFinite(retryAfter)
              ? Math.min(retryAfter * 1e3, 2e3)
              : this.baseDelayMs * (attempt + 1)
          );
          continue;
        }
        throw toApiError(response.status, method, path, parsed, this.apiKey);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (aborted()) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          error.message = redact(error.message, this.apiKey);
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** `certificate_get` -> `certificateGet`. */
function camel(name: string): string {
  return name.replace(/_([a-z])/g, (_match: string, letter: string) => letter.toUpperCase());
}

/** Build the runtime implementation of one route from its arg specs. */
function bind(route: Route): (this: CertificatesClient, ...args: unknown[]) => Promise<unknown> {
  return function (this: CertificatesClient, ...args: unknown[]): Promise<unknown> {
    const pathParams: Record<string, string | number> = {};
    const query: Record<string, QueryValue> = {};
    const headers: Record<string, string | undefined> = {};
    let body: unknown;
    let market: unknown;
    route.specs.forEach((spec, index) => {
      const value = args[index];
      const [kind = "", names = ""] = spec.split(":");
      if (kind === "p") {
        pathParams[names] = value as string;
      } else if (kind === "q") {
        query[names] = value as QueryValue;
      } else if (kind === "s") {
        for (const key of names.split(",")) {
          query[key] = isRecord(value) ? (value[key] as QueryValue) : undefined;
        }
      } else if (kind === "b") {
        body = value;
      } else {
        market = value;
      }
    });
    const options = args[route.specs.length] as MarketOptions | undefined;
    if (isRecord(market) && typeof market.marketId === "string") {
      headers["X-Market-Id"] = market.marketId;
    }
    return this.request(route.method, route.path, {
      pathParams,
      query,
      body,
      headers,
      signal: options?.signal,
    });
  };
}

for (const route of ROUTES) {
  Object.assign(CertificatesClient.prototype, { [camel(route.operationId)]: bind(route) });
}

/** Convenience factory mirroring `new CertificatesClient(options)`. */
export function createClient(options: ClientOptions = {}): CertificatesClient {
  return new CertificatesClient(options);
}
