/**
 * Zero-dependency TypeScript SDK for the Adyen Legal Entity Management API (v3).
 * Uses only Web Standards: fetch, URL, Headers, URLSearchParams, AbortController.
 *
 * The type-only surface lives in `./types` and is re-exported here, so the
 * runtime bundle stays as small as possible.
 */
import type {
  AcceptTermsOfServiceRequest,
  AcceptTermsOfServiceResponse,
  BusinessLine,
  BusinessLineInfo,
  BusinessLineInfoUpdate,
  BusinessLines,
  CalculateTermsOfServiceStatusResponse,
  DataReviewConfirmationResponse,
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
  RequestOptions,
  SDKConfig,
  SDKEndpoint,
  TransferInstrument,
  TransferInstrumentInfo,
  VerificationErrors,
} from "./types";

export type * from "./types";

export const DEFAULT_BASE_URL = "https://kyc-test.adyen.com/lem/v3";

/** Compact route table: one `[method, path]` pair per OpenAPI operation. */
const ROUTES = [
  ["POST", "/businessLines"], // 0
  ["DELETE", "/businessLines/{id}"], // 1
  ["GET", "/businessLines/{id}"], // 2
  ["PATCH", "/businessLines/{id}"], // 3
  ["POST", "/documents"], // 4
  ["DELETE", "/documents/{id}"], // 5
  ["GET", "/documents/{id}"], // 6
  ["PATCH", "/documents/{id}"], // 7
  ["POST", "/legalEntities"], // 8
  ["GET", "/legalEntities/{id}"], // 9
  ["PATCH", "/legalEntities/{id}"], // 10
  ["GET", "/legalEntities/{id}/businessLines"], // 11
  ["POST", "/legalEntities/{id}/checkVerificationErrors"], // 12
  ["POST", "/legalEntities/{id}/confirmDataReview"], // 13
  ["POST", "/legalEntities/{id}/onboardingLinks"], // 14
  ["GET", "/legalEntities/{id}/pciQuestionnaires"], // 15
  ["POST", "/legalEntities/{id}/pciQuestionnaires/generatePciTemplates"], // 16
  ["POST", "/legalEntities/{id}/pciQuestionnaires/signPciTemplates"], // 17
  ["GET", "/legalEntities/{id}/pciQuestionnaires/{pciid}"], // 18
  ["POST", "/legalEntities/{id}/termsOfService"], // 19
  ["PATCH", "/legalEntities/{id}/termsOfService/{termsofservicedocumentid}"], // 20
  ["GET", "/legalEntities/{id}/termsOfServiceAcceptanceInfos"], // 21
  ["GET", "/legalEntities/{id}/termsOfServiceStatus"], // 22
  ["GET", "/themes"], // 23
  ["GET", "/themes/{id}"], // 24
  ["POST", "/transferInstruments"], // 25
  ["DELETE", "/transferInstruments/{id}"], // 26
  ["GET", "/transferInstruments/{id}"], // 27
  ["PATCH", "/transferInstruments/{id}"], // 28
] as const satisfies readonly (readonly [string, string])[];

/** The (method, path) pairs of the Legal Entity Management OpenAPI document. */
export const SDK_ENDPOINTS: readonly SDKEndpoint[] = ROUTES.map(([method, path]) => ({
  method,
  path,
  operationId: method.toLowerCase() + path.replace(/[/{}]/g, "-"),
}));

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

