/**
 * Zod input schemas for the MCP tools of the training API.
 *
 * Each schema is generated from the operation's row: path placeholders become
 * required identifier fields, the row's query names become fields of their
 * documented type (required when the row says so) and the row's body key
 * becomes a structured payload.
 */
import { z } from "zod";
import { pathParams, type TrainingRow } from "./endpoints";

const idSchema = z.string().min(1).describe("Resource identifier (GUID).");
const orderBySchema = z.enum(["Newest", "Oldest"]);

const regionSchema = z.object({
  tagId: idSchema,
  left: z.number(),
  top: z.number(),
  width: z.number(),
  height: z.number(),
});

const projectSchema = z.object({
  created: z.string().optional(),
  description: z.string().optional(),
  id: z.string().optional(),
  lastModified: z.string().optional(),
  name: z.string().optional(),
  settings: z
    .object({
      classificationType: z.enum(["Multiclass", "Multilabel"]).optional(),
      domainId: z.string().optional(),
    })
    .optional(),
  thumbnailUri: z.string().optional(),
});

const iterationSchema = z.object({
  classificationType: z.enum(["Multiclass", "Multilabel"]).optional(),
  created: z.string().optional(),
  domainId: z.string().optional(),
  exportable: z.boolean().optional(),
  id: z.string().optional(),
  isDefault: z.boolean().optional(),
  lastModified: z.string().optional(),
  name: z.string().optional(),
  projectId: z.string().optional(),
  status: z.string().optional(),
  trainedAt: z.string().optional(),
});

const tagSchema = z.object({
  description: z.string().optional(),
  id: z.string().optional(),
  imageCount: z.number().int().optional(),
  name: z.string().optional(),
});

const imageFileCreateEntrySchema = z.object({
  contents: z.string().optional().describe("Base64-encoded image bytes."),
  name: z.string().optional(),
  regions: z.array(regionSchema).optional(),
  tagIds: z.array(idSchema).optional(),
});

const imageFileCreateBatchSchema = z.object({
  images: z.array(imageFileCreateEntrySchema).optional(),
  tagIds: z.array(idSchema).optional(),
});

const imageIdCreateEntrySchema = z.object({
  id: idSchema.optional(),
  regions: z.array(regionSchema).optional(),
  tagIds: z.array(idSchema).optional(),
});

const imageIdCreateBatchSchema = z.object({
  images: z.array(imageIdCreateEntrySchema).optional(),
  tagIds: z.array(idSchema).optional(),
});

const imageUrlCreateEntrySchema = z.object({
  regions: z.array(regionSchema).optional(),
  tagIds: z.array(idSchema).optional(),
  url: z.string().optional(),
});

const imageUrlCreateBatchSchema = z.object({
  images: z.array(imageUrlCreateEntrySchema).optional(),
  tagIds: z.array(idSchema).optional(),
});

const imageRegionCreateEntrySchema = z.object({
  imageId: idSchema,
  tagId: idSchema,
  left: z.number(),
  top: z.number(),
  width: z.number(),
  height: z.number(),
});

const imageRegionCreateBatchSchema = z.object({
  regions: z.array(imageRegionCreateEntrySchema).optional(),
});

const imageTagCreateEntrySchema = z.object({
  imageId: idSchema.optional(),
  tagId: idSchema.optional(),
});

const imageTagCreateBatchSchema = z.object({
  tags: z.array(imageTagCreateEntrySchema).optional(),
});

const imageUrlSchema = z.object({
  url: z.string().optional(),
});

const predictionQueryTokenSchema = z.object({
  application: z.string().optional(),
  continuation: z.string().optional(),
  endTime: z.string().optional(),
  iterationId: z.string().optional(),
  maxCount: z.number().int().optional(),
  orderBy: z.enum(["Newest", "Oldest", "Suggested"]).optional(),
  session: z.string().optional(),
  startTime: z.string().optional(),
  tags: z
    .array(
      z.object({
        id: z.string().optional(),
        maxThreshold: z.number().optional(),
        minThreshold: z.number().optional(),
      })
    )
    .optional(),
});

/** Body payload schema of one operation, keyed by its row body key. */
const BODY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  project: projectSchema,
  iteration: iterationSchema,
  tag: tagSchema,
  batch: z.union([
    imageFileCreateBatchSchema,
    imageIdCreateBatchSchema,
    imageUrlCreateBatchSchema,
    imageRegionCreateBatchSchema,
    imageTagCreateBatchSchema,
  ]),
  token: predictionQueryTokenSchema,
  imageUrl: imageUrlSchema,
};

/** Query parameter schema of one name. */
function querySchema(name: string): z.ZodTypeAny {
  if (name === "orderBy") return orderBySchema;
  if (name === "take") return z.number().int().min(1).max(256);
  if (name === "skip") return z.number().int().min(0);
  if (name === "threshold" || name === "overlapThreshold") return z.number();
  if (name === "classificationType") return z.enum(["Multiclass", "Multilabel"]);
  if (name === "platform") return z.enum(["CoreML", "TensorFlow", "DockerFile", "ONNX"]);
  if (name === "flavor") return z.enum(["Linux", "Windows"]);
  if (name === "name") return z.string().min(1);
  if (name === "tagIds" || name === "imageIds" || name === "regionIds" || name === "ids") {
    return z.array(idSchema).min(1);
  }
  return z.string().min(1);
}

/** Builds the strict input schema of one operation from its table row. */
export function rowSchema(row: TrainingRow): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(row.path)) {
    shape[name] = idSchema;
  }
  for (const name of row.query ?? []) {
    const schema = querySchema(name);
    shape[name] = (row.required ?? []).includes(name) ? schema : schema.optional();
  }
  if (row.bodyKey !== undefined) {
    const body = BODY_SCHEMAS[row.bodyKey];
    if (body !== undefined) {
      shape[row.bodyKey] = body;
    }
  }
  if (row.formKey !== undefined) {
    shape[row.formKey] = z.string().min(1).describe("Base64-encoded image bytes.");
  }
  return z.object(shape);
}
