import { z } from "zod";
import { FaceClient, sanitizeValue, type ClientOptions } from "./client.js";

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<unknown>;
}

interface ToolDefinition<T> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<T>;
  run: (input: T) => Promise<unknown>;
}

/** Largest serialized tool input accepted before schema validation. */
export const MAX_TOOL_INPUT_BYTES = 256 * 1024;

/**
 * Bounds hostile tool input before it reaches a schema or handler: rejects
 * `__proto__`/`constructor`/`prototype` keys, excessive nesting and oversized
 * payloads (denial-of-service hardening).
 */
export function assertBoundedInput(value: unknown): void {
  const sanitized = sanitizeValue(value);
  const serialized = JSON.stringify(sanitized) ?? "";
  if (serialized.length > MAX_TOOL_INPUT_BYTES) {
    throw new Error(`Tool input exceeds the maximum size of ${MAX_TOOL_INPUT_BYTES} bytes`);
  }
}

/** Wraps a schema with the input guard so `safeParse` rejects hostile payloads. */
function guard<T>(schema: z.ZodType<T>): z.ZodType<T> {
  return schema.superRefine((value, ctx) => {
    try {
      assertBoundedInput(value);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "Invalid tool input",
      });
    }
  }) as z.ZodType<T>;
}

function tool<T>(definition: ToolDefinition<T>): McpTool {
  const guarded = guard(definition.inputSchema);
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: guarded,
    handler: async (input: unknown): Promise<unknown> => {
      const parsed = guarded.parse(input);
      return definition.run(parsed);
    },
  };
}

/** Linear-time (no backtracking) control-character rejection. */
const NO_CONTROL_CHARS = /^[^\u0000-\u001f\u007f]*$/;
/** Linear-time traversal rejection: no `..` and no path separators. */
const NO_TRAVERSAL = /^(?!.*\.\.)[^\\/]*$/;

function safeText(max: number, label: string): z.ZodString {
  return z
    .string()
    .max(max)
    .regex(NO_CONTROL_CHARS, `${label} must not contain control characters`);
}

function safeIdentifier(max: number, label: string): z.ZodString {
  return safeText(max, label).regex(
    NO_TRAVERSAL,
    "Path separators and traversal sequences are not allowed"
  );
}

const collectionId = safeIdentifier(64, "Collection id")
  .min(1)
  .regex(/^[a-z0-9-_]+$/, "Must match ^[a-z0-9-_]+$");

const resourceId = safeIdentifier(128, "Resource id")
  .min(1)
  .describe("Identifier of an existing resource.");

const returnRecognitionModel = z
  .boolean()
  .optional()
  .describe("Return 'recognitionModel' in the response when true.");

const recognitionModel = z
  .enum(["recognition_01", "recognition_02"])
  .optional()
  .describe("Recognition model associated with the created or queried resource.");

const detectionModel = z
  .enum(["detection_01", "detection_02"])
  .optional()
  .describe("Detection model used to detect faces in the submitted image.");

const targetFace = z
  .array(z.number().int())
  .length(4)
  .optional()
  .describe("Face rectangle as [left, top, width, height] when the image contains several faces.");

const faceUserData = safeText(1024, "Face userData")
  .optional()
  .describe("User-specified data attached to the persisted face (1KB maximum).");

