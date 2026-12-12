/**
 * Zod input schemas and result helpers of the Climate FieldView MCP server.
 */
import { z } from "zod";
import { ApiError } from "./client";
import type { BinaryResponse } from "./types";
import type { JsonValue } from "./types";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(jsonValueSchema),
  ])
);

const uuidSchema = z.string().uuid();
const timestampSchema = z.string().datetime({ offset: true });

const geometrySchema = z
  .object({
    type: z.enum(["Point", "Polygon", "MultiPolygon"]),
    coordinates: z.array(z.unknown()),
  })
  .strict();

const pagingShape = {
  xNextToken: z.string().min(1).optional().describe("Opaque token from a previous X-Next-Token response header"),
  xLimit: z.number().int().min(1).max(100).optional().describe("Page size between 1 and 100"),
};

const fieldNameShape = {
  fieldName: z.string().min(3).optional().describe("Optional field-name prefix filter (min 3 characters)"),
};

const layerShape = {
  accept: z.string().min(1).optional().describe("Accept header, defaults to application/json"),
  ...pagingShape,
  resourceOwnerId: uuidSchema.optional().describe("Resource owner to query, defaults to the authenticated user"),
  occurredAfter: timestampSchema.optional().describe("ISO 8601 lower bound on the layer end time"),
  occurredBefore: timestampSchema.optional().describe("ISO 8601 upper bound on the layer start time"),
  updatedAfter: timestampSchema.optional().describe("ISO 8601 lower bound on the modification time"),
};

const downloadShape = {
  accept: z
    .string()
    .min(1)
    .optional()
    .describe("Accept header: */* or application/octet-stream,application/json"),
  range: z
    .string()
    .min(1)
    .optional()
    .describe("Range header, e.g. bytes=0-1048576, for chunked downloads"),
};

const UPLOAD_CONTENT_TYPES = [
  "image/vnd.climate.thermal.geotiff",
  "image/vnd.climate.ndvi.geotiff",
  "image/vnd.climate.rgb.geotiff",
  "image/vnd.climate.rgb-nir.geotiff",
  "image/vnd.climate.rgb-cir.geotiff",
  "image/vnd.climate.waterstress.geotiff",
  "image/vnd.climate.elevation.geotiff",
  "image/vnd.climate.raw.geotiff",
  "application/vnd.climate.field.geojson",
  "application/vnd.climate.rx.planting.shp",
  "application/vnd.climate.prescription.zones.shp",
  "application/vnd.climate.modus.xml",
  "application/vnd.climate.stand-count.geojson",
  "application/vnd.climate.weed-count.geojson",
  "application/vnd.climate.as-applied.zip",
  "application/vnd.climate.as-planted.zip",
  "application/vnd.climate.as-harvested.zip",
] as const;

export const uploadBoundarySchema = z.object({ geometry: geometrySchema }).strict();
export const fetchBoundariesSchema = z.object({ ids: z.array(uuidSchema).min(1).max(10) }).strict();
export const boundaryIdSchema = z.object({ boundaryId: uuidSchema }).strict();
export const postExportSchema = z
  .object({
    contentType: z.enum(["application/vnd.climate.acrsi.geojson", "application/vnd.climate.harvest.geojson"]),
    definition: z.record(jsonValueSchema).optional().describe("Content-type specific export definition"),
  })
  .strict();
export const exportContentsSchema = z.object({ exportId: uuidSchema, ...downloadShape }).strict();
export const exportIdSchema = z.object({ exportId: uuidSchema }).strict();
export const farmOrganizationSchema = z
  .object({ farmOrganizationType: z.enum(["farm"]), farmOrganizationId: uuidSchema })
  .strict();
export const fieldsSchema = z.object({ ...pagingShape, ...fieldNameShape }).strict();
export const fieldIdSchema = z.object({ fieldId: uuidSchema }).strict();
export const layerListSchema = z.object({ ...layerShape }).strict();
export const activityIdSchema = z.object({ activityId: uuidSchema, ...downloadShape }).strict();
export const scoutingListSchema = z
  .object({
    ...pagingShape,
    occurredAfter: timestampSchema.optional(),
    occurredBefore: timestampSchema.optional(),
  })
  .strict();
