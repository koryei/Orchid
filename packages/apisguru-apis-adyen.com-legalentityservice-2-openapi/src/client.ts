/**
 * Zero-dependency TypeScript SDK for the Adyen Legal Entity Management API (v2).
 * Uses only Web Standards: fetch, URL, Headers, URLSearchParams, AbortController.
 */
import {
  SecurityError,
  assertSafeBaseUrl,
  assertSafePayload,
  createSingleFlight,
  redactSecrets,
  safeHeader,
  safePathParam,
} from "./security";
import type {
  AcceptTermsOfServiceRequest,
  AcceptTermsOfServiceResponse,
  BusinessLine,
  BusinessLineInfo,
  BusinessLineInfoUpdate,
  BusinessLines,
  CalculateTermsOfServiceStatusResponse,
  Document,
  GeneratePciDescriptionRequest,
  GeneratePciDescriptionResponse,
  GetPciQuestionnaireInfosResponse,
  GetPciQuestionnaireResponse,
  GetTermsOfServiceAcceptanceInfosResponse,
  GetTermsOfServiceDocumentRequest,
  GetTermsOfServiceDocumentResponse,
  LegalEntity,
  LegalEntityInfo,
  LegalEntityInfoRequiredType,
  OnboardingLink,
  OnboardingLinkInfo,
  OnboardingTheme,
  OnboardingThemes,
  PciSigningRequest,
  PciSigningResponse,
  SDKConfig,
  SDKEndpoint,
  TransferInstrument,
  TransferInstrumentInfo,
} from "./types";

export * from "./types";
export { SecurityError } from "./security";

export const DEFAULT_BASE_URL = "https://kyc-test.adyen.com/lem/v2";

/** The (method, path) pairs defined in the Legal Entity Management v2 OpenAPI document. */
export const SDK_ENDPOINTS: readonly SDKEndpoint[] = [
  { method: "POST", path: "/businessLines", operationId: "post-businessLines" },
  { method: "DELETE", path: "/businessLines/{id}", operationId: "delete-businessLines-id" },
  { method: "GET", path: "/businessLines/{id}", operationId: "get-businessLines-id" },
  { method: "PATCH", path: "/businessLines/{id}", operationId: "patch-businessLines-id" },
  { method: "POST", path: "/documents", operationId: "post-documents" },
  { method: "DELETE", path: "/documents/{id}", operationId: "delete-documents-id" },
  { method: "GET", path: "/documents/{id}", operationId: "get-documents-id" },
  { method: "PATCH", path: "/documents/{id}", operationId: "patch-documents-id" },
  { method: "POST", path: "/legalEntities", operationId: "post-legalEntities" },
  { method: "GET", path: "/legalEntities/{id}", operationId: "get-legalEntities-id" },
  { method: "PATCH", path: "/legalEntities/{id}", operationId: "patch-legalEntities-id" },
  { method: "GET", path: "/legalEntities/{id}/businessLines", operationId: "get-legalEntities-id-businessLines" },
  { method: "POST", path: "/legalEntities/{id}/onboardingLinks", operationId: "post-legalEntities-id-onboardingLinks" },
  { method: "GET", path: "/legalEntities/{id}/pciQuestionnaires", operationId: "get-legalEntities-id-pciQuestionnaires" },
  {
    method: "POST",
    path: "/legalEntities/{id}/pciQuestionnaires/generatePciTemplates",
    operationId: "post-legalEntities-id-pciQuestionnaires-generatePciTemplates",
  },
  {
    method: "POST",
    path: "/legalEntities/{id}/pciQuestionnaires/signPciTemplates",
    operationId: "post-legalEntities-id-pciQuestionnaires-signPciTemplates",
  },
  {
    method: "GET",
    path: "/legalEntities/{id}/pciQuestionnaires/{pciid}",
    operationId: "get-legalEntities-id-pciQuestionnaires-pciid",
  },
  { method: "POST", path: "/legalEntities/{id}/termsOfService", operationId: "post-legalEntities-id-termsOfService" },
  {
    method: "PATCH",
    path: "/legalEntities/{id}/termsOfService/{termsofservicedocumentid}",
    operationId: "patch-legalEntities-id-termsOfService-termsofservicedocumentid",
  },
  {
    method: "GET",
    path: "/legalEntities/{id}/termsOfServiceAcceptanceInfos",
    operationId: "get-legalEntities-id-termsOfServiceAcceptanceInfos",
  },
  { method: "GET", path: "/legalEntities/{id}/termsOfServiceStatus", operationId: "get-legalEntities-id-termsOfServiceStatus" },
  { method: "GET", path: "/themes", operationId: "get-themes" },
  { method: "GET", path: "/themes/{id}", operationId: "get-themes-id" },
  { method: "POST", path: "/transferInstruments", operationId: "post-transferInstruments" },
  { method: "DELETE", path: "/transferInstruments/{id}", operationId: "delete-transferInstruments-id" },
  { method: "GET", path: "/transferInstruments/{id}", operationId: "get-transferInstruments-id" },
  { method: "PATCH", path: "/transferInstruments/{id}", operationId: "patch-transferInstruments-id" },
];

