/**
 * Zero-dependency TypeScript SDK for the Frankie Financial compliance API
 * (`apisguru-apis-frankiefinancial.io-1.5.3-swagger`).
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
  { method: "POST", path: "/business/international/profile", operationId: "InternationalBusinessProfile" },
  { method: "POST", path: "/business/international/search", operationId: "InternationalBusinessSearch" },
  { method: "POST", path: "/business/ownership/query", operationId: "BusinessOwnershipQuery" },
  { method: "POST", path: "/business/reports", operationId: "RunBusinessReports" },
  { method: "POST", path: "/business/{entityId}/verify", operationId: "CheckOrganisation" },
  { method: "POST", path: "/document", operationId: "CreateDocument" },
  { method: "POST", path: "/document/new/compare", operationId: "CompareDocument" },
  { method: "POST", path: "/document/new/scan", operationId: "CreateScanDocument" },
  {
    method: "POST",
    path: "/document/new/utility/process/compare",
    operationId: "CreateProcessIndustryUtilityDocument",
  },
  { method: "POST", path: "/document/new/verify", operationId: "VerifyDocument" },
  { method: "POST", path: "/document/search", operationId: "SearchDocument" },
  { method: "DELETE", path: "/document/{documentId}", operationId: "DeleteDocument" },
  { method: "GET", path: "/document/{documentId}", operationId: "QueryDocument" },
  { method: "POST", path: "/document/{documentId}", operationId: "UpdateDocument" },
  { method: "GET", path: "/document/{documentId}/checks", operationId: "QueryDocumentChecks" },
  { method: "POST", path: "/document/{documentId}/compare", operationId: "UpdateCompareDocument" },
  { method: "GET", path: "/document/{documentId}/full", operationId: "QueryDocumentFull" },
  { method: "POST", path: "/document/{documentId}/scan", operationId: "UpdateScanDocument" },
  {
    method: "POST",
    path: "/document/{documentId}/utility/process/compare",
    operationId: "UpdateProcessIndustryUtilityDocument",
  },
  {
    method: "POST",
    path: "/document/{documentId}/utility/process/consent",
    operationId: "UpdateProcessIndustryUtilityDocumentConsent",
  },
  {
    method: "POST",
    path: "/document/{documentId}/utility/process/switch",
    operationId: "UpdateProcessIndustryUtilityDocumentSwitch",
  },
  { method: "POST", path: "/document/{documentId}/verify", operationId: "UpdateVerifyDocument" },
  { method: "POST", path: "/entity", operationId: "CreateEntity" },
  { method: "POST", path: "/entity/new/idvalidate/getToken", operationId: "CreateEntityGetIDVToken" },
  { method: "POST", path: "/entity/new/verify/pushToMobile", operationId: "CreateCheckEntityPushToMobile" },
  { method: "POST", path: "/entity/new/verify/{checkType}/{resultLevel}", operationId: "CreateCheckEntity" },
  { method: "POST", path: "/entity/search", operationId: "SearchEntity" },
  { method: "DELETE", path: "/entity/{entityId}", operationId: "DeleteEntity" },
  { method: "GET", path: "/entity/{entityId}", operationId: "QueryEntity" },
  { method: "POST", path: "/entity/{entityId}", operationId: "UpdateEntity" },
  { method: "POST", path: "/entity/{entityId}/check/{checkId}/{checkClass}", operationId: "UpdateCheckClassResults" },
  {
    method: "POST",
    path: "/entity/{entityId}/check/{checkId}/{checkClass}/{checkClassId}",
    operationId: "UpdateCheckClassResult",
  },
  { method: "GET", path: "/entity/{entityId}/checks", operationId: "QueryEntityChecks" },
  { method: "POST", path: "/entity/{entityId}/flag/blacklist", operationId: "BlacklistEntity" },
  { method: "POST", path: "/entity/{entityId}/flag/duplicate/{otherId}", operationId: "FlagDuplicateEntity" },
  { method: "POST", path: "/entity/{entityId}/flag/monitor", operationId: "EntityMonitoring" },
  { method: "POST", path: "/entity/{entityId}/flag/watchlist", operationId: "WatchlistEntity" },
  { method: "GET", path: "/entity/{entityId}/full", operationId: "QueryEntityFull" },
  { method: "POST", path: "/entity/{entityId}/idvalidate/getToken", operationId: "UpdateEntityGetIDVToken" },
  { method: "POST", path: "/entity/{entityId}/idvalidate/initProcess", operationId: "UpdateEntityInitIDVProcess" },
  { method: "POST", path: "/entity/{entityId}/status", operationId: "UpdateEntityState" },
  { method: "POST", path: "/entity/{entityId}/verify/pushToMobile", operationId: "UpdateCheckEntityPushToMobile" },
  {
    method: "POST",
    path: "/entity/{entityId}/verify/{checkType}/{resultLevel}",
    operationId: "UpdateCheckEntity",
  },
  { method: "GET", path: "/retrieve/response/{requestId}", operationId: "RetrieveResult" },
  { method: "GET", path: "/ruok", operationId: "StatusCheck" },
  { method: "POST", path: "/your/configured/path/{requestId}", operationId: "notifyResult" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A JSON object returned by the API. */