const imageUrl = z
  .object({
    url: safeText(2048, "Image URL")
      .url()
      .regex(/^https?:\/\//i, "Only http and https image URLs are supported")
      .describe("Publicly reachable URL of an image."),
  })
  .describe("A JSON document with a URL pointing to the image that is to be analyzed.");

const nameAndUserData = z.object({
  name: safeText(128, "Name").optional().describe("User defined name, maximum length is 128."),
  userData: safeText(16384, "userData").optional().describe("User specified data, up to 16KB."),
});

const metaData = nameAndUserData.extend({ recognitionModel });

const updateFaceBody = z.object({
  userData: safeText(1024, "userData").optional().describe("User-provided data attached to the face."),
});

const faceAttributes = z
  .array(
    z.enum([
      "age",
      "gender",
      "headPose",
      "smile",
      "facialHair",
      "glasses",
      "emotion",
      "hair",
      "makeup",
      "occlusion",
      "accessories",
      "blur",
      "exposure",
      "noise",
    ])
  )
  .max(32)
  .optional()
  .describe("Face attributes to analyze and return, for example [\"age\",\"gender\"].");

const applyScope = z.array(safeIdentifier(128, "Apply scope entry")).max(100);

const listPaging = z.object({
  start: safeText(256, "start").optional().describe("Return entries with an id greater than this value."),
  top: z.number().int().min(1).max(1000).optional().describe("Number of entries to return."),
});

export function createMcpTools(options: ClientOptions = {}): McpTool[] {
  const client = new FaceClient(options);

  return [
    tool({
      name: "face_detect_with_url",
      description: "Detect human faces in an image URL and return face rectangles with optional faceIds, landmarks and attributes.",
      method: "POST",
      path: "/detect",
      operationId: "Face_DetectWithUrl",
      inputSchema: z.object({
        imageUrl,
        returnFaceId: z.boolean().optional(),
        returnFaceLandmarks: z.boolean().optional(),
        returnFaceAttributes: faceAttributes,
        recognitionModel,
        returnRecognitionModel,
        detectionModel,
      }),
      run: (input) =>
        client.detectWithUrl({
          body: input.imageUrl,
          returnFaceId: input.returnFaceId,
          returnFaceLandmarks: input.returnFaceLandmarks,
          returnFaceAttributes: input.returnFaceAttributes,
          recognitionModel: input.recognitionModel,
          returnRecognitionModel: input.returnRecognitionModel,
          detectionModel: input.detectionModel,
        }),
    }),
    tool({
      name: "face_list_list",
      description: "List face lists with their faceListId, name, userData and recognitionModel.",
      method: "GET",
      path: "/facelists",
      operationId: "FaceList_List",
      inputSchema: z.object({ returnRecognitionModel }),
      run: (input) => client.listFaceLists({ returnRecognitionModel: input.returnRecognitionModel }),
    }),
    tool({
      name: "face_list_delete",
      description: "Delete a specified face list.",
      method: "DELETE",
      path: "/facelists/{faceListId}",
      operationId: "FaceList_Delete",
      inputSchema: z.object({ faceListId: collectionId }),
      run: (input) => client.deleteFaceList(input.faceListId),
    }),
    tool({
      name: "face_list_get",
      description: "Retrieve a face list's metadata and the faces it contains.",
      method: "GET",
      path: "/facelists/{faceListId}",
      operationId: "FaceList_Get",
      inputSchema: z.object({ faceListId: collectionId, returnRecognitionModel }),
      run: (input) =>
        client.getFaceList(input.faceListId, { returnRecognitionModel: input.returnRecognitionModel }),
    }),
    tool({
      name: "face_list_update",
      description: "Update the name or userData of a face list.",
      method: "PATCH",
      path: "/facelists/{faceListId}",
      operationId: "FaceList_Update",
      inputSchema: z.object({ faceListId: collectionId, body: nameAndUserData }),
      run: (input) => client.updateFaceList(input.faceListId, input.body),
    }),
    tool({
      name: "face_list_create",
      description: "Create an empty face list with a user-specified id, name and optional recognition model.",
      method: "PUT",
      path: "/facelists/{faceListId}",
      operationId: "FaceList_Create",
      inputSchema: z.object({ faceListId: collectionId, body: metaData }),
      run: (input) => client.createFaceList(input.faceListId, input.body),
    }),
    tool({
      name: "face_list_add_face_from_url",
      description: "Add a face from an image URL to a face list and return the new persistedFaceId.",
      method: "POST",
      path: "/facelists/{faceListId}/persistedfaces",
      operationId: "FaceList_AddFaceFromUrl",
      inputSchema: z.object({
        faceListId: collectionId,
        imageUrl,
        userData: faceUserData,
        targetFace,
        detectionModel,
      }),
      run: (input) =>
        client.addFaceListFaceFromUrl(input.faceListId, {
          body: input.imageUrl,
          userData: input.userData,
          targetFace: input.targetFace,
          detectionModel: input.detectionModel,
        }),
    }),
    tool({
      name: "face_list_delete_face",
      description: "Delete a face from a face list by faceListId and persistedFaceId.",
      method: "DELETE",
      path: "/facelists/{faceListId}/persistedfaces/{persistedFaceId}",
      operationId: "FaceList_DeleteFace",
      inputSchema: z.object({ faceListId: collectionId, persistedFaceId: resourceId }),
      run: (input) => client.deleteFaceListFace(input.faceListId, input.persistedFaceId),
    }),
    tool({
      name: "face_find_similar",
      description: "Search similar-looking faces from a faceId array, a face list or a large face list.",
      method: "POST",
      path: "/findsimilars",
      operationId: "Face_FindSimilar",
      inputSchema: z.object({
        faceId: resourceId,
        faceIds: z.array(resourceId).max(1000).optional(),
        faceListId: collectionId.optional(),
        largeFaceListId: collectionId.optional(),
        maxNumOfCandidatesReturned: z.number().int().min(1).max(1000).optional(),
        mode: z.enum(["matchPerson", "matchFace"]).optional(),
      }),
      run: (input) =>
        client.findSimilar({
          faceId: input.faceId,
          faceIds: input.faceIds,
          faceListId: input.faceListId,
          largeFaceListId: input.largeFaceListId,
          maxNumOfCandidatesReturned: input.maxNumOfCandidatesReturned,
          mode: input.mode,
        }),
    }),
    tool({
      name: "face_group",
      description: "Divide candidate faces into groups based on face similarity.",
      method: "POST",
      path: "/group",
      operationId: "Face_Group",
      inputSchema: z.object({ faceIds: z.array(resourceId).min(2).max(1000) }),
      run: (input) => client.group({ faceIds: input.faceIds }),
    }),
    tool({
      name: "face_identify",
      description: "One-to-many identification of faces against a person group or large person group.",
      method: "POST",
      path: "/identify",
      operationId: "Face_Identify",
      inputSchema: z.object({
        faceIds: z.array(resourceId).min(1).max(10),
        personGroupId: collectionId.optional(),
        largePersonGroupId: collectionId.optional(),
        maxNumOfCandidatesReturned: z.number().int().min(1).max(5).optional(),
        confidenceThreshold: z.number().min(0).max(1).optional(),
      }),
      run: (input) =>
        client.identify({
          faceIds: input.faceIds,
          personGroupId: input.personGroupId,
          largePersonGroupId: input.largePersonGroupId,
          maxNumOfCandidatesReturned: input.maxNumOfCandidatesReturned,
          confidenceThreshold: input.confidenceThreshold,
        }),
    }),
    tool({
      name: "large_face_list_list",
      description: "List large face lists with their ids, names, userData and recognition model.",
      method: "GET",
      path: "/largefacelists",
      operationId: "LargeFaceList_List",
      inputSchema: z.object({ returnRecognitionModel }),
      run: (input) => client.listLargeFaceLists({ returnRecognitionModel: input.returnRecognitionModel }),
    }),
    tool({
      name: "large_face_list_delete",
      description: "Delete a specified large face list.",
      method: "DELETE",
      path: "/largefacelists/{largeFaceListId}",
      operationId: "LargeFaceList_Delete",
      inputSchema: z.object({ largeFaceListId: collectionId }),
      run: (input) => client.deleteLargeFaceList(input.largeFaceListId),
    }),
    tool({
      name: "large_face_list_get",
      description: "Retrieve a large face list's id, name, userData and recognition model.",
      method: "GET",
      path: "/largefacelists/{largeFaceListId}",
      operationId: "LargeFaceList_Get",
      inputSchema: z.object({ largeFaceListId: collectionId, returnRecognitionModel }),
      run: (input) =>
        client.getLargeFaceList(input.largeFaceListId, {
          returnRecognitionModel: input.returnRecognitionModel,
        }),
    }),
    tool({
      name: "large_face_list_update",
      description: "Update the name or userData of a large face list.",
      method: "PATCH",
      path: "/largefacelists/{largeFaceListId}",
      operationId: "LargeFaceList_Update",
      inputSchema: z.object({ largeFaceListId: collectionId, body: nameAndUserData }),
      run: (input) => client.updateLargeFaceList(input.largeFaceListId, input.body),
    }),
    tool({
      name: "large_face_list_create",
      description: "Create an empty large face list with a user-specified id, name and optional recognition model.",
      method: "PUT",
      path: "/largefacelists/{largeFaceListId}",
      operationId: "LargeFaceList_Create",
      inputSchema: z.object({ largeFaceListId: collectionId, body: metaData }),
      run: (input) => client.createLargeFaceList(input.largeFaceListId, input.body),
    }),
    tool({
      name: "large_face_list_list_faces",
      description: "List all faces in a large face list with their persistedFaceIds and userData.",
      method: "GET",
      path: "/largefacelists/{largeFaceListId}/persistedfaces",
      operationId: "LargeFaceList_ListFaces",
      inputSchema: z.object({ largeFaceListId: collectionId }).merge(listPaging),
      run: (input) =>
        client.listLargeFaceListFaces(input.largeFaceListId, { start: input.start, top: input.top }),
    }),
    tool({
      name: "large_face_list_add_face_from_url",
      description: "Add a face from an image URL to a large face list and return the new persistedFaceId.",
      method: "POST",
      path: "/largefacelists/{largeFaceListId}/persistedfaces",
      operationId: "LargeFaceList_AddFaceFromUrl",
      inputSchema: z.object({
        largeFaceListId: collectionId,
        imageUrl,
        userData: faceUserData,
        targetFace,
        detectionModel,
      }),
      run: (input) =>
        client.addLargeFaceListFaceFromUrl(input.largeFaceListId, {
          body: input.imageUrl,
          userData: input.userData,
          targetFace: input.targetFace,
          detectionModel: input.detectionModel,
        }),
    }),
    tool({
      name: "large_face_list_delete_face",
      description: "Delete a face from a large face list by largeFaceListId and persistedFaceId.",
      method: "DELETE",
      path: "/largefacelists/{largeFaceListId}/persistedfaces/{persistedFaceId}",
      operationId: "LargeFaceList_DeleteFace",
      inputSchema: z.object({ largeFaceListId: collectionId, persistedFaceId: resourceId }),
      run: (input) => client.deleteLargeFaceListFace(input.largeFaceListId, input.persistedFaceId),
    }),
    tool({
      name: "large_face_list_get_face",
      description: "Retrieve information about a persisted face inside a large face list.",
      method: "GET",
      path: "/largefacelists/{largeFaceListId}/persistedfaces/{persistedFaceId}",
      operationId: "LargeFaceList_GetFace",
      inputSchema: z.object({ largeFaceListId: collectionId, persistedFaceId: resourceId }),
      run: (input) => client.getLargeFaceListFace(input.largeFaceListId, input.persistedFaceId),
    }),
    tool({
      name: "large_face_list_update_face",
      description: "Update a persisted face's userData field inside a large face list.",
      method: "PATCH",
      path: "/largefacelists/{largeFaceListId}/persistedfaces/{persistedFaceId}",
      operationId: "LargeFaceList_UpdateFace",
      inputSchema: z.object({
        largeFaceListId: collectionId,
        persistedFaceId: resourceId,
        body: updateFaceBody,
      }),
      run: (input) =>
        client.updateLargeFaceListFace(input.largeFaceListId, input.persistedFaceId, input.body),
    }),
    tool({
      name: "large_face_list_train",
      description: "Queue a large face list training task so it is ready for find similar.",
      method: "POST",
      path: "/largefacelists/{largeFaceListId}/train",
      operationId: "LargeFaceList_Train",
      inputSchema: z.object({ largeFaceListId: collectionId }),
      run: (input) => client.trainLargeFaceList(input.largeFaceListId),
    }),
    tool({
      name: "large_face_list_get_training_status",
      description: "Retrieve the training status of a large face list.",
      method: "GET",
      path: "/largefacelists/{largeFaceListId}/training",
      operationId: "LargeFaceList_GetTrainingStatus",
      inputSchema: z.object({ largeFaceListId: collectionId }),
      run: (input) => client.getLargeFaceListTrainingStatus(input.largeFaceListId),
    }),
    tool({
      name: "large_person_group_list",
      description: "List large person groups with paging by start id and top count.",
      method: "GET",
      path: "/largepersongroups",
      operationId: "LargePersonGroup_List",
      inputSchema: listPaging.extend({ returnRecognitionModel }),
      run: (input) =>
        client.listLargePersonGroups({
          start: input.start,
          top: input.top,
          returnRecognitionModel: input.returnRecognitionModel,
        }),
    }),
    tool({
      name: "large_person_group_delete",
      description: "Delete an existing large person group and all person features it contains.",
      method: "DELETE",
      path: "/largepersongroups/{largePersonGroupId}",
      operationId: "LargePersonGroup_Delete",
      inputSchema: z.object({ largePersonGroupId: collectionId }),
      run: (input) => client.deleteLargePersonGroup(input.largePersonGroupId),
    }),
    tool({
      name: "large_person_group_get",
      description: "Retrieve a large person group's name, userData and recognition model.",
      method: "GET",
      path: "/largepersongroups/{largePersonGroupId}",
      operationId: "LargePersonGroup_Get",
      inputSchema: z.object({ largePersonGroupId: collectionId, returnRecognitionModel }),
      run: (input) =>
        client.getLargePersonGroup(input.largePersonGroupId, {
          returnRecognitionModel: input.returnRecognitionModel,
        }),
    }),
    tool({
      name: "large_person_group_update",
      description: "Update a large person group's display name and userData.",
      method: "PATCH",
      path: "/largepersongroups/{largePersonGroupId}",
      operationId: "LargePersonGroup_Update",
      inputSchema: z.object({ largePersonGroupId: collectionId, body: nameAndUserData }),
      run: (input) => client.updateLargePersonGroup(input.largePersonGroupId, input.body),
    }),
    tool({
      name: "large_person_group_create",
      description: "Create a large person group with a user-specified id, name and optional recognition model.",
      method: "PUT",
      path: "/largepersongroups/{largePersonGroupId}",
      operationId: "LargePersonGroup_Create",
      inputSchema: z.object({ largePersonGroupId: collectionId, body: metaData }),
      run: (input) => client.createLargePersonGroup(input.largePersonGroupId, input.body),
    }),
    tool({
      name: "large_person_group_person_list",
      description: "List all persons in a large person group with paging.",
      method: "GET",
      path: "/largepersongroups/{largePersonGroupId}/persons",
      operationId: "LargePersonGroupPerson_List",
      inputSchema: z.object({ largePersonGroupId: collectionId }).merge(listPaging),
      run: (input) =>
        client.listLargePersonGroupPersons(input.largePersonGroupId, {
          start: input.start,
          top: input.top,
        }),
    }),
    tool({
      name: "large_person_group_person_create",
      description: "Create a new person in a specified large person group.",
      method: "POST",
      path: "/largepersongroups/{largePersonGroupId}/persons",
      operationId: "LargePersonGroupPerson_Create",
      inputSchema: z.object({ largePersonGroupId: collectionId, body: nameAndUserData }),
      run: (input) => client.createLargePersonGroupPerson(input.largePersonGroupId, input.body),
    }),
    tool({
      name: "large_person_group_person_delete",
      description: "Delete an existing person from a large person group.",
      method: "DELETE",
      path: "/largepersongroups/{largePersonGroupId}/persons/{personId}",
      operationId: "LargePersonGroupPerson_Delete",
      inputSchema: z.object({ largePersonGroupId: collectionId, personId: resourceId }),
      run: (input) => client.deleteLargePersonGroupPerson(input.largePersonGroupId, input.personId),
    }),
    tool({
      name: "large_person_group_person_get",
      description: "Retrieve a person's name, userData and persisted face ids in a large person group.",
      method: "GET",
      path: "/largepersongroups/{largePersonGroupId}/persons/{personId}",
      operationId: "LargePersonGroupPerson_Get",
      inputSchema: z.object({ largePersonGroupId: collectionId, personId: resourceId }),
      run: (input) => client.getLargePersonGroupPerson(input.largePersonGroupId, input.personId),
    }),
    tool({
      name: "large_person_group_person_update",
      description: "Update the name or userData of a person in a large person group.",
      method: "PATCH",
      path: "/largepersongroups/{largePersonGroupId}/persons/{personId}",
      operationId: "LargePersonGroupPerson_Update",
      inputSchema: z.object({
        largePersonGroupId: collectionId,
        personId: resourceId,
        body: nameAndUserData,
      }),
      run: (input) =>
        client.updateLargePersonGroupPerson(input.largePersonGroupId, input.personId, input.body),
    }),
    tool({
      name: "large_person_group_person_add_face_from_url",
      description: "Add a face from an image URL to a person in a large person group.",
      method: "POST",
      path: "/largepersongroups/{largePersonGroupId}/persons/{personId}/persistedfaces",
      operationId: "LargePersonGroupPerson_AddFaceFromUrl",
      inputSchema: z.object({
        largePersonGroupId: collectionId,
        personId: resourceId,
        imageUrl,
        userData: faceUserData,
        targetFace,
        detectionModel,
      }),
      run: (input) =>
        client.addLargePersonGroupPersonFaceFromUrl(input.largePersonGroupId, input.personId, {
          body: input.imageUrl,
          userData: input.userData,
          targetFace: input.targetFace,
          detectionModel: input.detectionModel,
        }),
    }),
    tool({
      name: "large_person_group_person_delete_face",
      description: "Delete a face from a person in a large person group.",
      method: "DELETE",
      path: "/largepersongroups/{largePersonGroupId}/persons/{personId}/persistedfaces/{persistedFaceId}",
      operationId: "LargePersonGroupPerson_DeleteFace",
      inputSchema: z.object({
        largePersonGroupId: collectionId,
        personId: resourceId,
        persistedFaceId: resourceId,
      }),
      run: (input) =>
        client.deleteLargePersonGroupPersonFace(
          input.largePersonGroupId,
          input.personId,
          input.persistedFaceId
        ),
    }),
    tool({
      name: "large_person_group_person_get_face",
      description: "Retrieve information about a persisted face of a person in a large person group.",
      method: "GET",
      path: "/largepersongroups/{largePersonGroupId}/persons/{personId}/persistedfaces/{persistedFaceId}",
      operationId: "LargePersonGroupPerson_GetFace",
      inputSchema: z.object({
        largePersonGroupId: collectionId,
        personId: resourceId,
        persistedFaceId: resourceId,
      }),
      run: (input) =>
        client.getLargePersonGroupPersonFace(
          input.largePersonGroupId,
          input.personId,
          input.persistedFaceId
        ),
    }),
    tool({
      name: "large_person_group_person_update_face",
      description: "Update a person persisted face's userData field in a large person group.",
      method: "PATCH",
      path: "/largepersongroups/{largePersonGroupId}/persons/{personId}/persistedfaces/{persistedFaceId}",
      operationId: "LargePersonGroupPerson_UpdateFace",
      inputSchema: z.object({
        largePersonGroupId: collectionId,
        personId: resourceId,
        persistedFaceId: resourceId,
        body: updateFaceBody,
      }),
      run: (input) =>
        client.updateLargePersonGroupPersonFace(
          input.largePersonGroupId,
          input.personId,
          input.persistedFaceId,
          input.body
        ),
    }),
    tool({
      name: "large_person_group_train",
      description: "Queue a large person group training task so it is ready for identify.",
      method: "POST",
      path: "/largepersongroups/{largePersonGroupId}/train",
      operationId: "LargePersonGroup_Train",
      inputSchema: z.object({ largePersonGroupId: collectionId }),
      run: (input) => client.trainLargePersonGroup(input.largePersonGroupId),
    }),
    tool({
      name: "large_person_group_get_training_status",
      description: "Retrieve the training status of a large person group.",
      method: "GET",
      path: "/largepersongroups/{largePersonGroupId}/training",
      operationId: "LargePersonGroup_GetTrainingStatus",
      inputSchema: z.object({ largePersonGroupId: collectionId }),
      run: (input) => client.getLargePersonGroupTrainingStatus(input.largePersonGroupId),
    }),
    tool({
      name: "snapshot_get_operation_status",
      description: "Retrieve the status of a take or apply snapshot operation.",
      method: "GET",
      path: "/operations/{operationId}",
      operationId: "Snapshot_GetOperationStatus",
      inputSchema: z.object({ operationId: resourceId }),
      run: (input) => client.getOperationStatus(input.operationId),
    }),
    tool({
      name: "person_group_list",
      description: "List person groups with paging by start id and top count.",
      method: "GET",
      path: "/persongroups",
      operationId: "PersonGroup_List",
      inputSchema: listPaging.extend({ returnRecognitionModel }),
      run: (input) =>
        client.listPersonGroups({
          start: input.start,
          top: input.top,
          returnRecognitionModel: input.returnRecognitionModel,
        }),
    }),
    tool({
      name: "person_group_delete",
      description: "Delete an existing person group and all person features it contains.",
      method: "DELETE",
      path: "/persongroups/{personGroupId}",
      operationId: "PersonGroup_Delete",
      inputSchema: z.object({ personGroupId: collectionId }),
      run: (input) => client.deletePersonGroup(input.personGroupId),
    }),
    tool({
      name: "person_group_get",
      description: "Retrieve a person group's name, userData and recognition model.",
      method: "GET",
      path: "/persongroups/{personGroupId}",
      operationId: "PersonGroup_Get",
      inputSchema: z.object({ personGroupId: collectionId, returnRecognitionModel }),
      run: (input) =>
        client.getPersonGroup(input.personGroupId, {
          returnRecognitionModel: input.returnRecognitionModel,
        }),
    }),
    tool({
      name: "person_group_update",
      description: "Update a person group's display name and userData.",
      method: "PATCH",
      path: "/persongroups/{personGroupId}",
      operationId: "PersonGroup_Update",
      inputSchema: z.object({ personGroupId: collectionId, body: nameAndUserData }),
      run: (input) => client.updatePersonGroup(input.personGroupId, input.body),
    }),
    tool({
      name: "person_group_create",
      description: "Create a person group with a user-specified id, name and optional recognition model.",
      method: "PUT",
      path: "/persongroups/{personGroupId}",
      operationId: "PersonGroup_Create",
      inputSchema: z.object({ personGroupId: collectionId, body: metaData }),
      run: (input) => client.createPersonGroup(input.personGroupId, input.body),
    }),
    tool({
      name: "person_group_person_list",
      description: "List all persons in a person group with paging.",
      method: "GET",
      path: "/persongroups/{personGroupId}/persons",
      operationId: "PersonGroupPerson_List",
      inputSchema: z.object({ personGroupId: collectionId }).merge(listPaging),
      run: (input) =>
        client.listPersonGroupPersons(input.personGroupId, { start: input.start, top: input.top }),
    }),
    tool({
      name: "person_group_person_create",
      description: "Create a new person in a specified person group.",
      method: "POST",
      path: "/persongroups/{personGroupId}/persons",
      operationId: "PersonGroupPerson_Create",
      inputSchema: z.object({ personGroupId: collectionId, body: nameAndUserData }),
      run: (input) => client.createPersonGroupPerson(input.personGroupId, input.body),
    }),
    tool({
      name: "person_group_person_delete",
      description: "Delete an existing person from a person group.",
      method: "DELETE",
      path: "/persongroups/{personGroupId}/persons/{personId}",
      operationId: "PersonGroupPerson_Delete",
      inputSchema: z.object({ personGroupId: collectionId, personId: resourceId }),
      run: (input) => client.deletePersonGroupPerson(input.personGroupId, input.personId),
    }),
    tool({
      name: "person_group_person_get",
      description: "Retrieve a person's information in a person group, including persisted faces.",
      method: "GET",
      path: "/persongroups/{personGroupId}/persons/{personId}",
      operationId: "PersonGroupPerson_Get",
      inputSchema: z.object({ personGroupId: collectionId, personId: resourceId }),
      run: (input) => client.getPersonGroupPerson(input.personGroupId, input.personId),
    }),
    tool({
      name: "person_group_person_update",
      description: "Update the name or userData of a person in a person group.",
      method: "PATCH",
      path: "/persongroups/{personGroupId}/persons/{personId}",
      operationId: "PersonGroupPerson_Update",
      inputSchema: z.object({ personGroupId: collectionId, personId: resourceId, body: nameAndUserData }),
      run: (input) => client.updatePersonGroupPerson(input.personGroupId, input.personId, input.body),
    }),
    tool({
      name: "person_group_person_add_face_from_url",
      description: "Add a face from an image URL to a person in a person group.",
      method: "POST",
      path: "/persongroups/{personGroupId}/persons/{personId}/persistedfaces",
      operationId: "PersonGroupPerson_AddFaceFromUrl",
      inputSchema: z.object({
        personGroupId: collectionId,
        personId: resourceId,
        imageUrl,
        userData: faceUserData,
        targetFace,
        detectionModel,
      }),
      run: (input) =>
        client.addPersonGroupPersonFaceFromUrl(input.personGroupId, input.personId, {
          body: input.imageUrl,
          userData: input.userData,
          targetFace: input.targetFace,
          detectionModel: input.detectionModel,
        }),
    }),
    tool({
      name: "person_group_person_delete_face",
      description: "Delete a face from a person in a person group.",
      method: "DELETE",
      path: "/persongroups/{personGroupId}/persons/{personId}/persistedfaces/{persistedFaceId}",
      operationId: "PersonGroupPerson_DeleteFace",
      inputSchema: z.object({
        personGroupId: collectionId,
        personId: resourceId,
        persistedFaceId: resourceId,
      }),
      run: (input) =>
        client.deletePersonGroupPersonFace(input.personGroupId, input.personId, input.persistedFaceId),
    }),
    tool({
      name: "person_group_person_get_face",
      description: "Retrieve information about a persisted face of a person in a person group.",
      method: "GET",
      path: "/persongroups/{personGroupId}/persons/{personId}/persistedfaces/{persistedFaceId}",
      operationId: "PersonGroupPerson_GetFace",
      inputSchema: z.object({
        personGroupId: collectionId,
        personId: resourceId,
        persistedFaceId: resourceId,
      }),
      run: (input) =>
        client.getPersonGroupPersonFace(input.personGroupId, input.personId, input.persistedFaceId),
    }),
    tool({
      name: "person_group_person_update_face",
      description: "Update a person persisted face's userData field in a person group.",
      method: "PATCH",
      path: "/persongroups/{personGroupId}/persons/{personId}/persistedfaces/{persistedFaceId}",
      operationId: "PersonGroupPerson_UpdateFace",
      inputSchema: z.object({
        personGroupId: collectionId,
        personId: resourceId,
        persistedFaceId: resourceId,
        body: updateFaceBody,
      }),
      run: (input) =>
        client.updatePersonGroupPersonFace(
          input.personGroupId,
          input.personId,
          input.persistedFaceId,
          input.body
        ),
    }),
    tool({
      name: "person_group_train",
      description: "Queue a person group training task so it is ready for identify.",
      method: "POST",
      path: "/persongroups/{personGroupId}/train",
      operationId: "PersonGroup_Train",
      inputSchema: z.object({ personGroupId: collectionId }),
      run: (input) => client.trainPersonGroup(input.personGroupId),
    }),
    tool({
      name: "person_group_get_training_status",
      description: "Retrieve the training status of a person group.",
      method: "GET",
      path: "/persongroups/{personGroupId}/training",
      operationId: "PersonGroup_GetTrainingStatus",
      inputSchema: z.object({ personGroupId: collectionId }),
      run: (input) => client.getPersonGroupTrainingStatus(input.personGroupId),
    }),
    tool({
      name: "snapshot_list",
      description: "List accessible snapshots with an optional object type and apply scope filter.",
      method: "GET",
      path: "/snapshots",
      operationId: "Snapshot_List",
      inputSchema: z.object({
        type: z.enum(["FaceList", "LargeFaceList", "LargePersonGroup", "PersonGroup"]).optional(),
        applyScope: applyScope.optional(),
      }),
      run: (input) => client.listSnapshots({ type: input.type, applyScope: input.applyScope }),
    }),
    tool({
      name: "snapshot_take",
      description: "Submit an operation to take a snapshot of a face list, person group or large collection.",
      method: "POST",
      path: "/snapshots",
      operationId: "Snapshot_Take",
      inputSchema: z.object({
        type: z.enum(["FaceList", "LargeFaceList", "LargePersonGroup", "PersonGroup"]),
        objectId: collectionId,
        applyScope: applyScope.min(1),
        userData: safeText(16384, "userData").optional(),
      }),
      run: (input) =>
        client.takeSnapshot({
          type: input.type,
          objectId: input.objectId,
          applyScope: input.applyScope,
          userData: input.userData,
        }),
    }),
    tool({
      name: "snapshot_delete",
      description: "Delete an existing snapshot and all object data it holds.",
      method: "DELETE",
      path: "/snapshots/{snapshotId}",
      operationId: "Snapshot_Delete",
      inputSchema: z.object({ snapshotId: resourceId }),
      run: (input) => client.deleteSnapshot(input.snapshotId),
    }),
    tool({
      name: "snapshot_get",
      description: "Retrieve information about a snapshot.",
      method: "GET",
      path: "/snapshots/{snapshotId}",
      operationId: "Snapshot_Get",
      inputSchema: z.object({ snapshotId: resourceId }),
      run: (input) => client.getSnapshot(input.snapshotId),
    }),
    tool({
      name: "snapshot_update",
      description: "Update the apply scope or userData of a snapshot.",
      method: "PATCH",
      path: "/snapshots/{snapshotId}",
      operationId: "Snapshot_Update",
      inputSchema: z.object({
        snapshotId: resourceId,
        body: z.object({
          applyScope: applyScope.optional(),
          userData: safeText(16384, "userData").optional(),
        }),
      }),
      run: (input) => client.updateSnapshot(input.snapshotId, input.body),
    }),
    tool({
      name: "snapshot_apply",
      description: "Submit an operation to apply a snapshot to the current subscription.",
      method: "POST",
      path: "/snapshots/{snapshotId}/apply",
      operationId: "Snapshot_Apply",
      inputSchema: z.object({
        snapshotId: resourceId,
        body: z.object({
          objectId: collectionId,
          mode: z.enum(["CreateNew"]).optional(),
        }),
      }),
      run: (input) => client.applySnapshot(input.snapshotId, input.body),
    }),
    tool({
      name: "face_verify_face_to_face",
      description: "Verify whether two faces belong to the same person.",
      method: "POST",
      path: "/verify",
      operationId: "Face_VerifyFaceToFace",
      inputSchema: z.object({ faceId1: resourceId, faceId2: resourceId }),
      run: (input) => client.verifyFaceToFace({ faceId1: input.faceId1, faceId2: input.faceId2 }),
    }),
  ];
}

export const MCP_TOOLS: ReadonlyArray<McpTool> = createMcpTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
