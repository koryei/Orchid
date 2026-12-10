/**
 * Zero-dependency TypeScript SDK for the Postmark Account-level API
 * (`apisguru-apis-postmarkapp.com-account-0.9.0-swagger`).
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
  { method: "GET", path: "/domains", operationId: "listDomains" },
  { method: "POST", path: "/domains", operationId: "createDomain" },
  { method: "DELETE", path: "/domains/{domainid}", operationId: "deleteDomain" },
  { method: "GET", path: "/domains/{domainid}", operationId: "getDomain" },
  { method: "PUT", path: "/domains/{domainid}", operationId: "editDomain" },
  { method: "POST", path: "/domains/{domainid}/rotatedkim", operationId: "rotateDKIMKeyForDomain" },
  { method: "PUT", path: "/domains/{domainid}/verifydkim", operationId: "requestDkimVerificationForDomain" },
  {
    method: "PUT",
    path: "/domains/{domainid}/verifyreturnpath",
    operationId: "requestReturnPathVerificationForDomain",
  },
  { method: "POST", path: "/domains/{domainid}/verifyspf", operationId: "requestSPFVerificationForDomain" },
  { method: "GET", path: "/senders", operationId: "listSenderSignatures" },
  { method: "POST", path: "/senders", operationId: "createSenderSignature" },
  { method: "DELETE", path: "/senders/{signatureid}", operationId: "deleteSenderSignature" },
  { method: "GET", path: "/senders/{signatureid}", operationId: "getSenderSignature" },
  { method: "PUT", path: "/senders/{signatureid}", operationId: "editSenderSignature" },
  { method: "POST", path: "/senders/{signatureid}/requestnewdkim", operationId: "requestNewDKIMKeyForSenderSignature" },
  { method: "POST", path: "/senders/{signatureid}/resend", operationId: "resendSenderSignatureConfirmationEmail" },
  { method: "POST", path: "/senders/{signatureid}/verifyspf", operationId: "requestSPFVerificationForSenderSignature" },
  { method: "GET", path: "/servers", operationId: "listServers" },
  { method: "POST", path: "/servers", operationId: "createServer" },
  { method: "DELETE", path: "/servers/{serverid}", operationId: "deleteServer" },
  { method: "GET", path: "/servers/{serverid}", operationId: "getServerInformation" },
  { method: "PUT", path: "/servers/{serverid}", operationId: "editServerInformation" },
  { method: "PUT", path: "/templates/push", operationId: "pushTemplates" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Track-links modes accepted by the server payloads. */
export type TrackLinks = "None" | "HtmlAndTextTracking" | "HtmlOnlyTracking" | "TextOnlyTracking";

/** The standard Postmark error envelope. */
export interface StandardPostmarkResponse {
  readonly ErrorCode?: number;
  readonly Message?: string;
}

/** Domain summary returned by `GET /domains`. */
export interface DomainInformation {
  readonly DKIMVerified?: boolean;
  readonly ID?: number;
  readonly Name?: string;
  readonly ReturnPathDomainVerified?: boolean;
  readonly SPFVerified?: boolean;
  readonly WeakDKIM?: boolean;
}

/** Full domain record returned by the domain detail endpoints. */
export interface DomainExtendedInformation extends DomainInformation {
  readonly DKIMHost?: string;
  readonly DKIMPendingHost?: string;
  readonly DKIMPendingTextValue?: string;
  readonly DKIMRevokedHost?: string;
  readonly DKIMRevokedTextValue?: string;
  readonly DKIMTestValue?: string;
  readonly DKIMUpdateStatus?: string;
  readonly ReturnPathDomain?: string;
  readonly ReturnPathDomainCNAMEValue?: string;
  readonly SPFHost?: string;
  readonly SPFTextValue?: string;
  readonly SafeToRemoveRevokedKeyFromDNS?: boolean;
}

/** Payload of `GET /domains`. */
export interface DomainListingResults {
  readonly Domains?: readonly DomainInformation[];
  readonly TotalCount?: number;
}

/** Result of an SPF verification request. */
export interface DomainSPFResult {
  readonly SPFHost?: string;
  readonly SPFTextValue?: string;
  readonly SPFVerified?: boolean;
}

/** Result of a DKIM key rotation. */
export interface DKIMRotationResponse extends DomainExtendedInformation {}

/** Body of `POST /domains`. */
export interface DomainCreationModel {
  readonly Name?: string;
  readonly ReturnPathDomain?: string;
}

