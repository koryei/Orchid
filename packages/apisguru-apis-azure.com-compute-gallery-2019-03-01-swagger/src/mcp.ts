import { z } from "zod";
import {
  HttpError,
  OrchidClient,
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

/** A tool descriptor as reported by `tools/list`. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the gallery API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-compute-gallery-2019-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUPS = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}`;
const PROVIDER = `${RESOURCE_GROUPS}/providers/Microsoft.Compute/galleries`;
const SUBSCRIPTION_GALLERIES = `${SUBSCRIPTIONS}/providers/Microsoft.Compute/galleries`;
const GALLERY = `${PROVIDER}/{galleryName}`;
const GALLERY_APPLICATIONS = `${GALLERY}/applications`;
const GALLERY_APPLICATION = `${GALLERY_APPLICATIONS}/{galleryApplicationName}`;
const GALLERY_APPLICATION_VERSIONS = `${GALLERY_APPLICATION}/versions`;
const GALLERY_APPLICATION_VERSION = `${GALLERY_APPLICATION_VERSIONS}/{galleryApplicationVersionName}`;
const GALLERY_IMAGES = `${GALLERY}/images`;
const GALLERY_IMAGE = `${GALLERY_IMAGES}/{galleryImageName}`;
const GALLERY_IMAGE_VERSIONS = `${GALLERY_IMAGE}/versions`;
const GALLERY_IMAGE_VERSION = `${GALLERY_IMAGE_VERSIONS}/{galleryImageVersionName}`;

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API Version query parameter, e.g. 2019-03-01");
const subscriptionId = z.string().min(1).describe("Azure subscription identifier.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const galleryName = z.string().min(1).describe("The name of the Shared Image Gallery.");
const galleryApplicationName = z
  .string()
  .min(1)
  .describe("The name of the gallery Application Definition.");
const galleryApplicationVersionName = z
  .string()
  .min(1)
  .describe("The semantic version name of the gallery Application Version, e.g. 1.0.0.");
const galleryImageName = z.string().min(1).describe("The name of the gallery Image Definition.");
const galleryImageVersionName = z
  .string()
  .min(1)
  .describe("The semantic version name of the gallery Image Version, e.g. 1.0.0.");
const expand = z
  .enum(["ReplicationStatus"])
  .optional()
  .describe("The expand expression to apply on the operation.");

const scopeShape = { subscriptionId, resourceGroupName, apiVersion } as const;
const galleryShape = { ...scopeShape, galleryName } as const;
const applicationShape = { ...galleryShape, galleryApplicationName } as const;
const applicationVersionShape = {
  ...applicationShape,
  galleryApplicationVersionName,
} as const;
const imageShape = { ...galleryShape, galleryImageName } as const;
const imageVersionShape = { ...imageShape, galleryImageVersionName } as const;

const tags = z.record(z.string()).optional().describe("Resource tags.");
const replicationStatus = z
  .object({
    aggregatedState: z.enum(["Unknown", "InProgress", "Completed", "Failed"]).optional(),
    summary: z
      .array(
        z
          .object({
            details: z.string().optional(),
            progress: z.number().optional(),
            region: z.string().optional(),
            state: z.enum(["Unknown", "Replicating", "Completed", "Failed"]).optional(),
          })
          .strict()
      )
      .optional(),
  })
  .strict()
  .optional();

const galleryBody = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    tags,
    properties: z
      .object({
        description: z.string().optional(),
        identifier: z.object({ uniqueName: z.string().optional() }).strict().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("The Shared Image Gallery to create or update.");

const applicationBody = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    tags,
    properties: z
      .object({
        description: z.string().optional(),
        endOfLifeDate: z.string().optional(),
        eula: z.string().optional(),
        privacyStatementUri: z.string().optional(),
        releaseNoteUri: z.string().optional(),
        supportedOSType: z.enum(["Windows", "Linux"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("The gallery Application Definition to create or update.");

const applicationVersionBody = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    tags,
    properties: z
      .object({
        publishingProfile: z
          .object({
            contentType: z.string().optional(),
            enableHealthCheck: z.boolean().optional(),
            endOfLifeDate: z.string().optional(),
            excludeFromLatest: z.boolean().optional(),
            replicaCount: z.number().int().optional(),
            storageAccountType: z.enum(["Standard_LRS", "Standard_ZRS"]).optional(),
            source: z
              .object({ fileName: z.string().optional(), mediaLink: z.string().optional() })
              .strict()
              .optional(),
            targetRegions: z
              .array(
                z
                  .object({
                    name: z.string().optional(),
                    regionalReplicaCount: z.number().int().optional(),
                    storageAccountType: z.enum(["Standard_LRS", "Standard_ZRS"]).optional(),
                  })
                  .strict()
              )
              .optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("The gallery Application Version to create or update.");

const imageBody = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    tags,
    properties: z
      .object({
        description: z.string().optional(),
        endOfLifeDate: z.string().optional(),
        eula: z.string().optional(),
        identifier: z
          .object({
            offer: z.string().optional(),
            publisher: z.string().optional(),
            sku: z.string().optional(),
          })
          .strict()
          .optional(),
        osState: z.enum(["Generalized", "Specialized"]).optional(),
        osType: z.enum(["Windows", "Linux"]).optional(),
        privacyStatementUri: z.string().optional(),
        releaseNoteUri: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("The gallery Image Definition to create or update.");

const imageVersionBody = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    tags,
    properties: z
      .object({
        publishingProfile: z
          .object({
            endOfLifeDate: z.string().optional(),
            excludeFromLatest: z.boolean().optional(),
            replicaCount: z.number().int().optional(),
            storageAccountType: z.enum(["Standard_LRS", "Standard_ZRS"]).optional(),
            source: z
              .object({ managedImage: z.object({ id: z.string().optional() }).strict().optional() })
              .strict()
              .optional(),
            targetRegions: z
              .array(
                z
                  .object({
                    name: z.string().optional(),
                    regionalReplicaCount: z.number().int().optional(),
                    storageAccountType: z.enum(["Standard_LRS", "Standard_ZRS"]).optional(),
                  })
                  .strict()
              )
              .optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("The gallery Image Version to create or update.");

const galleriesListSchema = z.object(scopeShape).strict();
const galleryListSchema = z.object(galleryShape).strict();
const galleryGetSchema = z.object(galleryShape).strict();
const galleryDeleteSchema = z.object(galleryShape).strict();
const galleryCreateSchema = z.object({ ...galleryShape, body: galleryBody }).strict();

const applicationsListSchema = z.object(galleryShape).strict();
const applicationGetSchema = z.object(applicationShape).strict();
const applicationDeleteSchema = z.object(applicationShape).strict();
const applicationCreateSchema = z.object({ ...applicationShape, body: applicationBody }).strict();

const applicationVersionsListSchema = z.object(applicationShape).strict();
const applicationVersionGetSchema = z.object({ ...applicationVersionShape, expand }).strict();
const applicationVersionDeleteSchema = z.object(applicationVersionShape).strict();
const applicationVersionCreateSchema = z
  .object({ ...applicationVersionShape, body: applicationVersionBody })
  .strict();

const imagesListSchema = z.object(galleryShape).strict();
const imageGetSchema = z.object(imageShape).strict();
const imageDeleteSchema = z.object(imageShape).strict();
const imageCreateSchema = z.object({ ...imageShape, body: imageBody }).strict();

const imageVersionsListSchema = z.object(imageShape).strict();
const imageVersionGetSchema = z.object({ ...imageVersionShape, expand }).strict();
const imageVersionDeleteSchema = z.object(imageVersionShape).strict();
const imageVersionCreateSchema = z
  .object({ ...imageVersionShape, body: imageVersionBody })
  .strict();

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
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof HttpError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "galleries_list",
      description: "List galleries under a subscription.",
      method: "GET",
      path: SUBSCRIPTION_GALLERIES,
      operationId: "Galleries_List",
      inputSchema: galleriesListSchema,
      handler: (input): Promise<McpToolResult> =>
        run(galleriesListSchema, input, async (parsed): Promise<GalleryList> =>
          client.galleriesList(parsed)
        ),
    },
    {
      name: "galleries_list_by_resource_group",
      description: "List galleries under a resource group.",
      method: "GET",
      path: PROVIDER,
      operationId: "Galleries_ListByResourceGroup",
      inputSchema: galleryListSchema,
      handler: (input): Promise<McpToolResult> =>
        run(galleryListSchema, input, async (parsed): Promise<GalleryList> =>
          client.galleriesListByResourceGroup(parsed)
        ),
    },
    {
      name: "galleries_delete",
      description: "Delete a Shared Image Gallery.",
      method: "DELETE",
      path: GALLERY,
      operationId: "Galleries_Delete",
      inputSchema: galleryDeleteSchema,
      handler: (input): Promise<McpToolResult> =>
        run(galleryDeleteSchema, input, async (parsed): Promise<void> =>
          client.galleriesDelete(parsed)
        ),
    },
    {
      name: "galleries_get",
      description: "Retrieves information about a Shared Image Gallery.",
      method: "GET",
      path: GALLERY,
      operationId: "Galleries_Get",
      inputSchema: galleryGetSchema,
      handler: (input): Promise<McpToolResult> =>
        run(galleryGetSchema, input, async (parsed): Promise<Gallery> => client.galleriesGet(parsed)),
    },
    {
      name: "galleries_create_or_update",
      description: "Create or update a Shared Image Gallery.",
      method: "PUT",
      path: GALLERY,
      operationId: "Galleries_CreateOrUpdate",
      inputSchema: galleryCreateSchema,
      handler: (input): Promise<McpToolResult> =>
        run(galleryCreateSchema, input, async (parsed): Promise<Gallery> =>
          client.galleriesCreateOrUpdate(parsed, parsed.body as Gallery)
        ),
    },
    {
      name: "gallery_applications_list_by_gallery",
      description: "List gallery Application Definitions in a gallery.",
      method: "GET",
      path: GALLERY_APPLICATIONS,
      operationId: "GalleryApplications_ListByGallery",
      inputSchema: applicationsListSchema,
      handler: (input): Promise<McpToolResult> =>
        run(applicationsListSchema, input, async (parsed): Promise<GalleryApplicationList> =>
          client.galleryApplicationsListByGallery(parsed)
        ),
    },
    {
      name: "gallery_applications_delete",
      description: "Delete a gallery Application.",
      method: "DELETE",
      path: GALLERY_APPLICATION,
      operationId: "GalleryApplications_Delete",
      inputSchema: applicationDeleteSchema,
      handler: (input): Promise<McpToolResult> =>
        run(applicationDeleteSchema, input, async (parsed): Promise<void> =>
          client.galleryApplicationsDelete(parsed)
        ),
    },
    {
      name: "gallery_applications_get",
      description: "Retrieves information about a gallery Application Definition.",
      method: "GET",
      path: GALLERY_APPLICATION,
      operationId: "GalleryApplications_Get",
      inputSchema: applicationGetSchema,
      handler: (input): Promise<McpToolResult> =>
        run(applicationGetSchema, input, async (parsed): Promise<GalleryApplication> =>
          client.galleryApplicationsGet(parsed)
        ),
    },
    {
      name: "gallery_applications_create_or_update",
      description: "Create or update a gallery Application Definition.",
      method: "PUT",
      path: GALLERY_APPLICATION,
      operationId: "GalleryApplications_CreateOrUpdate",
      inputSchema: applicationCreateSchema,
      handler: (input): Promise<McpToolResult> =>
        run(applicationCreateSchema, input, async (parsed): Promise<GalleryApplication> =>
          client.galleryApplicationsCreateOrUpdate(parsed, parsed.body as GalleryApplication)
        ),
    },
    {
      name: "gallery_application_versions_list_by_gallery_application",
      description: "List gallery Application Versions in a gallery Application Definition.",
      method: "GET",
      path: GALLERY_APPLICATION_VERSIONS,
      operationId: "GalleryApplicationVersions_ListByGalleryApplication",
      inputSchema: applicationVersionsListSchema,
      handler: (input): Promise<McpToolResult> =>
        run(
          applicationVersionsListSchema,
          input,
          async (parsed): Promise<GalleryApplicationVersionList> =>
            client.galleryApplicationVersionsListByGalleryApplication(parsed)
        ),
    },
    {
      name: "gallery_application_versions_delete",
      description: "Delete a gallery Application Version.",
      method: "DELETE",
      path: GALLERY_APPLICATION_VERSION,
      operationId: "GalleryApplicationVersions_Delete",
      inputSchema: applicationVersionDeleteSchema,
      handler: (input): Promise<McpToolResult> =>
        run(applicationVersionDeleteSchema, input, async (parsed): Promise<void> =>
          client.galleryApplicationVersionsDelete(parsed)
        ),
    },
    {
      name: "gallery_application_versions_get",
      description: "Retrieves information about a gallery Application Version.",
      method: "GET",
      path: GALLERY_APPLICATION_VERSION,
      operationId: "GalleryApplicationVersions_Get",
      inputSchema: applicationVersionGetSchema,
      handler: (input): Promise<McpToolResult> =>
        run(applicationVersionGetSchema, input, async (parsed): Promise<GalleryApplicationVersion> =>
          client.galleryApplicationVersionsGet(parsed)
        ),
    },
    {
      name: "gallery_application_versions_create_or_update",
      description: "Create or update a gallery Application Version.",
      method: "PUT",
      path: GALLERY_APPLICATION_VERSION,
      operationId: "GalleryApplicationVersions_CreateOrUpdate",
      inputSchema: applicationVersionCreateSchema,
      handler: (input): Promise<McpToolResult> =>
        run(
          applicationVersionCreateSchema,
          input,
          async (parsed): Promise<GalleryApplicationVersion> =>
            client.galleryApplicationVersionsCreateOrUpdate(
              parsed,
              parsed.body as GalleryApplicationVersion
            )
        ),
    },
    {
      name: "gallery_images_list_by_gallery",
      description: "List gallery Image Definitions in a gallery.",
      method: "GET",
      path: GALLERY_IMAGES,
      operationId: "GalleryImages_ListByGallery",
      inputSchema: imagesListSchema,
      handler: (input): Promise<McpToolResult> =>
        run(imagesListSchema, input, async (parsed): Promise<GalleryImageList> =>
          client.galleryImagesListByGallery(parsed)
        ),
    },
    {
      name: "gallery_images_delete",
      description: "Delete a gallery image.",
      method: "DELETE",
      path: GALLERY_IMAGE,
      operationId: "GalleryImages_Delete",
      inputSchema: imageDeleteSchema,
      handler: (input): Promise<McpToolResult> =>
        run(imageDeleteSchema, input, async (parsed): Promise<void> =>
          client.galleryImagesDelete(parsed)
        ),
    },
    {
      name: "gallery_images_get",
      description: "Retrieves information about a gallery Image Definition.",
      method: "GET",
      path: GALLERY_IMAGE,
      operationId: "GalleryImages_Get",
      inputSchema: imageGetSchema,
      handler: (input): Promise<McpToolResult> =>
        run(imageGetSchema, input, async (parsed): Promise<GalleryImage> =>
          client.galleryImagesGet(parsed)
        ),
    },
    {
      name: "gallery_images_create_or_update",
      description: "Create or update a gallery Image Definition.",
      method: "PUT",
      path: GALLERY_IMAGE,
      operationId: "GalleryImages_CreateOrUpdate",
      inputSchema: imageCreateSchema,
      handler: (input): Promise<McpToolResult> =>
        run(imageCreateSchema, input, async (parsed): Promise<GalleryImage> =>
          client.galleryImagesCreateOrUpdate(parsed, parsed.body as GalleryImage)
        ),
    },
    {
      name: "gallery_image_versions_list_by_gallery_image",
      description: "List gallery Image Versions in a gallery Image Definition.",
      method: "GET",
      path: GALLERY_IMAGE_VERSIONS,
      operationId: "GalleryImageVersions_ListByGalleryImage",
      inputSchema: imageVersionsListSchema,
      handler: (input): Promise<McpToolResult> =>
        run(imageVersionsListSchema, input, async (parsed): Promise<GalleryImageVersionList> =>
          client.galleryImageVersionsListByGalleryImage(parsed)
        ),
    },
    {
      name: "gallery_image_versions_delete",
      description: "Delete a gallery Image Version.",
      method: "DELETE",
      path: GALLERY_IMAGE_VERSION,
      operationId: "GalleryImageVersions_Delete",
      inputSchema: imageVersionDeleteSchema,
      handler: (input): Promise<McpToolResult> =>
        run(imageVersionDeleteSchema, input, async (parsed): Promise<void> =>
          client.galleryImageVersionsDelete(parsed)
        ),
    },
    {
      name: "gallery_image_versions_get",
      description: "Retrieves information about a gallery Image Version.",
      method: "GET",
      path: GALLERY_IMAGE_VERSION,
      operationId: "GalleryImageVersions_Get",
      inputSchema: imageVersionGetSchema,
      handler: (input): Promise<McpToolResult> =>
        run(imageVersionGetSchema, input, async (parsed): Promise<GalleryImageVersion> =>
          client.galleryImageVersionsGet(parsed)
        ),
    },
    {
      name: "gallery_image_versions_create_or_update",
      description: "Create or update a gallery Image Version.",
      method: "PUT",
      path: GALLERY_IMAGE_VERSION,
      operationId: "GalleryImageVersions_CreateOrUpdate",
      inputSchema: imageVersionCreateSchema,
      handler: (input): Promise<McpToolResult> =>
        run(imageVersionCreateSchema, input, async (parsed): Promise<GalleryImageVersion> =>
          client.galleryImageVersionsCreateOrUpdate(parsed, parsed.body as GalleryImageVersion)
        ),
    },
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
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

/** Replication status helper schema, exported for consumers building custom tools. */
export const replicationStatusSchema = replicationStatus;
