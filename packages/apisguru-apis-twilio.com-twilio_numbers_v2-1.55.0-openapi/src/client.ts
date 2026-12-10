/**
 * Zero-dependency TypeScript SDK for the Twilio Numbers API v2.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Every `(METHOD, path)` pair of
 * `specs/valid/apisguru-apis-twilio.com-twilio_numbers_v2-1.55.0-openapi.json`
 * is implemented by {@link NumbersClient} and declared in {@link SDK_ENDPOINTS}.
 */
import type {
  AuthorizationDocument,
  BulkHostedNumberOrder,
  Bundle,
  BundleCopy,
  BundleEvaluation,
  CreateAuthorizationDocumentParams,
  CreateBundleCopyParams,
  CreateBundleParams,
  CreateEndUserParams,
  CreateHostedNumberOrderParams,
  CreateItemAssignmentParams,
  CreateReplaceItemsParams,
  CreateSupportingDocumentParams,
  DependentHostedNumberOrder,
  EndUser,
  EndUserTypeResource,
  FetchBulkHostedNumberOrderParams,
  HostedNumberOrder,
  ItemAssignment,
  ListAuthorizationDocumentParams,
  ListBundleParams,
  ListDependentHostedNumberOrderParams,
  ListEnvelope,
  ListHostedNumberOrderParams,
  ListRegulationParams,
  PageParams,
  Regulation,
  ReplaceItems,
  SupportingDocument,
  SupportingDocumentType,
  UpdateBundleParams,
  UpdateEndUserParams,
  UpdateSupportingDocumentParams,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link NumbersClient}. */
export interface NumbersClientOptions {
  /** API root, defaults to `https://numbers.twilio.com`. */
  baseUrl?: string;
  /** Twilio account SID used as the basic-auth username. */
  accountSid?: string;
  /** Twilio auth token used as the basic-auth password. */
  authToken?: string;
  /** Pre-computed `Authorization` header value; overrides `accountSid`/`authToken`. */
  authorization?: string;
  /** Async supplier of the `Authorization` header value, invoked per request. */
  getAuthorization?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: object;
  form?: object;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class NumbersApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "NumbersApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://numbers.twilio.com";
const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function entriesOf(value: object): [string, unknown][] {
  return Object.entries(value) as [string, unknown][];
}

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: object
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of entriesOf(query)) {
      if (value === undefined || value === null) continue;
      url.searchParams.set(key, typeof value === "object" ? JSON.stringify(value) : String(value));
    }
  }
  return url.toString();
}

/**
 * Serialises a form body the way Twilio expects: repeated keys for arrays,
 * `key=value` pairs joined with `&`, and every component URL-encoded.
 */
export function encodeForm(form: object): string {
  const params = new URLSearchParams();
  for (const [key, value] of entriesOf(form)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        params.append(key, String(item));
      }
    } else {
      params.append(key, typeof value === "object" ? JSON.stringify(value) : String(value));
    }
  }
  return params.toString();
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
  if (err instanceof NumbersApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Minimal dependency-free base64 encoder over UTF-8 bytes. */
function base64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    out += BASE64_ALPHABET[b0 >> 2];
    out += BASE64_ALPHABET[((b0 & 0x03) << 4) | ((b1 ?? 0) >> 4)];
    out += b1 === undefined ? "=" : BASE64_ALPHABET[((b1 & 0x0f) << 2) | ((b2 ?? 0) >> 6)];
    out += b2 === undefined ? "=" : BASE64_ALPHABET[b2 & 0x3f];
  }
  return out;
}