export type ApiResult = Record<string, unknown>;

/** A JSON request payload. */
export type RequestBody = Record<string, unknown>;

/** Value accepted as a single query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string map. Array values are serialised comma separated (explode=false). */
export type QueryValues = Record<string, QueryValue | readonly (string | number)[]>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent in the `api_key` header. */
  apiKey?: string;
  /** Default `X-Frankie-CustomerID` header value. */
  customerId?: string;
  /** Default `X-Frankie-CustomerChildID` header value. */
  customerChildId?: string;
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
  customerId?: string;
  customerChildId?: string;
  background?: boolean;
}

/** Params accepted by the business ownership and organisation check calls. */
export type BusinessOwnershipParams = {
  checkType?: string | readonly string[];
  entityCategories?: readonly string[];
  resultLevel?: "summary" | "full";
  validation?: "on" | "off" | "only" | "acn";
  generateReport?: string;
  includeHistorical?: boolean;
  onlyProfile?: boolean;
};

/** Params accepted by the organisation verify call. */
export type BusinessCheckParams = {
  checkType?: string | readonly string[];
  entityCategories?: readonly string[];
  resultLevel?: "summary" | "full";
  generateReport?: string;
};

/** Params accepted by the business reports call. */
export type BusinessReportsParams = {
  reportTypes: string;
};

/** Params accepted by the utility comparison calls. */
export type UtilityCompareParams = {
  planLimit?: number;
};

/** Params accepted by update calls that can disable result invalidation. */
export type UpdateFlagsParams = {
  noInvalidate?: boolean;
};

/** Params accepted by the check-class result update calls. */
export type CheckClassParams = {
  status: string;
  undo?: boolean;
};

/** Params accepted by the entity checks query. */
export type EntityChecksParams = {
  alldata?: boolean;
};

/** Params accepted by the blacklist flag call. */
export type BlacklistParams = {
  set: boolean;
  reason?: string;
  blockedBy?: string;
  attribute?: string;
  originalId?: string;
};

/** Params accepted by the duplicate flag call. */
export type SetFlagParams = {
  set: boolean;
};

/** Params accepted by the watchlist flag call. */
export type WatchlistParams = {
  set: boolean;
  reason?: string;
  comment?: string;
};

/** Params accepted by the entity status call. */
export type EntityStatusParams = {
  set?: "wait" | "fail" | "archived" | "clear" | "inactive";
  risk?: "low" | "medium" | "high" | "unacceptable" | "significant";
  comment?: string;
};

/** Params accepted by the push-to-mobile calls. */
export type PushToMobileParams = {
  nopush?: boolean;
  phase?: number;
};

/** Params accepted by the entity verify call. */
export type EntityVerifyParams = {
  force?: boolean;
  noInvalidate?: boolean;
};

/** Params accepted by the response retrieval call. */
export type RetrieveParams = {
  payload?: "string" | "object";
};

/** Params accepted by the status call. */
export type StatusParams = {
  askingNicely?: boolean;
};

/** Payload returned by `GET /ruok`. */
export interface PuppyStatus {
  puppy: boolean;
  commit?: string;
  [key: string]: unknown;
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

const DEFAULT_BASE_URL = "https://api.demo.frankiefinancial.io/compliance/v1.2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface CallParams {
  path?: Record<string, string | number>;
  query?: QueryValues;
  body?: unknown;
}

