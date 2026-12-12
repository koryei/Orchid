/** Public data model of the Azure Cognitive Services Face API (v1.0). */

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
  maxRetryDelayMs?: number;
}

export interface TokenProvider {
  /** Fetches a bearer token. Concurrent callers share one in-flight refresh. */
  getToken(): Promise<string>;
  /** Optional: drops the cached token so the next call refreshes it. */
  invalidate?(): void;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  subscriptionKey?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  tokenProvider?: TokenProvider;
  maxResponseBytes?: number;
  maxRequestBytes?: number;
}
