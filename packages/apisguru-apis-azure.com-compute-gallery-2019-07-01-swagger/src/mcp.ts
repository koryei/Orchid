import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Gallery,
  type GalleryApplication,
  type GalleryApplicationList,
  type GalleryApplicationVersion,
  type GalleryApplicationVersionList,
  type GalleryImage,
  type GalleryImageList,
  type GalleryImageVersion,
  type GalleryImageVersionList,
  type GalleryList,
} from "./client";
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

const SERVER_NAME = "apisguru-apis-azure.com-compute-gallery-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUB_GALLERIES = "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/galleries";
const RG_GALLERIES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries";
const GALLERY = `${RG_GALLERIES}/{galleryName}`;
const APPLICATIONS = `${GALLERY}/applications`;
const APPLICATION = `${APPLICATIONS}/{galleryApplicationName}`;
const APPLICATION_VERSIONS = `${APPLICATION}/versions`;
const APPLICATION_VERSION = `${APPLICATION_VERSIONS}/{galleryApplicationVersionName}`;
const IMAGES = `${GALLERY}/images`;
const IMAGE = `${IMAGES}/{galleryImageName}`;
const IMAGE_VERSIONS = `${IMAGE}/versions`;
const IMAGE_VERSION = `${IMAGE_VERSIONS}/{galleryImageVersionName}`;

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

const subscriptionParamsSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const galleryParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    galleryName: galleryNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const galleryApplicationParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    galleryName: galleryNameSchema,
    galleryApplicationName: galleryApplicationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const galleryApplicationVersionParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    galleryName: galleryNameSchema,
    galleryApplicationName: galleryApplicationNameSchema,
    galleryApplicationVersionName: galleryApplicationVersionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const galleryImageParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    galleryName: galleryNameSchema,
    galleryImageName: galleryImageNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const galleryImageVersionParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    galleryName: galleryNameSchema,
    galleryImageName: galleryImageNameSchema,
    galleryImageVersionName: galleryImageVersionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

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

const galleryBodyParamsSchema = galleryParamsSchema.extend({ body: galleryBodySchema }).strict();
const galleryUpdateBodyParamsSchema = galleryParamsSchema.extend({ body: galleryUpdateBodySchema }).strict();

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

const applicationBodyParamsSchema = galleryApplicationParamsSchema
  .extend({ body: applicationBodySchema })
  .strict();
const applicationUpdateBodyParamsSchema = galleryApplicationParamsSchema
  .extend({ body: applicationUpdateBodySchema })
  .strict();

const artifactSourceSchema = z.object({ id: boundedTextSchema.min(1) }).strict();

const targetRegionSchema = z
  .object({
    name: boundedTextSchema.min(1),
    regionalReplicaCount: z.number().int().min(0).max(100).optional(),
    storageAccountType: storageAccountTypeSchema.optional(),
  })
  .strict();

const targetRegionListSchema = z.array(targetRegionSchema).max(64);

