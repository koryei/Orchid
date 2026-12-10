/**
 * Zero-dependency TypeScript SDK for the VisageCloud face recognition API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController, FormData.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Generic envelope returned by every VisageCloud REST endpoint. */
export interface RestResponse {
  message?: string;
  payload?: Record<string, unknown>;
  status?: string;
}

export type QueryValue = string | number | boolean | string[] | number[] | undefined;
export type QueryParams = Record<string, QueryValue>;

export type AuthQuery = { accessKey: string; secretKey: string };
export type CollectionQuery = { collectionId: string };
export type ProfileQuery = CollectionQuery & { profileId: string };
export type IdPath = { id: string };
export type StreamIdPath = { streamId: string };

export type AttributeFilter = "NO_FILTER" | "GENDER_FILTER" | "AGE_GROUP_FILTER";
export type CollectionPurpose = "FEATURES" | "LANDMARKS" | "ATTRIBUTES";
export type StreamMethod = "WEBRTC_PULL" | "WEBRTC_PUSH" | "INGESTION_ENDPOINT";
export type AlgorithmVersion = "V1" | "V2";

/** Analysis tuning knobs shared by the detection and recognition endpoints. */
export type AnalysisOptions = {
  storeAnalysisPicture?: boolean;
  storeFacePictures?: boolean;
  storeResult?: boolean;
  retentionTime?: number;
  algorithmVersion?: AlgorithmVersion;
  autoRotate?: boolean;
  skipEXIF?: boolean;
  waitForPictureUpload?: boolean;
  filters?: string[];
  options?: string;
};

/** Stream configuration shared by the create and update endpoints. */
export type StreamSettings = {
  method?: StreamMethod;
  username?: string;
  password?: string;
  skipFramesWithNoFaces?: boolean;
  retentionTime?: number;
  storeOriginalFrames?: boolean;
  storeAttendanceFaces?: boolean;
  storeAttendanceFrames?: boolean;
  isActive?: boolean;
  associatedCollections?: string[];
  attributes?: string;
};

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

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

