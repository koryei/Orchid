/**
 * Zero-dependency TypeScript SDK for the Azure Cognitive Services Face API (v1.0).
 * The request pipeline, the hardening guards and the endpoint table live in
 * `@factory/core`; this file only names the API defaults and types the surface.
 */
import { OPERATIONS, SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-azure.com-cognitiveservices-face-1.0-swagger/table";
import {
  buildPath,
  installMethods,
  positionalCount,
  splitArgs,
  splitOptions,
  type OperationRunner,
} from "@factory/core/kits/apisguru-apis-azure.com-cognitiveservices-face-1.0-swagger/install";
import { FaceClient as CoreFaceClient } from "@factory/core/kits/apisguru-apis-azure.com-cognitiveservices-face-1.0-swagger/transport";
import type {
  ClientOptions,
  DetectedFaces,
  FaceList,
  GroupResult,
  IdentifyResult,
  LargeFaceList,
  LargePersonGroup,
  OperationStatus,
  PersistedFace,
  PersistedFaces,
  Person,
  PersonGroup,
  SimilarFace,
  Snapshot,
  TrainingStatus,
  VerifyResult,
} from "@factory/core/kits/apisguru-apis-azure.com-cognitiveservices-face-1.0-swagger/types";

export { ApiError, TimeoutError } from "@factory/core/kits/apisguru-apis-azure.com-cognitiveservices-face-1.0-swagger/transport";
export { SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-azure.com-cognitiveservices-face-1.0-swagger/table";
export {
  MAX_DEPTH,
  MAX_REQUEST_BYTES,
  MAX_RESPONSE_BYTES,
  buildUrl,
  parseRetryAfter,
  redactObject,
  redactSecrets,
  safeStringify,
  sanitizeHeaderValue,
  sanitizeValue,
} from "@factory/core/kits/apisguru-apis-azure.com-cognitiveservices-face-1.0-swagger/security";
export * from "@factory/core/kits/apisguru-apis-azure.com-cognitiveservices-face-1.0-swagger/types";

/** API root of the OpenAPI document. */
const DEFAULT_BASE_URL = "https://azure.local/face/v1.0";

type Call<A extends readonly unknown[], R> = (...args: [...A, signal?: AbortSignal]) => Promise<R>;
/** Loose bag of query parameters accepted by one operation. */
type Query = Record<string, unknown>;
type Id = string;

/** Typed signatures of the table-driven methods, one row per operation. */
interface Methods {
  detectWithUrl: Call<[input: Query], DetectedFaces>;
  listFaceLists: Call<[input?: Query], FaceList[]>;
  deleteFaceList: Call<[faceListId: Id], void>;
  getFaceList: Call<[faceListId: Id, input?: Query], FaceList>;
  updateFaceList: Call<[faceListId: Id, body: Query], void>;
  createFaceList: Call<[faceListId: Id, body: Query], void>;
  addFaceListFaceFromUrl: Call<[faceListId: Id, input: Query], PersistedFace>;
  deleteFaceListFace: Call<[faceListId: Id, persistedFaceId: Id], void>;
  findSimilar: Call<[body: Query], SimilarFace[]>;
  group: Call<[body: Query], GroupResult>;
  identify: Call<[body: Query], IdentifyResult[]>;
  listLargeFaceLists: Call<[input?: Query], LargeFaceList[]>;
  deleteLargeFaceList: Call<[largeFaceListId: Id], void>;
  getLargeFaceList: Call<[largeFaceListId: Id, input?: Query], LargeFaceList>;
  updateLargeFaceList: Call<[largeFaceListId: Id, body: Query], void>;
  createLargeFaceList: Call<[largeFaceListId: Id, body: Query], void>;
  listLargeFaceListFaces: Call<[largeFaceListId: Id, input?: Query], PersistedFaces>;
  addLargeFaceListFaceFromUrl: Call<[largeFaceListId: Id, input: Query], PersistedFace>;
  deleteLargeFaceListFace: Call<[largeFaceListId: Id, persistedFaceId: Id], void>;
  getLargeFaceListFace: Call<[largeFaceListId: Id, persistedFaceId: Id], PersistedFace>;
  updateLargeFaceListFace: Call<[largeFaceListId: Id, persistedFaceId: Id, body: Query], void>;
  trainLargeFaceList: Call<[largeFaceListId: Id], void>;
  getLargeFaceListTrainingStatus: Call<[largeFaceListId: Id], TrainingStatus>;
  listLargePersonGroups: Call<[input?: Query], LargePersonGroup[]>;
  deleteLargePersonGroup: Call<[largePersonGroupId: Id], void>;
  getLargePersonGroup: Call<[largePersonGroupId: Id, input?: Query], LargePersonGroup>;
  updateLargePersonGroup: Call<[largePersonGroupId: Id, body: Query], void>;
  createLargePersonGroup: Call<[largePersonGroupId: Id, body: Query], void>;
  listLargePersonGroupPersons: Call<[largePersonGroupId: Id, input?: Query], Person[]>;
  createLargePersonGroupPerson: Call<[largePersonGroupId: Id, body: Query], Person>;
  deleteLargePersonGroupPerson: Call<[largePersonGroupId: Id, personId: Id], void>;
  getLargePersonGroupPerson: Call<[largePersonGroupId: Id, personId: Id], Person>;
  updateLargePersonGroupPerson: Call<[largePersonGroupId: Id, personId: Id, body: Query], void>;
  addLargePersonGroupPersonFaceFromUrl: Call<[largePersonGroupId: Id, personId: Id, input: Query], PersistedFace>;
  deleteLargePersonGroupPersonFace: Call<[largePersonGroupId: Id, personId: Id, persistedFaceId: Id], void>;
  getLargePersonGroupPersonFace: Call<[largePersonGroupId: Id, personId: Id, persistedFaceId: Id], PersistedFace>;
  updateLargePersonGroupPersonFace: Call<[largePersonGroupId: Id, personId: Id, persistedFaceId: Id, body: Query], void>;
  trainLargePersonGroup: Call<[largePersonGroupId: Id], void>;
  getLargePersonGroupTrainingStatus: Call<[largePersonGroupId: Id], TrainingStatus>;
  getOperationStatus: Call<[operationId: Id], OperationStatus>;
  listPersonGroups: Call<[input?: Query], PersonGroup[]>;
  deletePersonGroup: Call<[personGroupId: Id], void>;
  getPersonGroup: Call<[personGroupId: Id, input?: Query], PersonGroup>;
  updatePersonGroup: Call<[personGroupId: Id, body: Query], void>;
  createPersonGroup: Call<[personGroupId: Id, body: Query], void>;
  listPersonGroupPersons: Call<[personGroupId: Id, input?: Query], Person[]>;
  createPersonGroupPerson: Call<[personGroupId: Id, body: Query], Person>;
  deletePersonGroupPerson: Call<[personGroupId: Id, personId: Id], void>;
  getPersonGroupPerson: Call<[personGroupId: Id, personId: Id], Person>;
  updatePersonGroupPerson: Call<[personGroupId: Id, personId: Id, body: Query], void>;
  addPersonGroupPersonFaceFromUrl: Call<[personGroupId: Id, personId: Id, input: Query], PersistedFace>;
  deletePersonGroupPersonFace: Call<[personGroupId: Id, personId: Id, persistedFaceId: Id], void>;
  getPersonGroupPersonFace: Call<[personGroupId: Id, personId: Id, persistedFaceId: Id], PersistedFace>;
  updatePersonGroupPersonFace: Call<[personGroupId: Id, personId: Id, persistedFaceId: Id, body: Query], void>;
  trainPersonGroup: Call<[personGroupId: Id], void>;
  getPersonGroupTrainingStatus: Call<[personGroupId: Id], TrainingStatus>;
  listSnapshots: Call<[input?: Query], Snapshot[]>;
  takeSnapshot: Call<[body: Query], void>;
  deleteSnapshot: Call<[snapshotId: Id], void>;
  getSnapshot: Call<[snapshotId: Id], Snapshot>;
  updateSnapshot: Call<[snapshotId: Id, body: Query], void>;
  applySnapshot: Call<[snapshotId: Id, body: Query], void>;
  verifyFaceToFace: Call<[body: { faceId1: string; faceId2: string }], VerifyResult>;
}

/** HTTP client for the Face API, with one typed method per endpoint. */
export interface FaceClient extends Methods {}

/** HTTP client for the Face API, with one typed method per endpoint. */
export class FaceClient extends CoreFaceClient {
  constructor(options: ClientOptions = {}) {
    super(options, DEFAULT_BASE_URL);
    const runner: OperationRunner = (operation, args) => {
      const [positional, requestOptions] = splitOptions(args, positionalCount(operation));
      const [pathParams, query, body] = splitArgs(operation, positional);
      return this.request(operation.method, buildPath(operation.path, pathParams), {
        query,
        body,
        signal: requestOptions.signal,
      });
    };
    installMethods(this, OPERATIONS, runner);
  }
}

/** Convenience factory mirroring `new FaceClient(options)`. */
export function createClient(options: ClientOptions = {}): FaceClient {
  return new FaceClient(options);
}
