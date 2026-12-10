/**
 * Zero-dependency TypeScript SDK for the Azure Cognitive Services Face API (v1.0).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type RecognitionModelName = "recognition_01" | "recognition_02";
export type DetectionModelName = "detection_01" | "detection_02";
export type SnapshotObjectType = "FaceList" | "LargeFaceList" | "LargePersonGroup" | "PersonGroup";

export interface FaceRectangle {
  width: number;
  height: number;
  left: number;
  top: number;
}

export interface Coordinate {
  x: number;
  y: number;
}

export interface FaceLandmarks {
  [landmark: string]: Coordinate;
}

export interface FaceAttributes {
  age?: number;
  gender?: string;
  glasses?: string;
  smile?: number;
  emotion?: Record<string, number>;
  hair?: Record<string, unknown>;
  headPose?: Record<string, number>;
  makeup?: Record<string, boolean>;
  occlusion?: Record<string, boolean>;
  accessories?: ReadonlyArray<Record<string, unknown>>;
  blur?: Record<string, unknown>;
  exposure?: Record<string, unknown>;
  noise?: Record<string, unknown>;
  facialHair?: Record<string, number>;
}

export interface DetectedFace {
  faceId?: string;
  faceRectangle: FaceRectangle;
  faceLandmarks?: FaceLandmarks;
  faceAttributes?: FaceAttributes;
  recognitionModel?: RecognitionModelName;
}

export type DetectedFaces = ReadonlyArray<DetectedFace>;

export interface PersistedFace {
  persistedFaceId: string;
  userData?: string;
}

export type PersistedFaces = ReadonlyArray<PersistedFace>;

export interface TrainingStatus {
  status: string;
  createdDateTime: string;
  lastActionDateTime?: string;
  lastSuccessfulTrainingDateTime?: string;
  message?: string;
}

export interface OperationStatus {
  status: string;
  createdTime: string;
  lastActionTime?: string;
  resourceLocation?: string;
  message?: string;
}

export interface ApiErrorBody {
  error?: { code?: string; message?: string };
}

export interface NameAndUserData {
  name?: string;
  userData?: string;
}

export interface MetaData extends NameAndUserData {
  recognitionModel?: RecognitionModelName;
}

export interface FaceList extends MetaData {
  faceListId: string;
  persistedFaces?: PersistedFaces;
}

export interface LargeFaceList extends MetaData {
  largeFaceListId: string;
}

export interface Person extends NameAndUserData {
  personId: string;
  persistedFaceIds?: ReadonlyArray<string>;
}

export interface PersonGroup extends MetaData {
  personGroupId: string;
}

export interface LargePersonGroup extends MetaData {
  largePersonGroupId: string;
}

export interface Snapshot {
  id: string;
  account: string;
  type: SnapshotObjectType;
  applyScope: ReadonlyArray<string>;
  createdTime: string;
  lastUpdateTime: string;
  userData?: string;
}

export interface SimilarFace {
  confidence: number;
  faceId?: string;
  persistedFaceId?: string;
}

export interface GroupResult {
  groups: ReadonlyArray<ReadonlyArray<string>>;
  messyGroup?: ReadonlyArray<string>;
}

export interface IdentifyCandidate {
  personId: string;
  confidence: number;
}

export interface IdentifyResult {
  faceId: string;
  candidates: ReadonlyArray<IdentifyCandidate>;
}

export interface VerifyResult {
  isIdentical: boolean;
  confidence: number;
}

export interface ImageUrl {
  url: string;
}

export interface UpdateFaceRequest {
  userData?: string;
}

export type QueryValue = string | number | boolean | undefined | ReadonlyArray<string | number>;
export type QueryInit = Record<string, QueryValue>;

export interface RequestInitOptions {
  query?: QueryInit;
  body?: unknown;
  contentType?: string;
  signal?: AbortSignal;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  subscriptionKey?: string;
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

export const SDK_ENDPOINTS: ReadonlyArray<SdkEndpoint> = [
  { method: "POST", path: "/detect", operationId: "Face_DetectWithUrl" },
  { method: "GET", path: "/facelists", operationId: "FaceList_List" },
  { method: "DELETE", path: "/facelists/{faceListId}", operationId: "FaceList_Delete" },
  { method: "GET", path: "/facelists/{faceListId}", operationId: "FaceList_Get" },
  { method: "PATCH", path: "/facelists/{faceListId}", operationId: "FaceList_Update" },
  { method: "PUT", path: "/facelists/{faceListId}", operationId: "FaceList_Create" },
  { method: "POST", path: "/facelists/{faceListId}/persistedfaces", operationId: "FaceList_AddFaceFromUrl" },
  {
    method: "DELETE",
    path: "/facelists/{faceListId}/persistedfaces/{persistedFaceId}",
    operationId: "FaceList_DeleteFace",
  },
  { method: "POST", path: "/findsimilars", operationId: "Face_FindSimilar" },
  { method: "POST", path: "/group", operationId: "Face_Group" },
  { method: "POST", path: "/identify", operationId: "Face_Identify" },
  { method: "GET", path: "/largefacelists", operationId: "LargeFaceList_List" },
  { method: "DELETE", path: "/largefacelists/{largeFaceListId}", operationId: "LargeFaceList_Delete" },
  { method: "GET", path: "/largefacelists/{largeFaceListId}", operationId: "LargeFaceList_Get" },
  { method: "PATCH", path: "/largefacelists/{largeFaceListId}", operationId: "LargeFaceList_Update" },
  { method: "PUT", path: "/largefacelists/{largeFaceListId}", operationId: "LargeFaceList_Create" },
  {
    method: "GET",
    path: "/largefacelists/{largeFaceListId}/persistedfaces",
    operationId: "LargeFaceList_ListFaces",
  },
  {
    method: "POST",
    path: "/largefacelists/{largeFaceListId}/persistedfaces",
    operationId: "LargeFaceList_AddFaceFromUrl",
  },
  {
    method: "DELETE",
    path: "/largefacelists/{largeFaceListId}/persistedfaces/{persistedFaceId}",
    operationId: "LargeFaceList_DeleteFace",
  },
  {
    method: "GET",
    path: "/largefacelists/{largeFaceListId}/persistedfaces/{persistedFaceId}",
    operationId: "LargeFaceList_GetFace",
  },
  {
    method: "PATCH",
    path: "/largefacelists/{largeFaceListId}/persistedfaces/{persistedFaceId}",
    operationId: "LargeFaceList_UpdateFace",
  },
  { method: "POST", path: "/largefacelists/{largeFaceListId}/train", operationId: "LargeFaceList_Train" },
  {
    method: "GET",
    path: "/largefacelists/{largeFaceListId}/training",
    operationId: "LargeFaceList_GetTrainingStatus",
  },
  { method: "GET", path: "/largepersongroups", operationId: "LargePersonGroup_List" },
  {
    method: "DELETE",
    path: "/largepersongroups/{largePersonGroupId}",
    operationId: "LargePersonGroup_Delete",
  },
  { method: "GET", path: "/largepersongroups/{largePersonGroupId}", operationId: "LargePersonGroup_Get" },
  { method: "PATCH", path: "/largepersongroups/{largePersonGroupId}", operationId: "LargePersonGroup_Update" },
  { method: "PUT", path: "/largepersongroups/{largePersonGroupId}", operationId: "LargePersonGroup_Create" },
  {
    method: "GET",
    path: "/largepersongroups/{largePersonGroupId}/persons",
    operationId: "LargePersonGroupPerson_List",
  },
  {
    method: "POST",
    path: "/largepersongroups/{largePersonGroupId}/persons",
    operationId: "LargePersonGroupPerson_Create",
  },
  {
    method: "DELETE",
    path: "/largepersongroups/{largePersonGroupId}/persons/{personId}",
    operationId: "LargePersonGroupPerson_Delete",
  },
  {
    method: "GET",
    path: "/largepersongroups/{largePersonGroupId}/persons/{personId}",
    operationId: "LargePersonGroupPerson_Get",
  },
  {
    method: "PATCH",
    path: "/largepersongroups/{largePersonGroupId}/persons/{personId}",
    operationId: "LargePersonGroupPerson_Update",
  },
  {
    method: "POST",
    path: "/largepersongroups/{largePersonGroupId}/persons/{personId}/persistedfaces",
    operationId: "LargePersonGroupPerson_AddFaceFromUrl",
  },
  {
    method: "DELETE",
    path: "/largepersongroups/{largePersonGroupId}/persons/{personId}/persistedfaces/{persistedFaceId}",
    operationId: "LargePersonGroupPerson_DeleteFace",
  },
  {
    method: "GET",
    path: "/largepersongroups/{largePersonGroupId}/persons/{personId}/persistedfaces/{persistedFaceId}",
    operationId: "LargePersonGroupPerson_GetFace",
  },
  {
    method: "PATCH",
    path: "/largepersongroups/{largePersonGroupId}/persons/{personId}/persistedfaces/{persistedFaceId}",
    operationId: "LargePersonGroupPerson_UpdateFace",
  },
  {
    method: "POST",
    path: "/largepersongroups/{largePersonGroupId}/train",
    operationId: "LargePersonGroup_Train",
  },
  {
    method: "GET",
    path: "/largepersongroups/{largePersonGroupId}/training",
    operationId: "LargePersonGroup_GetTrainingStatus",
  },
  { method: "GET", path: "/operations/{operationId}", operationId: "Snapshot_GetOperationStatus" },
  { method: "GET", path: "/persongroups", operationId: "PersonGroup_List" },
  { method: "DELETE", path: "/persongroups/{personGroupId}", operationId: "PersonGroup_Delete" },
  { method: "GET", path: "/persongroups/{personGroupId}", operationId: "PersonGroup_Get" },
  { method: "PATCH", path: "/persongroups/{personGroupId}", operationId: "PersonGroup_Update" },
  { method: "PUT", path: "/persongroups/{personGroupId}", operationId: "PersonGroup_Create" },
  {
    method: "GET",
    path: "/persongroups/{personGroupId}/persons",
    operationId: "PersonGroupPerson_List",
  },
  {
    method: "POST",
    path: "/persongroups/{personGroupId}/persons",
    operationId: "PersonGroupPerson_Create",
  },
  {
    method: "DELETE",
    path: "/persongroups/{personGroupId}/persons/{personId}",
    operationId: "PersonGroupPerson_Delete",
  },
  {
    method: "GET",
    path: "/persongroups/{personGroupId}/persons/{personId}",
    operationId: "PersonGroupPerson_Get",
  },
  {
    method: "PATCH",
    path: "/persongroups/{personGroupId}/persons/{personId}",
    operationId: "PersonGroupPerson_Update",
  },
  {
    method: "POST",
    path: "/persongroups/{personGroupId}/persons/{personId}/persistedfaces",
    operationId: "PersonGroupPerson_AddFaceFromUrl",
  },
  {
    method: "DELETE",
    path: "/persongroups/{personGroupId}/persons/{personId}/persistedfaces/{persistedFaceId}",
    operationId: "PersonGroupPerson_DeleteFace",
  },
  {
    method: "GET",
    path: "/persongroups/{personGroupId}/persons/{personId}/persistedfaces/{persistedFaceId}",
    operationId: "PersonGroupPerson_GetFace",
  },
  {
    method: "PATCH",
    path: "/persongroups/{personGroupId}/persons/{personId}/persistedfaces/{persistedFaceId}",
    operationId: "PersonGroupPerson_UpdateFace",
  },
  { method: "POST", path: "/persongroups/{personGroupId}/train", operationId: "PersonGroup_Train" },
  { method: "GET", path: "/persongroups/{personGroupId}/training", operationId: "PersonGroup_GetTrainingStatus" },
  { method: "GET", path: "/snapshots", operationId: "Snapshot_List" },
  { method: "POST", path: "/snapshots", operationId: "Snapshot_Take" },
  { method: "DELETE", path: "/snapshots/{snapshotId}", operationId: "Snapshot_Delete" },
  { method: "GET", path: "/snapshots/{snapshotId}", operationId: "Snapshot_Get" },
  { method: "PATCH", path: "/snapshots/{snapshotId}", operationId: "Snapshot_Update" },
  { method: "POST", path: "/snapshots/{snapshotId}/apply", operationId: "Snapshot_Apply" },
  { method: "POST", path: "/verify", operationId: "Face_VerifyFaceToFace" },
];

const DEFAULT_BASE_URL = "https://azure.local/face/v1.0";
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

export function buildUrl(baseUrl: string, path: string, query: QueryInit = {}): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      if (value.length === 0) continue;
      url.searchParams.set(key, value.map((item) => String(item)).join(","));
      continue;
    }
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class FaceClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = { ...(options.headers ?? {}) };
    if (options.subscriptionKey) {
      this.headers["Ocp-Apim-Subscription-Key"] = options.subscriptionKey;
    }
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  async request<T>(method: string, path: string, options: RequestInitOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, options.query ?? {});
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      headers.set("Accept", "application/json");
      let payload: string | undefined;
      if (options.body !== undefined) {
        payload = JSON.stringify(options.body);
        headers.set("Content-Type", options.contentType ?? "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const abortRelay = (): void => controller.abort();
      options.signal?.addEventListener("abort", abortRelay, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", abortRelay);
      }
    }
    throw lastError;
  }

  detectWithUrl(
    input: {
      body: ImageUrl;
      returnFaceId?: boolean;
      returnFaceLandmarks?: boolean;
      returnFaceAttributes?: ReadonlyArray<string>;
      recognitionModel?: RecognitionModelName;
      returnRecognitionModel?: boolean;
      detectionModel?: DetectionModelName;
    },
    signal?: AbortSignal
  ): Promise<DetectedFaces> {
    const { body, returnFaceId, returnFaceLandmarks, returnFaceAttributes } = input;
    const { recognitionModel, returnRecognitionModel, detectionModel } = input;
    return this.request<DetectedFaces>("POST", "/detect", {
      query: {
        returnFaceId,
        returnFaceLandmarks,
        returnFaceAttributes,
        recognitionModel,
        returnRecognitionModel,
        detectionModel,
      },
      body,
      signal,
    });
  }

  listFaceLists(input: { returnRecognitionModel?: boolean } = {}, signal?: AbortSignal): Promise<FaceList[]> {
    return this.request<FaceList[]>("GET", "/facelists", {
      query: { returnRecognitionModel: input.returnRecognitionModel },
      signal,
    });
  }

  deleteFaceList(faceListId: string, signal?: AbortSignal): Promise<void> {
    return this.request<void>("DELETE", `/facelists/${encodeSegment(faceListId)}`, { signal });
  }

  getFaceList(
    faceListId: string,
    input: { returnRecognitionModel?: boolean } = {},
    signal?: AbortSignal
  ): Promise<FaceList> {
    return this.request<FaceList>("GET", `/facelists/${encodeSegment(faceListId)}`, {
      query: { returnRecognitionModel: input.returnRecognitionModel },
      signal,
    });
  }

  updateFaceList(faceListId: string, body: NameAndUserData, signal?: AbortSignal): Promise<void> {
    return this.request<void>("PATCH", `/facelists/${encodeSegment(faceListId)}`, { body, signal });
  }

  createFaceList(faceListId: string, body: MetaData, signal?: AbortSignal): Promise<void> {
    return this.request<void>("PUT", `/facelists/${encodeSegment(faceListId)}`, { body, signal });
  }

  addFaceListFaceFromUrl(
    faceListId: string,
    input: {
      body: ImageUrl;
      userData?: string;
      targetFace?: ReadonlyArray<number>;
      detectionModel?: DetectionModelName;
    },
    signal?: AbortSignal
  ): Promise<PersistedFace> {
    return this.request<PersistedFace>("POST", `/facelists/${encodeSegment(faceListId)}/persistedfaces`, {
      query: { userData: input.userData, targetFace: input.targetFace, detectionModel: input.detectionModel },
      body: input.body,
      signal,
    });
  }

  deleteFaceListFace(faceListId: string, persistedFaceId: string, signal?: AbortSignal): Promise<void> {
    return this.request<void>(
      "DELETE",
      `/facelists/${encodeSegment(faceListId)}/persistedfaces/${encodeSegment(persistedFaceId)}`,
      { signal }
    );
  }

  findSimilar(body: Record<string, unknown>, signal?: AbortSignal): Promise<SimilarFace[]> {
    return this.request<SimilarFace[]>("POST", "/findsimilars", { body, signal });
  }

  group(body: { faceIds: ReadonlyArray<string> }, signal?: AbortSignal): Promise<GroupResult> {
    return this.request<GroupResult>("POST", "/group", { body, signal });
  }

  identify(body: Record<string, unknown>, signal?: AbortSignal): Promise<IdentifyResult[]> {
    return this.request<IdentifyResult[]>("POST", "/identify", { body, signal });
  }

  listLargeFaceLists(input: { returnRecognitionModel?: boolean } = {}, signal?: AbortSignal): Promise<LargeFaceList[]> {
    return this.request<LargeFaceList[]>("GET", "/largefacelists", {
      query: { returnRecognitionModel: input.returnRecognitionModel },
      signal,
    });
  }

  deleteLargeFaceList(largeFaceListId: string, signal?: AbortSignal): Promise<void> {
    return this.request<void>("DELETE", `/largefacelists/${encodeSegment(largeFaceListId)}`, { signal });
  }

  getLargeFaceList(
    largeFaceListId: string,
    input: { returnRecognitionModel?: boolean } = {},
    signal?: AbortSignal
  ): Promise<LargeFaceList> {
    return this.request<LargeFaceList>("GET", `/largefacelists/${encodeSegment(largeFaceListId)}`, {
      query: { returnRecognitionModel: input.returnRecognitionModel },
      signal,
    });
  }

  updateLargeFaceList(largeFaceListId: string, body: NameAndUserData, signal?: AbortSignal): Promise<void> {
    return this.request<void>("PATCH", `/largefacelists/${encodeSegment(largeFaceListId)}`, { body, signal });
  }

  createLargeFaceList(largeFaceListId: string, body: MetaData, signal?: AbortSignal): Promise<void> {
    return this.request<void>("PUT", `/largefacelists/${encodeSegment(largeFaceListId)}`, { body, signal });
  }

  listLargeFaceListFaces(
    largeFaceListId: string,
    input: { start?: string; top?: number } = {},
    signal?: AbortSignal
  ): Promise<PersistedFaces> {
    return this.request<PersistedFaces>(
      "GET",
      `/largefacelists/${encodeSegment(largeFaceListId)}/persistedfaces`,
      { query: { start: input.start, top: input.top }, signal }
    );
  }

  addLargeFaceListFaceFromUrl(
    largeFaceListId: string,
    input: {
      body: ImageUrl;
      userData?: string;
      targetFace?: ReadonlyArray<number>;
      detectionModel?: DetectionModelName;
    },
    signal?: AbortSignal
  ): Promise<PersistedFace> {
    return this.request<PersistedFace>(
      "POST",
      `/largefacelists/${encodeSegment(largeFaceListId)}/persistedfaces`,
      {
        query: { userData: input.userData, targetFace: input.targetFace, detectionModel: input.detectionModel },
        body: input.body,
        signal,
      }
    );
  }

  deleteLargeFaceListFace(
    largeFaceListId: string,
    persistedFaceId: string,
    signal?: AbortSignal
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      `/largefacelists/${encodeSegment(largeFaceListId)}/persistedfaces/${encodeSegment(persistedFaceId)}`,
      { signal }
    );
  }

  getLargeFaceListFace(
    largeFaceListId: string,
    persistedFaceId: string,
    signal?: AbortSignal
  ): Promise<PersistedFace> {
    return this.request<PersistedFace>(
      "GET",
      `/largefacelists/${encodeSegment(largeFaceListId)}/persistedfaces/${encodeSegment(persistedFaceId)}`,
      { signal }
    );
  }

  updateLargeFaceListFace(
    largeFaceListId: string,
    persistedFaceId: string,
    body: UpdateFaceRequest,
    signal?: AbortSignal
  ): Promise<void> {
    return this.request<void>(
      "PATCH",
      `/largefacelists/${encodeSegment(largeFaceListId)}/persistedfaces/${encodeSegment(persistedFaceId)}`,
      { body, signal }
    );
  }

  trainLargeFaceList(largeFaceListId: string, signal?: AbortSignal): Promise<void> {
    return this.request<void>("POST", `/largefacelists/${encodeSegment(largeFaceListId)}/train`, { signal });
  }

  getLargeFaceListTrainingStatus(largeFaceListId: string, signal?: AbortSignal): Promise<TrainingStatus> {
    return this.request<TrainingStatus>(
      "GET",
      `/largefacelists/${encodeSegment(largeFaceListId)}/training`,
      { signal }
    );
  }

  listLargePersonGroups(
    input: { start?: string; top?: number; returnRecognitionModel?: boolean } = {},
    signal?: AbortSignal
  ): Promise<LargePersonGroup[]> {
    return this.request<LargePersonGroup[]>("GET", "/largepersongroups", {
      query: { start: input.start, top: input.top, returnRecognitionModel: input.returnRecognitionModel },
      signal,
    });
  }

  deleteLargePersonGroup(largePersonGroupId: string, signal?: AbortSignal): Promise<void> {
    return this.request<void>("DELETE", `/largepersongroups/${encodeSegment(largePersonGroupId)}`, { signal });
  }

  getLargePersonGroup(
    largePersonGroupId: string,
    input: { returnRecognitionModel?: boolean } = {},
    signal?: AbortSignal
  ): Promise<LargePersonGroup> {
    return this.request<LargePersonGroup>("GET", `/largepersongroups/${encodeSegment(largePersonGroupId)}`, {
      query: { returnRecognitionModel: input.returnRecognitionModel },
      signal,
    });
  }

  updateLargePersonGroup(
    largePersonGroupId: string,
    body: NameAndUserData,
    signal?: AbortSignal
  ): Promise<void> {
    return this.request<void>("PATCH", `/largepersongroups/${encodeSegment(largePersonGroupId)}`, {
      body,
      signal,
    });
  }

  createLargePersonGroup(
    largePersonGroupId: string,
    body: MetaData,
    signal?: AbortSignal
  ): Promise<void> {
    return this.request<void>("PUT", `/largepersongroups/${encodeSegment(largePersonGroupId)}`, {
      body,
      signal,
    });
  }

  listLargePersonGroupPersons(
    largePersonGroupId: string,
    input: { start?: string; top?: number } = {},
    signal?: AbortSignal
  ): Promise<Person[]> {
    return this.request<Person[]>(
      "GET",
      `/largepersongroups/${encodeSegment(largePersonGroupId)}/persons`,
      { query: { start: input.start, top: input.top }, signal }
    );
  }

  createLargePersonGroupPerson(
    largePersonGroupId: string,
    body: NameAndUserData,
    signal?: AbortSignal
  ): Promise<Person> {
    return this.request<Person>(
      "POST",
      `/largepersongroups/${encodeSegment(largePersonGroupId)}/persons`,
      { body, signal }
    );
  }

  deleteLargePersonGroupPerson(
    largePersonGroupId: string,
    personId: string,
    signal?: AbortSignal
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      `/largepersongroups/${encodeSegment(largePersonGroupId)}/persons/${encodeSegment(personId)}`,
      { signal }
    );
  }

  getLargePersonGroupPerson(
    largePersonGroupId: string,
    personId: string,
    signal?: AbortSignal
  ): Promise<Person> {
    return this.request<Person>(
      "GET",
      `/largepersongroups/${encodeSegment(largePersonGroupId)}/persons/${encodeSegment(personId)}`,
      { signal }
    );
  }

  updateLargePersonGroupPerson(
    largePersonGroupId: string,
    personId: string,
    body: NameAndUserData,
    signal?: AbortSignal
  ): Promise<void> {
    return this.request<void>(
      "PATCH",
      `/largepersongroups/${encodeSegment(largePersonGroupId)}/persons/${encodeSegment(personId)}`,
      { body, signal }
    );
  }

  addLargePersonGroupPersonFaceFromUrl(
    largePersonGroupId: string,
    personId: string,
    input: {
      body: ImageUrl;
      userData?: string;
      targetFace?: ReadonlyArray<number>;
      detectionModel?: DetectionModelName;
    },
    signal?: AbortSignal
  ): Promise<PersistedFace> {
    return this.request<PersistedFace>(
      "POST",
      `/largepersongroups/${encodeSegment(largePersonGroupId)}/persons/${encodeSegment(personId)}/persistedfaces`,
      {
        query: { userData: input.userData, targetFace: input.targetFace, detectionModel: input.detectionModel },
        body: input.body,
        signal,
      }
    );
  }

  deleteLargePersonGroupPersonFace(
    largePersonGroupId: string,
    personId: string,
    persistedFaceId: string,
    signal?: AbortSignal
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      `/largepersongroups/${encodeSegment(largePersonGroupId)}/persons/${encodeSegment(
        personId
      )}/persistedfaces/${encodeSegment(persistedFaceId)}`,
      { signal }
    );
  }

  getLargePersonGroupPersonFace(
    largePersonGroupId: string,
    personId: string,
    persistedFaceId: string,
    signal?: AbortSignal
  ): Promise<PersistedFace> {
    return this.request<PersistedFace>(
      "GET",
      `/largepersongroups/${encodeSegment(largePersonGroupId)}/persons/${encodeSegment(
        personId
      )}/persistedfaces/${encodeSegment(persistedFaceId)}`,
      { signal }
    );
  }

  updateLargePersonGroupPersonFace(
    largePersonGroupId: string,
    personId: string,
    persistedFaceId: string,
    body: UpdateFaceRequest,
    signal?: AbortSignal
  ): Promise<void> {
    return this.request<void>(
      "PATCH",
      `/largepersongroups/${encodeSegment(largePersonGroupId)}/persons/${encodeSegment(
        personId
      )}/persistedfaces/${encodeSegment(persistedFaceId)}`,
      { body, signal }
    );
  }

  trainLargePersonGroup(largePersonGroupId: string, signal?: AbortSignal): Promise<void> {
    return this.request<void>("POST", `/largepersongroups/${encodeSegment(largePersonGroupId)}/train`, {
      signal,
    });
  }

  getLargePersonGroupTrainingStatus(
    largePersonGroupId: string,
    signal?: AbortSignal
  ): Promise<TrainingStatus> {
    return this.request<TrainingStatus>(
      "GET",
      `/largepersongroups/${encodeSegment(largePersonGroupId)}/training`,
      { signal }
    );
  }

  getOperationStatus(operationId: string, signal?: AbortSignal): Promise<OperationStatus> {
    return this.request<OperationStatus>("GET", `/operations/${encodeSegment(operationId)}`, { signal });
  }

  listPersonGroups(
    input: { start?: string; top?: number; returnRecognitionModel?: boolean } = {},
    signal?: AbortSignal
  ): Promise<PersonGroup[]> {
    return this.request<PersonGroup[]>("GET", "/persongroups", {
      query: { start: input.start, top: input.top, returnRecognitionModel: input.returnRecognitionModel },
      signal,
    });
  }

  deletePersonGroup(personGroupId: string, signal?: AbortSignal): Promise<void> {
    return this.request<void>("DELETE", `/persongroups/${encodeSegment(personGroupId)}`, { signal });
  }

  getPersonGroup(
    personGroupId: string,
    input: { returnRecognitionModel?: boolean } = {},
    signal?: AbortSignal
  ): Promise<PersonGroup> {
    return this.request<PersonGroup>("GET", `/persongroups/${encodeSegment(personGroupId)}`, {
      query: { returnRecognitionModel: input.returnRecognitionModel },
      signal,
    });
  }

  updatePersonGroup(personGroupId: string, body: NameAndUserData, signal?: AbortSignal): Promise<void> {
    return this.request<void>("PATCH", `/persongroups/${encodeSegment(personGroupId)}`, { body, signal });
  }

  createPersonGroup(personGroupId: string, body: MetaData, signal?: AbortSignal): Promise<void> {
    return this.request<void>("PUT", `/persongroups/${encodeSegment(personGroupId)}`, { body, signal });
  }

  listPersonGroupPersons(
    personGroupId: string,
    input: { start?: string; top?: number } = {},
    signal?: AbortSignal
  ): Promise<Person[]> {
    return this.request<Person[]>("GET", `/persongroups/${encodeSegment(personGroupId)}/persons`, {
      query: { start: input.start, top: input.top },
      signal,
    });
  }

  createPersonGroupPerson(
    personGroupId: string,
    body: NameAndUserData,
    signal?: AbortSignal
  ): Promise<Person> {
    return this.request<Person>("POST", `/persongroups/${encodeSegment(personGroupId)}/persons`, {
      body,
      signal,
    });
  }

  deletePersonGroupPerson(personGroupId: string, personId: string, signal?: AbortSignal): Promise<void> {
    return this.request<void>(
      "DELETE",
      `/persongroups/${encodeSegment(personGroupId)}/persons/${encodeSegment(personId)}`,
      { signal }
    );
  }

  getPersonGroupPerson(personGroupId: string, personId: string, signal?: AbortSignal): Promise<Person> {
    return this.request<Person>(
      "GET",
      `/persongroups/${encodeSegment(personGroupId)}/persons/${encodeSegment(personId)}`,
      { signal }
    );
  }

  updatePersonGroupPerson(
    personGroupId: string,
    personId: string,
    body: NameAndUserData,
    signal?: AbortSignal
  ): Promise<void> {
    return this.request<void>(
      "PATCH",
      `/persongroups/${encodeSegment(personGroupId)}/persons/${encodeSegment(personId)}`,
      { body, signal }
    );
  }

  addPersonGroupPersonFaceFromUrl(
    personGroupId: string,
    personId: string,
    input: {
      body: ImageUrl;
      userData?: string;
      targetFace?: ReadonlyArray<number>;
      detectionModel?: DetectionModelName;
    },
    signal?: AbortSignal
  ): Promise<PersistedFace> {
    return this.request<PersistedFace>(
      "POST",
      `/persongroups/${encodeSegment(personGroupId)}/persons/${encodeSegment(personId)}/persistedfaces`,
      {
        query: { userData: input.userData, targetFace: input.targetFace, detectionModel: input.detectionModel },
        body: input.body,
        signal,
      }
    );
  }

  deletePersonGroupPersonFace(
    personGroupId: string,
    personId: string,
    persistedFaceId: string,
    signal?: AbortSignal
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      `/persongroups/${encodeSegment(personGroupId)}/persons/${encodeSegment(
        personId
      )}/persistedfaces/${encodeSegment(persistedFaceId)}`,
      { signal }
    );
  }

  getPersonGroupPersonFace(
    personGroupId: string,
    personId: string,
    persistedFaceId: string,
    signal?: AbortSignal
  ): Promise<PersistedFace> {
    return this.request<PersistedFace>(
      "GET",
      `/persongroups/${encodeSegment(personGroupId)}/persons/${encodeSegment(
        personId
      )}/persistedfaces/${encodeSegment(persistedFaceId)}`,
      { signal }
    );
  }

  updatePersonGroupPersonFace(
    personGroupId: string,
    personId: string,
    persistedFaceId: string,
    body: UpdateFaceRequest,
    signal?: AbortSignal
  ): Promise<void> {
    return this.request<void>(
      "PATCH",
      `/persongroups/${encodeSegment(personGroupId)}/persons/${encodeSegment(
        personId
      )}/persistedfaces/${encodeSegment(persistedFaceId)}`,
      { body, signal }
    );
  }

  trainPersonGroup(personGroupId: string, signal?: AbortSignal): Promise<void> {
    return this.request<void>("POST", `/persongroups/${encodeSegment(personGroupId)}/train`, { signal });
  }

  getPersonGroupTrainingStatus(personGroupId: string, signal?: AbortSignal): Promise<TrainingStatus> {
    return this.request<TrainingStatus>("GET", `/persongroups/${encodeSegment(personGroupId)}/training`, {
      signal,
    });
  }

  listSnapshots(
    input: { type?: SnapshotObjectType; applyScope?: ReadonlyArray<string> } = {},
    signal?: AbortSignal
  ): Promise<Snapshot[]> {
    return this.request<Snapshot[]>("GET", "/snapshots", {
      query: { type: input.type, applyScope: input.applyScope },
      signal,
    });
  }

  takeSnapshot(body: Record<string, unknown>, signal?: AbortSignal): Promise<void> {
    return this.request<void>("POST", "/snapshots", { body, signal });
  }

  deleteSnapshot(snapshotId: string, signal?: AbortSignal): Promise<void> {
    return this.request<void>("DELETE", `/snapshots/${encodeSegment(snapshotId)}`, { signal });
  }

  getSnapshot(snapshotId: string, signal?: AbortSignal): Promise<Snapshot> {
    return this.request<Snapshot>("GET", `/snapshots/${encodeSegment(snapshotId)}`, { signal });
  }

  updateSnapshot(snapshotId: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<void> {
    return this.request<void>("PATCH", `/snapshots/${encodeSegment(snapshotId)}`, { body, signal });
  }

  applySnapshot(snapshotId: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<void> {
    return this.request<void>("POST", `/snapshots/${encodeSegment(snapshotId)}/apply`, { body, signal });
  }

  verifyFaceToFace(
    body: { faceId1: string; faceId2: string },
    signal?: AbortSignal
  ): Promise<VerifyResult> {
    return this.request<VerifyResult>("POST", "/verify", { body, signal });
  }
}

export function createClient(options: ClientOptions = {}): FaceClient {
  return new FaceClient(options);
}