function sanitizeHeaderValue(name: string, value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid character in header value for ${name}`);
  }
  return value;
}

function safePathSegment(key: string, value: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[\\/]/.test(value) || /[\u0000-\u001f]/.test(value)) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return safePathSegment(key, String(value));
  });
}

function appendQuery(url: URL, query: QueryValues): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) {
      continue;
    }
    const text = typeof value === "object" ? value.join(",") : String(value);
    if (text.length === 0) {
      continue;
    }
    url.searchParams.set(key, text);
  }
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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Frankie Financial compliance API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY, customerId: "..." });
 * const status = await client.statusCheck({ askingNicely: true });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly customerId: string | undefined;
  private readonly customerChildId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.customerId = options.customerId;
    this.customerChildId = options.customerChildId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryValues): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (query) {
      appendQuery(url, query);
    }
    return url;
  }

  /** `GET /ruok` — service status check. */
  statusCheck(params: StatusParams = {}, options: RequestOptions = {}): Promise<PuppyStatus> {
    return this.call<PuppyStatus>("GET", "/ruok", { query: { askingNicely: params.askingNicely } }, options);
  }

  /** `GET /retrieve/response/{requestId}` — (re)retrieve a previous response. */
  retrieveResult(
    requestId: string,
    params: RetrieveParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "GET",
      "/retrieve/response/{requestId}",
      { path: { requestId }, query: { payload: params.payload } },
      options
    );
  }

  /** `POST /your/configured/path/{requestId}` — push notification payload receiver. */
  notifyResult(requestId: string, body?: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/your/configured/path/{requestId}", { path: { requestId }, body }, options);
  }

  /** `POST /business/international/profile` — retrieve an international business profile. */
  internationalBusinessProfile(body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/business/international/profile", { body }, options);
  }

  /** `POST /business/international/search` — search international business registers. */
  internationalBusinessSearch(body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/business/international/search", { body }, options);
  }

  /** `POST /business/ownership/query` — create a business entity and query its UBOs (AUS). */
  businessOwnershipQuery(
    body: RequestBody,
    params: BusinessOwnershipParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/business/ownership/query",
      {
        body,
        query: {
          checkType: params.checkType,
          entityCategories: params.entityCategories,
          resultLevel: params.resultLevel,
          validation: params.validation,
          generateReport: params.generateReport,
          includeHistorical: params.includeHistorical,
          onlyProfile: params.onlyProfile,
        },
      },
      options
    );
  }

  /** `POST /business/reports` — run reports against an organisation entity (AUS). */
  runBusinessReports(
    body: RequestBody,
    params: BusinessReportsParams,
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/business/reports",
      { body, query: { reportTypes: params.reportTypes } },
      options
    );
  }

  /** `POST /business/{entityId}/verify` — run KYC/AML checks on an organisation. */
  checkOrganisation(
    entityId: string,
    params: BusinessCheckParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/business/{entityId}/verify",
      {
        path: { entityId },
        query: {
          checkType: params.checkType,
          entityCategories: params.entityCategories,
          resultLevel: params.resultLevel,
          generateReport: params.generateReport,
        },
      },
      options
    );
  }

  /** `POST /document` — create a new document object. */
  createDocument(body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/document", { body }, options);
  }

  /** `POST /document/new/compare` — create a document and compare it to another. */
  compareDocument(body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/document/new/compare", { body }, options);
  }

  /** `POST /document/new/scan` — create and OCR scan a document. */
  createScanDocument(body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/document/new/scan", { body }, options);
  }

  /** `POST /document/new/utility/process/compare` — create a document and compare utility plans. */
  createProcessIndustryUtilityDocument(
    body: RequestBody,
    params: UtilityCompareParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/document/new/utility/process/compare",
      { body, query: { planLimit: params.planLimit } },
      options
    );
  }

  /** `POST /document/new/verify` — create and verify a document. */
  verifyDocument(body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/document/new/verify", { body }, options);
  }

  /** `POST /document/search` — search for an existing document. */
  searchDocument(body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/document/search", { body }, options);
  }

  /** `DELETE /document/{documentId}` — delete a document. */
  deleteDocument(documentId: string, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("DELETE", "/document/{documentId}", { path: { documentId } }, options);
  }

  /** `GET /document/{documentId}` — retrieve document details. */
  queryDocument(documentId: string, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("GET", "/document/{documentId}", { path: { documentId } }, options);
  }

  /** `POST /document/{documentId}` — update an existing document. */
  updateDocument(
    documentId: string,
    body: RequestBody,
    params: UpdateFlagsParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/document/{documentId}",
      { path: { documentId }, body, query: { noInvalidate: params.noInvalidate } },
      options
    );
  }

  /** `GET /document/{documentId}/checks` — retrieve document verification check details. */
  queryDocumentChecks(documentId: string, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("GET", "/document/{documentId}/checks", { path: { documentId } }, options);
  }

  /** `POST /document/{documentId}/compare` — compare a document to an original. */
  updateCompareDocument(documentId: string, body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/document/{documentId}/compare", { path: { documentId }, body }, options);
  }

  /** `GET /document/{documentId}/full` — retrieve a document and its scan data. */
  queryDocumentFull(documentId: string, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("GET", "/document/{documentId}/full", { path: { documentId } }, options);
  }

  /** `POST /document/{documentId}/scan` — update and OCR scan a document. */
  updateScanDocument(documentId: string, body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/document/{documentId}/scan", { path: { documentId }, body }, options);
  }

  /** `POST /document/{documentId}/utility/process/compare` — update a document and compare utility plans. */
  updateProcessIndustryUtilityDocument(
    documentId: string,
    body: RequestBody,
    params: UtilityCompareParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/document/{documentId}/utility/process/compare",
      { path: { documentId }, body, query: { planLimit: params.planLimit } },
      options
    );
  }

  /** `POST /document/{documentId}/utility/process/consent` — provide explicit consent to switch plans. */
  updateProcessIndustryUtilityDocumentConsent(
    documentId: string,
    body: RequestBody,
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/document/{documentId}/utility/process/consent",
      { path: { documentId }, body },
      options
    );
  }

  /** `POST /document/{documentId}/utility/process/switch` — initiate a utility plan switch. */
  updateProcessIndustryUtilityDocumentSwitch(
    documentId: string,
    body: RequestBody,
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/document/{documentId}/utility/process/switch",
      { path: { documentId }, body },
      options
    );
  }

  /** `POST /document/{documentId}/verify` — update and verify a document. */
  updateVerifyDocument(documentId: string, body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/document/{documentId}/verify", { path: { documentId }, body }, options);
  }

  /** `POST /entity` — create a new entity. */
  createEntity(body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/entity", { body }, options);
  }

  /** `POST /entity/new/idvalidate/getToken` — create an entity and get an IDV token. */
  createEntityGetIDVToken(body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/entity/new/idvalidate/getToken", { body }, options);
  }

  /** `POST /entity/new/verify/pushToMobile` — create an entity and push a self-verification link. */
  createCheckEntityPushToMobile(
    body: RequestBody,
    params: PushToMobileParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/entity/new/verify/pushToMobile",
      { body, query: { nopush: params.nopush } },
      options
    );
  }

  /** `POST /entity/new/verify/{checkType}/{resultLevel}` — create and verify an entity. */
  createCheckEntity(
    checkType: string,
    resultLevel: string,
    body: RequestBody,
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/entity/new/verify/{checkType}/{resultLevel}",
      { path: { checkType, resultLevel }, body },
      options
    );
  }

  /** `POST /entity/search` — search for an entity. */
  searchEntity(body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("POST", "/entity/search", { body }, options);
  }

  /** `DELETE /entity/{entityId}` — delete an entity. */
  deleteEntity(entityId: string, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("DELETE", "/entity/{entityId}", { path: { entityId } }, options);
  }

  /** `GET /entity/{entityId}` — retrieve entity details. */
  queryEntity(entityId: string, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("GET", "/entity/{entityId}", { path: { entityId } }, options);
  }

  /** `POST /entity/{entityId}` — update an existing entity. */
  updateEntity(
    entityId: string,
    body: RequestBody,
    params: UpdateFlagsParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/entity/{entityId}",
      { path: { entityId }, body, query: { noInvalidate: params.noInvalidate } },
      options
    );
  }

  /** `POST /entity/{entityId}/check/{checkId}/{checkClass}` — batch update check result states. */
  updateCheckClassResults(
    entityId: string,
    checkId: string,
    checkClass: string,
    body: RequestBody,
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/entity/{entityId}/check/{checkId}/{checkClass}",
      { path: { entityId, checkId, checkClass }, body },
      options
    );
  }

  /** `POST /entity/{entityId}/check/{checkId}/{checkClass}/{checkClassId}` — update one check result state. */
  updateCheckClassResult(
    entityId: string,
    checkId: string,
    checkClass: string,
    checkClassId: string,
    params: CheckClassParams,
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/entity/{entityId}/check/{checkId}/{checkClass}/{checkClassId}",
      {
        path: { entityId, checkId, checkClass, checkClassId },
        query: { status: params.status, undo: params.undo },
      },
      options
    );
  }

  /** `GET /entity/{entityId}/checks` — retrieve entity verification check details. */
  queryEntityChecks(
    entityId: string,
    params: EntityChecksParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "GET",
      "/entity/{entityId}/checks",
      { path: { entityId }, query: { alldata: params.alldata } },
      options
    );
  }

  /** `POST /entity/{entityId}/flag/blacklist` — set the entity blacklist state. */
  blacklistEntity(entityId: string, params: BlacklistParams, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/entity/{entityId}/flag/blacklist",
      {
        path: { entityId },
        query: {
          set: params.set,
          reason: params.reason,
          blockedBy: params.blockedBy,
          attribute: params.attribute,
          originalId: params.originalId,
        },
      },
      options
    );
  }

  /** `POST /entity/{entityId}/flag/duplicate/{otherId}` — resolve duplicate states. */
  flagDuplicateEntity(
    entityId: string,
    otherId: string,
    params: SetFlagParams,
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/entity/{entityId}/flag/duplicate/{otherId}",
      { path: { entityId, otherId }, query: { set: params.set } },
      options
    );
  }

  /** `POST /entity/{entityId}/flag/monitor` — set ongoing AML monitoring state. */
  entityMonitoring(entityId: string, params: SetFlagParams, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/entity/{entityId}/flag/monitor",
      { path: { entityId }, query: { set: params.set } },
      options
    );
  }

  /** `POST /entity/{entityId}/flag/watchlist` — set the entity watchlist state. */
  watchlistEntity(entityId: string, params: WatchlistParams, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/entity/{entityId}/flag/watchlist",
      { path: { entityId }, query: { set: params.set, reason: params.reason, comment: params.comment } },
      options
    );
  }

  /** `GET /entity/{entityId}/full` — retrieve entity details with document scan data. */
  queryEntityFull(entityId: string, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>("GET", "/entity/{entityId}/full", { path: { entityId } }, options);
  }

  /** `POST /entity/{entityId}/idvalidate/getToken` — update an entity and get an IDV token. */
  updateEntityGetIDVToken(entityId: string, body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/entity/{entityId}/idvalidate/getToken",
      { path: { entityId }, body },
      options
    );
  }

  /** `POST /entity/{entityId}/idvalidate/initProcess` — update an entity and start the IDV process. */
  updateEntityInitIDVProcess(entityId: string, body: RequestBody, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/entity/{entityId}/idvalidate/initProcess",
      { path: { entityId }, body },
      options
    );
  }

  /** `POST /entity/{entityId}/status` — update entity states. */
  updateEntityState(entityId: string, params: EntityStatusParams = {}, options: RequestOptions = {}): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/entity/{entityId}/status",
      { path: { entityId }, query: { set: params.set, risk: params.risk, comment: params.comment } },
      options
    );
  }

  /** `POST /entity/{entityId}/verify/pushToMobile` — update an entity and push a self-verification link. */
  updateCheckEntityPushToMobile(
    entityId: string,
    body: RequestBody,
    params: PushToMobileParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/entity/{entityId}/verify/pushToMobile",
      { path: { entityId }, body, query: { nopush: params.nopush, phase: params.phase } },
      options
    );
  }

  /** `POST /entity/{entityId}/verify/{checkType}/{resultLevel}` — update and verify an entity. */
  updateCheckEntity(
    entityId: string,
    checkType: string,
    resultLevel: string,
    body: RequestBody,
    params: EntityVerifyParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.call<ApiResult>(
      "POST",
      "/entity/{entityId}/verify/{checkType}/{resultLevel}",
      {
        path: { entityId, checkType, resultLevel },
        body,
        query: { force: params.force, noInvalidate: params.noInvalidate },
      },
      options
    );
  }

  /** Generic escape hatch for any declared endpoint. */
  async call<T = ApiResult>(
    method: string,
    pathTemplate: string,
    params: CallParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const path = fillPath(pathTemplate, params.path ?? {});
    const url = this.buildUrl(path, params.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(key, value));
        }
        headers.set("Accept", "application/json");
        const apiKey = this.apiKey;
        if (apiKey !== undefined) {
          headers.set("api_key", sanitizeHeaderValue("api_key", apiKey));
        }
        const customerId = options.customerId ?? this.customerId;
        if (customerId !== undefined) {
          headers.set("X-Frankie-CustomerID", sanitizeHeaderValue("X-Frankie-CustomerID", customerId));
        }
        const childId = options.customerChildId ?? this.customerChildId;
        if (childId !== undefined) {
          headers.set("X-Frankie-CustomerChildID", sanitizeHeaderValue("X-Frankie-CustomerChildID", childId));
        }
        if (options.background) {
          headers.set("X-Frankie-Background", "1");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (params.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(params.body);
        }

        const response = await this.fetchFn(url, init);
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
