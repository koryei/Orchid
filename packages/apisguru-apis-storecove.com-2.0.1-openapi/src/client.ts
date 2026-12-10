/**
 * Zero-dependency TypeScript SDK for the Storecove API
 * (`apisguru-apis-storecove.com-2.0.1-openapi`).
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
  { method: "POST", path: "/discovery/exists", operationId: "discovery_exists" },
  { method: "GET", path: "/discovery/identifiers", operationId: "discovery_identifiers" },
  { method: "POST", path: "/discovery/receives", operationId: "discovery_receives" },
  { method: "POST", path: "/document_submissions", operationId: "create_document_submission" },
  {
    method: "GET",
    path: "/document_submissions/{guid}/evidence/{evidence_type}",
    operationId: "show_document_submission_evidence",
  },
  { method: "POST", path: "/invoice_submissions", operationId: "create_invoice_submission" },
  { method: "POST", path: "/invoice_submissions/preflight", operationId: "preflight_invoice_recipient" },
  { method: "GET", path: "/invoice_submissions/{guid}/evidence", operationId: "show_invoice_submission_evidence" },
  { method: "POST", path: "/legal_entities", operationId: "create_legal_entity" },
  { method: "DELETE", path: "/legal_entities/{id}", operationId: "delete_legal_entity" },
  { method: "GET", path: "/legal_entities/{id}", operationId: "get_legal_entity" },
  { method: "PATCH", path: "/legal_entities/{id}", operationId: "update_legal_entity" },
  {
    method: "POST",
    path: "/legal_entities/{legal_entity_id}/additional_tax_identifiers",
    operationId: "create_additional_tax_identifier",
  },
  {
    method: "DELETE",
    path: "/legal_entities/{legal_entity_id}/additional_tax_identifiers/{id}",
    operationId: "delete_additional_tax_identifier",
  },
  {
    method: "GET",
    path: "/legal_entities/{legal_entity_id}/additional_tax_identifiers/{id}",
    operationId: "get_additional_tax_identifier",
  },
  {
    method: "PATCH",
    path: "/legal_entities/{legal_entity_id}/additional_tax_identifiers/{id}",
    operationId: "update_additional_tax_identifier",
  },
  {
    method: "POST",
    path: "/legal_entities/{legal_entity_id}/administrations",
    operationId: "create_administration",
  },
  {
    method: "DELETE",
    path: "/legal_entities/{legal_entity_id}/administrations/{id}",
    operationId: "delete_administration",
  },
  {
    method: "GET",
    path: "/legal_entities/{legal_entity_id}/administrations/{id}",
    operationId: "get_administration",
  },
  {
    method: "PATCH",
    path: "/legal_entities/{legal_entity_id}/administrations/{id}",
    operationId: "update_administration",
  },
  {
    method: "POST",
    path: "/legal_entities/{legal_entity_id}/peppol_identifiers",
    operationId: "create_peppol_identifier",
  },
  {
    method: "DELETE",
    path: "/legal_entities/{legal_entity_id}/peppol_identifiers/{superscheme}/{scheme}/{identifier}",
    operationId: "delete_peppol_identifier",
  },
  {
    method: "POST",
    path: "/legal_entities/{legal_entity_id}/received_documents",
    operationId: "receive_document",
  },
  { method: "GET", path: "/purchase_invoices/{guid}", operationId: "get_invoice_json" },
  { method: "GET", path: "/purchase_invoices/{guid}/{packaging}", operationId: "get_invoice_ubl" },
  {
    method: "GET",
    path: "/purchase_invoices/{guid}/{packaging}/{package_version}",
    operationId: "get_invoice_ubl_versioned",
  },
  { method: "GET", path: "/received_documents/{guid}/{format}", operationId: "get_received_document" },
  { method: "GET", path: "/webhook_instances/", operationId: "get_webhook_instances" },
  { method: "DELETE", path: "/webhook_instances/{guid}", operationId: "delete_webhook_instance" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A free-form JSON object, used for the large OpenAPI request bodies. */
export type JsonObject = Record<string, unknown>;

/** A public routing or legal identifier, e.g. `{ scheme: "NL:KVK", id: "1234" }`. */
export interface PublicIdentifier {
  readonly scheme: string;
  readonly id: string;
}

/** An electronic routing identifier on the Peppol network. */
export interface RoutingIdentifier {
  readonly scheme: string;
  readonly id: string;
}