/** Typed client for the Twilio Numbers API v2. */
export class NumbersClient {
  readonly baseUrl: string;
  private readonly authorization?: string;
  private readonly getAuthorization?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: NumbersClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    if (options.authorization) {
      this.authorization = options.authorization;
    } else if (options.accountSid !== undefined && options.authToken !== undefined) {
      this.authorization = `Basic ${base64(`${options.accountSid}:${options.authToken}`)}`;
    }
    this.getAuthorization = options.getAuthorization;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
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
        const hinted =
          err instanceof NumbersApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    headers.set("Accept", "application/json");
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const auth = this.authorization ?? (this.getAuthorization ? await this.getAuthorization() : undefined);
    if (auth) {
      headers.set("Authorization", rejectHeaderInjection(auth));
    }
    let payload: string | undefined;
    if (opts.form !== undefined) {
      headers.set("Content-Type", "application/x-www-form-urlencoded");
      payload = encodeForm(opts.form);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const init: RequestInit = { method, headers, signal: controller.signal };
      if (payload !== undefined) {
        init.body = payload;
      }
      const response = await this.fetchFn(url, init);
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new NumbersApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- hosted numbers: authorization documents ----------------------------

  /** `GET /v2/HostedNumber/AuthorizationDocuments` - List AuthorizationDocuments. */
  listAuthorizationDocuments(
    params: ListAuthorizationDocumentParams = {}
  ): Promise<ListEnvelope<AuthorizationDocument, "items">> {
    return this.request<ListEnvelope<AuthorizationDocument, "items">>("GET", "/v2/HostedNumber/AuthorizationDocuments", {
      query: params,
    });
  }

  /** `POST /v2/HostedNumber/AuthorizationDocuments` - Create an AuthorizationDocument. */
  createAuthorizationDocument(params: CreateAuthorizationDocumentParams): Promise<AuthorizationDocument> {
    return this.request<AuthorizationDocument>("POST", "/v2/HostedNumber/AuthorizationDocuments", {
      form: params,
    });
  }

  /** `DELETE /v2/HostedNumber/AuthorizationDocuments/{Sid}` - Cancel an AuthorizationDocument. */
  async deleteAuthorizationDocument(sid: string): Promise<void> {
    await this.request<void>("DELETE", "/v2/HostedNumber/AuthorizationDocuments/{Sid}", { pathParams: { Sid: sid } });
  }

  /** `GET /v2/HostedNumber/AuthorizationDocuments/{Sid}` - Fetch an AuthorizationDocument. */
  fetchAuthorizationDocument(sid: string): Promise<AuthorizationDocument> {
    return this.request<AuthorizationDocument>("GET", "/v2/HostedNumber/AuthorizationDocuments/{Sid}", {
      pathParams: { Sid: sid },
    });
  }

  /** `GET /v2/HostedNumber/AuthorizationDocuments/{SigningDocumentSid}/DependentHostedNumberOrders` - List dependent HostedNumberOrders. */
  listDependentHostedNumberOrders(
    signingDocumentSid: string,
    params: ListDependentHostedNumberOrderParams = {}
  ): Promise<ListEnvelope<DependentHostedNumberOrder, "items">> {
    return this.request<ListEnvelope<DependentHostedNumberOrder, "items">>(
      "GET",
      "/v2/HostedNumber/AuthorizationDocuments/{SigningDocumentSid}/DependentHostedNumberOrders",
      { pathParams: { SigningDocumentSid: signingDocumentSid }, query: params }
    );
  }

  // ---- hosted numbers: orders ---------------------------------------------

  /** `GET /v2/HostedNumber/Orders` - List HostedNumberOrders. */
  listHostedNumberOrders(
    params: ListHostedNumberOrderParams = {}
  ): Promise<ListEnvelope<HostedNumberOrder, "items">> {
    return this.request<ListEnvelope<HostedNumberOrder, "items">>("GET", "/v2/HostedNumber/Orders", { query: params });
  }

  /** `POST /v2/HostedNumber/Orders` - Host a phone number's capability. */
  createHostedNumberOrder(params: CreateHostedNumberOrderParams): Promise<HostedNumberOrder> {
    return this.request<HostedNumberOrder>("POST", "/v2/HostedNumber/Orders", { form: params });
  }

  /** `GET /v2/HostedNumber/Orders/Bulk/{BulkHostingSid}` - Fetch a BulkHostedNumberOrder. */
  fetchBulkHostedNumberOrder(
    bulkHostingSid: string,
    params: FetchBulkHostedNumberOrderParams = {}
  ): Promise<BulkHostedNumberOrder> {
    return this.request<BulkHostedNumberOrder>("GET", "/v2/HostedNumber/Orders/Bulk/{BulkHostingSid}", {
      pathParams: { BulkHostingSid: bulkHostingSid },
      query: params,
    });
  }

  /** `DELETE /v2/HostedNumber/Orders/{Sid}` - Cancel a HostedNumberOrder. */
  async deleteHostedNumberOrder(sid: string): Promise<void> {
    await this.request<void>("DELETE", "/v2/HostedNumber/Orders/{Sid}", { pathParams: { Sid: sid } });
  }

  /** `GET /v2/HostedNumber/Orders/{Sid}` - Fetch a HostedNumberOrder. */
  fetchHostedNumberOrder(sid: string): Promise<HostedNumberOrder> {
    return this.request<HostedNumberOrder>("GET", "/v2/HostedNumber/Orders/{Sid}", { pathParams: { Sid: sid } });
  }

  // ---- regulatory compliance: bundles -------------------------------------

  /** `GET /v2/RegulatoryCompliance/Bundles` - List Bundles. */
  listBundles(params: ListBundleParams = {}): Promise<ListEnvelope<Bundle, "results">> {
    return this.request<ListEnvelope<Bundle, "results">>("GET", "/v2/RegulatoryCompliance/Bundles", {
      query: params,
    });
  }

  /** `POST /v2/RegulatoryCompliance/Bundles` - Create a Bundle. */
  createBundle(params: CreateBundleParams): Promise<Bundle> {
    return this.request<Bundle>("POST", "/v2/RegulatoryCompliance/Bundles", { form: params });
  }

  /** `GET /v2/RegulatoryCompliance/Bundles/{BundleSid}/Copies` - List Bundle Copies. */
  listBundleCopies(bundleSid: string, params: PageParams = {}): Promise<ListEnvelope<BundleCopy, "results">> {
    return this.request<ListEnvelope<BundleCopy, "results">>(
      "GET",
      "/v2/RegulatoryCompliance/Bundles/{BundleSid}/Copies",
      { pathParams: { BundleSid: bundleSid }, query: params }
    );
  }

  /** `POST /v2/RegulatoryCompliance/Bundles/{BundleSid}/Copies` - Create a Bundle Copy. */
  createBundleCopy(bundleSid: string, params: CreateBundleCopyParams = {}): Promise<BundleCopy> {
    return this.request<BundleCopy>("POST", "/v2/RegulatoryCompliance/Bundles/{BundleSid}/Copies", {
      pathParams: { BundleSid: bundleSid },
      form: params,
    });
  }

  /** `GET /v2/RegulatoryCompliance/Bundles/{BundleSid}/Evaluations` - List Evaluations. */
  listEvaluations(bundleSid: string, params: PageParams = {}): Promise<ListEnvelope<BundleEvaluation, "results">> {
    return this.request<ListEnvelope<BundleEvaluation, "results">>(
      "GET",
      "/v2/RegulatoryCompliance/Bundles/{BundleSid}/Evaluations",
      { pathParams: { BundleSid: bundleSid }, query: params }
    );
  }

  /** `POST /v2/RegulatoryCompliance/Bundles/{BundleSid}/Evaluations` - Create an Evaluation. */
  createEvaluation(bundleSid: string): Promise<BundleEvaluation> {
    return this.request<BundleEvaluation>("POST", "/v2/RegulatoryCompliance/Bundles/{BundleSid}/Evaluations", {
      pathParams: { BundleSid: bundleSid },
    });
  }

  /** `GET /v2/RegulatoryCompliance/Bundles/{BundleSid}/Evaluations/{Sid}` - Fetch an Evaluation. */
  fetchEvaluation(bundleSid: string, sid: string): Promise<BundleEvaluation> {
    return this.request<BundleEvaluation>("GET", "/v2/RegulatoryCompliance/Bundles/{BundleSid}/Evaluations/{Sid}", {
      pathParams: { BundleSid: bundleSid, Sid: sid },
    });
  }

  /** `GET /v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments` - List Item Assignments. */
  listItemAssignments(bundleSid: string, params: PageParams = {}): Promise<ListEnvelope<ItemAssignment, "results">> {
    return this.request<ListEnvelope<ItemAssignment, "results">>(
      "GET",
      "/v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments",
      { pathParams: { BundleSid: bundleSid }, query: params }
    );
  }

  /** `POST /v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments` - Create an Item Assignment. */
  createItemAssignment(bundleSid: string, params: CreateItemAssignmentParams): Promise<ItemAssignment> {
    return this.request<ItemAssignment>("POST", "/v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments", {
      pathParams: { BundleSid: bundleSid },
      form: params,
    });
  }

  /** `DELETE /v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments/{Sid}` - Remove an Item Assignment. */
  async deleteItemAssignment(bundleSid: string, sid: string): Promise<void> {
    await this.request<void>("DELETE", "/v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments/{Sid}", {
      pathParams: { BundleSid: bundleSid, Sid: sid },
    });
  }

  /** `GET /v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments/{Sid}` - Fetch an Item Assignment. */
  fetchItemAssignment(bundleSid: string, sid: string): Promise<ItemAssignment> {
    return this.request<ItemAssignment>("GET", "/v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments/{Sid}", {
      pathParams: { BundleSid: bundleSid, Sid: sid },
    });
  }

  /** `POST /v2/RegulatoryCompliance/Bundles/{BundleSid}/ReplaceItems` - Replace all bundle items. */
  createReplaceItems(bundleSid: string, params: CreateReplaceItemsParams): Promise<ReplaceItems> {
    return this.request<ReplaceItems>("POST", "/v2/RegulatoryCompliance/Bundles/{BundleSid}/ReplaceItems", {
      pathParams: { BundleSid: bundleSid },
      form: params,
    });
  }

  /** `DELETE /v2/RegulatoryCompliance/Bundles/{Sid}` - Delete a Bundle. */
  async deleteBundle(sid: string): Promise<void> {
    await this.request<void>("DELETE", "/v2/RegulatoryCompliance/Bundles/{Sid}", { pathParams: { Sid: sid } });
  }

  /** `GET /v2/RegulatoryCompliance/Bundles/{Sid}` - Fetch a Bundle. */
  fetchBundle(sid: string): Promise<Bundle> {
    return this.request<Bundle>("GET", "/v2/RegulatoryCompliance/Bundles/{Sid}", { pathParams: { Sid: sid } });
  }

  /** `POST /v2/RegulatoryCompliance/Bundles/{Sid}` - Update a Bundle. */
  updateBundle(sid: string, params: UpdateBundleParams = {}): Promise<Bundle> {
    return this.request<Bundle>("POST", "/v2/RegulatoryCompliance/Bundles/{Sid}", {
      pathParams: { Sid: sid },
      form: params,
    });
  }

  // ---- regulatory compliance: end users -----------------------------------

  /** `GET /v2/RegulatoryCompliance/EndUserTypes` - List End-User Types. */
  listEndUserTypes(params: PageParams = {}): Promise<ListEnvelope<EndUserTypeResource, "end_user_types">> {
    return this.request<ListEnvelope<EndUserTypeResource, "end_user_types">>(
      "GET",
      "/v2/RegulatoryCompliance/EndUserTypes",
      { query: params }
    );
  }

  /** `GET /v2/RegulatoryCompliance/EndUserTypes/{Sid}` - Fetch an End-User Type. */
  fetchEndUserType(sid: string): Promise<EndUserTypeResource> {
    return this.request<EndUserTypeResource>("GET", "/v2/RegulatoryCompliance/EndUserTypes/{Sid}", {
      pathParams: { Sid: sid },
    });
  }

  /** `GET /v2/RegulatoryCompliance/EndUsers` - List End Users. */
  listEndUsers(params: PageParams = {}): Promise<ListEnvelope<EndUser, "results">> {
    return this.request<ListEnvelope<EndUser, "results">>("GET", "/v2/RegulatoryCompliance/EndUsers", {
      query: params,
    });
  }

  /** `POST /v2/RegulatoryCompliance/EndUsers` - Create an End User. */
  createEndUser(params: CreateEndUserParams): Promise<EndUser> {
    return this.request<EndUser>("POST", "/v2/RegulatoryCompliance/EndUsers", { form: params });
  }

  /** `DELETE /v2/RegulatoryCompliance/EndUsers/{Sid}` - Delete an End User. */
  async deleteEndUser(sid: string): Promise<void> {
    await this.request<void>("DELETE", "/v2/RegulatoryCompliance/EndUsers/{Sid}", { pathParams: { Sid: sid } });
  }

  /** `GET /v2/RegulatoryCompliance/EndUsers/{Sid}` - Fetch an End User. */
  fetchEndUser(sid: string): Promise<EndUser> {
    return this.request<EndUser>("GET", "/v2/RegulatoryCompliance/EndUsers/{Sid}", { pathParams: { Sid: sid } });
  }

  /** `POST /v2/RegulatoryCompliance/EndUsers/{Sid}` - Update an End User. */
  updateEndUser(sid: string, params: UpdateEndUserParams = {}): Promise<EndUser> {
    return this.request<EndUser>("POST", "/v2/RegulatoryCompliance/EndUsers/{Sid}", {
      pathParams: { Sid: sid },
      form: params,
    });
  }

  // ---- regulatory compliance: regulations ---------------------------------

  /** `GET /v2/RegulatoryCompliance/Regulations` - List Regulations. */
  listRegulations(params: ListRegulationParams = {}): Promise<ListEnvelope<Regulation, "results">> {
    return this.request<ListEnvelope<Regulation, "results">>("GET", "/v2/RegulatoryCompliance/Regulations", {
      query: params,
    });
  }

  /** `GET /v2/RegulatoryCompliance/Regulations/{Sid}` - Fetch a Regulation. */
  fetchRegulation(sid: string): Promise<Regulation> {
    return this.request<Regulation>("GET", "/v2/RegulatoryCompliance/Regulations/{Sid}", { pathParams: { Sid: sid } });
  }

  // ---- regulatory compliance: supporting documents ------------------------

  /** `GET /v2/RegulatoryCompliance/SupportingDocumentTypes` - List Supporting Document Types. */
  listSupportingDocumentTypes(
    params: PageParams = {}
  ): Promise<ListEnvelope<SupportingDocumentType, "supporting_document_types">> {
    return this.request<ListEnvelope<SupportingDocumentType, "supporting_document_types">>(
      "GET",
      "/v2/RegulatoryCompliance/SupportingDocumentTypes",
      { query: params }
    );
  }

  /** `GET /v2/RegulatoryCompliance/SupportingDocumentTypes/{Sid}` - Fetch a Supporting Document Type. */
  fetchSupportingDocumentType(sid: string): Promise<SupportingDocumentType> {
    return this.request<SupportingDocumentType>("GET", "/v2/RegulatoryCompliance/SupportingDocumentTypes/{Sid}", {
      pathParams: { Sid: sid },
    });
  }

  /** `GET /v2/RegulatoryCompliance/SupportingDocuments` - List Supporting Documents. */
  listSupportingDocuments(params: PageParams = {}): Promise<ListEnvelope<SupportingDocument, "results">> {
    return this.request<ListEnvelope<SupportingDocument, "results">>(
      "GET",
      "/v2/RegulatoryCompliance/SupportingDocuments",
      { query: params }
    );
  }

  /** `POST /v2/RegulatoryCompliance/SupportingDocuments` - Create a Supporting Document. */
  createSupportingDocument(params: CreateSupportingDocumentParams): Promise<SupportingDocument> {
    return this.request<SupportingDocument>("POST", "/v2/RegulatoryCompliance/SupportingDocuments", { form: params });
  }

  /** `DELETE /v2/RegulatoryCompliance/SupportingDocuments/{Sid}` - Delete a Supporting Document. */
  async deleteSupportingDocument(sid: string): Promise<void> {
    await this.request<void>("DELETE", "/v2/RegulatoryCompliance/SupportingDocuments/{Sid}", {
      pathParams: { Sid: sid },
    });
  }

  /** `GET /v2/RegulatoryCompliance/SupportingDocuments/{Sid}` - Fetch a Supporting Document. */
  fetchSupportingDocument(sid: string): Promise<SupportingDocument> {
    return this.request<SupportingDocument>("GET", "/v2/RegulatoryCompliance/SupportingDocuments/{Sid}", {
      pathParams: { Sid: sid },
    });
  }

  /** `POST /v2/RegulatoryCompliance/SupportingDocuments/{Sid}` - Update a Supporting Document. */
  updateSupportingDocument(sid: string, params: UpdateSupportingDocumentParams = {}): Promise<SupportingDocument> {
    return this.request<SupportingDocument>("POST", "/v2/RegulatoryCompliance/SupportingDocuments/{Sid}", {
      pathParams: { Sid: sid },
      form: params,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v2/HostedNumber/AuthorizationDocuments", operationId: "ListAuthorizationDocument" },
  { method: "POST", path: "/v2/HostedNumber/AuthorizationDocuments", operationId: "CreateAuthorizationDocument" },
  {
    method: "DELETE",
    path: "/v2/HostedNumber/AuthorizationDocuments/{Sid}",
    operationId: "DeleteAuthorizationDocument",
  },
  { method: "GET", path: "/v2/HostedNumber/AuthorizationDocuments/{Sid}", operationId: "FetchAuthorizationDocument" },
  {
    method: "GET",
    path: "/v2/HostedNumber/AuthorizationDocuments/{SigningDocumentSid}/DependentHostedNumberOrders",
    operationId: "ListDependentHostedNumberOrder",
  },
  { method: "GET", path: "/v2/HostedNumber/Orders", operationId: "ListHostedNumberOrder" },
  { method: "POST", path: "/v2/HostedNumber/Orders", operationId: "CreateHostedNumberOrder" },
  { method: "GET", path: "/v2/HostedNumber/Orders/Bulk/{BulkHostingSid}", operationId: "FetchBulkHostedNumberOrder" },
  { method: "DELETE", path: "/v2/HostedNumber/Orders/{Sid}", operationId: "DeleteHostedNumberOrder" },
  { method: "GET", path: "/v2/HostedNumber/Orders/{Sid}", operationId: "FetchHostedNumberOrder" },
  { method: "GET", path: "/v2/RegulatoryCompliance/Bundles", operationId: "ListBundle" },
  { method: "POST", path: "/v2/RegulatoryCompliance/Bundles", operationId: "CreateBundle" },
  { method: "GET", path: "/v2/RegulatoryCompliance/Bundles/{BundleSid}/Copies", operationId: "ListBundleCopy" },
  { method: "POST", path: "/v2/RegulatoryCompliance/Bundles/{BundleSid}/Copies", operationId: "CreateBundleCopy" },
  { method: "GET", path: "/v2/RegulatoryCompliance/Bundles/{BundleSid}/Evaluations", operationId: "ListEvaluation" },
  { method: "POST", path: "/v2/RegulatoryCompliance/Bundles/{BundleSid}/Evaluations", operationId: "CreateEvaluation" },
  {
    method: "GET",
    path: "/v2/RegulatoryCompliance/Bundles/{BundleSid}/Evaluations/{Sid}",
    operationId: "FetchEvaluation",
  },
  {
    method: "GET",
    path: "/v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments",
    operationId: "ListItemAssignment",
  },
  {
    method: "POST",
    path: "/v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments",
    operationId: "CreateItemAssignment",
  },
  {
    method: "DELETE",
    path: "/v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments/{Sid}",
    operationId: "DeleteItemAssignment",
  },
  {
    method: "GET",
    path: "/v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments/{Sid}",
    operationId: "FetchItemAssignment",
  },
  {
    method: "POST",
    path: "/v2/RegulatoryCompliance/Bundles/{BundleSid}/ReplaceItems",
    operationId: "CreateReplaceItems",
  },
  { method: "DELETE", path: "/v2/RegulatoryCompliance/Bundles/{Sid}", operationId: "DeleteBundle" },
  { method: "GET", path: "/v2/RegulatoryCompliance/Bundles/{Sid}", operationId: "FetchBundle" },
  { method: "POST", path: "/v2/RegulatoryCompliance/Bundles/{Sid}", operationId: "UpdateBundle" },
  { method: "GET", path: "/v2/RegulatoryCompliance/EndUserTypes", operationId: "ListEndUserType" },
  { method: "GET", path: "/v2/RegulatoryCompliance/EndUserTypes/{Sid}", operationId: "FetchEndUserType" },
  { method: "GET", path: "/v2/RegulatoryCompliance/EndUsers", operationId: "ListEndUser" },
  { method: "POST", path: "/v2/RegulatoryCompliance/EndUsers", operationId: "CreateEndUser" },
  { method: "DELETE", path: "/v2/RegulatoryCompliance/EndUsers/{Sid}", operationId: "DeleteEndUser" },
  { method: "GET", path: "/v2/RegulatoryCompliance/EndUsers/{Sid}", operationId: "FetchEndUser" },
  { method: "POST", path: "/v2/RegulatoryCompliance/EndUsers/{Sid}", operationId: "UpdateEndUser" },
  { method: "GET", path: "/v2/RegulatoryCompliance/Regulations", operationId: "ListRegulation" },
  { method: "GET", path: "/v2/RegulatoryCompliance/Regulations/{Sid}", operationId: "FetchRegulation" },
  { method: "GET", path: "/v2/RegulatoryCompliance/SupportingDocumentTypes", operationId: "ListSupportingDocumentType" },
  {
    method: "GET",
    path: "/v2/RegulatoryCompliance/SupportingDocumentTypes/{Sid}",
    operationId: "FetchSupportingDocumentType",
  },
  { method: "GET", path: "/v2/RegulatoryCompliance/SupportingDocuments", operationId: "ListSupportingDocument" },
  { method: "POST", path: "/v2/RegulatoryCompliance/SupportingDocuments", operationId: "CreateSupportingDocument" },
  {
    method: "DELETE",
    path: "/v2/RegulatoryCompliance/SupportingDocuments/{Sid}",
    operationId: "DeleteSupportingDocument",
  },
  { method: "GET", path: "/v2/RegulatoryCompliance/SupportingDocuments/{Sid}", operationId: "FetchSupportingDocument" },
  { method: "POST", path: "/v2/RegulatoryCompliance/SupportingDocuments/{Sid}", operationId: "UpdateSupportingDocument" },
];
