/**
 * Zero-dependency TypeScript SDK for the Adyen Disputes API (v30).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** The merchant account identifier plus the PSP reference of the dispute. */
export interface DisputeReference {
  /** The merchant account identifier, for which you want to process the dispute transaction. */
  merchantAccountCode: string;
  /** The PSP reference assigned to the dispute. */
  disputePspReference: string;
}

export interface AcceptDisputeRequest extends DisputeReference {}

export interface DefendDisputeRequest extends DisputeReference {
  /** The defense reason code that was selected to defend this dispute. */
  defenseReasonCode: string;
}

export interface DeleteDefenseDocumentRequest extends DisputeReference {
  /** The document type code of the defense document. */
  defenseDocumentType: string;
}

export interface DefenseReasonsRequest extends DisputeReference {}

export interface DefenseDocument {
  /** The content of the defense document, base64 encoded. */
  content: string;
  /** The content type of the defense document. */
  contentType: string;
  /** The document type code of the defense document. */
  defenseDocumentTypeCode: string;
}

export interface SupplyDefenseDocumentRequest extends DisputeReference {
  /** An array containing a list of the defense documents. */
  defenseDocuments: DefenseDocument[];
}

export interface DisputeServiceResult {
  /** The general error message. */
  errorMessage?: string;
  /** Indicates whether the request succeeded. */
  success: boolean;
}

export interface AcceptDisputeResponse {
  disputeServiceResult: DisputeServiceResult;
}

export interface DefendDisputeResponse {
  disputeServiceResult: DisputeServiceResult;
}

export interface DeleteDefenseDocumentResponse {
  disputeServiceResult: DisputeServiceResult;
}

export interface SupplyDefenseDocumentResponse {
  disputeServiceResult: DisputeServiceResult;
}

export interface DefenseDocumentType {
  /** Whether this defense document type has been uploaded already. */
  available: boolean;
  /** The document type code of the defense document. */
  defenseDocumentTypeCode: string;
  /** How much this document matters: Required, OneOrMore, Optional or AlternativeRequired. */
  requirementLevel: string;
}

export interface DefenseReason {
  /** The document types that can be submitted for this defense reason. */
  defenseDocumentTypes?: DefenseDocumentType[];
  /** The defense reason code that was selected to defend this dispute. */
  defenseReasonCode: string;
  /** Indicates if sufficient defense material has been supplied. */
  satisfied: boolean;
}

export interface DefenseReasonsResponse {
  /** The defense reasons that can be used to defend the dispute. */
  defenseReasons?: DefenseReason[];
  disputeServiceResult: DisputeServiceResult;
}

export interface ServiceError {
  /** The error code mapped to the error message. */
  errorCode?: string;
  /** The category of the error. */
  errorType?: string;
  /** A short explanation of the issue. */
  message?: string;
  /** The PSP reference of the payment. */
  pspReference?: string;
  /** The HTTP response status. */
  status?: number;
}

export const DEFAULT_BASE_URL = "https://ca-test.adyen.com/ca/services/DisputeService/v30";

export const SDK_ENDPOINTS: readonly SDKEndpoint[] = [
  { method: "POST", path: "/acceptDispute", operationId: "post-acceptDispute" },
  { method: "POST", path: "/defendDispute", operationId: "post-defendDispute" },
  { method: "POST", path: "/deleteDisputeDefenseDocument", operationId: "post-deleteDisputeDefenseDocument" },
  { method: "POST", path: "/retrieveApplicableDefenseReasons", operationId: "post-retrieveApplicableDefenseReasons" },
  { method: "POST", path: "/supplyDefenseDocument", operationId: "post-supplyDefenseDocument" },
] as const;

export interface SDKConfig {
  /** Base URL of the service, defaults to the Adyen test endpoint. */
  baseUrl?: string;
  /** Static API key sent as `X-API-Key`. */
  apiKey?: string;
  /** Basic authentication credentials (`user:password`). */
  basicAuth?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds. */
  timeoutMs?: number;
  /** Retries for retryable status codes (429/502/503/504). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds. */
  baseDelayMs?: number;
  /** Injectable fetch implementation (defaults to globalThis.fetch). */
  fetch?: typeof globalThis.fetch;
}

export class DisputeError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "DisputeError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE = new Set([429, 502, 503, 504]);

function headerValue(value: string, name: string): string {
  if (/[\r\n]/.test(value)) {
    throw new DisputeError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function joinUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new DisputeError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new DisputeError("URL origin mismatch", 0, undefined);
  }
  return url.toString();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class DisputeClient {
  private readonly cfg: SDKConfig;

  constructor(config: SDKConfig = {}) {
    this.cfg = config;
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const fetchFn = this.cfg.fetch ?? globalThis.fetch;
    const maxRetries = this.cfg.maxRetries ?? 2;
    const baseDelayMs = this.cfg.baseDelayMs ?? 50;
    const timeoutMs = this.cfg.timeoutMs ?? 15_000;
    const url = joinUrl(this.cfg.baseUrl ?? DEFAULT_BASE_URL, path);

    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.cfg.headers ?? {})) {
        headers.set(key, headerValue(value, key));
      }
      if (this.cfg.apiKey) {
        headers.set("X-API-Key", headerValue(this.cfg.apiKey, "X-API-Key"));
      } else if (this.cfg.basicAuth) {
        headers.set("Authorization", headerValue(`Basic ${btoa(this.cfg.basicAuth)}`, "Authorization"));
      }
      let payload: string | undefined;
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(body);
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new DisputeError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        throw new DisputeError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof DisputeError && error.status !== 0 && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < maxRetries) {
          await sleep(baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Accepts a specific dispute. */
  acceptDispute(body: AcceptDisputeRequest): Promise<AcceptDisputeResponse> {
    return this.request<AcceptDisputeResponse>("POST", "/acceptDispute", body);
  }

  /** Defends a specific dispute. */
  defendDispute(body: DefendDisputeRequest): Promise<DefendDisputeResponse> {
    return this.request<DefendDisputeResponse>("POST", "/defendDispute", body);
  }

  /** Deletes a specific dispute defense document that was supplied earlier. */
  deleteDisputeDefenseDocument(body: DeleteDefenseDocumentRequest): Promise<DeleteDefenseDocumentResponse> {
    return this.request<DeleteDefenseDocumentResponse>("POST", "/deleteDisputeDefenseDocument", body);
  }

  /** Returns a list of all applicable defense reasons to defend a specific dispute. */
  retrieveApplicableDefenseReasons(body: DefenseReasonsRequest): Promise<DefenseReasonsResponse> {
    return this.request<DefenseReasonsResponse>("POST", "/retrieveApplicableDefenseReasons", body);
  }

  /** Supplies a specific dispute defense document. */
  supplyDefenseDocument(body: SupplyDefenseDocumentRequest): Promise<SupplyDefenseDocumentResponse> {
    return this.request<SupplyDefenseDocumentResponse>("POST", "/supplyDefenseDocument", body);
  }
}

export function createClient(config: SDKConfig = {}): DisputeClient {
  return new DisputeClient(config);
}