const publishingProfileSchema = z
  .object({
    endOfLifeDate: boundedTextSchema.optional(),
    excludeFromLatest: z.boolean().optional(),
    replicaCount: z.number().int().min(0).max(100).optional(),
    storageAccountType: storageAccountTypeSchema.optional(),
    targetRegions: targetRegionListSchema.optional(),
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

const applicationVersionBodyParamsSchema = galleryApplicationVersionParamsSchema
  .extend({ body: applicationVersionBodySchema })
  .strict();
const applicationVersionUpdateBodyParamsSchema = galleryApplicationVersionParamsSchema
  .extend({ body: applicationVersionUpdateBodySchema })
  .strict();

const identifierSchema = z
  .object({
    offer: boundedTextSchema.min(1),
    publisher: boundedTextSchema.min(1),
    sku: boundedTextSchema.min(1),
  })
  .strict();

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
    recommended: z
      .object({
        memory: z
          .object({ max: z.number().int().optional(), min: z.number().int().optional() })
          .strict()
          .optional(),
        vCPUs: z
          .object({ max: z.number().int().optional(), min: z.number().int().optional() })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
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

const imageBodyParamsSchema = galleryImageParamsSchema.extend({ body: imageBodySchema }).strict();
const imageUpdateBodyParamsSchema = galleryImageParamsSchema.extend({ body: imageUpdateBodySchema }).strict();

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
        replicaCount: z.number().int().min(0).max(100).optional(),
        storageAccountType: storageAccountTypeSchema.optional(),
        targetRegions: targetRegionListSchema.optional(),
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

const imageVersionBodyParamsSchema = galleryImageVersionParamsSchema
  .extend({ body: imageVersionBodySchema })
  .strict();
const imageVersionUpdateBodyParamsSchema = galleryImageVersionParamsSchema
  .extend({ body: imageVersionUpdateBodySchema })
  .strict();

const applicationVersionGetParamsSchema = galleryApplicationVersionParamsSchema
  .extend({ expand: expandSchema })
  .strict();

const imageVersionGetParamsSchema = galleryImageVersionParamsSchema.extend({ expand: expandSchema }).strict();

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

async function execute<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  call: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await call(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly call: (parsed: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(spec: ToolSpec<Schema>): McpTool<Schema> {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: (input: unknown) => execute(spec.inputSchema, input, spec.call),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "galleries_list",
      description: `List galleries under a subscription from GET ${SUB_GALLERIES}.`,
      method: "GET",
      path: SUB_GALLERIES,
      operationId: "Galleries_List",
      inputSchema: subscriptionParamsSchema,
      call: (p): Promise<GalleryList> => client.galleriesList(p),
    }),
    defineTool({
      name: "galleries_list_by_resource_group",
      description: `List galleries under a resource group from GET ${RG_GALLERIES}.`,
      method: "GET",
      path: RG_GALLERIES,
      operationId: "Galleries_ListByResourceGroup",
      inputSchema: resourceGroupParamsSchema,
      call: (p): Promise<GalleryList> => client.galleriesListByResourceGroup(p),
    }),
    defineTool({
      name: "galleries_get",
      description: `Retrieve information about a Shared Image Gallery from GET ${GALLERY}.`,
      method: "GET",
      path: GALLERY,
      operationId: "Galleries_Get",
      inputSchema: galleryParamsSchema,
      call: (p): Promise<Gallery> => client.galleriesGet(p),
    }),
    defineTool({
      name: "galleries_create_or_update",
      description: `Create or update a Shared Image Gallery from PUT ${GALLERY}.`,
      method: "PUT",
      path: GALLERY,
      operationId: "Galleries_CreateOrUpdate",
      inputSchema: galleryBodyParamsSchema,
      call: (p): Promise<Gallery> => client.galleriesCreateOrUpdate(p, p.body),
    }),
    defineTool({
      name: "galleries_update",
      description: `Update a Shared Image Gallery from PATCH ${GALLERY}.`,
      method: "PATCH",
      path: GALLERY,
      operationId: "Galleries_Update",
      inputSchema: galleryUpdateBodyParamsSchema,
      call: (p): Promise<Gallery> => client.galleriesUpdate(p, p.body),
    }),
    defineTool({
      name: "galleries_delete",
      description: `Delete a Shared Image Gallery from DELETE ${GALLERY}.`,
      method: "DELETE",
      path: GALLERY,
      operationId: "Galleries_Delete",
      inputSchema: galleryParamsSchema,
      call: (p): Promise<void> => client.galleriesDelete(p),
    }),
    defineTool({
      name: "gallery_applications_list_by_gallery",
      description: `List gallery Application Definitions in a gallery from GET ${APPLICATIONS}.`,
      method: "GET",
      path: APPLICATIONS,
      operationId: "GalleryApplications_ListByGallery",
      inputSchema: galleryParamsSchema,
      call: (p): Promise<GalleryApplicationList> => client.galleryApplicationsList(p),
    }),
    defineTool({
      name: "gallery_applications_get",
      description: `Retrieve a gallery Application Definition from GET ${APPLICATION}.`,
      method: "GET",
      path: APPLICATION,
      operationId: "GalleryApplications_Get",
      inputSchema: galleryApplicationParamsSchema,
      call: (p): Promise<GalleryApplication> => client.galleryApplicationsGet(p),
    }),
    defineTool({
      name: "gallery_applications_create_or_update",
      description: `Create or update a gallery Application Definition from PUT ${APPLICATION}.`,
      method: "PUT",
      path: APPLICATION,
      operationId: "GalleryApplications_CreateOrUpdate",
      inputSchema: applicationBodyParamsSchema,
      call: (p): Promise<GalleryApplication> => client.galleryApplicationsCreateOrUpdate(p, p.body),
    }),
    defineTool({
      name: "gallery_applications_update",
      description: `Update a gallery Application Definition from PATCH ${APPLICATION}.`,
      method: "PATCH",
      path: APPLICATION,
      operationId: "GalleryApplications_Update",
      inputSchema: applicationUpdateBodyParamsSchema,
      call: (p): Promise<GalleryApplication> => client.galleryApplicationsUpdate(p, p.body),
    }),
    defineTool({
      name: "gallery_applications_delete",
      description: `Delete a gallery Application Definition from DELETE ${APPLICATION}.`,
      method: "DELETE",
      path: APPLICATION,
      operationId: "GalleryApplications_Delete",
      inputSchema: galleryApplicationParamsSchema,
      call: (p): Promise<void> => client.galleryApplicationsDelete(p),
    }),
    defineTool({
      name: "gallery_application_versions_list_by_gallery_application",
      description: `List gallery Application Versions in a gallery Application Definition from GET ${APPLICATION_VERSIONS}.`,
      method: "GET",
      path: APPLICATION_VERSIONS,
      operationId: "GalleryApplicationVersions_ListByGalleryApplication",
      inputSchema: galleryApplicationParamsSchema,
      call: (p): Promise<GalleryApplicationVersionList> => client.galleryApplicationVersionsList(p),
    }),
    defineTool({
      name: "gallery_application_versions_get",
      description: `Retrieve a gallery Application Version from GET ${APPLICATION_VERSION}.`,
      method: "GET",
      path: APPLICATION_VERSION,
      operationId: "GalleryApplicationVersions_Get",
      inputSchema: applicationVersionGetParamsSchema,
      call: (p): Promise<GalleryApplicationVersion> => client.galleryApplicationVersionsGet(p),
    }),
    defineTool({
      name: "gallery_application_versions_create_or_update",
      description: `Create or update a gallery Application Version from PUT ${APPLICATION_VERSION}.`,
      method: "PUT",
      path: APPLICATION_VERSION,
      operationId: "GalleryApplicationVersions_CreateOrUpdate",
      inputSchema: applicationVersionBodyParamsSchema,
      call: (p): Promise<GalleryApplicationVersion> =>
        client.galleryApplicationVersionsCreateOrUpdate(p, p.body),
    }),
    defineTool({
      name: "gallery_application_versions_update",
      description: `Update a gallery Application Version from PATCH ${APPLICATION_VERSION}.`,
      method: "PATCH",
      path: APPLICATION_VERSION,
      operationId: "GalleryApplicationVersions_Update",
      inputSchema: applicationVersionUpdateBodyParamsSchema,
      call: (p): Promise<GalleryApplicationVersion> => client.galleryApplicationVersionsUpdate(p, p.body),
    }),
    defineTool({
      name: "gallery_application_versions_delete",
      description: `Delete a gallery Application Version from DELETE ${APPLICATION_VERSION}.`,
      method: "DELETE",
      path: APPLICATION_VERSION,
      operationId: "GalleryApplicationVersions_Delete",
      inputSchema: galleryApplicationVersionParamsSchema,
      call: (p): Promise<void> => client.galleryApplicationVersionsDelete(p),
    }),
    defineTool({
      name: "gallery_images_list_by_gallery",
      description: `List gallery Image Definitions in a gallery from GET ${IMAGES}.`,
      method: "GET",
      path: IMAGES,
      operationId: "GalleryImages_ListByGallery",
      inputSchema: galleryParamsSchema,
      call: (p): Promise<GalleryImageList> => client.galleryImagesList(p),
    }),
    defineTool({
      name: "gallery_images_get",
      description: `Retrieve a gallery Image Definition from GET ${IMAGE}.`,
      method: "GET",
      path: IMAGE,
      operationId: "GalleryImages_Get",
      inputSchema: galleryImageParamsSchema,
      call: (p): Promise<GalleryImage> => client.galleryImagesGet(p),
    }),
    defineTool({
      name: "gallery_images_create_or_update",
      description: `Create or update a gallery Image Definition from PUT ${IMAGE}.`,
      method: "PUT",
      path: IMAGE,
      operationId: "GalleryImages_CreateOrUpdate",
      inputSchema: imageBodyParamsSchema,
      call: (p): Promise<GalleryImage> => client.galleryImagesCreateOrUpdate(p, p.body),
    }),
    defineTool({
      name: "gallery_images_update",
      description: `Update a gallery Image Definition from PATCH ${IMAGE}.`,
      method: "PATCH",
      path: IMAGE,
      operationId: "GalleryImages_Update",
      inputSchema: imageUpdateBodyParamsSchema,
      call: (p): Promise<GalleryImage> => client.galleryImagesUpdate(p, p.body),
    }),
    defineTool({
      name: "gallery_images_delete",
      description: `Delete a gallery Image Definition from DELETE ${IMAGE}.`,
      method: "DELETE",
      path: IMAGE,
      operationId: "GalleryImages_Delete",
      inputSchema: galleryImageParamsSchema,
      call: (p): Promise<void> => client.galleryImagesDelete(p),
    }),
    defineTool({
      name: "gallery_image_versions_list_by_gallery_image",
      description: `List gallery Image Versions in a gallery Image Definition from GET ${IMAGE_VERSIONS}.`,
      method: "GET",
      path: IMAGE_VERSIONS,
      operationId: "GalleryImageVersions_ListByGalleryImage",
      inputSchema: galleryImageParamsSchema,
      call: (p): Promise<GalleryImageVersionList> => client.galleryImageVersionsList(p),
    }),
    defineTool({
      name: "gallery_image_versions_get",
      description: `Retrieve a gallery Image Version from GET ${IMAGE_VERSION}.`,
      method: "GET",
      path: IMAGE_VERSION,
      operationId: "GalleryImageVersions_Get",
      inputSchema: imageVersionGetParamsSchema,
      call: (p): Promise<GalleryImageVersion> => client.galleryImageVersionsGet(p),
    }),
    defineTool({
      name: "gallery_image_versions_create_or_update",
      description: `Create or update a gallery Image Version from PUT ${IMAGE_VERSION}.`,
      method: "PUT",
      path: IMAGE_VERSION,
      operationId: "GalleryImageVersions_CreateOrUpdate",
      inputSchema: imageVersionBodyParamsSchema,
      call: (p): Promise<GalleryImageVersion> => client.galleryImageVersionsCreateOrUpdate(p, p.body),
    }),
    defineTool({
      name: "gallery_image_versions_update",
      description: `Update a gallery Image Version from PATCH ${IMAGE_VERSION}.`,
      method: "PATCH",
      path: IMAGE_VERSION,
      operationId: "GalleryImageVersions_Update",
      inputSchema: imageVersionUpdateBodyParamsSchema,
      call: (p): Promise<GalleryImageVersion> => client.galleryImageVersionsUpdate(p, p.body),
    }),
    defineTool({
      name: "gallery_image_versions_delete",
      description: `Delete a gallery Image Version from DELETE ${IMAGE_VERSION}.`,
      method: "DELETE",
      path: IMAGE_VERSION,
      operationId: "GalleryImageVersions_Delete",
      inputSchema: galleryImageVersionParamsSchema,
      call: (p): Promise<void> => client.galleryImageVersionsDelete(p),
    }),
  ];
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
