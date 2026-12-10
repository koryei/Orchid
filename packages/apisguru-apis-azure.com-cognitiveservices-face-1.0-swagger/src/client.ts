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

/**
 * Compact route table: `METHOD path operationId` entries joined by `;`.
 * Expanded into SDK_ENDPOINTS at module load.
 */
const ROUTES =
  "POST /detect Face_DetectWithUrl;GET /facelists FaceList_List;DELETE /facelists/{faceListId} FaceList_Delete;" +
  "GET /facelists/{faceListId} FaceList_Get;PATCH /facelists/{faceListId} FaceList_Update;" +
  "PUT /facelists/{faceListId} FaceList_Create;POST /facelists/{faceListId}/persistedfaces FaceList_AddFaceFromUrl;" +
  "DELETE /facelists/{faceListId}/persistedfaces/{persistedFaceId} FaceList_DeleteFace;" +
  "POST /findsimilars Face_FindSimilar;POST /group Face_Group;POST /identify Face_Identify;" +
  "GET /largefacelists LargeFaceList_List;DELETE /largefacelists/{largeFaceListId} LargeFaceList_Delete;" +
  "GET /largefacelists/{largeFaceListId} LargeFaceList_Get;PATCH /largefacelists/{largeFaceListId} LargeFaceList_Update;" +
  "PUT /largefacelists/{largeFaceListId} LargeFaceList_Create;" +
  "GET /largefacelists/{largeFaceListId}/persistedfaces LargeFaceList_ListFaces;" +
  "POST /largefacelists/{largeFaceListId}/persistedfaces LargeFaceList_AddFaceFromUrl;" +
  "DELETE /largefacelists/{largeFaceListId}/persistedfaces/{persistedFaceId} LargeFaceList_DeleteFace;" +
  "GET /largefacelists/{largeFaceListId}/persistedfaces/{persistedFaceId} LargeFaceList_GetFace;" +
  "PATCH /largefacelists/{largeFaceListId}/persistedfaces/{persistedFaceId} LargeFaceList_UpdateFace;" +
  "POST /largefacelists/{largeFaceListId}/train LargeFaceList_Train;" +
  "GET /largefacelists/{largeFaceListId}/training LargeFaceList_GetTrainingStatus;" +
  "GET /largepersongroups LargePersonGroup_List;DELETE /largepersongroups/{largePersonGroupId} LargePersonGroup_Delete;" +
  "GET /largepersongroups/{largePersonGroupId} LargePersonGroup_Get;" +
  "PATCH /largepersongroups/{largePersonGroupId} LargePersonGroup_Update;" +
  "PUT /largepersongroups/{largePersonGroupId} LargePersonGroup_Create;" +
  "GET /largepersongroups/{largePersonGroupId}/persons LargePersonGroupPerson_List;" +
  "POST /largepersongroups/{largePersonGroupId}/persons LargePersonGroupPerson_Create;" +
  "DELETE /largepersongroups/{largePersonGroupId}/persons/{personId} LargePersonGroupPerson_Delete;" +
  "GET /largepersongroups/{largePersonGroupId}/persons/{personId} LargePersonGroupPerson_Get;" +
  "PATCH /largepersongroups/{largePersonGroupId}/persons/{personId} LargePersonGroupPerson_Update;" +
  "POST /largepersongroups/{largePersonGroupId}/persons/{personId}/persistedfaces LargePersonGroupPerson_AddFaceFromUrl;" +
  "DELETE /largepersongroups/{largePersonGroupId}/persons/{personId}/persistedfaces/{persistedFaceId} LargePersonGroupPerson_DeleteFace;" +
  "GET /largepersongroups/{largePersonGroupId}/persons/{personId}/persistedfaces/{persistedFaceId} LargePersonGroupPerson_GetFace;" +
  "PATCH /largepersongroups/{largePersonGroupId}/persons/{personId}/persistedfaces/{persistedFaceId} LargePersonGroupPerson_UpdateFace;" +
  "POST /largepersongroups/{largePersonGroupId}/train LargePersonGroup_Train;" +
  "GET /largepersongroups/{largePersonGroupId}/training LargePersonGroup_GetTrainingStatus;" +
  "GET /operations/{operationId} Snapshot_GetOperationStatus;GET /persongroups PersonGroup_List;" +
  "DELETE /persongroups/{personGroupId} PersonGroup_Delete;GET /persongroups/{personGroupId} PersonGroup_Get;" +
  "PATCH /persongroups/{personGroupId} PersonGroup_Update;PUT /persongroups/{personGroupId} PersonGroup_Create;" +
  "GET /persongroups/{personGroupId}/persons PersonGroupPerson_List;" +
  "POST /persongroups/{personGroupId}/persons PersonGroupPerson_Create;" +
  "DELETE /persongroups/{personGroupId}/persons/{personId} PersonGroupPerson_Delete;" +
  "GET /persongroups/{personGroupId}/persons/{personId} PersonGroupPerson_Get;" +
  "PATCH /persongroups/{personGroupId}/persons/{personId} PersonGroupPerson_Update;" +
  "POST /persongroups/{personGroupId}/persons/{personId}/persistedfaces PersonGroupPerson_AddFaceFromUrl;" +
  "DELETE /persongroups/{personGroupId}/persons/{personId}/persistedfaces/{persistedFaceId} PersonGroupPerson_DeleteFace;" +
  "GET /persongroups/{personGroupId}/persons/{personId}/persistedfaces/{persistedFaceId} PersonGroupPerson_GetFace;" +
  "PATCH /persongroups/{personGroupId}/persons/{personId}/persistedfaces/{persistedFaceId} PersonGroupPerson_UpdateFace;" +
  "POST /persongroups/{personGroupId}/train PersonGroup_Train;" +
  "GET /persongroups/{personGroupId}/training PersonGroup_GetTrainingStatus;" +
  "GET /snapshots Snapshot_List;POST /snapshots Snapshot_Take;DELETE /snapshots/{snapshotId} Snapshot_Delete;" +
  "GET /snapshots/{snapshotId} Snapshot_Get;PATCH /snapshots/{snapshotId} Snapshot_Update;" +
  "POST /snapshots/{snapshotId}/apply Snapshot_Apply;POST /verify Face_VerifyFaceToFace";

