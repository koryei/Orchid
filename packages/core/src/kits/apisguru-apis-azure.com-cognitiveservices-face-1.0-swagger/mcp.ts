/** Table-driven MCP layer of the Face API: one Zod-validated tool per endpoint row. */
import { z } from "zod";
import { OPERATIONS, toolNameOf, type BodyKind, type FaceOperation } from "./table.js";
import { sanitizeValue } from "./security.js";

/** One MCP tool bound to an OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<unknown>;
}

/** Largest serialized tool input accepted before schema validation. */
export const MAX_TOOL_INPUT_BYTES = 256 * 1024;

/** Minimal shape of the generated SDK methods the handlers call. */
export type ToolClient = Record<string, (...args: unknown[]) => Promise<unknown>>;

/** Body shapes whose fields are flattened into the top level of the tool input. */
const FLAT_BODIES: ReadonlySet<BodyKind> = new Set<BodyKind>([
  "findSimilar",
  "group",
  "identify",
  "snapshotTake",
  "verify",
]);

/**
 * Bounds hostile tool input before it reaches a schema or handler: rejects
 * `__proto__`/`constructor`/`prototype` keys, excessive nesting and oversized
 * payloads (denial-of-service hardening).
 */
export function assertBoundedInput(value: unknown): void {
  const serialized = JSON.stringify(sanitizeValue(value)) ?? "";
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
  return safeText(max, label).regex(NO_TRAVERSAL, "Path separators and traversal sequences are not allowed");
}

const collectionId = safeIdentifier(64, "Collection id")
  .min(1)
  .regex(/^[a-z0-9-_]+$/, "Must match ^[a-z0-9-_]+$/");

const resourceId = safeIdentifier(128, "Resource id").min(1).describe("Identifier of an existing resource.");

const recognitionModelName = z.enum(["recognition_01", "recognition_02"]);
const detectionModelName = z.enum(["detection_01", "detection_02"]);
const snapshotType = z.enum(["FaceList", "LargeFaceList", "LargePersonGroup", "PersonGroup"]);
const applyScope = z.array(safeIdentifier(128, "Apply scope entry")).max(100);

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

/** Schema for one query field of a row. */
function queryField(name: string): z.ZodTypeAny {
  switch (name) {
    case "returnRecognitionModel":
      return z.boolean().optional().describe("Return 'recognitionModel' in the response when true.");
    case "recognitionModel":
      return recognitionModelName.optional().describe("Recognition model of the resource.");
    case "detectionModel":
      return detectionModelName.optional().describe("Detection model used to detect faces.");
    case "start":
      return safeText(256, "start").optional().describe("Return entries with an id greater than this value.");
    case "top":
      return z.number().int().min(1).max(1000).optional().describe("Number of entries to return.");
    case "type":
      return snapshotType.optional().describe("Object type of the snapshots to list.");
    case "applyScope":
      return applyScope.optional().describe("Only snapshots applicable to these object ids.");
    case "returnFaceId":
      return z.boolean().optional().describe("Return faceIds of the detected faces.");
    case "returnFaceLandmarks":
      return z.boolean().optional().describe("Return face landmarks of the detected faces.");
    case "returnFaceAttributes":
      return z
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
        .describe("Face attributes to analyze and return.");
    case "userData":
      return safeText(1024, "Face userData").optional().describe("User data attached to the face.");
    case "targetFace":
      return z
        .array(z.number().int())
        .length(4)
        .optional()
        .describe("Face rectangle as [left, top, width, height].");
    default:
      return safeText(1024, name).optional();
  }
}