/** Where a document should be delivered. */
export interface Routing {
  readonly eIdentifiers?: readonly RoutingIdentifier[];
  readonly emails?: readonly string[];
  readonly clearWithoutSending?: boolean;
}

/** A participant to look up through the discovery endpoints. */
export interface DiscoverableParticipant {
  readonly scheme: string;
  readonly identifier: string;
  readonly metaScheme?: string;
  readonly network?: string;
  readonly documentTypes?: readonly string[];
}

/** Result of a discovery lookup. */
export interface DiscoveredParticipant {
  readonly code?: "OK" | "NOK";
  readonly email?: boolean;
}

/** Result of an invoice recipient preflight. */
export interface PreflightInvoiceRecipientResult {
  readonly code?: "ok" | "nok";
}

/** Result of submitting a document. */
export interface DocumentSubmissionResult {
  readonly guid?: string;
}

/** Result of submitting an invoice. */
export interface InvoiceSubmissionResult {
  readonly guid?: string;
}

/** A queued webhook instance. */
export interface WebhookInstance {
  readonly guid?: string;
  readonly body?: string;
}

/** A received document. */
export interface ReceivedDocument {
  readonly guid?: string;
}

/** How a purchase invoice should be packaged. */
export type Packaging = "json" | "ubl" | "original";

/** UBL package version of a purchase invoice. */
export type PackageVersion = "si11" | "si12" | "si20" | "aunz" | "sg" | "jp" | "en16931" | "original";

/** Which evidence document to fetch for a submission. */
export type EvidenceType = "sending" | "clearing";

/** Syntax of a received document. */
export type ReceivedSyntax = "json" | "original";

/** Constructor options for {@link StorecoveClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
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

/** Options for a raw {@link StorecoveClient.call}. */
export interface CallOptions extends RequestOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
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

