/** Endpoint table of the Azure Cognitive Services Face API (v1.0). */
import type { SdkEndpoint } from "./types.js";

/** Body shape of an operation: a named schema, a wrapped `body` field or a bare object. */
export type BodyKind =
  | "none"
  | "nameAndUserData"
  | "metaData"
  | "updateFace"
  | "imageUrl"
  | "findSimilar"
  | "group"
  | "identify"
  | "snapshotTake"
  | "snapshotUpdate"
  | "snapshotApply"
  | "verify";

/** One operation of the Face API with its query fields and body shape. */
export interface FaceOperation {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly sdkMethod: string;
  readonly query: readonly string[];
  readonly body: BodyKind;
  readonly pathParams: readonly string[];
}

/** Query field groups shared by several operations. */
export const Q_NONE: readonly string[] = [];
export const Q_RET: readonly string[] = ["returnRecognitionModel"];
export const Q_PAGE: readonly string[] = ["start", "top"];
export const Q_PAGE_RET: readonly string[] = ["start", "top", "returnRecognitionModel"];
export const Q_SNAPSHOT_LIST: readonly string[] = ["type", "applyScope"];
export const Q_DETECT: readonly string[] = [
  "returnFaceId",
  "returnFaceLandmarks",
  "returnFaceAttributes",
  "recognitionModel",
  "returnRecognitionModel",
  "detectionModel",
];
export const Q_FACE_ADD: readonly string[] = ["userData", "targetFace", "detectionModel"];

type Row = readonly [string, string, string, string, readonly string[], BodyKind];

/** Path parameters of a template, in order of appearance. */
export function pathParamsOf(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] as string);
}