const OPERATION_TABLE = [
  ["getAccountByAccessKeyUsingGET", "GET", "/rest/v1.1/account/account"],
  ["getBillingPerAccountUsingGET", "GET", "/rest/v1.1/account/billing"],
  ["changePasswordUsingPOST", "POST", "/rest/v1.1/account/changePassword"],
  ["loginWithEmailUsingPOST", "POST", "/rest/v1.1/account/login"],
  ["compareFacesUsingGET", "GET", "/rest/v1.1/analysis/compare"],
  ["performAnalysisUsingPOST", "POST", "/rest/v1.1/analysis/detection"],
  ["retriveLatestUsingGET", "GET", "/rest/v1.1/analysis/listLatest"],
  ["performRecognitionUsingPOST", "POST", "/rest/v1.1/analysis/recognition"],
  ["retrieveAnalysisUsingGET", "GET", "/rest/v1.1/analysis/retrieve"],
  ["counterUsingPOST", "POST", "/rest/v1.1/analytics/counting"],
  ["presenceTimeseriesUsingPOST", "POST", "/rest/v1.1/analytics/presence/timeseries"],
  ["presenceTotalUsingPOST", "POST", "/rest/v1.1/analytics/presence/total"],
  ["removeClassiferUsingDELETE", "DELETE", "/rest/v1.1/classifier/svm"],
  ["getClassiferFullUsingGET", "GET", "/rest/v1.1/classifier/svm"],
  ["addSVMClassifierUsingPOST", "POST", "/rest/v1.1/classifier/svm"],
  ["getClassiferStatusUsingGET", "GET", "/rest/v1.1/classifier/svm/status"],
  ["getAllCollectionsUsingGET", "GET", "/rest/v1.1/collection/"],
  ["addCollectionUsingPOST", "POST", "/rest/v1.1/collection/"],
  ["getAllCollections2UsingGET", "GET", "/rest/v1.1/collection/all"],
  ["deleteCollection2UsingDELETE", "DELETE", "/rest/v1.1/collection/collection"],
  ["getCollection2UsingGET", "GET", "/rest/v1.1/collection/collection"],
  ["addCollection2UsingPOST", "POST", "/rest/v1.1/collection/collection"],
  ["exportCSVUsingGET", "GET", "/rest/v1.1/collection/export/csv"],
  ["repurposeCollectionUsingPUT", "PUT", "/rest/v1.1/collection/purpose"],
  ["deleteCollectionUsingDELETE", "DELETE", "/rest/v1.1/collection/{id}"],
  ["getCollectionUsingGET", "GET", "/rest/v1.1/collection/{id}"],
  ["updateCollectionUsingPATCH", "PATCH", "/rest/v1.1/collection/{id}"],
  ["updateCollection2UsingPOST", "POST", "/rest/v1.1/collection/{id}"],
  ["getAllCollectionProfilesUsingGET", "GET", "/rest/v1.1/collection/{id}/profile"],
  [
    "removeClassificationAttributesFromProfileUsingDELETE",
    "DELETE",
    "/rest/v1.1/profile/classificationAttributes",
  ],
  [
    "getClassificationAttributesFromProfileUsingGET",
    "GET",
    "/rest/v1.1/profile/classificationAttributes",
  ],
  [
    "mapClassificationAttributesToProfileUsingPUT",
    "PUT",
    "/rest/v1.1/profile/classificationAttributes",
  ],
  ["getProfileEnrollmentStatusUsingGET", "GET", "/rest/v1.1/profile/enrollmentStatus"],
  ["removeFacesFromProfileUsingDELETE", "DELETE", "/rest/v1.1/profile/map"],
  ["getFacesFromProfileUsingGET", "GET", "/rest/v1.1/profile/map"],
  ["mapFacesToProfileUsingPOST", "POST", "/rest/v1.1/profile/map"],
  ["deleteProfile2UsingDELETE", "DELETE", "/rest/v1.1/profile/profile"],
  ["addProfileUsingPOST", "POST", "/rest/v1.1/profile/profile"],
  ["deleteProfileUsingDELETE", "DELETE", "/rest/v1.1/profile/{id}"],
  ["getProfileUsingGET", "GET", "/rest/v1.1/profile/{id}"],
  ["updateProfileUsingPATCH", "PATCH", "/rest/v1.1/profile/{id}"],
  ["streamsByAccountUsingGET", "GET", "/rest/v1.1/stream/all"],
  ["getLastNAttedanceUsingGET", "GET", "/rest/v1.1/stream/attendance"],
  ["cleanupStreamUsingPATCH", "PATCH", "/rest/v1.1/stream/cleanup"],
  ["getFrameImageUsingGET", "GET", "/rest/v1.1/stream/frameImage"],
  ["getLastNFramesUsingGET", "GET", "/rest/v1.1/stream/frames"],
  ["startStreamUsingPATCH", "PATCH", "/rest/v1.1/stream/start"],
  ["stopStreamUsingPATCH", "PATCH", "/rest/v1.1/stream/stop"],
  ["addStreamUsingPOST", "POST", "/rest/v1.1/stream/stream"],
  ["removeStreamUsingDELETE", "DELETE", "/rest/v1.1/stream/{id}"],
  ["getStreamUsingGET", "GET", "/rest/v1.1/stream/{streamId}"],
  ["updateStreamUsingPATCH", "PATCH", "/rest/v1.1/stream/{streamId}"],
] as const;

export type OperationId = (typeof OPERATION_TABLE)[number][0];

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface OperationDescriptor {
  readonly method: HttpMethod;
  readonly path: string;
}

const OPERATIONS = new Map<string, OperationDescriptor>(
  OPERATION_TABLE.map(([operationId, method, path]) => [operationId, { method, path }])
);

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = OPERATION_TABLE.map(([operationId, method, path]) => ({
  method,
  path,
  operationId,
}));

export const DEFAULT_BASE_URL = "https://visagecloud.com";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function operation(opId: OperationId): OperationDescriptor {
  const descriptor = OPERATIONS.get(opId);
  if (!descriptor) {
    throw new Error(`Unknown operation: ${opId}`);
  }
  return descriptor;
}

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function toEntries(source: object): Array<[string, unknown]> {
  return Object.entries(source).filter(([, value]) => value !== undefined && value !== null);
}

function appendQuery(url: URL, source: object): void {
  for (const [key, value] of toEntries(source)) {
    if (value === "") continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        url.searchParams.append(key, String(item));
      }
    } else {
      url.searchParams.set(key, String(value));
    }
  }
}