const DEFAULT_BASE_URL = "https://api.storecove.com/api/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Encode one path parameter, rejecting traversal attempts. */
function seg(value: string | number): string {
  const raw = String(value);
  if (raw === "." || raw === ".." || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Invalid path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Reject CRLF injection in header values. */
function headerValue(value: string): string {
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

/**
 * Typed client for the Storecove API.
 *
 * @example
 * const client = new StorecoveClient({ apiKey: process.env.STORECOVE_KEY });
 * const queue = await client.getWebhookInstances();
 */
export class StorecoveClient {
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
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Perform a raw API call with retries, timeouts and JSON decoding. */
  async call<T = unknown>(method: string, path: string, options: CallOptions = {}): Promise<T | undefined> {
    const url = this.buildUrl(path, options.query);
    let attempt = 0;
    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        headers.set("Accept", "application/json");
        if (this.apiKey) {
          headers.set("Authorization", headerValue(`Bearer ${this.apiKey}`));
        }
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, headerValue(value));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown;
        try {
          parsed = text.length > 0 ? JSON.parse(text) : undefined;
        } catch {
          if (response.ok) {
            throw new ApiError("Malformed JSON response", response.status, text);
          }
          parsed = text;
        }
        if (response.ok) {
          return parsed as T | undefined;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        attempt += 1;
        await sleep(this.baseDelayMs * attempt);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * attempt;
  }

  /** `POST /discovery/exists` — check whether a network participant exists. */
  async discoveryExists(
    body: DiscoverableParticipant,
    options: RequestOptions = {}
  ): Promise<DiscoveredParticipant | undefined> {
    return this.call<DiscoveredParticipant>("POST", "/discovery/exists", { body, signal: options.signal });
  }

  /** `GET /discovery/identifiers` — identifiers used per country (experimental). */
  async discoveryIdentifiers(options: RequestOptions = {}): Promise<JsonObject | undefined> {
    return this.call<JsonObject>("GET", "/discovery/identifiers", { signal: options.signal });
  }

  /** `POST /discovery/receives` — discover a participant and its capabilities. */
  async discoveryReceives(
    body: DiscoverableParticipant,
    options: RequestOptions = {}
  ): Promise<DiscoveredParticipant | undefined> {
    return this.call<DiscoveredParticipant>("POST", "/discovery/receives", { body, signal: options.signal });
  }

  /** `POST /document_submissions` — submit a document for delivery. */
  async createDocumentSubmission(
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<DocumentSubmissionResult | undefined> {
    return this.call<DocumentSubmissionResult>("POST", "/document_submissions", { body, signal: options.signal });
  }

  /** `GET /document_submissions/{guid}/evidence/{evidence_type}` — fetch submission evidence. */
  async showDocumentSubmissionEvidence(
    guid: string,
    evidenceType: EvidenceType,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.call<JsonObject>(
      "GET",
      `/document_submissions/${seg(guid)}/evidence/${seg(evidenceType)}`,
      { signal: options.signal }
    );
  }

  /** `POST /invoice_submissions` — deprecated invoice submission endpoint. */
  async createInvoiceSubmission(
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<InvoiceSubmissionResult | undefined> {
    return this.call<InvoiceSubmissionResult>("POST", "/invoice_submissions", { body, signal: options.signal });
  }

  /** `POST /invoice_submissions/preflight` — deprecated recipient preflight. */
  async preflightInvoiceRecipient(
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<PreflightInvoiceRecipientResult | undefined> {
    return this.call<PreflightInvoiceRecipientResult>("POST", "/invoice_submissions/preflight", {
      body,
      signal: options.signal,
    });
  }

  /** `GET /invoice_submissions/{guid}/evidence` — deprecated invoice evidence. */
  async showInvoiceSubmissionEvidence(guid: string, options: RequestOptions = {}): Promise<JsonObject | undefined> {
    return this.call<JsonObject>("GET", `/invoice_submissions/${seg(guid)}/evidence`, { signal: options.signal });
  }

  /** `POST /legal_entities` — create a LegalEntity. */
  async createLegalEntity(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject | undefined> {
    return this.call<JsonObject>("POST", "/legal_entities", { body, signal: options.signal });
  }

  /** `DELETE /legal_entities/{id}` — delete a LegalEntity. */
  async deleteLegalEntity(id: number, options: RequestOptions = {}): Promise<void> {
    await this.call("DELETE", `/legal_entities/${seg(id)}`, { signal: options.signal });
  }

  /** `GET /legal_entities/{id}` — get a LegalEntity. */
  async getLegalEntity(id: number, options: RequestOptions = {}): Promise<JsonObject | undefined> {
    return this.call<JsonObject>("GET", `/legal_entities/${seg(id)}`, { signal: options.signal });
  }

  /** `PATCH /legal_entities/{id}` — update a LegalEntity. */
  async updateLegalEntity(id: number, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject | undefined> {
    return this.call<JsonObject>("PATCH", `/legal_entities/${seg(id)}`, { body, signal: options.signal });
  }

  /** `POST /legal_entities/{legal_entity_id}/additional_tax_identifiers` — create a tax identifier. */
  async createAdditionalTaxIdentifier(
    legalEntityId: number,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.call<JsonObject>("POST", `/legal_entities/${seg(legalEntityId)}/additional_tax_identifiers`, {
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /legal_entities/{legal_entity_id}/additional_tax_identifiers/{id}`. */
  async deleteAdditionalTaxIdentifier(
    legalEntityId: number,
    id: number,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call("DELETE", `/legal_entities/${seg(legalEntityId)}/additional_tax_identifiers/${seg(id)}`, {
      signal: options.signal,
    });
  }

  /** `GET /legal_entities/{legal_entity_id}/additional_tax_identifiers/{id}`. */
  async getAdditionalTaxIdentifier(
    legalEntityId: number,
    id: number,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.call<JsonObject>(
      "GET",
      `/legal_entities/${seg(legalEntityId)}/additional_tax_identifiers/${seg(id)}`,
      { signal: options.signal }
    );
  }

  /** `PATCH /legal_entities/{legal_entity_id}/additional_tax_identifiers/{id}`. */
  async updateAdditionalTaxIdentifier(
    legalEntityId: number,
    id: number,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.call<JsonObject>(
      "PATCH",
      `/legal_entities/${seg(legalEntityId)}/additional_tax_identifiers/${seg(id)}`,
      { body, signal: options.signal }
    );
  }

  /** `POST /legal_entities/{legal_entity_id}/administrations` — create an Administration. */
  async createAdministration(
    legalEntityId: number,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.call<JsonObject>("POST", `/legal_entities/${seg(legalEntityId)}/administrations`, {
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /legal_entities/{legal_entity_id}/administrations/{id}`. */
  async deleteAdministration(legalEntityId: number, id: number, options: RequestOptions = {}): Promise<void> {
    await this.call("DELETE", `/legal_entities/${seg(legalEntityId)}/administrations/${seg(id)}`, {
      signal: options.signal,
    });
  }

  /** `GET /legal_entities/{legal_entity_id}/administrations/{id}`. */
  async getAdministration(
    legalEntityId: number,
    id: number,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.call<JsonObject>("GET", `/legal_entities/${seg(legalEntityId)}/administrations/${seg(id)}`, {
      signal: options.signal,
    });
  }

  /** `PATCH /legal_entities/{legal_entity_id}/administrations/{id}`. */
  async updateAdministration(
    legalEntityId: number,
    id: number,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.call<JsonObject>("PATCH", `/legal_entities/${seg(legalEntityId)}/administrations/${seg(id)}`, {
      body,
      signal: options.signal,
    });
  }

  /** `POST /legal_entities/{legal_entity_id}/peppol_identifiers` — create a PeppolIdentifier. */
  async createPeppolIdentifier(
    legalEntityId: number,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.call<JsonObject>("POST", `/legal_entities/${seg(legalEntityId)}/peppol_identifiers`, {
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /legal_entities/{legal_entity_id}/peppol_identifiers/{superscheme}/{scheme}/{identifier}`. */
  async deletePeppolIdentifier(
    legalEntityId: number,
    superscheme: string,
    scheme: string,
    identifier: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call(
      "DELETE",
      `/legal_entities/${seg(legalEntityId)}/peppol_identifiers/${seg(superscheme)}/${seg(scheme)}/${seg(identifier)}`,
      { signal: options.signal }
    );
  }

  /** `POST /legal_entities/{legal_entity_id}/received_documents` — receive a document. */
  async receiveDocument(
    legalEntityId: number,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<ReceivedDocument | undefined> {
    return this.call<ReceivedDocument>("POST", `/legal_entities/${seg(legalEntityId)}/received_documents`, {
      body,
      signal: options.signal,
    });
  }

  /** `GET /purchase_invoices/{guid}` — purchase invoice as JSON. */
  async getPurchaseInvoiceJson(guid: string, pmv?: string, options: RequestOptions = {}): Promise<JsonObject | undefined> {
    return this.call<JsonObject>("GET", `/purchase_invoices/${seg(guid)}`, {
      query: { pmv },
      signal: options.signal,
    });
  }

  /** `GET /purchase_invoices/{guid}/{packaging}` — purchase invoice in a selectable format. */
  async getPurchaseInvoice(
    guid: string,
    packaging: Packaging,
    pmv?: string,
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.call<JsonObject>("GET", `/purchase_invoices/${seg(guid)}/${seg(packaging)}`, {
      query: { pmv },
      signal: options.signal,
    });
  }

  /** `GET /purchase_invoices/{guid}/{packaging}/{package_version}` — versioned UBL invoice. */
  async getPurchaseInvoiceVersioned(
    guid: string,
    packageVersion: PackageVersion,
    packaging: "ubl" = "ubl",
    options: RequestOptions = {}
  ): Promise<JsonObject | undefined> {
    return this.call<JsonObject>(
      "GET",
      `/purchase_invoices/${seg(guid)}/${seg(packaging)}/${seg(packageVersion)}`,
      { signal: options.signal }
    );
  }

  /** `GET /received_documents/{guid}/{format}` — fetch a received document. */
  async getReceivedDocument(
    guid: string,
    format: string,
    syntax: ReceivedSyntax,
    options: RequestOptions = {}
  ): Promise<ReceivedDocument | undefined> {
    return this.call<ReceivedDocument>("GET", `/received_documents/${seg(guid)}/${seg(format)}`, {
      query: { syntax },
      signal: options.signal,
    });
  }

  /** `GET /webhook_instances/` — pop the next WebhookInstance from the queue. */
  async getWebhookInstances(options: RequestOptions = {}): Promise<WebhookInstance | undefined> {
    return this.call<WebhookInstance>("GET", "/webhook_instances/", { signal: options.signal });
  }

  /** `DELETE /webhook_instances/{guid}` — acknowledge a WebhookInstance. */
  async deleteWebhookInstance(guid: string, options: RequestOptions = {}): Promise<void> {
    await this.call("DELETE", `/webhook_instances/${seg(guid)}`, { signal: options.signal });
  }
}

/** Convenience factory mirroring `new StorecoveClient(options)`. */
export function createClient(options: ClientOptions = {}): StorecoveClient {
  return new StorecoveClient(options);
}