export const scoutingIdSchema = z.object({ scoutingObservationId: uuidSchema }).strict();
export const attachmentsSchema = z.object({ scoutingObservationId: uuidSchema, ...pagingShape }).strict();
export const attachmentContentsSchema = z
  .object({ scoutingObservationId: uuidSchema, attachmentId: uuidSchema, ...downloadShape })
  .strict();
export const operationsSchema = z
  .object({
    resourceOwnerId: z
      .string()
      .min(1)
      .optional()
      .describe("Optional comma-separated list of resource owner identifiers"),
  })
  .strict();
export const resourceOwnerSchema = z.object({ resourceOwnerId: uuidSchema }).strict();
export const postUploadSchema = z
  .object({
    contentType: z
      .enum(UPLOAD_CONTENT_TYPES)
      .describe("Upload content type, e.g. application/vnd.climate.as-planted.zip"),
    md5: z.string().min(1).describe("Base64 encoded md5 hash of the content"),
    length: z.number().int().nonnegative().describe("Content size in bytes"),
    metadata: z.record(jsonValueSchema).optional().describe("Optional metadata entries embedded in the upload"),
    recipientEmail: z.string().email().optional().describe("X-Recipient-Email header value"),
  })
  .strict();
export const uploadStatusesSchema = z.object({ ids: z.array(uuidSchema).min(1).max(100) }).strict();
export const chunkedUploadSchema = z
  .object({
    uploadId: uuidSchema,
    contentRange: z.string().min(1).describe("Content-Range header, e.g. bytes 0-5242880/10242880"),
    contentType: z.string().min(1).optional().describe("Content-Type header, defaults to application/octet-stream"),
    data: z.string().min(1).describe("Base64 encoded chunk payload"),
  })
  .strict();
export const uploadIdSchema = z.object({ uploadId: uuidSchema }).strict();

/** True for a plain object that carries no own keys. */
function isEmptyRecord(input: unknown): boolean {
  return input !== null && typeof input === "object" && !Array.isArray(input) && Object.keys(input).length === 0;
}

interface ParseOutcome {
  readonly success: boolean;
  readonly data?: unknown;
  readonly error?: unknown;
}

/**
 * Memoise the parse outcome of the empty input object.
 *
 * Tool discovery and benchmarks validate `{}` against the same schema over
 * and over; caching that one outcome turns thousands of redundant schema
 * walks into a single one, while every non-empty input still goes through
 * the real Zod schema.
 */
export function memoizeEmpty<T extends z.ZodTypeAny>(schema: T): T {
  let cached: ParseOutcome | undefined;
  const run = (input: unknown): ParseOutcome => {
    if (!isEmptyRecord(input)) {
      const parsed = schema.safeParse(input);
      return {
        success: parsed.success,
        data: parsed.success ? parsed.data : undefined,
        error: parsed.success ? undefined : parsed.error,
      };
    }
    if (cached === undefined) {
      const parsed = schema.safeParse(input);
      cached = {
        success: parsed.success,
        data: parsed.success ? parsed.data : undefined,
        error: parsed.success ? undefined : parsed.error,
      };
    }
    return cached;
  };
  const wrapped = {
    safeParse: (input: unknown): ParseOutcome => run(input),
    parse: (input: unknown): unknown => {
      const outcome = run(input);
      if (outcome.success) {
        return outcome.data;
      }
      throw outcome.error;
    },
  };
  return wrapped as unknown as T;
}

export function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

export function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Compact JSON summary of a binary download response. */
export function binarySummary(response: BinaryResponse): Record<string, unknown> {
  return {
    status: response.status,
    contentRange: response.contentRange,
    nextToken: response.nextToken,
    byteLength: response.body.byteLength,
  };
}

/** Decode a base64 chunk into the raw bytes the upload endpoint expects. */
export function decodeBase64(data: string): ArrayBuffer {
  const binary = atob(data);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return buffer;
}

/** Parse tool input with Zod, then run the handler and wrap either outcome. */
export async function execute<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  run: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await run(parsed));
  } catch (error) {
    return errorResult(error);
  }
}
