import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type CallParams, type ClientOptions } from "./client";
import { boundedRedacted, describeUntrustedBody, isUnsafeName } from "./guards";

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

/** Semantic MCP server exposing every operation of the Shared Image Gallery service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

type Shape = z.ZodRawShape;
type ObjectSchema = z.ZodObject<Shape>;

const SERVER_NAME = "apisguru-apis-azure.com-compute-gallery-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";
const MAX_NAME_LENGTH = 80;
const MAX_TEXT_LENGTH = 4_096;

/**
 * A resource name: bounded, single-line, and free of traversal, encoded
 * slashes, control characters and origin-override prefixes.
 */
const resourceName = (label: string): z.ZodType<string> =>
  z
    .string()
    .min(1)
    .max(MAX_NAME_LENGTH)
    .refine((value) => !isUnsafeName(value), { message: `${label} contains unsafe characters` });

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(-preview)?$/, "apiVersion must look like 2019-07-01")
  .optional()
  .describe("Client API version query parameter, e.g. 2019-07-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(MAX_NAME_LENGTH)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "subscriptionId must be a GUID-like identifier")
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = resourceName("resourceGroupName").describe("The name of the resource group");
const galleryNameSchema = resourceName("galleryName").describe(
  "The name of the Shared Image Gallery (max 80 chars, alphanumerics with dots)"
);
const galleryApplicationNameSchema = resourceName("galleryApplicationName").describe(
  "The name of the gallery Application Definition (max 80 chars)"
);
const galleryApplicationVersionNameSchema = resourceName("galleryApplicationVersionName").describe(
  "The name of the gallery Application Version, e.g. 1.0.0"
);
const galleryImageNameSchema = resourceName("galleryImageName").describe(
  "The name of the gallery Image Definition (max 80 chars)"
);
const galleryImageVersionNameSchema = resourceName("galleryImageVersionName").describe(
  "The name of the gallery Image Version, e.g. 1.0.0"
);
const expandSchema = z
  .enum(["ReplicationStatus"])
  .optional()
  .describe("The expand expression to apply on the operation");
const provisioningStateSchema = z
  .enum(["Creating", "Updating", "Failed", "Succeeded", "Deleting", "Migrating"])
  .describe("The provisioning state, which only appears in the response");
const storageAccountTypeSchema = z.enum(["Standard_LRS", "Standard_ZRS"]);
const osTypeSchema = z.enum(["Windows", "Linux"]);
const boundedTextSchema = z.string().max(MAX_TEXT_LENGTH);
const tagRecordSchema = z.record(z.string().max(MAX_NAME_LENGTH)).describe("ARM resource tags");
const countSchema = z.number().int().min(0).max(100).optional();
const regionListSchema = z
  .array(
    z
      .object({
        name: boundedTextSchema.min(1),
        regionalReplicaCount: countSchema,
        storageAccountType: storageAccountTypeSchema.optional(),
      })
      .strict()
  )
  .max(64);

const baseShape: Shape = { subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema };
const groupShape: Shape = { ...baseShape, resourceGroupName: resourceGroupNameSchema };
const galleryShape: Shape = { ...groupShape, galleryName: galleryNameSchema };
const applicationShape: Shape = { ...galleryShape, galleryApplicationName: galleryApplicationNameSchema };
const applicationVersionShape: Shape = {
  ...applicationShape,
  galleryApplicationVersionName: galleryApplicationVersionNameSchema,
};
const imageShape: Shape = { ...galleryShape, galleryImageName: galleryImageNameSchema };
const imageVersionShape: Shape = { ...imageShape, galleryImageVersionName: galleryImageVersionNameSchema };

const subscriptionParamsSchema = z.object(baseShape).strict();
const resourceGroupParamsSchema = z.object(groupShape).strict();
const galleryParamsSchema = z.object(galleryShape).strict();
const galleryApplicationParamsSchema = z.object(applicationShape).strict();
const galleryApplicationVersionParamsSchema = z.object(applicationVersionShape).strict();
const galleryImageParamsSchema = z.object(imageShape).strict();
const galleryImageVersionParamsSchema = z.object(imageVersionShape).strict();

const galleryPropertiesSchema = z
  .object({
    description: boundedTextSchema.optional(),
    identifier: z.object({ uniqueName: boundedTextSchema.optional() }).strict().optional(),
    provisioningState: provisioningStateSchema.optional(),
  })
  .strict();

const galleryBodySchema = z
  .object({
    location: boundedTextSchema.min(1),
    tags: tagRecordSchema.optional(),
    properties: galleryPropertiesSchema.optional(),
  })
  .strict();

const galleryUpdateBodySchema = z
  .object({
    tags: tagRecordSchema.optional(),
    properties: galleryPropertiesSchema.optional(),
  })
  .strict();

const applicationPropertiesSchema = z
  .object({
    description: boundedTextSchema.optional(),
    endOfLifeDate: boundedTextSchema.optional(),
    eula: boundedTextSchema.optional(),
    privacyStatementUri: boundedTextSchema.optional(),
    releaseNoteUri: boundedTextSchema.optional(),
    supportedOSType: osTypeSchema.optional(),
  })
  .strict();

const applicationBodySchema = z
  .object({
    location: boundedTextSchema.min(1),
    tags: tagRecordSchema.optional(),
    properties: applicationPropertiesSchema.optional(),
  })
  .strict();

const applicationUpdateBodySchema = z
  .object({
    tags: tagRecordSchema.optional(),
    properties: applicationPropertiesSchema.optional(),
  })
  .strict();

const artifactSourceSchema = z.object({ id: boundedTextSchema.min(1) }).strict();

const publishingProfileSchema = z
  .object({
    endOfLifeDate: boundedTextSchema.optional(),
    excludeFromLatest: z.boolean().optional(),
    replicaCount: countSchema,
    storageAccountType: storageAccountTypeSchema.optional(),
    targetRegions: regionListSchema.optional(),
    contentType: boundedTextSchema.optional(),
    enableHealthCheck: z.boolean().optional(),
    source: z
      .object({ fileName: boundedTextSchema.min(1), mediaLink: boundedTextSchema.min(1) })
      .strict()
      .optional(),
  })
  .strict();

const replicationStatusSummarySchema = z
  .object({
    details: boundedTextSchema.optional(),
    progress: z.number().int().optional(),
    region: boundedTextSchema.optional(),
    state: z.enum(["Unknown", "Replicating", "Completed", "Failed"]).optional(),
  })
  .strict();

const replicationStatusSchema = z
  .object({
    aggregatedState: z.enum(["Unknown", "InProgress", "Completed", "Failed"]).optional(),
    summary: z.array(replicationStatusSummarySchema).max(64).optional(),
  })
  .strict();

const applicationVersionPropertiesSchema = z
  .object({
    provisioningState: provisioningStateSchema.optional(),
    publishingProfile: publishingProfileSchema.optional(),
    replicationStatus: replicationStatusSchema.optional(),
  })
  .strict();

const applicationVersionBodySchema = z
  .object({
    location: boundedTextSchema.min(1),
    tags: tagRecordSchema.optional(),
    properties: applicationVersionPropertiesSchema.optional(),
  })
  .strict();

const applicationVersionUpdateBodySchema = z
  .object({
    tags: tagRecordSchema.optional(),
    properties: applicationVersionPropertiesSchema.optional(),
  })
  .strict();

const identifierSchema = z
  .object({
    offer: boundedTextSchema.min(1),
    publisher: boundedTextSchema.min(1),
    sku: boundedTextSchema.min(1),
  })
  .strict();

const rangeSchema = z.object({ max: z.number().int().optional(), min: z.number().int().optional() }).strict();

const imagePropertiesSchema = z
  .object({
    description: boundedTextSchema.optional(),
    disallowed: z.object({ diskTypes: z.array(boundedTextSchema).max(16).optional() }).strict().optional(),
    endOfLifeDate: boundedTextSchema.optional(),
    eula: boundedTextSchema.optional(),
    hyperVGeneration: z.enum(["V1", "V2"]).optional(),
    identifier: identifierSchema.optional(),
    osState: z.enum(["Generalized", "Specialized"]).optional(),
    osType: osTypeSchema.optional(),
    privacyStatementUri: boundedTextSchema.optional(),
    provisioningState: provisioningStateSchema.optional(),
    purchasePlan: z
      .object({
        name: boundedTextSchema.optional(),
        product: boundedTextSchema.optional(),
        publisher: boundedTextSchema.optional(),
      })
      .strict()
      .optional(),
    recommended: z.object({ memory: rangeSchema.optional(), vCPUs: rangeSchema.optional() }).strict().optional(),
    releaseNoteUri: boundedTextSchema.optional(),
  })
  .strict();

const imageBodySchema = z
  .object({
    location: boundedTextSchema.min(1),
    tags: tagRecordSchema.optional(),
    properties: imagePropertiesSchema.optional(),
  })
  .strict();

const imageUpdateBodySchema = z
  .object({
    tags: tagRecordSchema.optional(),
    properties: imagePropertiesSchema.optional(),
  })
  .strict();

const diskImageSchema = z
  .object({
    hostCaching: z.enum(["None", "ReadOnly", "ReadWrite"]).optional(),
    source: artifactSourceSchema.optional(),
  })
  .strict();

const imageVersionPropertiesSchema = z
  .object({
    provisioningState: provisioningStateSchema.optional(),
    publishingProfile: z
      .object({
        endOfLifeDate: boundedTextSchema.optional(),
        excludeFromLatest: z.boolean().optional(),
        replicaCount: countSchema,
        storageAccountType: storageAccountTypeSchema.optional(),
        targetRegions: regionListSchema.optional(),
      })
      .strict()
      .optional(),
    replicationStatus: replicationStatusSchema.optional(),
    storageProfile: z
      .object({
        dataDiskImages: z
          .array(diskImageSchema.extend({ lun: z.number().int().min(0).max(64) }).strict())
          .max(64)
          .optional(),
        osDiskImage: diskImageSchema.optional(),
        source: artifactSourceSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const imageVersionBodySchema = z
  .object({
    location: boundedTextSchema.min(1),
    tags: tagRecordSchema.optional(),
    properties: imageVersionPropertiesSchema.optional(),
  })
  .strict();

const imageVersionUpdateBodySchema = z
  .object({
    tags: tagRecordSchema.optional(),
    properties: imageVersionPropertiesSchema.optional(),
  })
  .strict();

/** Parameter schema per scope, keyed by the deepest placeholder of the path. */
const PARAM_SCHEMAS: Readonly<Record<string, ObjectSchema>> = {
  subscriptionId: subscriptionParamsSchema,
  resourceGroupName: resourceGroupParamsSchema,
  galleryName: galleryParamsSchema,
  galleryApplicationName: galleryApplicationParamsSchema,
  galleryApplicationVersionName: galleryApplicationVersionParamsSchema,
  galleryImageName: galleryImageParamsSchema,
  galleryImageVersionName: galleryImageVersionParamsSchema,
};

/** Extra parameter schemas for the two `$expand` reads. */
const EXPAND_SCHEMAS: Readonly<Record<string, ObjectSchema>> = {
  GalleryApplicationVersions_Get: galleryApplicationVersionParamsSchema.extend({ expand: expandSchema }).strict(),
  GalleryImageVersions_Get: galleryImageVersionParamsSchema.extend({ expand: expandSchema }).strict(),
};

/** JSON request body schema per write operation. */
const BODY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  Galleries_CreateOrUpdate: galleryBodySchema,
  Galleries_Update: galleryUpdateBodySchema,
  GalleryApplications_CreateOrUpdate: applicationBodySchema,
  GalleryApplications_Update: applicationUpdateBodySchema,
  GalleryApplicationVersions_CreateOrUpdate: applicationVersionBodySchema,
  GalleryApplicationVersions_Update: applicationVersionUpdateBodySchema,
  GalleryImages_CreateOrUpdate: imageBodySchema,
  GalleryImages_Update: imageUpdateBodySchema,
  GalleryImageVersions_CreateOrUpdate: imageVersionBodySchema,
  GalleryImageVersions_Update: imageVersionUpdateBodySchema,
};

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return {
      content: [{ type: "text", text: boundedRedacted(`Invalid input: ${detail.join("; ")}`) }],
      isError: true,
    };
  }
  const message = boundedRedacted(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  const body = error instanceof ApiError ? describeUntrustedBody(error.body) : "";
  const suffix = body.length > 0 ? ` (${body})` : "";
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}${suffix}` : message }],
    isError: true,
  };
}

/** `GalleryImageVersions_CreateOrUpdate` -> `gallery_image_versions_create_or_update`. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

/** Parameter schema of one operation: path scope, `$expand` and JSON body. */
function schemaFor(operationId: string, path: string): ObjectSchema {
  const expand = EXPAND_SCHEMAS[operationId];
  if (expand !== undefined) {
    return expand;
  }
  const placeholders = [...path.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "");
  const scope = PARAM_SCHEMAS[placeholders[placeholders.length - 1] ?? "subscriptionId"] ?? subscriptionParamsSchema;
  const body = BODY_SCHEMAS[operationId];
  return body === undefined ? scope : scope.extend({ body }).strict();
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const inputSchema = schemaFor(endpoint.operationId, endpoint.path);
    return {
      name: toolName(endpoint.operationId),
      description: `${endpoint.operationId.replace(/_/g, " ")} via ${endpoint.method} ${endpoint.path}.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const fields = parsed.data as CallParams & { body?: unknown };
        try {
          return textResult(await client.call(endpoint.operationId, fields, fields.body ?? undefined));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${boundedRedacted(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