const isRetryable = (status: number): boolean => status === 429 || (status > 501 && status < 505);

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function headerValue(value: string, name: string): string {
  if (/[\r\n]/.test(value)) {
    throw new LegalEntityError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function joinUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new LegalEntityError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${prefix}${path.startsWith("/") ? path : `/${path}`}`);
  if (url.origin !== base.origin) {
    throw new LegalEntityError("URL origin mismatch", 0, undefined);
  }
  return url.toString();
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new LegalEntityError(`Missing path parameter: ${key}`, 0, undefined);
    }
    return encodeURIComponent(value);
  });
}

function buildQuery(query: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) search.set(key, String(value));
  }
  const serialized = search.toString();
  return serialized.length > 0 ? `?${serialized}` : "";
}

export class LegalEntityClient {
  private readonly cfg: SDKConfig;

  constructor(config: SDKConfig = {}) {
    this.cfg = config;
  }

  private async request<T>(route: number, options: RequestOptions = {}): Promise<T> {
    const { cfg } = this;
    const [method, template] = ROUTES[route] ?? ROUTES[0];
    const fetchFn = cfg.fetch ?? globalThis.fetch;
    const maxRetries = cfg.maxRetries ?? 2;
    const baseDelayMs = cfg.baseDelayMs ?? 50;
    const timeoutMs = cfg.timeoutMs ?? 15_000;
    const path = fillPath(template, options.pathParams ?? {});
    const url = joinUrl(cfg.baseUrl ?? DEFAULT_BASE_URL, `${path}${buildQuery(options.query ?? {})}`);

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(cfg.headers ?? {})) {
        headers.set(key, headerValue(value, key));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        if (value !== undefined) headers.set(key, headerValue(value, key));
      }
      if (cfg.apiKey) {
        headers.set("X-API-Key", headerValue(cfg.apiKey, "X-API-Key"));
      } else if (cfg.basicAuth) {
        headers.set("Authorization", headerValue(`Basic ${btoa(cfg.basicAuth)}`, "Authorization"));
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
              throw new LegalEntityError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (isRetryable(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await wait(retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1));
          continue;
        }
        throw new LegalEntityError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        const fatal =
          error instanceof LegalEntityError && error.status !== 0 && error.status < 500 && error.status !== 429;
        if (fatal || attempt >= maxRetries) {
          throw error;
        }
        await wait(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
      }
    }
    throw new LegalEntityError("Request retries exhausted", 0, undefined);
  }

  /** Create a business line. `POST /businessLines` */
  createBusinessLine(body: BusinessLineInfo): Promise<BusinessLine> {
    return this.request<BusinessLine>(0, { body });
  }

  /** Delete a business line. `DELETE /businessLines/{id}` */
  deleteBusinessLine(id: string): Promise<void> {
    return this.request<void>(1, { pathParams: { id } });
  }

  /** Get a business line. `GET /businessLines/{id}` */
  getBusinessLine(id: string): Promise<BusinessLine> {
    return this.request<BusinessLine>(2, { pathParams: { id } });
  }

  /** Update a business line. `PATCH /businessLines/{id}` */
  updateBusinessLine(id: string, body: BusinessLineInfoUpdate): Promise<BusinessLine> {
    return this.request<BusinessLine>(3, { pathParams: { id }, body });
  }

  /** Upload a document for verification checks. `POST /documents` */
  uploadDocumentForVerificationChecks(body: Document, requestedVerificationCode?: string): Promise<Document> {
    return this.request<Document>(4, {
      body,
      headers: { "x-requested-verification-code": requestedVerificationCode },
    });
  }

  /** Delete a document. `DELETE /documents/{id}` */
  deleteDocument(id: string): Promise<void> {
    return this.request<void>(5, { pathParams: { id } });
  }

  /** Get a document. `GET /documents/{id}` */
  getDocument(id: string, skipContent?: boolean): Promise<Document> {
    return this.request<Document>(6, { pathParams: { id }, query: { skipContent } });
  }

  /** Update a document. `PATCH /documents/{id}` */
  updateDocument(id: string, body: Document, requestedVerificationCode?: string): Promise<Document> {
    return this.request<Document>(7, {
      pathParams: { id },
      body,
      headers: { "x-requested-verification-code": requestedVerificationCode },
    });
  }

  /** Create a legal entity. `POST /legalEntities` */
  createLegalEntity(body: LegalEntityInfoRequiredType, requestedVerificationCode?: string): Promise<LegalEntity> {
    return this.request<LegalEntity>(8, {
      body,
      headers: { "x-requested-verification-code": requestedVerificationCode },
    });
  }

  /** Get a legal entity. `GET /legalEntities/{id}` */
  getLegalEntity(id: string): Promise<LegalEntity> {
    return this.request<LegalEntity>(9, { pathParams: { id } });
  }

  /** Update a legal entity. `PATCH /legalEntities/{id}` */
  updateLegalEntity(id: string, body: LegalEntityInfo, requestedVerificationCode?: string): Promise<LegalEntity> {
    return this.request<LegalEntity>(10, {
      pathParams: { id },
      body,
      headers: { "x-requested-verification-code": requestedVerificationCode },
    });
  }

  /** Get all business lines under a legal entity. `GET /legalEntities/{id}/businessLines` */
  getAllBusinessLinesUnderLegalEntity(id: string): Promise<BusinessLines> {
    return this.request<BusinessLines>(11, { pathParams: { id } });
  }

  /** Check a legal entity's verification errors. `POST /legalEntities/{id}/checkVerificationErrors` */
  checkLegalEntitysVerificationErrors(id: string): Promise<VerificationErrors> {
    return this.request<VerificationErrors>(12, { pathParams: { id } });
  }

  /** Confirm data review. `POST /legalEntities/{id}/confirmDataReview` */
  confirmDataReview(id: string): Promise<DataReviewConfirmationResponse> {
    return this.request<DataReviewConfirmationResponse>(13, { pathParams: { id } });
  }

  /** Get a link to an Adyen-hosted onboarding page. `POST /legalEntities/{id}/onboardingLinks` */
  getLinkToAdyenhostedOnboardingPage(id: string, body: OnboardingLinkInfo): Promise<OnboardingLink> {
    return this.request<OnboardingLink>(14, { pathParams: { id }, body });
  }

  /** Get PCI questionnaire details. `GET /legalEntities/{id}/pciQuestionnaires` */
  getPciQuestionnaireDetails(id: string): Promise<GetPciQuestionnaireInfosResponse> {
    return this.request<GetPciQuestionnaireInfosResponse>(15, { pathParams: { id } });
  }

  /** Generate PCI questionnaire. `POST /legalEntities/{id}/pciQuestionnaires/generatePciTemplates` */
  generatePciQuestionnaire(id: string, body: GeneratePciDescriptionRequest): Promise<GeneratePciDescriptionResponse> {
    return this.request<GeneratePciDescriptionResponse>(16, { pathParams: { id }, body });
  }

  /** Sign PCI questionnaire. `POST /legalEntities/{id}/pciQuestionnaires/signPciTemplates` */
  signPciQuestionnaire(id: string, body: PciSigningRequest): Promise<PciSigningResponse> {
    return this.request<PciSigningResponse>(17, { pathParams: { id }, body });
  }

  /** Get PCI questionnaire. `GET /legalEntities/{id}/pciQuestionnaires/{pciid}` */
  getPciQuestionnaire(id: string, pciid: string): Promise<GetPciQuestionnaireResponse> {
    return this.request<GetPciQuestionnaireResponse>(18, { pathParams: { id, pciid } });
  }

  /** Get Terms of Service document. `POST /legalEntities/{id}/termsOfService` */
  getTermsOfServiceDocument(id: string, body: GetTermsOfServiceDocumentRequest): Promise<GetTermsOfServiceDocumentResponse> {
    return this.request<GetTermsOfServiceDocumentResponse>(19, { pathParams: { id }, body });
  }

  /** Accept Terms of Service. `PATCH /legalEntities/{id}/termsOfService/{termsofservicedocumentid}` */
  acceptTermsOfService(
    id: string,
    termsofservicedocumentid: string,
    body: AcceptTermsOfServiceRequest
  ): Promise<AcceptTermsOfServiceResponse> {
    return this.request<AcceptTermsOfServiceResponse>(20, { pathParams: { id, termsofservicedocumentid }, body });
  }

  /** Get Terms of Service information for a legal entity. `GET /legalEntities/{id}/termsOfServiceAcceptanceInfos` */
  getTermsOfServiceInformationForLegalEntity(id: string): Promise<GetTermsOfServiceAcceptanceInfosResponse> {
    return this.request<GetTermsOfServiceAcceptanceInfosResponse>(21, { pathParams: { id } });
  }

  /** Get Terms of Service status. `GET /legalEntities/{id}/termsOfServiceStatus` */
  getTermsOfServiceStatus(id: string): Promise<CalculateTermsOfServiceStatusResponse> {
    return this.request<CalculateTermsOfServiceStatusResponse>(22, { pathParams: { id } });
  }

  /** Get a list of hosted onboarding page themes. `GET /themes` */
  listHostedOnboardingPageThemes(): Promise<OnboardingThemes> {
    return this.request<OnboardingThemes>(23);
  }

  /** Get an onboarding link theme. `GET /themes/{id}` */
  getOnboardingLinkTheme(id: string): Promise<OnboardingTheme> {
    return this.request<OnboardingTheme>(24, { pathParams: { id } });
  }

  /** Create a transfer instrument. `POST /transferInstruments` */
  createTransferInstrument(body: TransferInstrumentInfo, requestedVerificationCode?: string): Promise<TransferInstrument> {
    return this.request<TransferInstrument>(25, {
      body,
      headers: { "x-requested-verification-code": requestedVerificationCode },
    });
  }

  /** Delete a transfer instrument. `DELETE /transferInstruments/{id}` */
  deleteTransferInstrument(id: string): Promise<void> {
    return this.request<void>(26, { pathParams: { id } });
  }

  /** Get a transfer instrument. `GET /transferInstruments/{id}` */
  getTransferInstrument(id: string): Promise<TransferInstrument> {
    return this.request<TransferInstrument>(27, { pathParams: { id } });
  }

  /** Update a transfer instrument. `PATCH /transferInstruments/{id}` */
  updateTransferInstrument(
    id: string,
    body: TransferInstrumentInfo,
    requestedVerificationCode?: string
  ): Promise<TransferInstrument> {
    return this.request<TransferInstrument>(28, {
      pathParams: { id },
      body,
      headers: { "x-requested-verification-code": requestedVerificationCode },
    });
  }
}

export function createClient(config: SDKConfig = {}): LegalEntityClient {
  return new LegalEntityClient(config);
}