export const SDK_ENDPOINTS: ReadonlyArray<SdkEndpoint> = ROUTES.split(";").map((entry) => {
  const [method, path, operationId] = entry.split(" ") as [string, string, string];
  return { method, path, operationId };
});

const DEFAULT_BASE_URL = "https://azure.local/face/v1.0";
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function encodeSegment(value: string): string {
  if (!value.length) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

export function buildUrl(baseUrl: string, path: string, query: QueryInit = {}): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      if (!value.length) continue;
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
    const { body, ...query } = input;
    return this.request<DetectedFaces>("POST", "/detect", { query, body, signal });
  }

  listFaceLists(input: { returnRecognitionModel?: boolean } = {}, signal?: AbortSignal): Promise<FaceList[]> {
    return this.request<FaceList[]>("GET", "/facelists", { query: input, signal });
  }

  deleteFaceList(faceListId: string, signal?: AbortSignal): Promise<void> {
    return this.request<void>("DELETE", `/facelists/${encodeSegment(faceListId)}`, { signal });
  }

  getFaceList(
    faceListId: string,
    input: { returnRecognitionModel?: boolean } = {},
    signal?: AbortSignal
  ): Promise<FaceList> {
    return this.request<FaceList>("GET", `/facelists/${encodeSegment(faceListId)}`, { query: input, signal });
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
    const { body, ...query } = input;
    return this.request<PersistedFace>("POST", `/facelists/${encodeSegment(faceListId)}/persistedfaces`, {
      query,
      body,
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
    return this.request<LargeFaceList[]>("GET", "/largefacelists", { query: input, signal });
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
      query: input,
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
      { query: input, signal }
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
    const { body, ...query } = input;
    return this.request<PersistedFace>(
      "POST",
      `/largefacelists/${encodeSegment(largeFaceListId)}/persistedfaces`,
      { query, body, signal }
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
    return this.request<LargePersonGroup[]>("GET", "/largepersongroups", { query: input, signal });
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
      query: input,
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
      { query: input, signal }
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
    const { body, ...query } = input;
    return this.request<PersistedFace>(
      "POST",
      `/largepersongroups/${encodeSegment(largePersonGroupId)}/persons/${encodeSegment(personId)}/persistedfaces`,
      { query, body, signal }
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
    return this.request<PersonGroup[]>("GET", "/persongroups", { query: input, signal });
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
      query: input,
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
      query: input,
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
    const { body, ...query } = input;
    return this.request<PersistedFace>(
      "POST",
      `/persongroups/${encodeSegment(personGroupId)}/persons/${encodeSegment(personId)}/persistedfaces`,
      { query, body, signal }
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
    return this.request<Snapshot[]>("GET", "/snapshots", { query: input, signal });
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