/** Body of `PUT /domains/{domainid}`. */
export interface DomainEditingModel {
  readonly ReturnPathDomain?: string;
}

/** Sender signature summary returned by `GET /senders`. */
export interface SenderSignatureInformation {
  readonly Confirmed?: boolean;
  readonly Domain?: string;
  readonly EmailAddress?: string;
  readonly ID?: number;
  readonly Name?: string;
  readonly ReplyToEmailAddress?: string;
}

/** Full sender signature record. */
export interface SenderSignatureExtendedInformation extends SenderSignatureInformation {
  readonly DKIMHost?: string;
  readonly DKIMPendingHost?: string;
  readonly DKIMPendingTextValue?: string;
  readonly DKIMRevokedHost?: string;
  readonly DKIMRevokedTextValue?: string;
  readonly DKIMTestValue?: string;
  readonly DKIMUpdateStatus?: string;
  readonly DKIMVerified?: boolean;
  readonly ReturnPathDomain?: string;
  readonly ReturnPathDomainCNAMEValue?: string;
  readonly ReturnPathDomainVerified?: boolean;
  readonly SPFHost?: string;
  readonly SPFTextValue?: string;
  readonly SPFVerified?: boolean;
  readonly SafeToRemoveRevokedKeyFromDNS?: boolean;
  readonly WeakDKIM?: boolean;
}

/** Payload of `GET /senders`. */
export interface SenderListingResults {
  readonly SenderSignatures?: readonly SenderSignatureInformation[];
  readonly TotalCount?: number;
}

/** Body of `POST /senders`. */
export interface SenderSignatureCreationModel {
  readonly FromEmail?: string;
  readonly Name?: string;
  readonly ReplyToEmail?: string;
  readonly ReturnPathDomain?: string;
}

/** Body of `PUT /senders/{signatureid}`. */
export interface SenderSignatureEditingModel {
  readonly Name?: string;
  readonly ReplyToEmail?: string;
  readonly ReturnPathDomain?: string;
}

/** Server record returned by the server endpoints. */
export interface ExtendedServerInfo {
  readonly ApiTokens?: readonly string[];
  readonly BounceHookUrl?: string;
  readonly ClickHookUrl?: string;
  readonly Color?: string;
  readonly DeliveryHookUrl?: string;
  readonly ID?: number;
  readonly InboundAddress?: string;
  readonly InboundDomain?: string;
  readonly InboundHash?: string;
  readonly InboundHookUrl?: string;
  readonly InboundSpamThreshold?: number;
  readonly Name?: string;
  readonly OpenHookUrl?: string;
  readonly PostFirstOpenOnly?: boolean;
  readonly RawEmailEnabled?: boolean;
  readonly ServerLink?: string;
  readonly SmtpApiActivated?: boolean;
  readonly TrackLinks?: TrackLinks;
  readonly TrackOpens?: boolean;
}

/** Payload of `GET /servers`. */
export interface ServerListingResponse {
  readonly Servers?: readonly ExtendedServerInfo[];
  readonly TotalCount?: number;
}

/** Body of `POST /servers`. */
export interface CreateServerPayload {
  readonly BounceHookUrl?: string;
  readonly ClickHookUrl?: string;
  readonly Color?: string;
  readonly DeliveryHookUrl?: string;
  readonly InboundDomain?: string;
  readonly InboundHookUrl?: string;
  readonly InboundSpamThreshold?: number;
  readonly Name?: string;
  readonly OpenHookUrl?: string;
  readonly PostFirstOpenOnly?: boolean;
  readonly RawEmailEnabled?: boolean;
  readonly SmtpApiActivated?: boolean;
  readonly TrackLinks?: TrackLinks;
  readonly TrackOpens?: boolean;
}

/** Body of `PUT /servers/{serverid}`. */
export interface EditServerPayload extends CreateServerPayload {}

/** Body of `PUT /templates/push`. */
export interface TemplatesPushModel {
  readonly DestinationServerId?: number;
  readonly PerformChanges?: boolean;
  readonly SourceServerId?: number;
}

/** One template entry of a push response. */
export interface TemplatesPushResult {
  readonly Action?: string;
  readonly Alias?: string;
  readonly Name?: string;
  readonly TemplateId?: number;
}

/** Payload of `PUT /templates/push`. */
export interface TemplatesPushResponse {
  readonly Templates?: readonly TemplatesPushResult[];
  readonly TotalCount?: number;
}

