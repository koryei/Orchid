import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Gallery,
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

/** Semantic MCP server exposing every operation of the Shared Image Gallery API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-compute-gallery-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const GALLERIES_BY_SUBSCRIPTION = "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/galleries";
const GALLERIES_BY_RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries";
const GALLERY = `${GALLERIES_BY_RESOURCE_GROUP}/{galleryName}`;
const GALLERY_IMAGES = `${GALLERY}/images`;
const GALLERY_IMAGE = `${GALLERY_IMAGES}/{galleryImageName}`;
const GALLERY_IMAGE_VERSIONS = `${GALLERY_IMAGE}/versions`;
const GALLERY_IMAGE_VERSION = `${GALLERY_IMAGE_VERSIONS}/{galleryImageVersionName}`;

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client subscription when omitted");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const galleryName = z
  .string()
  .min(1)
  .describe("The name of the Shared Image Gallery (alphanumerics with dots/periods in the middle, max 80 chars)");
const galleryImageName = z
  .string()
  .min(1)
  .describe("The name of the gallery Image Definition (alphanumerics with dots, dashes and periods, max 80 chars)");
const galleryImageVersionName = z
  .string()
  .min(1)
  .describe("The gallery Image Version name, semantic version format <Major>.<Minor>.<Patch>");

const subscriptionScope = z.object({ subscriptionId }).strict();
const resourceGroupScope = z.object({ subscriptionId, resourceGroupName }).strict();
const galleryScope = z.object({ subscriptionId, resourceGroupName, galleryName }).strict();
const galleryImageScope = z
  .object({ subscriptionId, resourceGroupName, galleryName, galleryImageName })
  .strict();
const galleryImageVersionScope = z
  .object({ subscriptionId, resourceGroupName, galleryName, galleryImageName, galleryImageVersionName })
  .strict();

const tags = z.record(z.string()).optional().describe("Resource tags");

const galleryBody = z
  .object({
    location: z.string().min(1).describe("Resource location, e.g. West US"),
    tags,
    properties: z
      .object({ description: z.string().optional().describe("The description of this Shared Image Gallery") })
      .strict()
      .optional(),
  })
  .strict();

const galleryImageBody = z
  .object({
    location: z.string().min(1).describe("Resource location, e.g. West US"),
    tags,
    properties: z
      .object({
        description: z.string().optional(),
        identifier: z
          .object({ publisher: z.string().min(1), offer: z.string().min(1), sku: z.string().min(1) })
          .strict()
          .describe("The gallery Image Definition identifier"),
        osType: z.enum(["Windows", "Linux"]),
        osState: z.enum(["Generalized", "Specialized"]),
        eula: z.string().optional(),
        privacyStatementUri: z.string().optional(),
        releaseNoteUri: z.string().optional(),
        endOfLifeDate: z.string().optional().describe("ISO-8601 date-time for decommissioning"),
        disallowed: z.object({ diskTypes: z.array(z.string()).optional() }).strict().optional(),
        purchasePlan: z
          .object({ name: z.string().optional(), product: z.string().optional(), publisher: z.string().optional() })
          .strict()
          .optional(),
        recommended: z
          .object({
            memory: z
              .object({ min: z.number().int().optional(), max: z.number().int().optional() })
              .strict()
              .optional(),
            vCPUs: z
              .object({ min: z.number().int().optional(), max: z.number().int().optional() })
              .strict()
              .optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const galleryImageVersionBody = z
  .object({
    location: z.string().min(1).describe("Resource location, e.g. West US"),
    tags,
    properties: z
      .object({
        publishingProfile: z
          .object({
            source: z
              .object({ managedImage: z.object({ id: z.string().min(1) }).strict() })
              .strict()
              .describe("The source image from which the Image Version is created"),
            targetRegions: z
              .array(z.object({ name: z.string().min(1), regionalReplicaCount: z.number().int().optional() }).strict())
              .optional(),
            replicaCount: z.number().int().optional(),
            excludeFromLatest: z.boolean().optional(),
            endOfLifeDate: z.string().optional(),
          })
          .strict(),
        storageProfile: z
          .object({
            osDiskImage: z
              .object({
                hostCaching: z.enum(["None", "ReadOnly", "ReadWrite"]).optional(),
                sizeInGB: z.number().int().optional(),
              })
              .strict()
              .optional(),
            dataDiskImages: z
              .array(
                z
                  .object({
                    lun: z.number().int().optional(),
                    hostCaching: z.enum(["None", "ReadOnly", "ReadWrite"]).optional(),
                    sizeInGB: z.number().int().optional(),
                  })
                  .strict()
              )
              .optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .describe("Properties of the gallery Image Version; publishingProfile is required"),
  })
  .strict();

const imageVersionGetScope = galleryImageVersionScope.extend({
  expand: z
    .enum(["ReplicationStatus"])
    .optional()
    .describe("The expand expression to apply on the operation"),
});

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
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
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "galleries_list",
      description: `List galleries under a subscription from GET ${GALLERIES_BY_SUBSCRIPTION}.`,
      method: "GET",
      path: GALLERIES_BY_SUBSCRIPTION,
      operationId: "Galleries_List",
      inputSchema: subscriptionScope,
      handler: (input) =>
        run(subscriptionScope, input, async (parsed): Promise<GalleryList> => client.listGalleries(parsed)),
    },
    {
      name: "galleries_list_by_resource_group",
      description: `List galleries under a resource group from GET ${GALLERIES_BY_RESOURCE_GROUP}.`,
      method: "GET",
      path: GALLERIES_BY_RESOURCE_GROUP,
      operationId: "Galleries_ListByResourceGroup",
      inputSchema: resourceGroupScope,
      handler: (input) =>
        run(resourceGroupScope, input, async (parsed): Promise<GalleryList> =>
          client.listGalleriesByResourceGroup(parsed)
        ),
    },
    {
      name: "galleries_get",
      description: `Retrieve information about a Shared Image Gallery from GET ${GALLERY}.`,
      method: "GET",
      path: GALLERY,
      operationId: "Galleries_Get",
      inputSchema: galleryScope,
      handler: (input) =>
        run(galleryScope, input, async (parsed): Promise<Gallery> => client.getGallery(parsed)),
    },
    {
      name: "galleries_create_or_update",
      description: `Create or update a Shared Image Gallery from PUT ${GALLERY}.`,
      method: "PUT",
      path: GALLERY,
      operationId: "Galleries_CreateOrUpdate",
      inputSchema: galleryScope.extend({ body: galleryBody }),
      handler: (input) =>
        run(galleryScope.extend({ body: galleryBody }), input, async (parsed): Promise<Gallery> =>
          client.createOrUpdateGallery(parsed)
        ),
    },
    {
      name: "galleries_delete",
      description: `Delete a Shared Image Gallery from DELETE ${GALLERY}.`,
      method: "DELETE",
      path: GALLERY,
      operationId: "Galleries_Delete",
      inputSchema: galleryScope,
      handler: (input) =>
        run(galleryScope, input, async (parsed): Promise<void> => client.deleteGallery(parsed)),
    },
    {
      name: "gallery_images_list_by_gallery",
      description: `List gallery Image Definitions in a gallery from GET ${GALLERY_IMAGES}.`,
      method: "GET",
      path: GALLERY_IMAGES,
      operationId: "GalleryImages_ListByGallery",
      inputSchema: galleryScope,
      handler: (input) =>
        run(galleryScope, input, async (parsed): Promise<GalleryImageList> => client.listGalleryImages(parsed)),
    },
    {
      name: "gallery_images_get",
      description: `Retrieve information about a gallery Image Definition from GET ${GALLERY_IMAGE}.`,
      method: "GET",
      path: GALLERY_IMAGE,
      operationId: "GalleryImages_Get",
      inputSchema: galleryImageScope,
      handler: (input) =>
        run(galleryImageScope, input, async (parsed): Promise<GalleryImage> => client.getGalleryImage(parsed)),
    },
    {
      name: "gallery_images_create_or_update",
      description: `Create or update a gallery Image Definition from PUT ${GALLERY_IMAGE}.`,
      method: "PUT",
      path: GALLERY_IMAGE,
      operationId: "GalleryImages_CreateOrUpdate",
      inputSchema: galleryImageScope.extend({ body: galleryImageBody }),
      handler: (input) =>
        run(galleryImageScope.extend({ body: galleryImageBody }), input, async (parsed): Promise<GalleryImage> =>
          client.createOrUpdateGalleryImage(parsed)
        ),
    },
    {
      name: "gallery_images_delete",
      description: `Delete a gallery image from DELETE ${GALLERY_IMAGE}.`,
      method: "DELETE",
      path: GALLERY_IMAGE,
      operationId: "GalleryImages_Delete",
      inputSchema: galleryImageScope,
      handler: (input) =>
        run(galleryImageScope, input, async (parsed): Promise<void> => client.deleteGalleryImage(parsed)),
    },
    {
      name: "gallery_image_versions_list_by_gallery_image",
      description: `List gallery Image Versions in a gallery Image Definition from GET ${GALLERY_IMAGE_VERSIONS}.`,
      method: "GET",
      path: GALLERY_IMAGE_VERSIONS,
      operationId: "GalleryImageVersions_ListByGalleryImage",
      inputSchema: galleryImageScope,
      handler: (input) =>
        run(galleryImageScope, input, async (parsed): Promise<GalleryImageVersionList> =>
          client.listGalleryImageVersions(parsed)
        ),
    },
    {
      name: "gallery_image_versions_get",
      description: `Retrieve information about a gallery Image Version from GET ${GALLERY_IMAGE_VERSION}.`,
      method: "GET",
      path: GALLERY_IMAGE_VERSION,
      operationId: "GalleryImageVersions_Get",
      inputSchema: imageVersionGetScope,
      handler: (input) =>
        run(imageVersionGetScope, input, async (parsed): Promise<GalleryImageVersion> =>
          client.getGalleryImageVersion(parsed)
        ),
    },
    {
      name: "gallery_image_versions_create_or_update",
      description: `Create or update a gallery Image Version from PUT ${GALLERY_IMAGE_VERSION}.`,
      method: "PUT",
      path: GALLERY_IMAGE_VERSION,
      operationId: "GalleryImageVersions_CreateOrUpdate",
      inputSchema: galleryImageVersionScope.extend({ body: galleryImageVersionBody }),
      handler: (input) =>
        run(
          galleryImageVersionScope.extend({ body: galleryImageVersionBody }),
          input,
          async (parsed): Promise<GalleryImageVersion> => client.createOrUpdateGalleryImageVersion(parsed)
        ),
    },
    {
      name: "gallery_image_versions_delete",
      description: `Delete a gallery Image Version from DELETE ${GALLERY_IMAGE_VERSION}.`,
      method: "DELETE",
      path: GALLERY_IMAGE_VERSION,
      operationId: "GalleryImageVersions_Delete",
      inputSchema: galleryImageVersionScope,
      handler: (input) =>
        run(galleryImageVersionScope, input, async (parsed): Promise<void> =>
          client.deleteGalleryImageVersion(parsed)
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

export type { ClientOptions };