export class LegalEntityError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "LegalEntityError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE = new Set([429, 502, 503, 504]);

/** Re-throws hardening failures as SDK errors with a static, secret-free message. */
function guard<T>(run: () => T): T {
  try {
    return run();
  } catch (error) {
    if (error instanceof SecurityError) {
      throw new LegalEntityError(error.message, 0, undefined);
    }
    throw error;
  }
}

/** Strips credential material from a response body before it is attached to an error. */
function sanitizeBody(value: unknown, depth = 0): unknown {
  if (typeof value === "string") return redactSecrets(value);
  if (value === null || typeof value !== "object" || depth > 8) return value;
  if (Array.isArray(value)) return value.map((item) => sanitizeBody(item, depth + 1));
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value)) {
    out[key] = sanitizeBody((value as Record<string, unknown>)[key], depth + 1);
  }
  return out;
}

function joinUrl(base: URL, pathWithQuery: string): string {
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = pathWithQuery.startsWith("/") ? pathWithQuery : `/${pathWithQuery}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new LegalEntityError("URL origin mismatch", 0, undefined);
  }
  return url.toString();
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => guard(() => safePathParam(key, params[key] ?? "")));
}

function buildQuery(query: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) search.set(key, String(value));
  }
  const serialized = search.toString();
  return serialized.length > 0 ? `?${serialized}` : "";
}

export interface RequestOptions {
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string | undefined>;
  body?: unknown;
}

export class LegalEntityClient {
  private readonly cfg: SDKConfig;
  private readonly getAccessToken: (() => Promise<string>) | null;

  constructor(config: SDKConfig = {}) {
    this.cfg = config;
    this.getAccessToken = config.tokenProvider ? createSingleFlight(config.tokenProvider) : null;
  }

  private async request<T>(method: string, template: string, options: RequestOptions = {}): Promise<T> {
    const fetchFn = this.cfg.fetch ?? globalThis.fetch;
    const maxRetries = this.cfg.maxRetries ?? 2;
    const baseDelayMs = this.cfg.baseDelayMs ?? 50;
    const timeoutMs = this.cfg.timeoutMs ?? 15_000;
    const path = fillPath(template, options.pathParams ?? {});
    const base = guard(() => assertSafeBaseUrl(this.cfg.baseUrl ?? DEFAULT_BASE_URL, this.cfg.allowedHosts));
    const url = joinUrl(base, `${path}${buildQuery(options.query ?? {})}`);
    if (options.body !== undefined) guard(() => assertSafePayload(options.body));

    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.cfg.headers ?? {})) {
        headers.set(...guard(() => safeHeader(key, value)));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        if (value !== undefined) headers.set(...guard(() => safeHeader(key, value)));
      }
      if (this.cfg.apiKey) {
        headers.set(...guard(() => safeHeader("X-API-Key", this.cfg.apiKey ?? "")));
      } else if (this.cfg.basicAuth) {
        headers.set(...guard(() => safeHeader("Authorization", `Basic ${btoa(this.cfg.basicAuth ?? "")}`)));
      } else if (this.getAccessToken) {
        const token = await this.getAccessToken();
        headers.set(...guard(() => safeHeader("Authorization", `Bearer ${token}`)));
      }
      let payload: string | undefined;
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(options.body);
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
              throw new LegalEntityError(
                `Malformed JSON response (${response.status})`,
                response.status,
                redactSecrets(text)
              );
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
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
        throw new LegalEntityError(`HTTP ${response.status}`, response.status, sanitizeBody(parsed));
      } catch (error) {
        lastError = error;
        if (error instanceof LegalEntityError && error.status !== 0 && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < maxRetries) {
          await new Promise((resolve) => setTimeout(resolve, baseDelayMs * (attempt + 1)));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Create a business line. `POST /businessLines` */
  createBusinessLine(body: BusinessLineInfo): Promise<BusinessLine> {
    return this.request<BusinessLine>("POST", "/businessLines", { body });
  }

  /** Delete a business line. `DELETE /businessLines/{id}` */
  deleteBusinessLine(id: string): Promise<void> {
    return this.request<void>("DELETE", "/businessLines/{id}", { pathParams: { id } });
  }

  /** Get a business line. `GET /businessLines/{id}` */
  getBusinessLine(id: string): Promise<BusinessLine> {
    return this.request<BusinessLine>("GET", "/businessLines/{id}", { pathParams: { id } });
  }

  /** Update a business line. `PATCH /businessLines/{id}` */
  updateBusinessLine(id: string, body: BusinessLineInfoUpdate): Promise<BusinessLine> {
    return this.request<BusinessLine>("PATCH", "/businessLines/{id}", { pathParams: { id }, body });
  }

  /** Upload a document for verification checks. `POST /documents` */
  uploadDocumentForVerificationChecks(body: Document, requestedVerificationCode?: string): Promise<Document> {
    return this.request<Document>("POST", "/documents", {
      body,
      headers: { "x-requested-verification-code": requestedVerificationCode },
    });
  }

  /** Delete a document. `DELETE /documents/{id}` */
  deleteDocument(id: string): Promise<void> {
    return this.request<void>("DELETE", "/documents/{id}", { pathParams: { id } });
  }

  /** Get a document. `GET /documents/{id}` */
  getDocument(id: string, skipContent?: boolean): Promise<Document> {
    return this.request<Document>("GET", "/documents/{id}", {
      pathParams: { id },
      query: { skipContent },
    });
  }

  /** Update a document. `PATCH /documents/{id}` */
  updateDocument(id: string, body: Document, requestedVerificationCode?: string): Promise<Document> {
    return this.request<Document>("PATCH", "/documents/{id}", {
      pathParams: { id },
      body,
      headers: { "x-requested-verification-code": requestedVerificationCode },
    });
  }

  /** Create a legal entity. `POST /legalEntities` */
  createLegalEntity(body: LegalEntityInfoRequiredType, requestedVerificationCode?: string): Promise<LegalEntity> {
    return this.request<LegalEntity>("POST", "/legalEntities", {
      body,
      headers: { "x-requested-verification-code": requestedVerificationCode },
    });
  }

  /** Get a legal entity. `GET /legalEntities/{id}` */
  getLegalEntity(id: string): Promise<LegalEntity> {
    return this.request<LegalEntity>("GET", "/legalEntities/{id}", { pathParams: { id } });
  }

  /** Update a legal entity. `PATCH /legalEntities/{id}` */
  updateLegalEntity(id: string, body: LegalEntityInfo, requestedVerificationCode?: string): Promise<LegalEntity> {
    return this.request<LegalEntity>("PATCH", "/legalEntities/{id}", {
      pathParams: { id },
      body,
      headers: { "x-requested-verification-code": requestedVerificationCode },
    });
  }

  /** Get all business lines under a legal entity. `GET /legalEntities/{id}/businessLines` */
  getAllBusinessLinesUnderLegalEntity(id: string): Promise<BusinessLines> {
    return this.request<BusinessLines>("GET", "/legalEntities/{id}/businessLines", { pathParams: { id } });
  }

  /** Get a link to an Adyen-hosted onboarding page. `POST /legalEntities/{id}/onboardingLinks` */
  getLinkToAdyenhostedOnboardingPage(id: string, body: OnboardingLinkInfo): Promise<OnboardingLink> {
    return this.request<OnboardingLink>("POST", "/legalEntities/{id}/onboardingLinks", {
      pathParams: { id },
      body,
    });
  }

  /** Get PCI questionnaire details. `GET /legalEntities/{id}/pciQuestionnaires` */
  getPciQuestionnaireDetails(id: string): Promise<GetPciQuestionnaireInfosResponse> {
    return this.request<GetPciQuestionnaireInfosResponse>("GET", "/legalEntities/{id}/pciQuestionnaires", {
      pathParams: { id },
    });
  }

  /** Generate PCI questionnaire. `POST /legalEntities/{id}/pciQuestionnaires/generatePciTemplates` */
  generatePciQuestionnaire(id: string, body: GeneratePciDescriptionRequest): Promise<GeneratePciDescriptionResponse> {
    return this.request<GeneratePciDescriptionResponse>(
      "POST",
      "/legalEntities/{id}/pciQuestionnaires/generatePciTemplates",
      { pathParams: { id }, body }
    );
  }

  /** Sign PCI questionnaire. `POST /legalEntities/{id}/pciQuestionnaires/signPciTemplates` */
  signPciQuestionnaire(id: string, body: PciSigningRequest): Promise<PciSigningResponse> {
    return this.request<PciSigningResponse>("POST", "/legalEntities/{id}/pciQuestionnaires/signPciTemplates", {
      pathParams: { id },
      body,
    });
  }

  /** Get PCI questionnaire. `GET /legalEntities/{id}/pciQuestionnaires/{pciid}` */
  getPciQuestionnaire(id: string, pciid: string): Promise<GetPciQuestionnaireResponse> {
    return this.request<GetPciQuestionnaireResponse>("GET", "/legalEntities/{id}/pciQuestionnaires/{pciid}", {
      pathParams: { id, pciid },
    });
  }

  /** Get Terms of Service document. `POST /legalEntities/{id}/termsOfService` */
  getTermsOfServiceDocument(
    id: string,
    body: GetTermsOfServiceDocumentRequest
  ): Promise<GetTermsOfServiceDocumentResponse> {
    return this.request<GetTermsOfServiceDocumentResponse>("POST", "/legalEntities/{id}/termsOfService", {
      pathParams: { id },
      body,
    });
  }

  /** Accept Terms of Service. `PATCH /legalEntities/{id}/termsOfService/{termsofservicedocumentid}` */
  acceptTermsOfService(
    id: string,
    termsofservicedocumentid: string,
    body: AcceptTermsOfServiceRequest
  ): Promise<AcceptTermsOfServiceResponse> {
    return this.request<AcceptTermsOfServiceResponse>(
      "PATCH",
      "/legalEntities/{id}/termsOfService/{termsofservicedocumentid}",
      { pathParams: { id, termsofservicedocumentid }, body }
    );
  }

  /** Get Terms of Service information for a legal entity. `GET /legalEntities/{id}/termsOfServiceAcceptanceInfos` */
  getTermsOfServiceInformationForLegalEntity(id: string): Promise<GetTermsOfServiceAcceptanceInfosResponse> {
    return this.request<GetTermsOfServiceAcceptanceInfosResponse>(
      "GET",
      "/legalEntities/{id}/termsOfServiceAcceptanceInfos",
      { pathParams: { id } }
    );
  }

  /** Get Terms of Service status. `GET /legalEntities/{id}/termsOfServiceStatus` */
  getTermsOfServiceStatus(id: string): Promise<CalculateTermsOfServiceStatusResponse> {
    return this.request<CalculateTermsOfServiceStatusResponse>("GET", "/legalEntities/{id}/termsOfServiceStatus", {
      pathParams: { id },
    });
  }

  /** Get a list of hosted onboarding page themes. `GET /themes` */
  listHostedOnboardingPageThemes(): Promise<OnboardingThemes> {
    return this.request<OnboardingThemes>("GET", "/themes");
  }

  /** Get an onboarding link theme. `GET /themes/{id}` */
  getOnboardingLinkTheme(id: string): Promise<OnboardingTheme> {
    return this.request<OnboardingTheme>("GET", "/themes/{id}", { pathParams: { id } });
  }

  /** Create a transfer instrument. `POST /transferInstruments` */
  createTransferInstrument(body: TransferInstrumentInfo, requestedVerificationCode?: string): Promise<TransferInstrument> {
    return this.request<TransferInstrument>("POST", "/transferInstruments", {
      body,
      headers: { "x-requested-verification-code": requestedVerificationCode },
    });
  }

  /** Delete a transfer instrument. `DELETE /transferInstruments/{id}` */
  deleteTransferInstrument(id: string): Promise<void> {
    return this.request<void>("DELETE", "/transferInstruments/{id}", { pathParams: { id } });
  }

  /** Get a transfer instrument. `GET /transferInstruments/{id}` */
  getTransferInstrument(id: string): Promise<TransferInstrument> {
    return this.request<TransferInstrument>("GET", "/transferInstruments/{id}", { pathParams: { id } });
  }

  /** Update a transfer instrument. `PATCH /transferInstruments/{id}` */
  updateTransferInstrument(
    id: string,
    body: TransferInstrumentInfo,
    requestedVerificationCode?: string
  ): Promise<TransferInstrument> {
    return this.request<TransferInstrument>("PATCH", "/transferInstruments/{id}", {
      pathParams: { id },
      body,
      headers: { "x-requested-verification-code": requestedVerificationCode },
    });
  }
}

export function createClient(config: SDKConfig = {}): LegalEntityClient {
  return new LegalEntityClient(config);
}
