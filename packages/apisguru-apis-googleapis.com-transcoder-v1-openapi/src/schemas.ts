import { z } from "zod";

/** Query parameters shared by every Transcoder v1 method (mirrors components.parameters). */
export const GoogleQueryParamsSchema = z
  .object({
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
    access_token: z.string().min(1).optional().describe("OAuth access token."),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
    callback: z.string().min(1).optional().describe("JSONP callback name."),
    fields: z.string().min(1).optional().describe("Selector specifying which fields to include in a partial response."),
    key: z.string().min(1).optional().describe("API key for the Google Cloud project."),
    oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
    prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
    quotaUser: z.string().max(40).optional().describe("Opaque string used for quota accounting."),
    upload_protocol: z.string().min(1).optional().describe('Upload protocol for media (for example "raw" or "multipart").'),
    uploadType: z.string().min(1).optional().describe('Legacy upload protocol for media (for example "media" or "multipart").'),
  })
  .strict();

export type GoogleQueryParams = z.infer<typeof GoogleQueryParamsSchema>;

/** Pagination and filtering parameters used by the list methods. */
export const ListQueryParamsSchema = GoogleQueryParamsSchema.extend({
  filter: z.string().optional().describe("Filter expression using the syntax in https://google.aip.dev/160."),
  orderBy: z.string().optional().describe("Fields to compare and sort by, see https://google.aip.dev/132#ordering."),
  pageSize: z.number().int().min(0).optional().describe("Maximum number of items to return."),
  pageToken: z.string().min(1).optional().describe("next_page_token from a previous List request."),
}).strict();

export type ListQueryParams = z.infer<typeof ListQueryParamsSchema>;

/** Resource name prefix shared by jobs and job templates. */
export const LocationNameSchema = z
  .string()
  .min(1)
  .regex(/^projects\/[^/]+\/locations\/[^/]+$/, "expected projects/{project}/locations/{location}")
  .describe("Parent location, formatted as projects/{project}/locations/{location}.");

/** Job template resource name. */
export const JobTemplateNameSchema = z
  .string()
  .min(1)
  .regex(/^projects\/[^/]+\/locations\/[^/]+\/jobTemplates\/[^/]+$/, "expected projects/{project}/locations/{location}/jobTemplates/{job_template}")
  .describe("Job template name, formatted as projects/{project}/locations/{location}/jobTemplates/{job_template}.");

const NormalizedCoordinateSchema = z
  .object({
    x: z.number().optional().describe("Normalized x coordinate."),
    y: z.number().optional().describe("Normalized y coordinate."),
  })
  .strict();

const AnimationSchema = z
  .object({
    animationEnd: z.object({ startTimeOffset: z.string().optional() }).strict().optional(),
    animationFade: z
      .object({
        fadeType: z.enum(["FADE_TYPE_UNSPECIFIED", "FADE_IN", "FADE_OUT"]).optional(),
        startTimeOffset: z.string().optional(),
        endTimeOffset: z.string().optional(),
        xy: NormalizedCoordinateSchema.optional(),
      })
      .strict()
      .optional(),
    animationStatic: z
      .object({ startTimeOffset: z.string().optional(), xy: NormalizedCoordinateSchema.optional() })
      .strict()
      .optional(),
  })
  .strict();

const OverlaySchema = z
  .object({
    image: z
      .object({
        uri: z.string().min(1).describe("URI of the image in Cloud Storage."),
        alpha: z.number().gt(0).lte(1).optional().describe("Target image opacity between 0 (exclusive) and 1."),
        resolution: NormalizedCoordinateSchema.optional(),
      })
      .strict()
      .optional(),
    animations: z.array(AnimationSchema).optional().describe("Chronological, non-overlapping animations."),
  })
  .strict();

const InputSchema = z
  .object({
    key: z.string().optional().describe("Unique key for this input."),
    uri: z.string().optional().describe("Cloud Storage URI of the media."),
    preprocessingConfig: z.record(z.string(), z.unknown()).optional().describe("Preprocessing configuration."),
  })
  .strict();

const MuxStreamSchema = z
  .object({
    key: z.string().optional(),
    fileName: z.string().optional(),
    container: z.string().optional(),
    elementaryStreams: z.array(z.string()).optional(),
    encryptionId: z.string().optional(),
    fmp4: z.record(z.string(), z.unknown()).optional(),
    segmentSettings: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

const ManifestSchema = z
  .object({
    fileName: z.string().optional(),
    type: z.enum(["MANIFEST_TYPE_UNSPECIFIED", "HLS", "DASH"]).optional(),
    muxStreams: z.array(z.string()).optional(),
    dash: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

export const JobConfigSchema = z
  .object({
    adBreaks: z.array(z.record(z.string(), z.unknown())).optional(),
    editList: z.array(z.record(z.string(), z.unknown())).optional(),
    elementaryStreams: z.array(z.record(z.string(), z.unknown())).optional(),
    encryptions: z.array(z.record(z.string(), z.unknown())).optional(),
    inputs: z.array(InputSchema).optional(),
    manifests: z.array(ManifestSchema).optional(),
    muxStreams: z.array(MuxStreamSchema).optional(),
    output: z.object({ uri: z.string().optional() }).strict().optional(),
    overlays: z.array(OverlaySchema).optional(),
    pubsubDestination: z.object({ topic: z.string().optional() }).strict().optional(),
    spriteSheets: z.array(z.record(z.string(), z.unknown())).optional(),
  })
  .strict();

export type JobConfigInput = z.infer<typeof JobConfigSchema>;

export const JobTemplateBodySchema = z
  .object({
    name: z.string().optional().describe("Resource name of the job template."),
    labels: z.record(z.string(), z.string()).optional(),
    config: JobConfigSchema.optional(),
  })
  .strict();

export type JobTemplateBody = z.infer<typeof JobTemplateBodySchema>;

export const JobBodySchema = z
  .object({
    name: z.string().optional(),
    inputUri: z.string().optional(),
    outputUri: z.string().optional(),
    templateId: z.string().optional(),
    config: JobConfigSchema.optional(),
    labels: z.record(z.string(), z.string()).optional(),
    mode: z.enum(["PROCESSING_MODE_UNSPECIFIED", "PROCESSING_MODE_INTERACTIVE", "PROCESSING_MODE_BATCH"]).optional(),
    optimization: z.enum(["OPTIMIZATION_STRATEGY_UNSPECIFIED", "AUTODETECT", "DISABLED"]).optional(),
    ttlAfterCompletionDays: z.number().int().min(1).max(90).optional(),
    batchModePriority: z.number().int().min(0).optional(),
  })
  .strict();

export type JobBody = z.infer<typeof JobBodySchema>;