function buildUrl(baseUrl: string, template: string, params: object): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const usedPathParams = new Set<string>();
  const relative = template.replace(/\{(\w+)\}/g, (_match: string, name: string) => {
    const value = (params as Record<string, unknown>)[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    usedPathParams.add(name);
    return encodeURIComponent(String(value));
  });
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  const query: Record<string, unknown> = {};
  for (const [key, value] of toEntries(params)) {
    if (!usedPathParams.has(key)) query[key] = value;
  }
  appendQuery(url, query);
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function parseMaybeJson(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formBody(source: object): URLSearchParams {
  const body = new URLSearchParams();
  for (const [key, value] of toEntries(source)) {
    if (Array.isArray(value)) {
      for (const item of value) body.append(key, String(item));
    } else {
      body.set(key, String(value));
    }
  }
  return body;
}

function multipartBody(source: Record<string, string | Blob | undefined>): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(source)) {
    if (value === undefined) continue;
    form.append(key, value);
  }
  return form;
}

interface SendInit {
  body?: BodyInit;
  contentType?: string;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export class VisageCloudClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async send(opId: OperationId, params: object, init: SendInit = {}): Promise<Response> {
    const descriptor = operation(opId);
    const url = buildUrl(this.baseUrl, descriptor.path, params);
    let lastError: unknown = new ApiError("Request failed", 0, undefined);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (init.contentType) headers.set("Content-Type", init.contentType);
      for (const [key, value] of Object.entries(init.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (init.signal) {
        init.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchFn(url, {
          method: descriptor.method,
          headers,
          body: init.body,
          signal: controller.signal,
        });
        if (response.ok) return response;
        const text = await response.text();
        const error = new ApiError(`HTTP ${response.status}`, response.status, parseMaybeJson(text));
        if (!RETRYABLE_STATUS.has(response.status) || attempt === this.maxRetries) throw error;
        const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
        lastError = error;
        await delay(retryAfter > 0 ? Math.min(retryAfter * 1000, 5_000) : this.baseDelayMs * (attempt + 1));
      } catch (error) {
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status)) throw error;
        lastError = error;
        if (attempt === this.maxRetries) throw error;
        await delay(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private async call<T = RestResponse>(opId: OperationId, params: object, init: SendInit = {}): Promise<T> {
    const response = await this.send(opId, params, init);
    const text = await response.text();
    const parsed: unknown = text.length === 0 ? {} : parseMaybeJson(text);
    return parsed as T;
  }

  private async text(opId: OperationId, params: object, init: SendInit = {}): Promise<string> {
    const response = await this.send(opId, params, init);
    return response.text();
  }

  private async binary(opId: OperationId, params: object, init: SendInit = {}): Promise<Uint8Array> {
    const response = await this.send(opId, params, init);
    return new Uint8Array(await response.arrayBuffer());
  }

  // ---------------------------------------------------------------- account

  /** Get account information by accessKey and secretKey. */
  getAccountByAccessKey(params: AuthQuery): Promise<RestResponse> {
    return this.call("getAccountByAccessKeyUsingGET", params);
  }

  /** Get billing information by accessKey and secretKey. */
  getBillingPerAccount(
    params: AuthQuery & { startDateTime?: string; endDateTime?: string; dateTemplate?: string }
  ): Promise<RestResponse> {
    return this.call("getBillingPerAccountUsingGET", params);
  }

  /** Change password for an account using the old password. */
  changePassword(params: { email: string; oldPassword: string; newPassword: string }): Promise<RestResponse> {
    return this.call("changePasswordUsingPOST", params);
  }

  /** Get account information including accessKey and secretKey by email and password. */
  loginWithEmail(params: { email: string; password: string }): Promise<RestResponse> {
    return this.call("loginWithEmailUsingPOST", params);
  }

  // --------------------------------------------------------------- analysis

  /** Compare several faces identified by faceHash, without mapping faces to profiles. */
  compareFaces(
    params: AuthQuery & { faceHashes: string | string[]; showDetails?: boolean }
  ): Promise<RestResponse> {
    return this.call("compareFacesUsingGET", params);
  }

  /** Perform detection on a given picture or picture URL. */
  performAnalysis(
    params: AuthQuery & AnalysisOptions & { pictureURL?: string; picture?: Blob | string }
  ): Promise<RestResponse> {
    const { picture, ...rest } = params;
    const init: SendInit = picture === undefined ? {} : { body: multipartBody({ picture }) };
    return this.call("performAnalysisUsingPOST", rest, init);
  }

  /** Retrieve the last count operations per current account. */
  retriveLatest(params: AuthQuery & { count?: number }): Promise<RestResponse> {
    return this.call("retriveLatestUsingGET", params);
  }

  /** Perform labeled recognition on a given picture or picture URL. */
  performRecognition(
    params: AuthQuery &
      AnalysisOptions & {
        collectionId: string;
        labels?: string[];
        attributeFilters?: AttributeFilter[];
        pictureURL?: string;
        picture?: Blob | string;
      }
  ): Promise<RestResponse> {
    const { picture, ...rest } = params;
    const init: SendInit = picture === undefined ? {} : { body: multipartBody({ picture }) };
    return this.call("performRecognitionUsingPOST", rest, init);
  }

  /** Retrieve a complete analysis object including detection and recognition information. */
  retrieveAnalysis(params: AuthQuery & { analysisId: string }): Promise<RestResponse> {
    return this.call("retrieveAnalysisUsingGET", params);
  }

  // -------------------------------------------------------------- analytics

  /** Count individuals in streams or collections. */
  counter(
    params: AuthQuery & {
      collectionIds?: string[];
      streamIds?: string[];
      startDateTime?: string;
      endDateTime?: string;
      visitDuration?: number;
      maxIterations?: number;
      maxBatchIterations?: number;
      minNeighborsMergedPerIteration?: number;
      mergingStep?: number;
      shuffling?: boolean;
    }
  ): Promise<RestResponse> {
    return this.call("counterUsingPOST", params);
  }

  /** Show audience breakdown per declared attribute (age, gender). */
  presenceTimeseries(
    params: AuthQuery & {
      streamIds?: string[];
      startDateTime?: string;
      endDateTime?: string;
      step?: number;
      attributes: string[];
    }
  ): Promise<RestResponse> {
    return this.call("presenceTimeseriesUsingPOST", params);
  }

  /** Show presence breakdown per declared attribute (age, gender). */
  presenceTotal(
    params: AuthQuery & {
      streamIds: string[];
      startDateTime?: string;
      endDateTime?: string;
      attributes: string[];
    }
  ): Promise<RestResponse> {
    return this.call("presenceTotalUsingPOST", params);
  }

  // ------------------------------------------------------------- classifier

  /** Delete existing classifier. */
  removeClassifer(params: AuthQuery & { id: string }): Promise<RestResponse> {
    return this.call("removeClassiferUsingDELETE", params);
  }

  /** Get classifier full. */
  getClassiferFull(params: AuthQuery & { id: string }): Promise<RestResponse> {
    return this.call("getClassiferFullUsingGET", params);
  }

  /** Create new SVM classifier with given name. */
  addSVMClassifier(
    params: AuthQuery & {
      name: string;
      collectionIds: string[];
      classificationAttributeName: string;
      preprocessor?: string;
      considerViewPoints?: boolean;
      seed?: number;
      trainingRatio?: number;
      probabilityParameter?: number;
      gammaParameter?: number;
      nuParameter?: number;
      cParameter?: number;
      svmTypeParameter?: number;
      kernelTypeParameter?: number;
      cacheSizeParameter?: number;
      epsParameter?: number;
    }
  ): Promise<RestResponse> {
    return this.call("addSVMClassifierUsingPOST", params);
  }

  /** Get classifier status. */
  getClassiferStatus(params: AuthQuery & { id: string }): Promise<RestResponse> {
    return this.call("getClassiferStatusUsingGET", params);
  }

  // ------------------------------------------------------------- collection

  /** Retrieve all collections. */
  getAllCollections(params: AuthQuery): Promise<RestResponse> {
    return this.call("getAllCollectionsUsingGET", params);
  }

  /** Create new empty collection with given name. */
  addCollection(
    params: AuthQuery & {
      name: string;
      preload?: boolean;
      evictable?: boolean;
      purposes?: CollectionPurpose[];
    }
  ): Promise<RestResponse> {
    const { accessKey, secretKey, name, preload, evictable, purposes } = params;
    const body = formBody({ accessKey, secretKey, name, preload, evictable, purposes });
    return this.call("addCollectionUsingPOST", {}, {
      body,
      contentType: "application/x-www-form-urlencoded",
    });
  }

  /** Retrieve all collections through the deprecated collection/all alias. */
  getAllCollections2(params: AuthQuery): Promise<RestResponse> {
    return this.call("getAllCollections2UsingGET", params);
  }

  /** Delete existing collection with associated profiles and faces (deprecated alias). */
  deleteCollection2(params: AuthQuery & CollectionQuery): Promise<RestResponse> {
    return this.call("deleteCollection2UsingDELETE", params);
  }

  /** Retrieve existing collection content (deprecated alias). */
  getCollection2(params: AuthQuery & CollectionQuery): Promise<RestResponse> {
    return this.call("getCollection2UsingGET", params);
  }

  /** Create new empty collection with given name (deprecated alias). */
  addCollection2(
    params: AuthQuery & {
      collectionName: string;
      preload?: boolean;
      evictable?: boolean;
      purposes?: CollectionPurpose[];
    }
  ): Promise<RestResponse> {
    return this.call("addCollection2UsingPOST", params);
  }

  /** Retrieve collection content for data analysis as CSV. */
  exportCSV(params: AuthQuery & CollectionQuery): Promise<string> {
    return this.text("exportCSVUsingGET", params);
  }

  /** Change purpose of existing collection. */
  repurposeCollection(
    params: AuthQuery & CollectionQuery & { purposes: CollectionPurpose[] }
  ): Promise<RestResponse> {
    return this.call("repurposeCollectionUsingPUT", params);
  }

  /** Delete existing collection with associated profiles and faces. */
  deleteCollection(params: AuthQuery & IdPath): Promise<RestResponse> {
    return this.call("deleteCollectionUsingDELETE", params);
  }

  /** Retrieve existing collection content. */
  getCollection(params: AuthQuery & IdPath): Promise<RestResponse> {
    return this.call("getCollectionUsingGET", params);
  }

  /** Update an existing collection with a given id. */
  updateCollection(
    params: AuthQuery & IdPath & { name?: string; purposes?: CollectionPurpose[] }
  ): Promise<RestResponse> {
    return this.call("updateCollectionUsingPATCH", params);
  }

  /** Update an existing collection with a given id through the deprecated POST alias. */
  updateCollection2(
    params: AuthQuery & IdPath & { name?: string; purposes?: CollectionPurpose[] }
  ): Promise<RestResponse> {
    return this.call("updateCollection2UsingPOST", params);
  }

  /** Gets all the profiles associated to a collection. */
  getAllCollectionProfiles(params: AuthQuery & IdPath): Promise<RestResponse> {
    return this.call("getAllCollectionProfilesUsingGET", params);
  }

  // ---------------------------------------------------------------- profile

  /** Removes classification attributes from a profile. */
  removeClassificationAttributesFromProfile(params: AuthQuery & ProfileQuery): Promise<RestResponse> {
    return this.call("removeClassificationAttributesFromProfileUsingDELETE", params);
  }

  /** Gets classification attributes from a profile. */
  getClassificationAttributesFromProfile(params: AuthQuery & ProfileQuery): Promise<RestResponse> {
    return this.call("getClassificationAttributesFromProfileUsingGET", params);
  }

  /** Maps classification attributes to a profile. */
  mapClassificationAttributesToProfile(
    params: AuthQuery & ProfileQuery & { classificationAttributes: string }
  ): Promise<RestResponse> {
    return this.call("mapClassificationAttributesToProfileUsingPUT", params);
  }

  /** Gets the enrollment status of a profile. */
  getProfileEnrollmentStatus(params: AuthQuery & ProfileQuery): Promise<RestResponse> {
    return this.call("getProfileEnrollmentStatusUsingGET", params);
  }

  /** Removes (unmaps) a list of faces from a profile. */
  removeFacesFromProfile(params: AuthQuery & ProfileQuery & { faceHashes: string }): Promise<RestResponse> {
    return this.call("removeFacesFromProfileUsingDELETE", params);
  }

  /** Gets all the faceHashes associated to a profile. */
  getFacesFromProfile(params: AuthQuery & ProfileQuery): Promise<RestResponse> {
    return this.call("getFacesFromProfileUsingGET", params);
  }

  /** Adds (maps) a list of faces to a profile. */
  mapFacesToProfile(params: AuthQuery & ProfileQuery & { faceHashes: string }): Promise<RestResponse> {
    return this.call("mapFacesToProfileUsingPOST", params);
  }

  /** Deletes a profile and unmaps all its faces (deprecated alias). */
  deleteProfile2(params: AuthQuery & CollectionQuery & { profileId: string }): Promise<RestResponse> {
    return this.call("deleteProfile2UsingDELETE", params);
  }

  /** Creates a new profile with no faces associated to it. */
  addProfile(
    params: AuthQuery &
      CollectionQuery & {
        externalId?: string;
        screenName?: string;
        labels?: string[];
        classificationAttributes?: string;
        details?: string;
      }
  ): Promise<RestResponse> {
    return this.call("addProfileUsingPOST", params);
  }

  /** Deletes a profile and unmaps all its faces. */
  deleteProfile(params: AuthQuery & CollectionQuery & IdPath): Promise<RestResponse> {
    return this.call("deleteProfileUsingDELETE", params);
  }

  /** Retrieves a profile. */
  getProfile(params: AuthQuery & CollectionQuery & IdPath & { withFaces?: string }): Promise<RestResponse> {
    return this.call("getProfileUsingGET", params);
  }

  /** Update an existing profile with a given id. */
  updateProfile(
    params: AuthQuery &
      CollectionQuery &
      IdPath & {
        externalId?: string;
        screenName?: string;
        labels?: string[];
        classificationAttributes?: string;
        details?: string;
      }
  ): Promise<RestResponse> {
    return this.call("updateProfileUsingPATCH", params);
  }

  // ----------------------------------------------------------------- stream

  /** Show status of all streams from account. */
  streamsByAccount(params: AuthQuery): Promise<RestResponse> {
    return this.call("streamsByAccountUsingGET", params);
  }

  /** Get last N recognized individuals from stream. */
  getLastNAttedance(
    params: AuthQuery & { streamIds?: string[]; count?: number }
  ): Promise<RestResponse> {
    return this.call("getLastNAttedanceUsingGET", params);
  }

  /** Cleanup frames older than specified timeframe. */
  cleanupStream(params: AuthQuery & { streamId: string; interval: number }): Promise<RestResponse> {
    return this.call("cleanupStreamUsingPATCH", params);
  }

  /** Get individual frame image as raw JPEG bytes. */
  getFrameImage(params: AuthQuery & { streamId: string; timestamp: number }): Promise<Uint8Array> {
    return this.binary("getFrameImageUsingGET", params);
  }

  /** Get last processed N frames from stream. */
  getLastNFrames(
    params: AuthQuery & {
      streamId: string;
      count?: number;
      collectionId?: string;
      labels?: string[];
      attributeFilters?: AttributeFilter[];
    }
  ): Promise<RestResponse> {
    return this.call("getLastNFramesUsingGET", params);
  }

  /** Start existing stream. */
  startStream(params: AuthQuery & { streamId: string }): Promise<RestResponse> {
    return this.call("startStreamUsingPATCH", params);
  }

  /** Stop existing stream. */
  stopStream(params: AuthQuery & { streamId: string }): Promise<RestResponse> {
    return this.call("stopStreamUsingPATCH", params);
  }

  /** Create new stream with given name. */
  addStream(params: AuthQuery & StreamSettings & { name: string; url: string }): Promise<RestResponse> {
    return this.call("addStreamUsingPOST", params);
  }

  /** Delete existing stream. */
  removeStream(params: AuthQuery & IdPath): Promise<RestResponse> {
    return this.call("removeStreamUsingDELETE", params);
  }

  /** Get an existing stream with a given ID. */
  getStream(params: AuthQuery & StreamIdPath): Promise<RestResponse> {
    return this.call("getStreamUsingGET", params);
  }

  /** Update an existing stream with a given ID. */
  updateStream(params: AuthQuery & StreamIdPath & StreamSettings): Promise<RestResponse> {
    return this.call("updateStreamUsingPATCH", params);
  }
}

export function createClient(options: ClientOptions = {}): VisageCloudClient {
  return new VisageCloudClient(options);
}
