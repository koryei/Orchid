/**
 * Zod input schemas of the MCP tool catalogue, generated from short specs.
 *
 * Every path parameter is an identifier, every query parameter has a bounded
 * schema and every JSON body is a strict object, so hostile input is rejected
 * before a request is made.
 */
import { z } from "zod";

/** Path/identifier segment: rejects traversal, CRLF and empty values. */
export const identifier = (label: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(255)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, `${label} must be a plain identifier`)
    .describe(label);

/** Required, non-empty list of ids. */
export const idList = (label: string): z.ZodArray<z.ZodString> =>
  z.array(z.string().min(1)).min(1).describe(label);

/** Optional list of ids. */
export const optionalIds: z.ZodArray<z.ZodString> = z.array(z.string().min(1));

/** Optional list of ids capped at the server limit of 20. */
export const cappedIds: z.ZodArray<z.ZodString> = z.array(z.string().min(1)).max(20);

export const name: z.ZodString = z.string().min(1).describe("Name.");
export const description: z.ZodString = z.string().describe("Optional description.");
export const orderBy: z.ZodEnum<["Newest", "Oldest"]> = z
  .enum(["Newest", "Oldest"])
  .describe("Sort order. Defaults to newest.");
export const take: z.ZodNumber = z
  .number()
  .int()
  .min(1)
  .max(256)
  .describe("Maximum number of items. Defaults to 50.");
export const skip: z.ZodNumber = z
  .number()
  .int()
  .min(0)
  .describe("Number of items to skip. Defaults to 0.");
export const threshold: z.ZodNumber = z
  .number()
  .min(0)
  .max(1)
  .describe("Threshold used to determine true predictions.");
export const classificationType: z.ZodEnum<["Multiclass", "Multilabel"]> = z.enum([
  "Multiclass",
  "Multilabel",
]);
export const tagType: z.ZodEnum<["Regular", "Negative"]> = z.enum(["Regular", "Negative"]);
export const platform: z.ZodEnum<["CoreML", "TensorFlow", "DockerFile", "ONNX"]> = z.enum([
  "CoreML",
  "TensorFlow",
  "DockerFile",
  "ONNX",
]);
export const flavor: z.ZodEnum<["Linux", "Windows", "ONNX10", "ONNX12"]> = z.enum([
  "Linux",
  "Windows",
  "ONNX10",
  "ONNX12",
]);
export const base64Image: z.ZodString = z
  .string()
  .min(1)
  .describe("Base64-encoded image bytes.");

const regionSchema = z
  .object({
    tagId: z.string().min(1),
    left: z.number(),
    top: z.number(),
    width: z.number(),
    height: z.number(),
  })
  .strict();

const projectSettingsSchema = z
  .object({
    domainId: z.string().min(1),
    classificationType: z.enum(["Multiclass", "Multilabel"]).optional(),
  })
  .strict();

const projectSchema = z
  .object({
    name: z.string().min(1).optional(),
    description: z.string().optional(),
    settings: projectSettingsSchema.optional(),
  })
  .strict();

const tagSchema = z
  .object({
    name: z.string().min(1).optional(),
    description: z.string().optional(),
    type: z.enum(["Regular", "Negative"]).optional(),
  })
  .strict();

const iterationSchema = z
  .object({
    name: z.string().min(1).optional(),
    isDefault: z.boolean().optional(),
  })
  .strict();

const imageFileCreateBatchSchema = z
  .object({
    images: z
      .array(
        z
          .object({
            name: z.string().min(1),
            contents: z.string().min(1).describe("Base64-encoded file contents."),
            tagIds: z.array(z.string().min(1)).optional(),
            regions: z.array(regionSchema).optional(),
          })
          .strict()
      )
      .optional(),
    tagIds: z.array(z.string().min(1)).optional(),
  })
  .strict();

const imageIdCreateBatchSchema = z
  .object({
    images: z
      .array(
        z
          .object({
            id: z.string().min(1),
            tagIds: z.array(z.string().min(1)).optional(),
            regions: z.array(regionSchema).optional(),
          })
          .strict()
      )
      .optional(),
    tagIds: z.array(z.string().min(1)).optional(),
  })
  .strict();

const imageUrlCreateBatchSchema = z
  .object({
    images: z
      .array(
        z
          .object({
            url: z.string().min(1),
            tagIds: z.array(z.string().min(1)).optional(),
            regions: z.array(regionSchema).optional(),
          })
          .strict()
      )
      .optional(),
    tagIds: z.array(z.string().min(1)).optional(),
  })
  .strict();