/** Query parameters of `GET /domains` and `GET /senders`. */
export interface PagingParams {
  count: number;
  offset: number;
}

/** Query parameters of `GET /servers`. */
export interface ListServersParams extends PagingParams {
  name?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Account token sent as the `X-Postmark-Account-Token` header. */
  accountToken?: string;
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

const DEFAULT_BASE_URL = "https://api.postmarkapp.com";
const TOKEN_HEADER = "X-Postmark-Account-Token";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the Postmark Account-level API.
 *
 * @example
 * const client = new OrchidClient({ accountToken: process.env.POSTMARK_TOKEN });
 * const servers = await client.listServers({ count: 10, offset: 0 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accountToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accountToken = options.accountToken;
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

  /** `GET /domains` — list domains of the account. */
  async listDomains(params: PagingParams, options: RequestOptions = {}): Promise<DomainListingResults> {
    return this.request<DomainListingResults>("GET", "/domains", { count: params.count, offset: params.offset }, undefined, options);
  }

  /** `POST /domains` — create a domain. */
  async createDomain(body: DomainCreationModel, options: RequestOptions = {}): Promise<DomainExtendedInformation> {
    return this.request<DomainExtendedInformation>("POST", "/domains", {}, body, options);
  }

  /** `DELETE /domains/{domainid}` — delete a domain. */
  async deleteDomain(domainid: number, options: RequestOptions = {}): Promise<StandardPostmarkResponse> {
    return this.request<StandardPostmarkResponse>("DELETE", fillPath("/domains/{domainid}", { domainid }), {}, undefined, options);
  }

  /** `GET /domains/{domainid}` — get a domain. */
  async getDomain(domainid: number, options: RequestOptions = {}): Promise<DomainExtendedInformation> {
    return this.request<DomainExtendedInformation>("GET", fillPath("/domains/{domainid}", { domainid }), {}, undefined, options);
  }

  /** `PUT /domains/{domainid}` — update a domain. */
  async editDomain(
    domainid: number,
    body: DomainEditingModel,
    options: RequestOptions = {}
  ): Promise<DomainExtendedInformation> {
    return this.request<DomainExtendedInformation>("PUT", fillPath("/domains/{domainid}", { domainid }), {}, body, options);
  }

  /** `POST /domains/{domainid}/rotatedkim` — rotate the DKIM key of a domain. */
  async rotateDKIMKeyForDomain(domainid: number, options: RequestOptions = {}): Promise<DKIMRotationResponse> {
    return this.request<DKIMRotationResponse>(
      "POST",
      fillPath("/domains/{domainid}/rotatedkim", { domainid }),
      {},
      undefined,
      options
    );
  }

  /** `PUT /domains/{domainid}/verifydkim` — request DKIM DNS verification. */
  async requestDkimVerificationForDomain(domainid: number, options: RequestOptions = {}): Promise<DomainExtendedInformation> {
    return this.request<DomainExtendedInformation>(
      "PUT",
      fillPath("/domains/{domainid}/verifydkim", { domainid }),
      {},
      undefined,
      options
    );
  }

  /** `PUT /domains/{domainid}/verifyreturnpath` — request Return-Path DNS verification. */
  async requestReturnPathVerificationForDomain(
    domainid: number,
    options: RequestOptions = {}
  ): Promise<DomainExtendedInformation> {
    return this.request<DomainExtendedInformation>(
      "PUT",
      fillPath("/domains/{domainid}/verifyreturnpath", { domainid }),
      {},
      undefined,
      options
    );
  }

  /** `POST /domains/{domainid}/verifyspf` — request SPF DNS verification. */
  async requestSPFVerificationForDomain(domainid: number, options: RequestOptions = {}): Promise<DomainSPFResult> {
    return this.request<DomainSPFResult>(
      "POST",
      fillPath("/domains/{domainid}/verifyspf", { domainid }),
      {},
      undefined,
      options
    );
  }

  /** `GET /senders` — list sender signatures of the account. */
  async listSenderSignatures(params: PagingParams, options: RequestOptions = {}): Promise<SenderListingResults> {
    return this.request<SenderListingResults>(
      "GET",
      "/senders",
      { count: params.count, offset: params.offset },
      undefined,
      options
    );
  }

  /** `POST /senders` — create a sender signature. */
  async createSenderSignature(
    body: SenderSignatureCreationModel,
    options: RequestOptions = {}
  ): Promise<SenderSignatureExtendedInformation> {
    return this.request<SenderSignatureExtendedInformation>("POST", "/senders", {}, body, options);
  }

  /** `DELETE /senders/{signatureid}` — delete a sender signature. */
  async deleteSenderSignature(signatureid: number, options: RequestOptions = {}): Promise<StandardPostmarkResponse> {
    return this.request<StandardPostmarkResponse>(
      "DELETE",
      fillPath("/senders/{signatureid}", { signatureid }),
      {},
      undefined,
      options
    );
  }

  /** `GET /senders/{signatureid}` — get a sender signature. */
  async getSenderSignature(signatureid: number, options: RequestOptions = {}): Promise<SenderSignatureExtendedInformation> {
    return this.request<SenderSignatureExtendedInformation>(
      "GET",
      fillPath("/senders/{signatureid}", { signatureid }),
      {},
      undefined,
      options
    );
  }

  /** `PUT /senders/{signatureid}` — update a sender signature. */
  async editSenderSignature(
    signatureid: number,
    body: SenderSignatureEditingModel,
    options: RequestOptions = {}
  ): Promise<SenderSignatureExtendedInformation> {
    return this.request<SenderSignatureExtendedInformation>(
      "PUT",
      fillPath("/senders/{signatureid}", { signatureid }),
      {},
      body,
      options
    );
  }

  /** `POST /senders/{signatureid}/requestnewdkim` — request a new DKIM key. */
  async requestNewDKIMKeyForSenderSignature(
    signatureid: number,
    options: RequestOptions = {}
  ): Promise<StandardPostmarkResponse> {
    return this.request<StandardPostmarkResponse>(
      "POST",
      fillPath("/senders/{signatureid}/requestnewdkim", { signatureid }),
      {},
      undefined,
      options
    );
  }

  /** `POST /senders/{signatureid}/resend` — resend the confirmation email. */
  async resendSenderSignatureConfirmationEmail(
    signatureid: number,
    options: RequestOptions = {}
  ): Promise<StandardPostmarkResponse> {
    return this.request<StandardPostmarkResponse>(
      "POST",
      fillPath("/senders/{signatureid}/resend", { signatureid }),
      {},
      undefined,
      options
    );
  }

  /** `POST /senders/{signatureid}/verifyspf` — request SPF DNS verification for a signature. */
  async requestSPFVerificationForSenderSignature(
    signatureid: number,
    options: RequestOptions = {}
  ): Promise<SenderSignatureExtendedInformation> {
    return this.request<SenderSignatureExtendedInformation>(
      "POST",
      fillPath("/senders/{signatureid}/verifyspf", { signatureid }),
      {},
      undefined,
      options
    );
  }

  /** `GET /servers` — list servers of the account. */
  async listServers(params: ListServersParams, options: RequestOptions = {}): Promise<ServerListingResponse> {
    return this.request<ServerListingResponse>(
      "GET",
      "/servers",
      { count: params.count, offset: params.offset, name: params.name },
      undefined,
      options
    );
  }

  /** `POST /servers` — create a server. */
  async createServer(body: CreateServerPayload, options: RequestOptions = {}): Promise<ExtendedServerInfo> {
    return this.request<ExtendedServerInfo>("POST", "/servers", {}, body, options);
  }

  /** `DELETE /servers/{serverid}` — delete a server. */
  async deleteServer(serverid: number, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", fillPath("/servers/{serverid}", { serverid }), {}, undefined, options);
  }

  /** `GET /servers/{serverid}` — get a server. */
  async getServerInformation(serverid: number, options: RequestOptions = {}): Promise<ExtendedServerInfo> {
    return this.request<ExtendedServerInfo>("GET", fillPath("/servers/{serverid}", { serverid }), {}, undefined, options);
  }

  /** `PUT /servers/{serverid}` — edit a server. */
  async editServerInformation(
    serverid: number,
    body: EditServerPayload,
    options: RequestOptions = {}
  ): Promise<ExtendedServerInfo> {
    return this.request<ExtendedServerInfo>("PUT", fillPath("/servers/{serverid}", { serverid }), {}, body, options);
  }

  /** `PUT /templates/push` — push templates from one server to another. */
  async pushTemplates(body: TemplatesPushModel, options: RequestOptions = {}): Promise<TemplatesPushResponse> {
    return this.request<TemplatesPushResponse>("PUT", "/templates/push", {}, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accountToken !== undefined) {
          headers.set(TOKEN_HEADER, sanitizeHeaderValue(this.accountToken));
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
        options.signal?.removeEventListener("abort", forwardAbort);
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