const ROWS: readonly Row[] = [
  ["POST", "/detect", "Face_DetectWithUrl", "detectWithUrl", Q_DETECT, "imageUrl"],
  ["GET", "/facelists", "FaceList_List", "listFaceLists", Q_RET, "none"],
  ["DELETE", "/facelists/{faceListId}", "FaceList_Delete", "deleteFaceList", Q_NONE, "none"],
  ["GET", "/facelists/{faceListId}", "FaceList_Get", "getFaceList", Q_RET, "none"],
  ["PATCH", "/facelists/{faceListId}", "FaceList_Update", "updateFaceList", Q_NONE, "nameAndUserData"],
  ["PUT", "/facelists/{faceListId}", "FaceList_Create", "createFaceList", Q_NONE, "metaData"],
  ["POST", "/facelists/{faceListId}/persistedfaces", "FaceList_AddFaceFromUrl", "addFaceListFaceFromUrl", Q_FACE_ADD, "imageUrl"],
  ["DELETE", "/facelists/{faceListId}/persistedfaces/{persistedFaceId}", "FaceList_DeleteFace", "deleteFaceListFace", Q_NONE, "none"],
  ["POST", "/findsimilars", "Face_FindSimilar", "findSimilar", Q_NONE, "findSimilar"],
  ["POST", "/group", "Face_Group", "group", Q_NONE, "group"],
  ["POST", "/identify", "Face_Identify", "identify", Q_NONE, "identify"],
  ["GET", "/largefacelists", "LargeFaceList_List", "listLargeFaceLists", Q_RET, "none"],
  ["DELETE", "/largefacelists/{largeFaceListId}", "LargeFaceList_Delete", "deleteLargeFaceList", Q_NONE, "none"],
  ["GET", "/largefacelists/{largeFaceListId}", "LargeFaceList_Get", "getLargeFaceList", Q_RET, "none"],
  ["PATCH", "/largefacelists/{largeFaceListId}", "LargeFaceList_Update", "updateLargeFaceList", Q_NONE, "nameAndUserData"],
  ["PUT", "/largefacelists/{largeFaceListId}", "LargeFaceList_Create", "createLargeFaceList", Q_NONE, "metaData"],
  ["GET", "/largefacelists/{largeFaceListId}/persistedfaces", "LargeFaceList_ListFaces", "listLargeFaceListFaces", Q_PAGE, "none"],
  ["POST", "/largefacelists/{largeFaceListId}/persistedfaces", "LargeFaceList_AddFaceFromUrl", "addLargeFaceListFaceFromUrl", Q_FACE_ADD, "imageUrl"],
  ["DELETE", "/largefacelists/{largeFaceListId}/persistedfaces/{persistedFaceId}", "LargeFaceList_DeleteFace", "deleteLargeFaceListFace", Q_NONE, "none"],
  ["GET", "/largefacelists/{largeFaceListId}/persistedfaces/{persistedFaceId}", "LargeFaceList_GetFace", "getLargeFaceListFace", Q_NONE, "none"],
  ["PATCH", "/largefacelists/{largeFaceListId}/persistedfaces/{persistedFaceId}", "LargeFaceList_UpdateFace", "updateLargeFaceListFace", Q_NONE, "updateFace"],
  ["POST", "/largefacelists/{largeFaceListId}/train", "LargeFaceList_Train", "trainLargeFaceList", Q_NONE, "none"],
  ["GET", "/largefacelists/{largeFaceListId}/training", "LargeFaceList_GetTrainingStatus", "getLargeFaceListTrainingStatus", Q_NONE, "none"],
  ["GET", "/largepersongroups", "LargePersonGroup_List", "listLargePersonGroups", Q_PAGE_RET, "none"],
  ["DELETE", "/largepersongroups/{largePersonGroupId}", "LargePersonGroup_Delete", "deleteLargePersonGroup", Q_NONE, "none"],
  ["GET", "/largepersongroups/{largePersonGroupId}", "LargePersonGroup_Get", "getLargePersonGroup", Q_RET, "none"],
  ["PATCH", "/largepersongroups/{largePersonGroupId}", "LargePersonGroup_Update", "updateLargePersonGroup", Q_NONE, "nameAndUserData"],
  ["PUT", "/largepersongroups/{largePersonGroupId}", "LargePersonGroup_Create", "createLargePersonGroup", Q_NONE, "metaData"],
  ["GET", "/largepersongroups/{largePersonGroupId}/persons", "LargePersonGroupPerson_List", "listLargePersonGroupPersons", Q_PAGE, "none"],
  ["POST", "/largepersongroups/{largePersonGroupId}/persons", "LargePersonGroupPerson_Create", "createLargePersonGroupPerson", Q_NONE, "nameAndUserData"],
  ["DELETE", "/largepersongroups/{largePersonGroupId}/persons/{personId}", "LargePersonGroupPerson_Delete", "deleteLargePersonGroupPerson", Q_NONE, "none"],
  ["GET", "/largepersongroups/{largePersonGroupId}/persons/{personId}", "LargePersonGroupPerson_Get", "getLargePersonGroupPerson", Q_NONE, "none"],
  ["PATCH", "/largepersongroups/{largePersonGroupId}/persons/{personId}", "LargePersonGroupPerson_Update", "updateLargePersonGroupPerson", Q_NONE, "nameAndUserData"],
  ["POST", "/largepersongroups/{largePersonGroupId}/persons/{personId}/persistedfaces", "LargePersonGroupPerson_AddFaceFromUrl", "addLargePersonGroupPersonFaceFromUrl", Q_FACE_ADD, "imageUrl"],
  ["DELETE", "/largepersongroups/{largePersonGroupId}/persons/{personId}/persistedfaces/{persistedFaceId}", "LargePersonGroupPerson_DeleteFace", "deleteLargePersonGroupPersonFace", Q_NONE, "none"],
  ["GET", "/largepersongroups/{largePersonGroupId}/persons/{personId}/persistedfaces/{persistedFaceId}", "LargePersonGroupPerson_GetFace", "getLargePersonGroupPersonFace", Q_NONE, "none"],
  ["PATCH", "/largepersongroups/{largePersonGroupId}/persons/{personId}/persistedfaces/{persistedFaceId}", "LargePersonGroupPerson_UpdateFace", "updateLargePersonGroupPersonFace", Q_NONE, "updateFace"],
  ["POST", "/largepersongroups/{largePersonGroupId}/train", "LargePersonGroup_Train", "trainLargePersonGroup", Q_NONE, "none"],
  ["GET", "/largepersongroups/{largePersonGroupId}/training", "LargePersonGroup_GetTrainingStatus", "getLargePersonGroupTrainingStatus", Q_NONE, "none"],
  ["GET", "/operations/{operationId}", "Snapshot_GetOperationStatus", "getOperationStatus", Q_NONE, "none"],
  ["GET", "/persongroups", "PersonGroup_List", "listPersonGroups", Q_PAGE_RET, "none"],
  ["DELETE", "/persongroups/{personGroupId}", "PersonGroup_Delete", "deletePersonGroup", Q_NONE, "none"],
  ["GET", "/persongroups/{personGroupId}", "PersonGroup_Get", "getPersonGroup", Q_RET, "none"],
  ["PATCH", "/persongroups/{personGroupId}", "PersonGroup_Update", "updatePersonGroup", Q_NONE, "nameAndUserData"],
  ["PUT", "/persongroups/{personGroupId}", "PersonGroup_Create", "createPersonGroup", Q_NONE, "metaData"],
  ["GET", "/persongroups/{personGroupId}/persons", "PersonGroupPerson_List", "listPersonGroupPersons", Q_PAGE, "none"],
  ["POST", "/persongroups/{personGroupId}/persons", "PersonGroupPerson_Create", "createPersonGroupPerson", Q_NONE, "nameAndUserData"],
  ["DELETE", "/persongroups/{personGroupId}/persons/{personId}", "PersonGroupPerson_Delete", "deletePersonGroupPerson", Q_NONE, "none"],
  ["GET", "/persongroups/{personGroupId}/persons/{personId}", "PersonGroupPerson_Get", "getPersonGroupPerson", Q_NONE, "none"],
  ["PATCH", "/persongroups/{personGroupId}/persons/{personId}", "PersonGroupPerson_Update", "updatePersonGroupPerson", Q_NONE, "nameAndUserData"],
  ["POST", "/persongroups/{personGroupId}/persons/{personId}/persistedfaces", "PersonGroupPerson_AddFaceFromUrl", "addPersonGroupPersonFaceFromUrl", Q_FACE_ADD, "imageUrl"],
  ["DELETE", "/persongroups/{personGroupId}/persons/{personId}/persistedfaces/{persistedFaceId}", "PersonGroupPerson_DeleteFace", "deletePersonGroupPersonFace", Q_NONE, "none"],
  ["GET", "/persongroups/{personGroupId}/persons/{personId}/persistedfaces/{persistedFaceId}", "PersonGroupPerson_GetFace", "getPersonGroupPersonFace", Q_NONE, "none"],
  ["PATCH", "/persongroups/{personGroupId}/persons/{personId}/persistedfaces/{persistedFaceId}", "PersonGroupPerson_UpdateFace", "updatePersonGroupPersonFace", Q_NONE, "updateFace"],
  ["POST", "/persongroups/{personGroupId}/train", "PersonGroup_Train", "trainPersonGroup", Q_NONE, "none"],
  ["GET", "/persongroups/{personGroupId}/training", "PersonGroup_GetTrainingStatus", "getPersonGroupTrainingStatus", Q_NONE, "none"],
  ["GET", "/snapshots", "Snapshot_List", "listSnapshots", Q_SNAPSHOT_LIST, "none"],
  ["POST", "/snapshots", "Snapshot_Take", "takeSnapshot", Q_NONE, "snapshotTake"],
  ["DELETE", "/snapshots/{snapshotId}", "Snapshot_Delete", "deleteSnapshot", Q_NONE, "none"],
  ["GET", "/snapshots/{snapshotId}", "Snapshot_Get", "getSnapshot", Q_NONE, "none"],
  ["PATCH", "/snapshots/{snapshotId}", "Snapshot_Update", "updateSnapshot", Q_NONE, "snapshotUpdate"],
  ["POST", "/snapshots/{snapshotId}/apply", "Snapshot_Apply", "applySnapshot", Q_NONE, "snapshotApply"],
  ["POST", "/verify", "Face_VerifyFaceToFace", "verifyFaceToFace", Q_NONE, "verify"],
];

/** Every operation of the API, expanded from the compact row table. */
export const OPERATIONS: ReadonlyArray<FaceOperation> = ROWS.map(
  ([method, path, operationId, sdkMethod, query, body]) => ({
    method,
    path,
    operationId,
    sdkMethod,
    query,
    body,
    pathParams: pathParamsOf(path),
  })
);

/** Flat `(METHOD, path, operationId)` manifest of the SDK surface. */
export const SDK_ENDPOINTS: ReadonlyArray<SdkEndpoint> = OPERATIONS.map((operation) => ({
  method: operation.method,
  path: operation.path,
  operationId: operation.operationId,
}));

/** snake_case tool name derived from an operation id. */
export function toolNameOf(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/[^A-Za-z0-9]+/g, " ")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .join("_");
}