const imageRegionCreateBatchSchema = z
  .object({
    regions: z
      .array(
        z
          .object({
            imageId: z.string().min(1),
            tagId: z.string().min(1),
            left: z.number(),
            top: z.number(),
            width: z.number(),
            height: z.number(),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

const imageTagCreateBatchSchema = z
  .object({
    tags: z
      .array(z.object({ imageId: z.string().min(1), tagId: z.string().min(1) }).strict())
      .optional(),
  })
  .strict();

const predictionQueryTokenSchema = z
  .object({
    application: z.string().optional(),
    continuation: z.string().optional(),
    endTime: z.string().optional(),
    iterationId: z.string().min(1).optional(),
    maxCount: z.number().int().min(1).max(256),
    orderBy: z.enum(["Newest", "Oldest", "Suggested"]),
    session: z.string().optional(),
    startTime: z.string().optional(),
    tags: z
      .array(
        z
          .object({
            id: z.string().min(1),
            minThreshold: z.number(),
            maxThreshold: z.number(),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

const imageUrlSchema = z.object({ url: z.string().min(1) }).strict();

/** Extra inputs of one operation beyond its path parameters. */
export interface ToolSpec {
  /** Query parameters, with their schema. */
  readonly fields?: Readonly<Record<string, z.ZodTypeAny>>;
  /** JSON body: input key and schema. */
  readonly body?: readonly [key: string, schema: z.ZodTypeAny];
  /** Multipart field carrying base64-encoded bytes. */
  readonly form?: string;
}

const optionalIterationId = identifier("iterationId").optional();

/** Per-operation inputs; operations without an entry take path parameters only. */
export const TOOL_SPECS: Readonly<Record<string, ToolSpec>> = {
  CreateProject: {
    fields: {
      name,
      description: description.optional(),
      domainId: identifier("domainId").optional(),
      classificationType: classificationType.optional(),
    },
  },
  UpdateProject: { body: ["project", projectSchema] },
  DeleteImages: { fields: { imageIds: idList("Ids of the images to be deleted.") } },
  CreateImagesFromData: { fields: { tagIds: optionalIds.optional() }, form: "imageData" },
  CreateImagesFromFiles: { body: ["batch", imageFileCreateBatchSchema] },
  GetImagesByIds: { fields: { imageIds: optionalIds.optional(), iterationId: optionalIterationId } },
  CreateImagesFromPredictions: { body: ["batch", imageIdCreateBatchSchema] },
  DeleteImageRegions: { fields: { regionIds: idList("Regions to delete.") } },
  CreateImageRegions: { body: ["batch", imageRegionCreateBatchSchema] },
  GetTaggedImages: {
    fields: {
      iterationId: optionalIterationId,
      tagIds: cappedIds.optional(),
      orderBy: orderBy.optional(),
      take: take.optional(),
      skip: skip.optional(),
    },
  },
  GetTaggedImageCount: {
    fields: { iterationId: optionalIterationId, tagIds: optionalIds.optional() },
  },
  DeleteImageTags: {
    fields: {
      imageIds: idList("Image ids."),
      tagIds: idList("Tags to be deleted from the specified images."),
    },
  },
  CreateImageTags: { body: ["batch", imageTagCreateBatchSchema] },
  GetUntaggedImages: {
    fields: {
      iterationId: optionalIterationId,
      orderBy: orderBy.optional(),
      take: take.optional(),
      skip: skip.optional(),
    },
  },
  GetUntaggedImageCount: { fields: { iterationId: optionalIterationId } },
  CreateImagesFromUrls: { body: ["batch", imageUrlCreateBatchSchema] },
  UpdateIteration: { body: ["iteration", iterationSchema] },
  ExportIteration: { fields: { platform, flavor: flavor.optional() } },
  GetIterationPerformance: {
    fields: { threshold: threshold.optional(), overlapThreshold: threshold.optional() },
  },
  GetImagePerformances: {
    fields: {
      tagIds: cappedIds.optional(),
      orderBy: orderBy.optional(),
      take: take.optional(),
      skip: skip.optional(),
    },
  },
  GetImagePerformanceCount: { fields: { tagIds: optionalIds.optional() } },
  DeletePrediction: { fields: { ids: idList("The prediction ids.") } },
  QueryPredictions: { body: ["token", predictionQueryTokenSchema] },
  QuickTestImage: { fields: { iterationId: optionalIterationId }, form: "imageData" },
  QuickTestImageUrl: { fields: { iterationId: optionalIterationId }, body: ["imageUrl", imageUrlSchema] },
  GetTags: { fields: { iterationId: optionalIterationId } },
  CreateTag: {
    fields: {
      name,
      description: description.optional(),
      type: tagType.optional(),
    },
  },
  GetTag: { fields: { iterationId: optionalIterationId } },
  UpdateTag: { body: ["tag", tagSchema] },
};