/** Schema for the request body of a row, if it has one. */
function bodySchema(kind: BodyKind): z.ZodObject<z.ZodRawShape> | undefined {
  switch (kind) {
    case "nameAndUserData":
      return nameAndUserData;
    case "metaData":
      return nameAndUserData.extend({ recognitionModel: recognitionModelName.optional() });
    case "updateFace":
      return z.object({ userData: safeText(1024, "userData").optional() });
    case "imageUrl":
      return z.object({ imageUrl });
    case "findSimilar":
      return z.object({
        faceId: resourceId,
        faceIds: z.array(resourceId).max(1000).optional(),
        faceListId: collectionId.optional(),
        largeFaceListId: collectionId.optional(),
        maxNumOfCandidatesReturned: z.number().int().min(1).max(1000).optional(),
        mode: z.enum(["matchPerson", "matchFace"]).optional(),
      });
    case "group":
      return z.object({ faceIds: z.array(resourceId).min(2).max(1000) });
    case "identify":
      return z.object({
        faceIds: z.array(resourceId).min(1).max(10),
        personGroupId: collectionId.optional(),
        largePersonGroupId: collectionId.optional(),
        maxNumOfCandidatesReturned: z.number().int().min(1).max(5).optional(),
        confidenceThreshold: z.number().min(0).max(1).optional(),
      });
    case "snapshotTake":
      return z.object({
        type: snapshotType,
        objectId: collectionId,
        applyScope: applyScope.min(1),
        userData: safeText(16384, "userData").optional(),
      });
    case "snapshotUpdate":
      return z.object({
        applyScope: applyScope.optional(),
        userData: safeText(16384, "userData").optional(),
      });
    case "snapshotApply":
      return z.object({ objectId: collectionId, mode: z.enum(["CreateNew"]).optional() });
    case "verify":
      return z.object({ faceId1: resourceId, faceId2: resourceId });
    default:
      return undefined;
  }
}

/** Whether a body is spread over the top level rather than nested under `body`. */
function isFlat(kind: BodyKind): boolean {
  return kind === "imageUrl" || FLAT_BODIES.has(kind);
}

const COLLECTION_PARAMS = new Set(["faceListId", "largeFaceListId", "personGroupId", "largePersonGroupId"]);

/** Schema for one path parameter of a row. */
export function pathField(name: string): z.ZodTypeAny {
  const schema = COLLECTION_PARAMS.has(name) ? collectionId : resourceId;
  return schema.describe(`Path parameter ${name}.`);
}

/** Strict Zod schema generated from the path, query and body of a row. */
export function buildSchema(operation: FaceOperation): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of operation.pathParams) {
    shape[name] = pathField(name);
  }
  for (const name of operation.query) {
    shape[name] = queryField(name);
  }
  const body = bodySchema(operation.body);
  if (body) {
    if (isFlat(operation.body)) {
      Object.assign(shape, body.shape);
    } else {
      shape["body"] = body;
    }
  }
  return z.object(shape).strict();
}

/** Short human description of one operation. */
export function describeOperation(operation: FaceOperation): string {
  return `${operation.operationId.replace(/_/g, " ")} (${operation.method} ${operation.path}).`;
}

/** Field names of the body schema of a row. */
function bodyKeys(kind: BodyKind): string[] {
  const schema = bodySchema(kind);
  return schema ? Object.keys(schema.shape) : [];
}

/** Positional arguments for one SDK call, derived from validated tool input. */
export function callArgs(operation: FaceOperation, parsed: Record<string, unknown>): unknown[] {
  const args: unknown[] = operation.pathParams.map((name) => parsed[name]);
  const query: Record<string, unknown> = {};
  for (const name of operation.query) {
    if (parsed[name] !== undefined) query[name] = parsed[name];
  }
  if (operation.body === "none") {
    if (operation.query.length > 0) args.push(query);
    return args;
  }
  let body: unknown;
  if (isFlat(operation.body)) {
    const flat: Record<string, unknown> = {};
    for (const key of bodyKeys(operation.body)) {
      if (parsed[key] !== undefined) flat[key] = parsed[key];
    }
    body = operation.body === "imageUrl" ? flat["imageUrl"] : flat;
  } else {
    body = parsed["body"];
  }
  if (operation.query.length > 0 || operation.body === "imageUrl") {
    query["body"] = body;
    args.push(query);
  } else {
    args.push(body);
  }
  return args;
}

/** Builds one MCP tool bound to the generated SDK methods. */
export function makeTool(client: ToolClient, operation: FaceOperation): McpTool {
  const inputSchema = guard(buildSchema(operation));
  return {
    name: toolNameOf(operation.operationId),
    description: describeOperation(operation),
    method: operation.method,
    path: operation.path,
    operationId: operation.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as Record<string, unknown>;
      const call = client[operation.sdkMethod];
      if (!call) {
        throw new Error(`Unknown SDK method: ${operation.sdkMethod}`);
      }
      return call(...callArgs(operation, parsed));
    },
  };
}

/** Builds the MCP tool catalogue for every row of the endpoint table. */
export function createTools(client: ToolClient): McpTool[] {
  return OPERATIONS.map((operation) => makeTool(client, operation));
}
